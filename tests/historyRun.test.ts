import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCESS_HEADER } from "@/lib/access/header";
import { GROQ_URL } from "@/lib/ai/groq";
import { numberPages } from "@/lib/facts/lines";
import { signPage, signingKey, PAGE_CHANGED } from "@/lib/facts/sign";
import type { PageRecord } from "@/lib/facts/types";
import { COPY_INTERVAL_MONTHS, COPY_YEARS, NO_ARCHIVE_NOTE, NO_PAGE_NOTE, originalOf, ROBOTS_NOTE } from "@/lib/history/copies";
import { finishHistory, PLAN_CHANGED, type HistoryPlan, type PairResult } from "@/lib/history/find";
import { handleHistory, HISTORY_ROUTE_SECONDS, HISTORY_TOO_SLOW_NOTE } from "@/lib/history/serve";
import type { ServeDeps } from "@/lib/intake/serve";
import { createRateLimiter } from "@/lib/intake/rateLimit";
import { fakeClock, fakeFetch, jsonResponse } from "./helpers/fakeNet";

// RR-03, part D1 and the route of part D: archived copies of a competitor's pages and what changed, on an invented archive and an invented AI.

const CODE = "invented-access-code-for-tests-0000";
const GROQ_KEY = "invented-groq-key";
const REPORT = "report-0001";
const HOST = "acme.example.com";

const sign = (page: Omit<PageRecord, "signature">, reportId = REPORT, key = GROQ_KEY): PageRecord => ({ ...page, signature: signPage(signingKey(key), { reportId, url: page.url, text: page.text, capturedAt: page.capturedAt }) });
const live = (kind: "home" | "pricing", text: string) => sign({ kind, url: `https://${HOST}${kind === "home" ? "/" : "/pricing"}`, capturedAt: "2026-12-06T10:00:00.000Z", text, fromArchive: false, lang: "en" });

const archived = (date: string, text: string, path = "pricing") => ({
  text,
  lang: "en",
  capturedAt: `${date}T10:00:00Z`,
  timestamp: `${date.replace(/-/g, "")}100000`,
  original: `https://${HOST}/${path}`,
  snapshotUrl: `https://web.archive.org/web/${date.replace(/-/g, "")}100000/https://${HOST}/${path}`,
});

const PRICING_COPIES = [
  archived("2026-03-10", "Plans\nPro\n$10 per user per month"),
  archived("2026-06-10", "Plans\nPro\n$10 per user per month"),
  archived("2026-09-10", "Plans\nPro\n$12 per user per month"),
];

function world(over: { history?: (address: string) => unknown; allowed?: (address: string) => boolean; groq?: () => Response; answer?: unknown } = {}) {
  const time = fakeClock();
  const asked: { address: string; options: unknown }[] = [];
  const checked: string[] = [];
  const net = fakeFetch((url) => {
    if (url !== GROQ_URL) return undefined;
    return over.groq?.() ?? jsonResponse({ choices: [{ message: { content: JSON.stringify(over.answer ?? { changes: [] }) }, finish_reason: "stop" }], usage: { prompt_tokens: 900, completion_tokens: 150 } });
  }, time.clock.now);
  const wayback = {
    latest: async () => ({ ok: false as const, reason: "not_found" as const }),
    history: async (address: string, options: unknown) => {
      asked.push({ address, options });
      return over.history ? over.history(address) : { ok: true as const, pages: address.endsWith("/pricing") ? PRICING_COPIES : [], failed: [] };
    },
  };
  const web = {
    allowed: async (address: string) => (checked.push(address), over.allowed ? over.allowed(address) : true),
  };
  const deps = { accessCode: CODE, groqKey: GROQ_KEY, tavilyKey: undefined, web, wayback, clock: time.clock, fetcher: net.fetcher } as unknown as ServeDeps;
  return { deps, asked, checked, calls: net.calls };
}

const post = (body: unknown, code: string | null = CODE) => new Request("http://localhost/api/run/history", { method: "POST", headers: { "Content-Type": "application/json", ...(code ? { [ACCESS_HEADER]: code } : {}) }, body: JSON.stringify(body) });
/**
 * What the browser does for one competitor (RR-05, answer 7): the first request, which plans and uses no AI; one request for each pair that is worth asking
 * about; and the outcome put together from the answers.
 */
async function flow(w: ReturnType<typeof world>, requestBody: object) {
  const first = await (await handleHistory(post(requestBody), w.deps)).json();
  if (!first.ok) return first;
  const results: PairResult[] = [];
  let tokens: number = first.tokens;
  let usage: Record<string, { calls: number }> = {};
  for (const ask of (first.plan as HistoryPlan).asks) {
    const answer = await (await handleHistory(post({ ...requestBody, ask: ask.key, asOf: first.plan.asOf }), w.deps)).json();
    results.push(answer.result);
    tokens += answer.tokens;
    usage = answer.usage;
  }
  return { ...first, tokens, usage, results, outcome: finishHistory(first.plan, results) };
}

const body = (over: object = {}) => ({ reportId: REPORT, competitor: "Acme", domain: HOST, pages: [live("home", "Meeting notes for sales teams"), live("pricing", "Plans\nPro\n$12 per user per month")], usedTokens: 0, ...over });

describe("the history route", () => {
  it("reads the quarterly copies of the home page and pricing page, compares them with the live page, and answers with the outcome", async () => {
    // Pro: $10, $10, $12, $12 (the live page): the change is counted, because $12 is in two copies in a row and $10 was steady before it.
    const n = numberPages([...PRICING_COPIES.map((c) => ({ kind: "pricing" as const, url: c.snapshotUrl, capturedAt: c.capturedAt, text: c.text, fromArchive: true, lang: "en" })), { kind: "pricing", url: `https://${HOST}/pricing`, capturedAt: "2026-12-06T10:00:00.000Z", text: "Plans\nPro\n$12 per user per month", fromArchive: false, lang: "en" }]);
    const line = (i: number, needle: string) => n[i].first + n[i].lines.findIndex((l) => l.includes(needle));
    const answer = { changes: [{ kind: "price", plan: "Pro", text: "Pro went from $10 to $12 per user per month.", before_text: "Pro costs $10 per user per month", after_text: "Pro costs $12 per user per month", before_first: line(1, "Pro"), before_last: line(1, "$10"), after_first: line(2, "Pro"), after_last: line(2, "$12") }] };
    const w = world({ answer });
    const result = await flow(w, body());
    expect(result).toMatchObject({ ok: true, mode: "full", tokens: 1_050 });
    expect(result.outcome).toMatchObject({ competitor: "Acme", domain: HOST, result: "changes", counts: { aiChanges: 1, refusedByCode: 0, held: 0, kept: 1 } });
    expect(result.outcome.changes[0]).toMatchObject({ kind: "price", plan: "Pro", page: "pricing", before: { quote: "Pro $10 per user per month", fromArchive: true }, after: { quote: "Pro $12 per user per month", fromArchive: true } });
    expect(result.outcome.copies.map((c: { page: string; capturedAt: string }) => `${c.page} ${c.capturedAt.slice(0, 10)}`)).toEqual(["pricing 2026-03-10", "pricing 2026-06-10", "pricing 2026-09-10", "pricing 2026-12-06"]);
    expect(result.sources).toHaveLength(3);
    // Only the pair with a changed line is asked about, in its own request: one call.
    expect(result.plan.asks.map((a: { what: string }) => a.what)).toEqual(["the pricing page copies of 2026-06-10 and 2026-09-10"]);
    expect(result.results).toHaveLength(1);
    expect(w.calls).toHaveLength(1);
    expect(result.usage["openai/gpt-oss-120b"].calls).toBe(1);
    // Both pages were asked about, the pricing page first, one copy for each quarter over two years, at the addresses the pages step read.
    // (The request for the pair reads them again, from the server's own cache in a real server: so the same two addresses come twice.)
    expect(w.asked.map((a) => a.address)).toEqual([`https://${HOST}/pricing`, `https://${HOST}/`, `https://${HOST}/pricing`, `https://${HOST}/`]);
    expect(w.asked[0].options).toMatchObject({ intervalMonths: COPY_INTERVAL_MONTHS, years: COPY_YEARS });
    expect(COPY_INTERVAL_MONTHS).toBe(3);
    expect(COPY_YEARS).toBe(2);
    // The home page had no copy: that is said, and does not stop the pricing page.
    expect(result.outcome.notes).toContain("home page: the web archive has no copy of it in the last two years.");
  });

  it("reads one page and two archived copies a year apart for a free brief, and one copy for each quarter for a full report (RR-14, part E6)", async () => {
    const copies = [archived("2025-09-10", "Plans\nPro\n$10 per user per month"), archived("2026-09-10", "Plans\nPro\n$12 per user per month")];
    const brief = world({ history: () => ({ ok: true, pages: copies, failed: [] }) });
    const first = await (await handleHistory(post(body(), null), brief.deps)).json();
    expect(first).toMatchObject({ ok: true, mode: "brief" });
    // The pricing page only, and the two copies: today's page is not a third.
    expect(brief.asked.map((a) => a.address)).toEqual([`https://${HOST}/pricing`]);
    expect(brief.asked[0].options).toMatchObject({ yearPair: true, years: COPY_YEARS });
    expect((first.plan as HistoryPlan).asks.map((a) => a.what)).toEqual(["the pricing page copies of 2025-09-10 and 2026-09-10"]);
    const full = world();
    await handleHistory(post(body()), full.deps);
    for (const asked of full.asked) {
      expect(asked.options).toMatchObject({ intervalMonths: COPY_INTERVAL_MONTHS, years: COPY_YEARS });
      expect(asked.options).not.toHaveProperty("yearPair");
    }
  });

  it("reads the home page for a free brief only when the pricing page has no copy, and compares one copy with today's page", async () => {
    const home = [archived("2026-03-10", "Plans\nPro\n$10 per user per month")];
    const w = world({ history: (address) => ({ ok: true, pages: address.endsWith("/pricing") ? [] : home, failed: [] }) });
    const result = await (await handleHistory(post(body(), null), w.deps)).json();
    expect(w.asked.map((a) => a.address)).toEqual([`https://${HOST}/pricing`, `https://${HOST}/`]);
    expect((result.plan as HistoryPlan).asks.map((a) => a.what)).toEqual(["the home page copies of 2026-03-10 and 2026-12-06"]);
  });

  it("answers the first request with a plan and uses no AI: which pairs of copies are worth asking about, and the day the copies were read", async () => {
    const w = world();
    const response = await handleHistory(post(body()), w.deps);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const result = await response.json();
    expect(result).toMatchObject({ ok: true, mode: "full", tokens: 0 });
    expect(w.calls).toHaveLength(0);
    const plan = result.plan as HistoryPlan;
    expect(plan.asks.map((a) => a.what)).toEqual(["the pricing page copies of 2026-06-10 and 2026-09-10"]);
    expect(plan.final).toBeNull();
    expect(plan.counts).toMatchObject({ pairs: 3, pairsChanged: 1, pairsAsked: 0 });
    expect(Number.isNaN(Date.parse(plan.asOf))).toBe(false);
  });

  it("asks the AI about one pair in each request, and a wait Groq asks for repeats only that pair (RR-05, answer 7)", async () => {
    // Four archived copies of the pricing page, and the page today, whose prices all differ: four pairs are asked about (the most), one request for each.
    const copies = [10, 11, 12, 13].map((price, i) => archived(`2026-0${i + 1}-10`, `Plans\nPro\n$${price} per user per month`));
    let busy = true;
    const w = world({
      history: (address) => ({ ok: true, pages: address.endsWith("/pricing") ? copies : [], failed: [] }),
      groq: () => jsonResponse({ choices: [{ message: { content: JSON.stringify({ changes: [] }) }, finish_reason: "stop" }], usage: { prompt_tokens: 900, completion_tokens: 150 } }),
    });
    const plan = (await (await handleHistory(post(body()), w.deps)).json()).plan as HistoryPlan;
    expect(plan.asks.map((a) => a.what)).toEqual(["the pricing page copies of 2026-01-10 and 2026-02-10", "the pricing page copies of 2026-02-10 and 2026-03-10", "the pricing page copies of 2026-03-10 and 2026-04-10", "the pricing page copies of 2026-04-10 and 2026-12-06"]);
    // Pair 1 is answered; pair 2 meets a wait (Groq says 45 seconds), then is asked again and answered; pair 3 follows.
    const ask = (i: number) => handleHistory(post(body({ ask: plan.asks[i].key, asOf: plan.asOf })), w.deps);
    const calls = () => w.calls.filter((c) => c.url === GROQ_URL).length;
    expect((await ask(0)).status).toBe(200);
    expect(calls()).toBe(1);
    const waited = await handleHistory(post(body({ ask: plan.asks[1].key, asOf: plan.asOf })), { ...w.deps, fetcher: ((input: RequestInfo | URL, init?: RequestInit) => (busy ? Promise.resolve(jsonResponse({ error: { message: "Rate limit reached" } }, 429, { "retry-after": "45" })) : w.deps.fetcher!(input, init))) as typeof fetch });
    expect(waited.status).toBe(429);
    expect(await waited.json()).toMatchObject({ kind: "capacity", retryAfterMs: 45_000 });
    busy = false;
    // The next request is for pair 2 only: pair 1 is not asked again.
    const before = calls();
    expect((await ask(1)).status).toBe(200);
    expect(calls() - before).toBe(1);
    expect((await ask(2)).status).toBe(200);
    expect(calls()).toBe(3);
    const labels = w.calls.filter((c) => c.url === GROQ_URL).map((c) => JSON.parse(String(c.init?.body)).messages[1].content as string);
    expect(labels).toHaveLength(3);
    expect(labels[0]).toContain("taken 2026-01-10 (older) and 2026-02-10 (newer)");
    expect(labels[1]).toContain("taken 2026-02-10 (older) and 2026-03-10 (newer)");
    expect(labels[2]).toContain("taken 2026-03-10 (older) and 2026-04-10 (newer)");
  });

  it("reads the archive for the day of the plan, and refuses a day that is not near today or a pair that the copies do not hold", async () => {
    const w = world();
    const plan = (await (await handleHistory(post(body()), w.deps)).json()).plan as HistoryPlan;
    const asOf = new Date(Date.parse(plan.asOf) - 60 * 60_000).toISOString();
    w.asked.length = 0;
    const result = await (await handleHistory(post(body({ ask: plan.asks[0].key, asOf })), w.deps)).json();
    expect(result).toMatchObject({ ok: true, stale: false });
    expect((w.asked[0].options as { now: Date }).now.toISOString()).toBe(asOf);
    // A pair that is not among the copies read now: the browser is told to plan again.
    const stale = await (await handleHistory(post(body({ ask: "pricing|2020-01-01T00:00:00Z|2020-04-01T00:00:00Z", asOf: plan.asOf })), w.deps)).json();
    expect(stale).toMatchObject({ ok: true, stale: true, result: null, message: PLAN_CHANGED });
    for (const bad of ["not a date", "2020-01-01T00:00:00Z", ""]) expect((await handleHistory(post(body({ ask: plan.asks[0].key, asOf: bad })), w.deps)).status).toBe(400);
    expect((await handleHistory(post(body({ ask: plan.asks[0].key })), w.deps)).status).toBe(400);
  });

  it("says the pages did not change when the copies are the same, and uses no AI", async () => {
    const same = [archived("2026-03-10", "Plans\nPro\n$12 per user per month"), archived("2026-06-10", "Plans\nPro\n$12 per user per month")];
    const w = world({ history: (address) => ({ ok: true, pages: address.endsWith("/pricing") ? same : [], failed: [] }) });
    const result = await flow(w, body());
    expect(result.outcome).toMatchObject({ result: "unchanged", summary: "The pages did not change between 10 March 2026 and 6 December 2026." });
    expect(w.calls).toHaveLength(0);
    expect(result.tokens).toBe(0);
  });

  it("does not read the archive for a page whose robots.txt asks us not to read it", async () => {
    const w = world({ allowed: (address) => !address.endsWith("/pricing") });
    const result = await flow(w, body());
    expect(w.checked).toEqual([`https://${HOST}/pricing`, `https://${HOST}/`]);
    expect(w.asked.map((a) => a.address)).toEqual([`https://${HOST}/`]);
    expect(result.outcome.notes).toContain(ROBOTS_NOTE("pricing page"));
    expect(result.outcome.result).toBe("unreadable");
    expect(result.outcome.summary).toContain("its robots.txt asks us not to read it");
  });

  it("reads the archive for the address a page was read at, when the page itself came from the archive", async () => {
    const fromArchive = sign({ kind: "pricing", url: `https://web.archive.org/web/20260901000000/https://${HOST}/plans`, capturedAt: "2026-09-01T00:00:00Z", text: "Plans\nPro\n$12", fromArchive: true, lang: "en" });
    const w = world();
    const result = await flow(w, body({ pages: [fromArchive] }));
    expect(w.asked.map((a) => a.address)).toEqual([`https://${HOST}/plans`]);
    // The page that came from the archive is not added as a "live" copy; the home page was not read at all.
    expect(result.outcome.copies.every((c: { fromArchive: boolean }) => c.fromArchive)).toBe(true);
    expect(result.outcome.notes).toContain(NO_PAGE_NOTE("home page"));
    expect(originalOf(fromArchive.url)).toBe(`https://${HOST}/plans`);
    expect(originalOf(`https://${HOST}/plans`)).toBeNull();
  });

  it("says why when the archive cannot be used at all", async () => {
    const none = world();
    const result = await flow({ ...none, deps: { ...none.deps, wayback: null } }, body());
    expect(result.outcome).toMatchObject({ result: "unreadable", summary: `No history could be read. ${NO_ARCHIVE_NOTE}` });
    const down = world({ history: () => ({ ok: false, reason: "busy" }) });
    const answer = await flow(down, body());
    expect(answer.outcome.result).toBe("unreadable");
    expect(answer.outcome.notes).toContain("pricing page: the web archive did not answer, so its history could not be read.");
  });

  it("answers with what it has when the archive is slow", async () => {
    const w = world({ history: () => new Promise(() => undefined) });
    const result = await flow({ ...w, deps: { ...w.deps, historyReadBudgetMs: 20 } }, body());
    expect(result.outcome.result).toBe("unreadable");
    expect(result.outcome.notes).toContain(HISTORY_TOO_SLOW_NOTE);
  });

  it("refuses page text that was changed after it was read, or signed for another report, before the archive or the AI is asked", async () => {
    const w = world();
    const changed = [live("home", "Meeting notes for sales teams"), { ...live("pricing", "Plans\nPro\n$12 per user per month"), text: "Plans\nPro\n$1 per user per month" }];
    const one = await handleHistory(post(body({ pages: changed })), w.deps);
    expect(one.status).toBe(400);
    expect(await one.json()).toMatchObject({ ok: false, kind: "invalid", message: PAGE_CHANGED });
    const other = await handleHistory(post(body({ pages: [sign({ ...live("home", "x"), signature: undefined } as never, "report-0002")] })), w.deps);
    expect((await other.json()).message).toBe(PAGE_CHANGED);
    expect(w.asked).toHaveLength(0);
    expect(w.checked).toHaveLength(0);
    expect(w.calls).toHaveLength(0);
  });

  it("refuses a wrong code, a request it cannot read, a server with no key, and a visitor who asks too often", async () => {
    const w = world();
    expect((await handleHistory(post(body(), "wrong"), w.deps)).status).toBe(401);
    expect((await handleHistory(post({ nonsense: true }), w.deps)).status).toBe(400);
    expect((await handleHistory(post(body({ reportId: "" })), w.deps)).status).toBe(400);
    expect((await handleHistory(post(body({ domain: "not a domain" })), w.deps)).status).toBe(400);
    expect((await handleHistory(post(body()), { ...w.deps, groqKey: undefined })).status).toBe(503);
    expect((await (await handleHistory(post(body(), null), w.deps)).json()).mode).toBe("brief");
    const historyLimiter = createRateLimiter({ limit: 1, windowMs: 60_000 });
    expect((await handleHistory(post(body()), { ...w.deps, historyLimiter })).status).toBe(200);
    expect((await handleHistory(post(body()), { ...w.deps, historyLimiter })).status).toBe(429);
  });

  it("passes on how long Groq asked to wait, so that the browser can wait and ask again", async () => {
    const w = world({ answer: { changes: [] }, groq: () => jsonResponse({ error: { message: "Rate limit reached" } }, 429, { "retry-after": "45" }) });
    const plan = await (await handleHistory(post(body()), w.deps)).json();
    const response = await handleHistory(post(body({ ask: plan.plan.asks[0].key, asOf: plan.plan.asOf })), w.deps);
    const answer = await response.json();
    expect(response.status).toBe(429);
    expect(answer).toMatchObject({ ok: false, kind: "capacity", retryAfterMs: 45_000 });
  });

  it("has a route file that says the same number of seconds as the constant", () => {
    expect(new RegExp(`export const maxDuration = ${HISTORY_ROUTE_SECONDS};`).test(readFileSync("src/app/api/run/history/route.ts", "utf8"))).toBe(true);
  });
});
