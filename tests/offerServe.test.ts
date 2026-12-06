import { describe, expect, it } from "vitest";
import { ACCESS_HEADER } from "@/lib/access/header";
import { GROQ_URL } from "@/lib/ai/groq";
import { PAGE_CHANGED, signPage, signingKey } from "@/lib/facts/sign";
import type { PageRecord } from "@/lib/facts/types";
import { createRateLimiter } from "@/lib/intake/rateLimit";
import type { ServeDeps } from "@/lib/intake/serve";
import { TOKEN_CAP } from "@/lib/intake/types";
import { handleOffer, OFFER_NOT_IN_BRIEF } from "@/lib/offer/serve";
import { fakeClock, fakeFetch, jsonResponse } from "./helpers/fakeNet";

// RR-06, part C1: the offer route, asked as the browser asks it, with pages that the pages route signed and an invented AI. No network.

const CODE = "invented-access-code-for-tests-0000";
const GROQ_KEY = "invented-groq-key";
const REPORT = "report-0001";
const HOST = "acme.example.com";

const unsigned: PageRecord[] = [
  { kind: "product", url: `https://${HOST}/product`, capturedAt: "2026-12-06T10:00:00.000Z", fromArchive: false, lang: "en", text: "Product\nCall recording: every sales call is recorded\nTranscripts and summaries for every call" },
  { kind: "pricing", url: `https://${HOST}/pricing`, capturedAt: "2026-12-06T10:00:05.000Z", fromArchive: false, lang: "en", text: "Pricing\nStarter\n$19.99 per user per month, billed annually" },
];
const signedFor = (reportId: string, key = GROQ_KEY) => unsigned.map((page) => ({ ...page, signature: signPage(signingKey(key), { reportId, url: page.url, text: page.text, capturedAt: page.capturedAt }) }));
const pages = signedFor(REPORT);

const answers = [{ features: [{ name: "call recording", text: "Every sales call is recorded.", first: 2 }, { name: "transcripts", text: "It writes transcripts and summaries of every call.", first: 3 }] }, { checks: [{ n: 1, answer: "yes" }, { n: 2, answer: "partly" }] }];

function world(over: { groq?: () => Response } = {}) {
  const time = fakeClock();
  let next = 0;
  const net = fakeFetch((url) => (url === GROQ_URL ? over.groq?.() ?? jsonResponse({ choices: [{ message: { content: JSON.stringify(answers[Math.min(next++, answers.length - 1)]) }, finish_reason: "stop" }], usage: { prompt_tokens: 700, completion_tokens: 200 } }) : undefined), time.clock.now);
  const deps = { accessCode: CODE, groqKey: GROQ_KEY, tavilyKey: undefined, web: {}, clock: time.clock, fetcher: net.fetcher } as unknown as ServeDeps;
  return { deps, calls: net.calls };
}

const post = (body: object, code: string | null = CODE, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/run/offer", { method: "POST", headers: { "Content-Type": "application/json", ...(code ? { [ACCESS_HEADER]: code } : {}), ...headers }, body: JSON.stringify(body) });
const ask = (over: object = {}) => ({ reportId: REPORT, competitor: "Acme", domain: HOST, pages, usedTokens: 0, ...over });

describe("the offer route", () => {
  it("finds the features from the signed pages, with two AI calls, and reports the tokens of both", async () => {
    const w = world();
    const response = await handleOffer(post(ask()), w.deps);
    expect(response.status).toBe(200);
    const answer = await response.json();
    expect(answer).toMatchObject({ ok: true, mode: "full", tokens: 1_800 });
    expect(answer.outcome.claims.map((c: { name: string; kind: string; quote: string }) => [c.name, c.kind, c.quote])).toEqual([
      ["call recording", "fact", "Call recording: every sales call is recorded"],
      ["transcripts", "reading", "Transcripts and summaries for every call"],
    ]);
    expect(Object.keys(answer.usage).sort()).toEqual(["openai/gpt-oss-20b", "qwen/qwen3.8-27b"]);
    expect(w.calls).toHaveLength(2);
  });

  it("is part of the full report only, and wants the right code", async () => {
    const w = world();
    const brief = await handleOffer(post(ask(), null), w.deps);
    expect(brief.status).toBe(400);
    expect(await brief.json()).toMatchObject({ ok: false, kind: "invalid", message: OFFER_NOT_IN_BRIEF });
    expect((await handleOffer(post(ask(), "wrong"), w.deps)).status).toBe(401);
    expect(w.calls).toHaveLength(0);
  });

  it("refuses a page that was changed after it was read, or read for another report", async () => {
    const w = world();
    const changed = await handleOffer(post(ask({ pages: [{ ...pages[0], text: `${pages[0].text}\nTeam folders` }, pages[1]] })), w.deps);
    expect(changed.status).toBe(400);
    expect(await changed.json()).toMatchObject({ kind: "invalid", message: PAGE_CHANGED });
    expect((await handleOffer(post(ask({ reportId: "report-0002" })), w.deps)).status).toBe(400);
    expect((await handleOffer(post(ask({ pages: signedFor(REPORT, "another-key") })), w.deps)).status).toBe(400);
    expect(w.calls).toHaveLength(0);
  });

  it("refuses a request it cannot read, too many pages, and a server with no key", async () => {
    const w = world();
    expect((await handleOffer(post({ competitor: "Acme" }), w.deps)).status).toBe(400);
    expect((await handleOffer(post(ask({ pages: [...pages, ...pages] })), w.deps)).status).toBe(400);
    expect((await handleOffer(post(ask()), { ...w.deps, groqKey: undefined })).status).toBe(503);
  });

  it("is turned away when a visitor asks too often", async () => {
    const w = world();
    const deps = { ...w.deps, offerLimiter: createRateLimiter({ limit: 1, windowMs: 60_000 }) };
    const same = { "x-forwarded-for": "203.0.113.9" };
    expect((await handleOffer(post(ask(), CODE, same), deps)).status).toBe(200);
    expect((await handleOffer(post(ask(), CODE, same), deps)).status).toBe(429);
  });

  it("sends nothing to the AI when the report's cap would be passed, and passes on how long Groq asked to wait", async () => {
    const w = world();
    const capped = await handleOffer(post(ask({ usedTokens: TOKEN_CAP.full - 500 })), w.deps);
    expect(capped.status).toBe(429);
    expect(await capped.json()).toMatchObject({ ok: false, kind: "cap", tokens: 0 });
    expect(w.calls).toHaveLength(0);
    const busy = world({ groq: () => jsonResponse({ error: { message: "Rate limit reached" } }, 429, { "retry-after": "45" }) });
    const waiting = await handleOffer(post(ask()), busy.deps);
    expect(waiting.status).toBe(429);
    expect(await waiting.json()).toMatchObject({ ok: false, kind: "capacity", retryAfterMs: 45_000 });
  });
});
