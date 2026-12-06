import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCESS_HEADER } from "@/lib/access/header";
import { GROQ_URL } from "@/lib/ai/groq";
import { numberPages } from "@/lib/facts/lines";
import { signPage, signingKey, PAGE_CHANGED } from "@/lib/facts/sign";
import type { PageRecord } from "@/lib/facts/types";
import { COPY_INTERVAL_MONTHS, COPY_YEARS, NO_ARCHIVE_NOTE, NO_PAGE_NOTE, originalOf, ROBOTS_NOTE } from "@/lib/history/copies";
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
const body = (over: object = {}) => ({ reportId: REPORT, competitor: "Acme", domain: HOST, pages: [live("home", "Meeting notes for sales teams"), live("pricing", "Plans\nPro\n$12 per user per month")], usedTokens: 0, ...over });

describe("the history route", () => {
  it("reads the quarterly copies of the home page and pricing page, compares them with the live page, and answers with the outcome", async () => {
    // Pro: $10, $10, $12, $12 (the live page): the change is counted, because $12 is in two copies in a row and $10 was steady before it.
    const n = numberPages([...PRICING_COPIES.map((c) => ({ kind: "pricing" as const, url: c.snapshotUrl, capturedAt: c.capturedAt, text: c.text, fromArchive: true, lang: "en" })), { kind: "pricing", url: `https://${HOST}/pricing`, capturedAt: "2026-12-06T10:00:00.000Z", text: "Plans\nPro\n$12 per user per month", fromArchive: false, lang: "en" }]);
    const line = (i: number, needle: string) => n[i].first + n[i].lines.findIndex((l) => l.includes(needle));
    const answer = { changes: [{ kind: "price", plan: "Pro", text: "Pro went from $10 to $12 per user per month.", before_text: "Pro costs $10 per user per month", after_text: "Pro costs $12 per user per month", before_first: line(1, "Pro"), before_last: line(1, "$10"), after_first: line(2, "Pro"), after_last: line(2, "$12") }] };
    const w = world({ answer });
    const response = await handleHistory(post(body()), w.deps);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const result = await response.json();
    expect(result).toMatchObject({ ok: true, mode: "full", tokens: 1_050 });
    expect(result.outcome).toMatchObject({ competitor: "Acme", domain: HOST, result: "changes", counts: { aiChanges: 1, refusedByCode: 0, held: 0, kept: 1 } });
    expect(result.outcome.changes[0]).toMatchObject({ kind: "price", plan: "Pro", page: "pricing", before: { quote: "Pro $10 per user per month", fromArchive: true }, after: { quote: "Pro $12 per user per month", fromArchive: true } });
    expect(result.outcome.copies.map((c: { page: string; capturedAt: string }) => `${c.page} ${c.capturedAt.slice(0, 10)}`)).toEqual(["pricing 2026-03-10", "pricing 2026-06-10", "pricing 2026-09-10", "pricing 2026-12-06"]);
    expect(result.sources).toHaveLength(3);
    expect(result.usage["openai/gpt-oss-120b"].calls).toBe(1);
    // Both pages were asked about, the pricing page first, one copy for each quarter over two years, at the addresses the pages step read.
    expect(w.asked.map((a) => a.address)).toEqual([`https://${HOST}/pricing`, `https://${HOST}/`]);
    expect(w.asked[0].options).toMatchObject({ intervalMonths: COPY_INTERVAL_MONTHS, years: COPY_YEARS });
    expect(COPY_INTERVAL_MONTHS).toBe(3);
    expect(COPY_YEARS).toBe(2);
    // The home page had no copy: that is said, and does not stop the pricing page.
    expect(result.outcome.notes).toContain("home page: the web archive has no copy of it in the last two years.");
  });

  it("says the pages did not change when the copies are the same, and uses no AI", async () => {
    const same = [archived("2026-03-10", "Plans\nPro\n$12 per user per month"), archived("2026-06-10", "Plans\nPro\n$12 per user per month")];
    const w = world({ history: (address) => ({ ok: true, pages: address.endsWith("/pricing") ? same : [], failed: [] }) });
    const result = await (await handleHistory(post(body()), w.deps)).json();
    expect(result.outcome).toMatchObject({ result: "unchanged", summary: "The pages did not change between 10 March 2026 and 6 December 2026." });
    expect(w.calls).toHaveLength(0);
    expect(result.tokens).toBe(0);
  });

  it("does not read the archive for a page whose robots.txt asks us not to read it", async () => {
    const w = world({ allowed: (address) => !address.endsWith("/pricing") });
    const result = await (await handleHistory(post(body()), w.deps)).json();
    expect(w.checked).toEqual([`https://${HOST}/pricing`, `https://${HOST}/`]);
    expect(w.asked.map((a) => a.address)).toEqual([`https://${HOST}/`]);
    expect(result.outcome.notes).toContain(ROBOTS_NOTE("pricing page"));
    expect(result.outcome.result).toBe("unreadable");
    expect(result.outcome.summary).toContain("its robots.txt asks us not to read it");
  });

  it("reads the archive for the address a page was read at, when the page itself came from the archive", async () => {
    const fromArchive = sign({ kind: "pricing", url: `https://web.archive.org/web/20260901000000/https://${HOST}/plans`, capturedAt: "2026-09-01T00:00:00Z", text: "Plans\nPro\n$12", fromArchive: true, lang: "en" });
    const w = world();
    const result = await (await handleHistory(post(body({ pages: [fromArchive] })), w.deps)).json();
    expect(w.asked.map((a) => a.address)).toEqual([`https://${HOST}/plans`]);
    // The page that came from the archive is not added as a "live" copy; the home page was not read at all.
    expect(result.outcome.copies.every((c: { fromArchive: boolean }) => c.fromArchive)).toBe(true);
    expect(result.outcome.notes).toContain(NO_PAGE_NOTE("home page"));
    expect(originalOf(fromArchive.url)).toBe(`https://${HOST}/plans`);
    expect(originalOf(`https://${HOST}/plans`)).toBeNull();
  });

  it("says why when the archive cannot be used at all", async () => {
    const none = world();
    const result = await (await handleHistory(post(body()), { ...none.deps, wayback: null })).json();
    expect(result.outcome).toMatchObject({ result: "unreadable", summary: `No history could be read. ${NO_ARCHIVE_NOTE}` });
    const down = world({ history: () => ({ ok: false, reason: "busy" }) });
    const answer = await (await handleHistory(post(body()), down.deps)).json();
    expect(answer.outcome.result).toBe("unreadable");
    expect(answer.outcome.notes).toContain("pricing page: the web archive did not answer, so its history could not be read.");
  });

  it("answers with what it has when the archive is slow", async () => {
    const w = world({ history: () => new Promise(() => undefined) });
    const result = await (await handleHistory(post(body()), { ...w.deps, historyReadBudgetMs: 20 })).json();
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
    const response = await handleHistory(post(body()), w.deps);
    const answer = await response.json();
    expect(response.status).toBe(429);
    expect(answer).toMatchObject({ ok: false, kind: "capacity", retryAfterMs: 45_000 });
  });

  it("has a route file that says the same number of seconds as the constant", () => {
    expect(new RegExp(`export const maxDuration = ${HISTORY_ROUTE_SECONDS};`).test(readFileSync("src/app/api/run/history/route.ts", "utf8"))).toBe(true);
  });
});
