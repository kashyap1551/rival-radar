import { describe, expect, it } from "vitest";
import { emptyOutcome } from "@/lib/facts/find";
import { emptyOffer } from "@/lib/offer/find";
import { emptySelling } from "@/lib/selling/find";
import type { FactsOutcome, PageRecord } from "@/lib/facts/types";
import type { Confirmed } from "@/lib/intake/types";
import type { Api } from "@/lib/run/api";
import { createExecutors, factsSummary, historySummary, MAX_WAIT_MS, MAX_WAITS, PAGES_AT_ONCE, CODE_MISSING } from "@/lib/run/executors";
import { PLAN_CHANGED, type HistoryPlan, type PairResult } from "@/lib/history/find";
import type { HistoryOutcome } from "@/lib/history/types";
import { finalPlan } from "./helpers/historyPlan";
import { createRunner, newRun, StepError, type Executors, type StepTools } from "@/lib/run/runner";
import { createMemoryStore } from "@/lib/run/store";
import { tokensOf, type RunRecord } from "@/lib/run/types";

// RR-02, part C: the steps "Read their pages" and "Find the facts" in the browser, with an invented api, a memory store and a fake clock.

const confirmed = (n: number): Confirmed => ({ company: `Company ${n}`, product: `Product ${n}`, domain: `p${n}.example.com`, productPage: `https://p${n}.example.com/product`, reason: "Competes." });

const page = (n: number, kind: PageRecord["kind"] = "home"): PageRecord => ({ kind, url: `https://p${n}.example.com/${kind === "home" ? "" : kind}`, capturedAt: "2026-12-06T10:00:00.000Z", fromArchive: false, lang: "en", text: `Product ${n} line one\nProduct ${n} line two` });

const outcome = (n: number, claims = 1, over: Partial<FactsOutcome> = {}): FactsOutcome => ({
  ...emptyOutcome(`Product ${n}`, `p${n}.example.com`),
  notes: [],
  claims: Array.from({ length: claims }, () => ({ field: "audience", text: "A claim.", plan: undefined, quote: "Product line one", sourceUrl: page(n).url, capturedAt: page(n).capturedAt, page: "home", fromArchive: false, lines: [1, 1], kind: "fact" as const })),
  counts: { aiClaims: claims, refusedByCode: 0, movedToNotFound: 0, support: { yes: claims, partly: 0, no: 0, unanswered: 0 }, kept: claims },
  ...over,
});

const unused = async (): Promise<never> => {
  throw new Error("unused");
};
/** A competitor whose pages did not change: what the history step says unless a test says otherwise. */
const historyOutcome = (n: number, over: Partial<HistoryOutcome> = {}): HistoryOutcome => ({
  competitor: `Product ${n}`,
  domain: `p${n}.example.com`,
  result: "unchanged",
  summary: "The pages did not change between 10 March 2026 and 6 December 2026.",
  changes: [],
  held: [],
  dropped: [],
  copies: [],
  counts: { aiChanges: 0, refusedByCode: 0, held: 0, kept: 0, pairs: 2, pairsChanged: 0, pairsAsked: 0 },
  notes: [],
  ...over,
});
const apiWith = (over: Partial<Api>): Api => ({
  propose: unused,
  check: unused,
  pages: unused,
  facts: unused,
  reviews: unused,
  tags: unused,
  offer: unused,
  selling: unused,
  history: async (body) => ({ ok: true, mode: "full", plan: finalPlan(historyOutcome(Number(/p(\d)/.exec(body.domain)![1]))), sources: [], tokens: 0 }),
  historyPair: async () => {
    throw new Error("unused");
  },
  confirm: unused,
  verdict: unused,
  lessons: unused,
  ...over,
});

/** A report that has been confirmed with `n` competitors, and has run up to "Read their pages". */
function confirmedRun(n: number, mode: "full" | "brief" = "full"): RunRecord {
  const run = newRun({ id: "r", idea: "x".repeat(30), countries: ["US"], mode, now: 0 });
  const steps = { ...run.steps, propose: { ...run.steps.propose, status: "done" as const, tokens: 900 }, confirm: { ...run.steps.confirm, status: "done" as const } };
  return { ...run, steps, confirmed: Array.from({ length: n }, (_, i) => confirmed(i + 1)) };
}

/** The runner on a memory store, with `executors`, and every saved version kept. */
function runnerFor(executors: Executors) {
  const store = createMemoryStore();
  const saved: RunRecord[] = [];
  let time = 1_000_000;
  const runner = createRunner({ store, executors, now: () => (time += 1000), onChange: (run) => void saved.push(run) });
  return { runner, store, saved };
}

describe("a step that saves its work as it goes", () => {
  it("keeps what it committed, the tokens it used and the sources it read, even when it then fails", async () => {
    const { runner, store } = runnerFor({
      async pages(run, tools) {
        await tools.commit({ evidence: { pages: { "p1.example.com": { domain: "p1.example.com", pages: [page(1)], notes: [] } } }, tokens: 40, sources: [{ url: page(1).url, what: "home page" }], message: "Read 1 of 2." });
        throw new StepError("The second one failed.", { refused: false, tokens: 5 });
      },
    });
    const ended = await runner.advance(confirmedRun(2));
    expect(ended.steps.pages).toMatchObject({ status: "failed", message: "The second one failed.", tokens: 45, sources: [{ url: page(1).url, what: "home page" }] });
    expect(ended.evidence?.pages["p1.example.com"].pages).toHaveLength(1);
    expect(await store.get("r")).toEqual(ended);
  });

  it("does not list a source twice, and shows the line it was given while it runs", async () => {
    const { runner, saved } = runnerFor({
      async pages(run, tools) {
        await tools.commit({ sources: [{ url: "https://a.example.com/", what: "home page" }], message: "Working." });
        await tools.commit({ sources: [{ url: "https://a.example.com/", what: "home page" }, { url: "https://b.example.com/", what: "home page" }] });
        return {};
      },
    });
    const ended = await runner.advance(confirmedRun(1));
    expect(ended.steps.pages.sources.map((s) => s.url)).toEqual(["https://a.example.com/", "https://b.example.com/"]);
    expect(saved.some((run) => run.steps.pages.status === "running" && run.steps.pages.message === "Working.")).toBe(true);
    // A second commit without a line leaves the first one in place while the step runs.
    const afterSecond = saved.filter((run) => run.steps.pages.status === "running" && run.steps.pages.sources.length === 2);
    expect(afterSecond.map((run) => run.steps.pages.message)).toEqual(["Working."]);
  });

  it("adds what each competitor found to what is there, and lets the step read the report as it is now", async () => {
    let seen: RunRecord | null = null;
    const { runner } = runnerFor({
      async pages(run, tools: StepTools) {
        await tools.commit({ evidence: { pages: { a: { domain: "a", pages: [], notes: [] } } } });
        await tools.commit({ evidence: { pages: { b: { domain: "b", pages: [], notes: [] } } } });
        seen = tools.current();
        return { patch: { evidence: { facts: { a: emptyOutcome("A", "a") } } } };
      },
    });
    const ended = await runner.advance(confirmedRun(1));
    expect(Object.keys(seen!.evidence!.pages)).toEqual(["a", "b"]);
    expect(Object.keys(ended.evidence!.pages)).toEqual(["a", "b"]);
    expect(Object.keys(ended.evidence!.facts)).toEqual(["a"]);
  });
});

describe("the step 'Read their pages'", () => {
  const answer = (n: number, mode: "full" | "brief" = "full") => ({ ok: true as const, mode, domain: `p${n}.example.com`, pages: [page(n), page(n, "pricing")], notes: n === 2 ? ["pricing page: not found."] : [], sources: [{ url: page(n).url, what: "home page" }, { url: page(n, "pricing").url, what: "pricing page" }] });

  it("reads every confirmed competitor, saves each as it is read, and says what was read and what was not", async () => {
    const asked: string[] = [];
    const { runner } = runnerFor(createExecutors(apiWith({ pages: async (body) => (asked.push(`${body.domain} ${body.productPage}`), answer(Number(/p(\d)/.exec(body.domain)![1]))) })));
    const ended = await runner.advance(confirmedRun(3));
    expect(asked.sort()).toEqual(["p1.example.com https://p1.example.com/product", "p2.example.com https://p2.example.com/product", "p3.example.com https://p3.example.com/product"]);
    expect(ended.steps.pages.status).toBe("done");
    expect(ended.steps.pages.message).toBe("Read 6 pages of 3 competitors. Product 2: pricing page: not found.");
    expect(ended.steps.pages.sources).toHaveLength(6);
    expect(Object.keys(ended.evidence!.pages).sort()).toEqual(["p1.example.com", "p2.example.com", "p3.example.com"]);
    expect(ended.evidence!.pages["p2.example.com"].notes).toEqual(["Product 2: pricing page: not found."]);
  });

  it("asks for the page meant for the report's first country (RR-03, answer 3)", async () => {
    const countries: unknown[] = [];
    const { runner } = runnerFor(createExecutors(apiWith({ pages: async (body) => (countries.push(body.country), answer(1)) })));
    await runner.advance({ ...confirmedRun(1), countries: ["GB", "US"] });
    expect(countries).toEqual(["GB"]);
  });

  it("reads at most 3 competitors at the same time", async () => {
    let running = 0;
    let most = 0;
    const executors = createExecutors(
      apiWith({
        pages: async (body) => {
          running++;
          most = Math.max(most, running);
          await new Promise((resolve) => setTimeout(resolve, 5));
          running--;
          return answer(Number(/p(\d)/.exec(body.domain)![1]));
        },
      }),
    );
    await runnerFor(executors).runner.advance(confirmedRun(7));
    expect(PAGES_AT_ONCE).toBe(3);
    expect(most).toBe(3);
  });

  it("goes on from the competitors already read when the step is tried again", async () => {
    let fail = true;
    const asked: string[] = [];
    const executors = createExecutors(
      apiWith({
        pages: async (body) => {
          asked.push(body.domain);
          if (body.domain === "p2.example.com" && fail) throw new StepError("The server could not be reached.", { refused: false, tokens: 0 });
          return answer(Number(/p(\d)/.exec(body.domain)![1]));
        },
      }),
    );
    const { runner } = runnerFor(executors);
    const stopped = await runner.advance(confirmedRun(2));
    expect(stopped.steps.pages).toMatchObject({ status: "failed", message: "The server could not be reached." });
    expect(Object.keys(stopped.evidence!.pages)).toEqual(["p1.example.com"]);
    fail = false;
    asked.length = 0;
    const again = await runner.retry(stopped, "pages");
    expect(asked).toEqual(["p2.example.com"]);
    expect(again.steps.pages.status).toBe("done");
  });

  it("refuses to turn a full report into a free brief when the code is missing, and when no competitor was confirmed", async () => {
    const { runner } = runnerFor(createExecutors(apiWith({ pages: async () => answer(1, "brief") })));
    expect((await runner.advance(confirmedRun(1))).steps.pages.message).toBe(CODE_MISSING);
    const none = await runnerFor(createExecutors(apiWith({}))).runner.advance({ ...confirmedRun(1), confirmed: [] });
    expect(none.steps.pages).toMatchObject({ status: "failed", message: "No competitors were confirmed, so there is nothing to read." });
  });
});

describe("the step 'Find the facts'", () => {
  const withPages = (run: RunRecord, ...ns: number[]): RunRecord => ({
    ...run,
    evidence: { facts: {}, pages: Object.fromEntries(ns.map((n) => [`p${n}.example.com`, { domain: `p${n}.example.com`, pages: [page(n), page(n, "pricing")], notes: [] }])) },
  });

  it("finds the facts of each competitor in turn, counting the report's tokens so far, and saves each outcome", async () => {
    const used: number[] = [];
    const executors = createExecutors(apiWith({ facts: async (body) => (used.push(body.usedTokens), { ok: true, mode: "full", outcome: outcome(Number(/p(\d)/.exec(body.domain)![1]), 2), tokens: 3_000 }) }));
    const { runner } = runnerFor(executors);
    const ended = await runner.advance(withPages(confirmedRun(2), 1, 2));
    // The report had used 900 tokens before; each request counts what the earlier ones used.
    expect(used).toEqual([900, 3_900]);
    expect(ended.steps.facts).toMatchObject({ status: "done", tokens: 6_000 });
    expect(Object.keys(ended.evidence!.facts)).toEqual(["p1.example.com", "p2.example.com"]);
    expect(ended.steps.facts.message).toBe("Found 4 facts for 2 competitors. Set aside: 0 refused by the checks, 0 dropped after the support check. Not found on the pages: 0.");
    expect(tokensOf(ended)).toBe(6_900);
  });

  it("asks no AI about a competitor whose pages could not be read, and says so", async () => {
    let asked = 0;
    const executors = createExecutors(apiWith({ facts: async () => (asked++, { ok: true, mode: "full", outcome: outcome(1), tokens: 100 }) }));
    const run = confirmedRun(2);
    const ended = await runnerFor(executors).runner.advance({ ...run, evidence: { facts: {}, pages: { "p1.example.com": { domain: "p1.example.com", pages: [page(1)], notes: [] }, "p2.example.com": { domain: "p2.example.com", pages: [], notes: ["home page: the site could not be reached."] } } } });
    expect(asked).toBe(1);
    expect(ended.evidence!.facts["p2.example.com"]).toMatchObject({ claims: [], notes: ["No page could be read, so no facts were looked for."] });
  });

  it("waits when the free AI allowance is used up for a minute, counts the tokens that request used, and asks again", async () => {
    const waits: number[] = [];
    let attempts = 0;
    const executors = createExecutors(
      apiWith({
        facts: async () => {
          if (++attempts < 3) throw new StepError("Groq's limit is used up for now.", { refused: true, tokens: 400, retryAfterMs: 42_000 });
          return { ok: true, mode: "full", outcome: outcome(1), tokens: 1_000 };
        },
      }),
      { sleep: async (ms) => void waits.push(ms) },
    );
    const { runner, saved } = runnerFor(executors);
    const ended = await runner.advance(withPages(confirmedRun(1), 1));
    expect(attempts).toBe(3);
    expect(waits).toEqual([43_000, 43_000]);
    expect(ended.steps.facts).toMatchObject({ status: "done", tokens: 1_800 });
    expect(saved.some((run) => /waiting 43 seconds, then going on/.test(run.steps.facts.message))).toBe(true);
  });

  it("stops, as refused, when the wait is longer than a minute's worth or keeps coming back", async () => {
    const long = createExecutors(apiWith({ facts: async () => { throw new StepError("Used up for the day.", { refused: true, tokens: 0, retryAfterMs: MAX_WAIT_MS + 1 }); } }), { sleep: async () => undefined });
    expect((await runnerFor(long).runner.advance(withPages(confirmedRun(1), 1))).steps.facts).toMatchObject({ status: "refused", message: "Used up for the day." });

    let attempts = 0;
    const again = createExecutors(apiWith({ facts: async () => { attempts++; throw new StepError("Used up for now.", { refused: true, tokens: 10, retryAfterMs: 5_000 }); } }), { sleep: async () => undefined });
    const ended = await runnerFor(again).runner.advance(withPages(confirmedRun(1), 1));
    expect(attempts).toBe(MAX_WAITS + 1);
    expect(ended.steps.facts).toMatchObject({ status: "refused", tokens: 10 * (MAX_WAITS + 1) });
  });

  it("refuses to turn a full report into a free brief when the code is missing, and still counts the tokens", async () => {
    const executors = createExecutors(apiWith({ facts: async () => ({ ok: true, mode: "brief", outcome: outcome(1), tokens: 700 }) }));
    const ended = await runnerFor(executors).runner.advance(withPages(confirmedRun(1), 1));
    expect(ended.steps.facts).toMatchObject({ status: "failed", message: CODE_MISSING, tokens: 700 });
  });

  it("sums the outcomes in a line under the step", () => {
    const readings = outcome(1, 3);
    readings.claims[0] = { ...readings.claims[0], kind: "reading" };
    const text = factsSummary([readings, outcome(2, 1, { notFound: [{ what: "a free plan", text: "x" }, { what: "a free trial", text: "y" }], counts: { ...outcome(2).counts, refusedByCode: 2, support: { yes: 0, partly: 0, no: 1, unanswered: 0 } } })]);
    expect(text).toBe("Found 4 facts for 2 competitors, 1 of them shown as readings. Set aside: 2 refused by the checks, 1 dropped after the support check. Not found on the pages: 2.");
  });
});

describe("a report from pages to facts", () => {
  it("goes through the three steps, and keeps everything it found when the tab is opened again", async () => {
    const executors = createExecutors(
      apiWith({
        pages: async (body) => ({ ok: true, mode: "full", domain: body.domain, pages: [page(Number(/p(\d)/.exec(body.domain)![1]))], notes: [], sources: [] }),
        facts: async (body) => ({ ok: true, mode: "full", outcome: outcome(Number(/p(\d)/.exec(body.domain)![1])), tokens: 500 }),
        reviews: async (body) => ({ ok: true, mode: "full", voice: { competitor: body.product, domain: body.domain, apps: [], noApp: [{ country: "US", reason: "no app that is clearly theirs was found" }], texts: [], notes: [] }, sources: [], tokens: 0 }),
        offer: async (body) => ({ ok: true, mode: "full", outcome: emptyOffer(body.competitor, body.domain), tokens: 300 }),
        selling: async (body) => ({ ok: true, mode: "full", outcome: emptySelling(body.competitor, body.domain, ["careers page: not found."]), sources: [], tokens: 0 }),
        lessons: async () => ({ ok: true, mode: "full", result: { lessons: [], rejected: [], written: 0, rewritten: false, rewriteNote: null, players: [], summary: [], summaryDropped: 0, shownIds: [] }, tokens: 0 }),
      }),
    );
    const { runner, store } = runnerFor(executors);
    const ended = await runner.advance(confirmedRun(2));
    expect(ended.steps.pages.status).toBe("done");
    expect(ended.steps.history.status).toBe("done");
    expect(ended.steps.facts.status).toBe("done");
    expect(ended.steps.reviews.status).toBe("done");
    expect(ended.steps.tags.status).toBe("done");
    expect(ended.steps.offer).toMatchObject({ status: "done", tokens: 600, message: "Found 0 features for 0 competitors." });
    expect(ended.steps.selling).toMatchObject({ status: "done", tokens: 0, message: "Read the careers page of 0 competitors of 2 and counted 0 open roles." });
    expect(ended.steps.verify.status).toBe("done");
    expect(ended.steps.lessons.status).toBe("done");
    expect(ended.steps.assemble.status).toBe("done");
    expect(ended.report?.competitors.map((c) => c.domain)).toEqual(["p1.example.com", "p2.example.com"]);
    const reopened = (await store.get("r"))!;
    expect(Object.keys(reopened.evidence!.facts)).toEqual(["p1.example.com", "p2.example.com"]);
    expect(Object.keys(reopened.evidence!.history!)).toEqual(["p1.example.com", "p2.example.com"]);
    expect(Object.keys(reopened.evidence!.offer!)).toEqual(["p1.example.com", "p2.example.com"]);
    expect(Object.keys(reopened.evidence!.selling!)).toEqual(["p1.example.com", "p2.example.com"]);
    expect(reopened.steps.facts.tokens).toBe(1_000);
  });

  it("still opens a report saved before these steps existed, which has no evidence", async () => {
    const { runner } = runnerFor({ ...createExecutors(apiWith({ pages: async (body) => ({ ok: true, mode: "full", domain: body.domain, pages: [], notes: [], sources: [] }) })) });
    const old = confirmedRun(1);
    expect(old.evidence).toBeUndefined();
    const ended = await runner.advance(old);
    expect(ended.evidence?.pages["p1.example.com"]).toMatchObject({ pages: [] });
    expect(ended.evidence?.facts["p1.example.com"]).toMatchObject({ notes: ["No page could be read, so no facts were looked for."] });
    expect(ended.evidence?.history?.["p1.example.com"]).toMatchObject({ result: "unreadable", summary: "No history could be read. No page was read for this competitor, so there is no history to read." });
  });
});

describe("the step 'Read their history'", () => {
  const withPages = (run: RunRecord, ...ns: number[]): RunRecord => ({
    ...run,
    evidence: { facts: {}, pages: Object.fromEntries(ns.map((n) => [`p${n}.example.com`, { domain: `p${n}.example.com`, pages: [{ ...page(n), signature: `signature-${n}` }, page(n, "pricing")], notes: [] }])) },
  });
  const changed = (n: number): HistoryOutcome =>
    historyOutcome(n, {
      result: "changes",
      summary: "Found 1 change between 10 March 2026 and 6 December 2026.",
      changes: [{ kind: "trial", text: "The free trial grew from 14 to 30 days.", page: "pricing", before: { quote: "Free trial for 14 days", sourceUrl: "https://web.archive.org/a", capturedAt: "2026-06-10T10:00:00Z", fromArchive: true, lines: [4, 4] }, after: { quote: "Free trial for 30 days", sourceUrl: "https://web.archive.org/b", capturedAt: "2026-09-10T10:00:00Z", fromArchive: true, lines: [9, 9] } }],
    });

  it("reads the history of each competitor in turn with the report's id and signed pages, counts its tokens, and saves each outcome and its sources", async () => {
    const asked: { reportId: string; domain: string; used: number; signatures: (string | undefined)[] }[] = [];
    const executors = createExecutors(
      apiWith({
        history: async (body) => {
          asked.push({ reportId: body.reportId, domain: body.domain, used: body.usedTokens, signatures: body.pages.map((p) => p.signature) });
          return { ok: true, mode: "full", plan: finalPlan(changed(Number(/p(\d)/.exec(body.domain)![1]))), sources: [{ url: "https://web.archive.org/a", what: "pricing page (web archive copy)" }], tokens: 2_000 };
        },
        facts: async (body) => ({ ok: true, mode: "full", outcome: outcome(Number(/p(\d)/.exec(body.domain)![1])), tokens: 0 }),
      }),
    );
    const { runner, saved } = runnerFor(executors);
    const ended = await runner.advance(withPages(confirmedRun(2), 1, 2));
    expect(asked).toEqual([
      { reportId: "r", domain: "p1.example.com", used: 900, signatures: ["signature-1", undefined] },
      { reportId: "r", domain: "p2.example.com", used: 2_900, signatures: ["signature-2", undefined] },
    ]);
    expect(ended.steps.history).toMatchObject({ status: "done", tokens: 4_000, sources: [{ url: "https://web.archive.org/a", what: "pricing page (web archive copy)" }] });
    expect(Object.keys(ended.evidence!.history!)).toEqual(["p1.example.com", "p2.example.com"]);
    expect(ended.steps.history.message).toBe("Read the history of 2 competitors. 2 changes found for 2 competitors. 0 competitors with no change.");
    expect(saved.some((run) => run.steps.history.message === "Reading the history: Product 2 (2 of 2).")).toBe(true);
    // The pages and the facts of the same report are not touched.
    expect(ended.evidence!.pages["p1.example.com"].pages).toHaveLength(2);
  });

  it("asks nothing about a competitor with no page text, says so, and goes on from the competitors that are done when asked again", async () => {
    const asked: string[] = [];
    let fail = true;
    const executors = createExecutors(
      apiWith({
        history: async (body) => {
          asked.push(body.domain);
          if (body.domain === "p2.example.com" && fail) throw new StepError("The archive is down.", { refused: false, tokens: 0 });
          return { ok: true, mode: "full", plan: finalPlan(historyOutcome(Number(/p(\d)/.exec(body.domain)![1]))), sources: [], tokens: 0 };
        },
        facts: async (body) => ({ ok: true, mode: "full", outcome: outcome(Number(/p(\d)/.exec(body.domain)![1])), tokens: 0 }),
      }),
    );
    const run = withPages(confirmedRun(3), 1, 2);
    run.evidence!.pages["p3.example.com"] = { domain: "p3.example.com", pages: [], notes: ["home page: the site could not be reached."] };
    const { runner } = runnerFor(executors);
    const stopped = await runner.advance(run);
    expect(stopped.steps.history).toMatchObject({ status: "failed", message: "The archive is down." });
    expect(asked).toEqual(["p1.example.com", "p2.example.com"]);
    fail = false;
    asked.length = 0;
    const again = await runner.retry(stopped, "history");
    expect(asked).toEqual(["p2.example.com"]);
    expect(again.steps.history.status).toBe("done");
    expect(again.evidence!.history!["p3.example.com"]).toMatchObject({ result: "unreadable" });
  });

  it("waits when the free AI allowance is used up for a minute, and says it is reading the history while it waits", async () => {
    const waits: number[] = [];
    let attempts = 0;
    const executors = createExecutors(
      apiWith({
        history: async () => {
          if (++attempts < 2) throw new StepError("Groq's limit is used up for now.", { refused: true, tokens: 300, retryAfterMs: 30_000 });
          return { ok: true, mode: "full", plan: finalPlan(historyOutcome(1)), sources: [], tokens: 700 };
        },
        facts: async () => ({ ok: true, mode: "full", outcome: outcome(1), tokens: 0 }),
      }),
      { sleep: async (ms) => void waits.push(ms) },
    );
    const { runner, saved } = runnerFor(executors);
    const ended = await runner.advance(withPages(confirmedRun(1), 1));
    expect(waits).toEqual([31_000]);
    expect(ended.steps.history).toMatchObject({ status: "done", tokens: 1_000 });
    expect(saved.some((run) => run.steps.history.message === "Reading the history: Product 1. The free AI allowance is used up for the moment; waiting 31 seconds, then going on.")).toBe(true);
  });

  /** A plan with three pairs to ask about: the answers of the invented AI are changes in the third pair only. */
  const planOf = (n: number): HistoryPlan => ({
    ...finalPlan(historyOutcome(n)),
    final: null,
    asks: ["a", "b", "c"].map((key) => ({ key, what: `the pricing page copies of pair ${key}` })),
    counts: { aiChanges: 0, refusedByCode: 0, held: 0, kept: 0, pairs: 3, pairsChanged: 3, pairsAsked: 0 },
    between: "10 January 2026 and 10 April 2026",
    range: "10 January 2026 to 10 April 2026",
  });
  const answerOf = (key: string): PairResult => ({ key, note: null, tooSlow: false, items: [] });

  it("asks about one pair at a time, saves each answer, and puts the outcome together from them (RR-05, answer 7)", async () => {
    const asked: string[] = [];
    const executors = createExecutors(
      apiWith({
        history: async (body) => ({ ok: true, mode: "full", plan: planOf(Number(/p(\d)/.exec(body.domain)![1])), sources: [{ url: "https://web.archive.org/a", what: "pricing page (web archive copy)" }], tokens: 0 }),
        historyPair: async (body) => (asked.push(`${body.domain} ${body.ask} ${body.asOf}`), { ok: true, mode: "full", result: answerOf(body.ask), stale: false, tokens: 1_000 }),
        facts: async () => ({ ok: true, mode: "full", outcome: outcome(1), tokens: 0 }),
      }),
    );
    const { runner, saved } = runnerFor(executors);
    const ended = await runner.advance(withPages(confirmedRun(2), 1, 2));
    expect(asked).toEqual(["p1.example.com a 2026-12-06T10:00:00.000Z", "p1.example.com b 2026-12-06T10:00:00.000Z", "p1.example.com c 2026-12-06T10:00:00.000Z", "p2.example.com a 2026-12-06T10:00:00.000Z", "p2.example.com b 2026-12-06T10:00:00.000Z", "p2.example.com c 2026-12-06T10:00:00.000Z"]);
    expect(ended.steps.history).toMatchObject({ status: "done", tokens: 6_000 });
    expect(ended.evidence!.history!["p1.example.com"]).toMatchObject({ result: "unchanged", counts: { pairs: 3, pairsChanged: 3, pairsAsked: 3 } });
    expect(ended.evidence!.history!["p1.example.com"].summary).toBe("No change was found in the lines we compared (3 pairs of copies, 10 January 2026 to 10 April 2026).");
    // Every answer was saved on its own, so a reload would go on from there.
    expect(saved.some((run) => run.evidence?.historyWork?.["p1.example.com"]?.results.length === 2)).toBe(true);
  });

  it("waits for a pair that Groq asks to wait for, and asks that pair again but never the pairs already asked", async () => {
    const waits: number[] = [];
    const asked: string[] = [];
    let tried = 0;
    const executors = createExecutors(
      apiWith({
        history: async () => ({ ok: true, mode: "full", plan: planOf(1), sources: [], tokens: 0 }),
        historyPair: async (body) => {
          asked.push(body.ask);
          // The second pair meets a wait the first time it is asked.
          if (body.ask === "b" && ++tried === 1) throw new StepError("Groq's limit is used up for now.", { refused: true, tokens: 200, retryAfterMs: 30_000 });
          return { ok: true, mode: "full", result: answerOf(body.ask), stale: false, tokens: 1_000 };
        },
        facts: async () => ({ ok: true, mode: "full", outcome: outcome(1), tokens: 0 }),
      }),
      { sleep: async (ms) => void waits.push(ms) },
    );
    const { runner } = runnerFor(executors);
    const ended = await runner.advance(withPages(confirmedRun(1), 1));
    expect(waits).toEqual([31_000]);
    expect(asked).toEqual(["a", "b", "b", "c"]);
    expect(ended.steps.history).toMatchObject({ status: "done", tokens: 3_200 });
    expect(ended.evidence!.history!["p1.example.com"].counts.pairsAsked).toBe(3);
  });

  it("goes on from the pairs already answered after a stop, and does not plan again", async () => {
    const asked: string[] = [];
    let plans = 0;
    let stop = true;
    const executors = createExecutors(
      apiWith({
        history: async () => (plans++, { ok: true, mode: "full", plan: planOf(1), sources: [], tokens: 0 }),
        historyPair: async (body) => {
          asked.push(body.ask);
          if (body.ask === "c" && stop) throw new StepError("The archive is down.", { refused: false, tokens: 0 });
          return { ok: true, mode: "full", result: answerOf(body.ask), stale: false, tokens: 1_000 };
        },
        facts: async () => ({ ok: true, mode: "full", outcome: outcome(1), tokens: 0 }),
      }),
    );
    const { runner } = runnerFor(executors);
    const stopped = await runner.advance(withPages(confirmedRun(1), 1));
    expect(stopped.steps.history).toMatchObject({ status: "failed", message: "The archive is down." });
    expect(stopped.evidence!.historyWork!["p1.example.com"].results.map((r) => r.key)).toEqual(["a", "b"]);
    stop = false;
    const again = await runner.retry(stopped, "history");
    expect(again.steps.history.status).toBe("done");
    expect(asked).toEqual(["a", "b", "c", "c"]);
    expect(plans).toBe(1);
  });

  it("plans again, once, when the archive gave other copies than the plan's, and then says so", async () => {
    let plans = 0;
    const executors = createExecutors(
      apiWith({
        history: async () => (plans++, { ok: true, mode: "full", plan: planOf(1), sources: [], tokens: 0 }),
        historyPair: async (body) => ({ ok: true, mode: "full", result: plans >= 2 && body.ask ? answerOf(body.ask) : null, stale: plans < 2, tokens: 0 }),
        facts: async () => ({ ok: true, mode: "full", outcome: outcome(1), tokens: 0 }),
      }),
    );
    const ended = await runnerFor(executors).runner.advance(withPages(confirmedRun(1), 1));
    expect(plans).toBe(2);
    expect(ended.steps.history.status).toBe("done");

    plans = 0;
    const never = createExecutors(
      apiWith({
        history: async () => (plans++, { ok: true, mode: "full", plan: planOf(1), sources: [], tokens: 0 }),
        historyPair: async () => ({ ok: true, mode: "full", result: null, stale: true, tokens: 0 }),
      }),
    );
    const failed = await runnerFor(never).runner.advance(withPages(confirmedRun(1), 1));
    expect(plans).toBe(2);
    expect(failed.steps.history).toMatchObject({ status: "failed", message: PLAN_CHANGED });
  });

  it("refuses to turn a full report into a free brief when the code is missing", async () => {
    const executors = createExecutors(apiWith({ history: async () => ({ ok: true, mode: "brief", plan: finalPlan(historyOutcome(1)), sources: [], tokens: 300 }) }));
    const ended = await runnerFor(executors).runner.advance(withPages(confirmedRun(1), 1));
    expect(ended.steps.history).toMatchObject({ status: "failed", message: CODE_MISSING, tokens: 300 });
  });

  it("sums the outcomes in a line under the step", () => {
    const text = historySummary([
      changed(1),
      historyOutcome(2),
      historyOutcome(3, { result: "unconfirmed", held: [{ ...changed(3).changes[0], why: "x" }] }),
      historyOutcome(4, { result: "unreadable" }),
    ]);
    expect(text).toBe("Read the history of 4 competitors. 1 change found for 1 competitor. 1 competitor with no change. 1 competitor with changes that could not be confirmed. 1 competitor with no history that could be read. 1 price change held back until a second copy shows the new price.");
  });
});
