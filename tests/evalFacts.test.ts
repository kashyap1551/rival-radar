import { describe, expect, it } from "vitest";
import { createBudget } from "@/lib/ai/budget";
import { createGroqClient, GROQ_URL, type CallRecord } from "@/lib/ai/groq";
import { Ledger, tokensOf } from "@/lib/ai/ledger";
import { MODELS } from "@/lib/ai/models";
import { barsOf, CAPS, CAPS_2, day0Competitors, FACTS_2, LOST_IN_FACTS_1, pagesFromDay0, problemChecks, renderFactsResults, runFactsEval, survivalOf, WRONG_IN_FACTS_1, type EvalCompetitor, type EvalMarket } from "@/lib/eval/facts";
import type { MarketState } from "@/lib/day0/types";
import type { PageRecord } from "@/lib/facts/types";
import { fakeClock, fakeFetch, jsonResponse } from "./helpers/fakeNet";

// Facts check 1 (docs/evals/FACTS-1.md), run on invented pages and an invented AI. The real run is `npm run eval -- facts`.

const KEY = "invented-key-never-real";
const AT = "2026-12-06T10:00:00.000Z";

const page = (domain: string, kind: PageRecord["kind"], text: string): PageRecord => ({ kind, url: `https://${domain}/${kind === "home" ? "" : kind}`, capturedAt: AT, fromArchive: false, lang: "en", text });

const competitor = (name: string, domain: string, text: string, pricing = ""): EvalCompetitor => ({
  name,
  domain,
  from: "day0",
  notes: [],
  pages: [page(domain, "home", text), ...(pricing ? [page(domain, "pricing", pricing)] : [])],
});

const busy = competitor("Busy", "busy.in", "Accounting for small shops", "Pricing\nBasic\n₹11,000 a year\n100% Free Billing & Accounting Free");
const gong = competitor("Gong", "gong.io", "Revenue AI for sales teams", "Pricing\nGong's pricing depends on a few factors specific to your team.");
const other = competitor("Acme", "acme.example.com", "Built for sales leaders", "Pricing\nStarter\n$19.99 per user per month");

/** What the invented AI says for each competitor, found by the company name in the request. */
const FACTS: Record<string, object> = {
  Busy: {
    claims: [
      { field: "free_tier", text: "There is a free plan.", first: 5 },
      { field: "plan", text: "The Basic plan costs ₹11,000 a year.", first: 3, last: 4, plan: "Basic" },
    ],
    notFound: [],
  },
  Gong: {
    claims: [
      { field: "free_tier", text: "There is no free plan mentioned on the pricing page.", first: 3 },
      { field: "audience", text: "It is for sales teams.", first: 1 },
    ],
    notFound: [{ what: "a free trial" }],
  },
  Acme: { claims: [{ field: "plan", text: "The Starter plan costs $19.99.", first: 3, last: 4, plan: "Starter" }, { field: "plan", text: "The Business plan costs $19.99.", first: 4, plan: "Business" }], notFound: [] },
};

function setUp(options: { qwenCap?: number; facts?: Record<string, object> } = {}) {
  const said = { ...FACTS, ...options.facts };
  const time = fakeClock();
  const ledger = new Ledger();
  const net = fakeFetch((url, init) => {
    if (url !== GROQ_URL) return undefined;
    const body = JSON.parse(String(init?.body));
    const user = String(body.messages[1].content);
    const reply = (data: object) => jsonResponse({ choices: [{ message: { content: JSON.stringify(data) }, finish_reason: "stop" }], usage: { prompt_tokens: 3_000, completion_tokens: 500 } });
    if (body.model === MODELS.qwen) return reply(said[/Company: (\w+)/.exec(user)![1]]);
    // The support check: every claim is stated by its quote, apart from the audience claim, which is partly stated.
    const items = [...user.matchAll(/^(\d+)\. CLAIM: (.*)$/gm)];
    return reply({ checks: items.map((m) => ({ n: Number(m[1]), answer: /sales teams/.test(m[2]) ? "partly" : "yes" })) });
  }, time.clock.now);
  const budget = createBudget([
    { label: "the facts check", limit: CAPS.total, used: () => tokensOf(ledger.total()) },
    { label: "the facts check on qwen/qwen3.8-27b", limit: options.qwenCap ?? CAPS.qwen, used: () => tokensOf(ledger.usage(MODELS.qwen)), model: MODELS.qwen },
    { label: "the facts check on openai/gpt-oss-20b", limit: CAPS.small, used: () => tokensOf(ledger.usage(MODELS.gptOss20b)), model: MODELS.gptOss20b },
  ]);
  const ai = createGroqClient({ apiKey: KEY, fetcher: net.fetcher, clock: time.clock, ledger, budget });
  let t = 0;
  return { deps: { ai, ledger, now: () => (t += 2_000) }, sent: () => net.calls.length };
}

const markets = (): EvalMarket[] => [
  { id: "us", name: "US", competitors: [gong, other] },
  { id: "in", name: "India", competitors: [busy] },
  { id: "uk", name: "UK", competitors: [] },
];

describe("facts check 1", () => {
  it("runs each competitor of each market: the claims on qwen, the support check on gpt-oss-20b, and counts the tokens", async () => {
    const { deps } = setUp();
    const run = await runFactsEval(deps, markets());
    expect(run.stopped).toBeNull();
    expect(run.markets.map((m) => [m.name, m.runs.length])).toEqual([["US", 2], ["India", 1], ["UK", 0]]);
    expect(run.ledger[MODELS.qwen].calls).toBe(3);
    expect(run.ledger[MODELS.gptOss20b].calls).toBe(3);
    expect(run.markets[0].runs[0].tokens).toBe(7_000);
    expect(run.markets[0].seconds).toBeGreaterThan(0);
  });

  it("works out the two bars for each market, from the counts and by looking each kept quote up again", async () => {
    const { deps } = setUp();
    const run = await runFactsEval(deps, markets());
    const [us, india, uk] = run.markets.map(barsOf);
    // US: Gong gave 2 claims (one moved to not found), Acme 2 (the Business plan, whose name is not in its quote, is refused).
    expect(us).toMatchObject({ complete: true, aiClaims: 4, refusedByCode: 1, keptQuotes: 2, quotesNotFound: 0, bar2: true });
    expect(us.refusedRate).toBe(0.25);
    expect(us.bar1).toBe(false);
    expect(india).toMatchObject({ aiClaims: 2, refusedByCode: 0, bar1: true, bar2: true, both: true });
    // A market with nobody to run is not passed.
    expect(uk).toMatchObject({ complete: false, bar1: false, bar2: false, both: false });
  });

  it("fails bar 2 when a kept quote is not in its saved page", async () => {
    const { deps } = setUp();
    const run = await runFactsEval(deps, markets());
    // The saved page changes after the run: the quote can no longer be found.
    const changed = { ...busy, pages: [busy.pages[0], { ...busy.pages[1], text: "Something else entirely" }] };
    run.markets[1].runs[0] = { ...run.markets[1].runs[0], competitor: changed };
    expect(barsOf(run.markets[1])).toMatchObject({ quotesNotFound: 2, bar2: false });
  });

  it("answers the three Day 0 problems from the run", async () => {
    const { deps } = setUp();
    const checks = problemChecks((await runFactsEval(deps, markets())).markets);
    const [busyCheck, gongCheck, thinCheck] = checks;
    expect(busyCheck).toMatchObject({ problem: expect.stringContaining("Busy"), caught: true });
    expect(busyCheck.evidence[0]).toContain("100% Free Billing & Accounting Free");
    expect(gongCheck.caught).toBe(true);
    expect(gongCheck.evidence).toContain("Claims moved to \"not found\" by the absence rule: 1.");
    expect(gongCheck.evidence.some((e) => e.startsWith("Shown as: Not found on the pages read: a free plan"))).toBe(true);
    expect(thinCheck.caught).toBe(true);
    expect(thinCheck.evidence[0]).toBe("Kept plan claims: 2. Of them, with a plan name or a number missing from the quote: 0. Kept quotes that are too short: 0.");
    expect(thinCheck.evidence[1]).toContain("it gives a price but names no plan: 0");
    expect(thinCheck.evidence[1]).toContain("the plan's name is not in the quote: 1");
  });

  it("says it cannot answer for a competitor that was not run, and does not call a missing free plan caught", async () => {
    const { deps } = setUp();
    const run = await runFactsEval(deps, [{ id: "us", name: "US", competitors: [other] }]);
    expect(problemChecks(run.markets).map((c) => c.caught)).toEqual([null, null, true]);
    // Busy's pages say nothing about a free plan: no kept fact states one, so it is not caught.
    const quiet = { ...busy, pages: [page("busy.in", "home", "Accounting for small shops")] };
    const second = await runFactsEval(setUp({ facts: { Busy: { claims: [{ field: "audience", text: "It is for small shops.", first: 1 }], notFound: [{ what: "a free plan" }] } } }).deps, [{ id: "in", name: "India", competitors: [quiet] }]);
    expect(problemChecks(second.markets)[0]).toMatchObject({ caught: false });
    expect(problemChecks(second.markets)[0].evidence).toContain("No kept fact states a free plan.");
  });

  it("stops before the call that would pass a cap, and says which competitors were not run", async () => {
    // 8,000 on qwen: each request uses 3,500 and is set aside at about 1,700 more, so two fit and the third does not.
    const { deps } = setUp({ qwenCap: 8_000 });
    const run = await runFactsEval(deps, markets());
    expect(run.stopped).toContain("The token cap for the facts check on qwen/qwen3.8-27b would be passed");
    expect(run.markets.flatMap((m) => m.runs).map((r) => r.outcome !== null)).toEqual([true, true, false]);
    expect(run.markets[1].runs[0].stopped).toBe(run.stopped);
    expect(tokensOf(deps.ledger.usage(MODELS.qwen))).toBeLessThanOrEqual(8_000);
    const text = renderFactsResults(run);
    expect(text).toContain("STOPPED: The token cap");
    expect(text).toContain("Not run: The token cap");
    expect(text).toContain("FAIL (not all run)");
  });

  it("writes a results file with the bars, the support counts, the rules, the problems and each competitor, and no key or page text", async () => {
    const { deps } = setUp();
    const text = renderFactsResults(await runFactsEval(deps, markets()));
    expect(text).toContain("| US | 2 of 2 | 4 | 1 | 25.0% | FAIL | 2 | 0 | PASS |");
    expect(text).toContain("| India | 1 of 1 | 2 | 0 | 0.0% | PASS | 2 | 0 | PASS |");
    expect(text).toContain("| UK | 0 of 0 | 0 | 0 | 100.0% | FAIL (not all run) | 0 | 0 | FAIL (not all run) |");
    expect(text).toContain("| Market | Yes | Partly (kept as a reading) | No (dropped) | Not answered (kept as a reading) | Moved to not found | Kept |");
    expect(text).toContain("| plan_not_in_quote: the plan's name is not in the quote | 1 |");
    expect(text).toContain(`${MODELS.qwen}: 3 calls, 9000 prompt + 1500 completion = 10500 tokens of 60000 allowed.`);
    expect(text).toContain(`${MODELS.gptOss20b}: 3 calls, 9000 prompt + 1500 completion = 10500 tokens of 30000 allowed.`);
    expect(text).toContain("In all: 21000 of 90000 allowed.");
    expect(text).toContain("### 4. Gong's \"no free plan and no free trial\"\n\nCaught: yes.");
    expect(text).toContain("### Busy (busy.in)");
    expect(text).toContain("Pages: home page (26 characters), pricing page (");
    expect(text).toContain('- plan Basic: The Basic plan costs ₹11,000 a year. Quote, lines 3 to 4 of the pricing page: "Basic ₹11,000 a year"');
    expect(text).toContain("- Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).");
    expect(text).not.toContain(KEY);
    expect(text).not.toContain("Accounting for small shops\n");
  });
});

describe("facts check 2 (docs/evals/FACTS-2.md)", () => {
  const avoma = competitor("Avoma", "avoma.com", "Meeting notes for sales teams", ["Pricing", "Team", "$19", "Per seat per month.", "Organization", "$29", "Per seat per month.", "Enterprise", "$39", "Per seat per month."].join("\n"));
  const said = {
    Avoma: {
      claims: [
        // Right: the plan's name is in the lines it cites.
        { field: "plan", text: "The Enterprise plan costs $39 per seat per month.", first: 9, last: 10, plan: "Enterprise" },
        // Wrong: the price of Team put on Organization. The lines it cites hold Team and $19.
        { field: "plan", text: "The Organization plan costs $19 per seat per month.", first: 2, last: 3, plan: "Organization" },
      ],
      notFound: [],
    },
  };

  /** A new client for each request, as the facts route makes one; the first request for Avoma is told by Groq to wait 30 seconds. */
  function setUp2(over: { retryAfter?: number; always429?: boolean } = {}) {
    const time = fakeClock();
    const ledger = new Ledger();
    const calls: CallRecord[] = [];
    const clients: number[] = [];
    let qwenRequests = 0;
    const net = fakeFetch((url, init) => {
      if (url !== GROQ_URL) return undefined;
      const body = JSON.parse(String(init?.body));
      const user = String(body.messages[1].content);
      const reply = (data: object) => jsonResponse({ choices: [{ message: { content: JSON.stringify(data) }, finish_reason: "stop" }], usage: { prompt_tokens: 3_000, completion_tokens: 500 } });
      if (body.model === MODELS.qwen) {
        if (over.retryAfter && (over.always429 || qwenRequests++ === 0)) return jsonResponse({ error: { message: "busy" } }, 429, { "retry-after": String(over.retryAfter) });
        return reply(said.Avoma);
      }
      return reply({ checks: [...user.matchAll(/^(\d+)\. CLAIM:/gm)].map((m) => ({ n: Number(m[1]), answer: "yes" })) });
    }, time.clock.now);
    const budget = createBudget([
      { label: "the facts check 2", limit: CAPS_2.total, used: () => tokensOf(ledger.total()) },
      { label: "the facts check 2 on qwen/qwen3.8-27b", limit: CAPS_2.qwen, used: () => tokensOf(ledger.usage(MODELS.qwen)), model: MODELS.qwen },
      { label: "the facts check 2 on openai/gpt-oss-20b", limit: CAPS_2.small, used: () => tokensOf(ledger.usage(MODELS.gptOss20b)), model: MODELS.gptOss20b },
    ]);
    const deps = {
      ai: () => (clients.push(1), createGroqClient({ apiKey: KEY, fetcher: net.fetcher, clock: time.clock, ledger, budget, maxWaitMs: 20_000, onCall: (r) => void calls.push(r) })),
      ledger,
      now: time.clock.now,
      waiting: { sleep: time.clock.sleep, maxWaitMs: 90_000, maxWaits: 5 },
      takeCalls: () => calls.splice(0),
    };
    return { deps, clients, time };
  }

  it("makes a new client for each request, and waits out and asks again when Groq asks for a long wait, as the browser does", async () => {
    const { deps, clients, time } = setUp2({ retryAfter: 30 });
    const run = await runFactsEval(deps, [{ id: "us", name: "US", competitors: [avoma] }]);
    const result = run.markets[0].runs[0];
    expect(result.outcome).not.toBeNull();
    expect(result.waits).toEqual({ count: 1, seconds: 31 });
    expect(time.sleeps).toContain(31_000);
    // Two requests (the first told to wait), each with its own client.
    expect(clients).toHaveLength(2);
    // Every call is recorded: the first stopped with a wait that Groq asked for, then the claims call and the support check.
    expect(result.calls!.map((c) => [c.model, c.stopped, c.waitsAsked])).toEqual([[MODELS.qwen, "capacity", 1], [MODELS.qwen, null, 0], [MODELS.gptOss20b, null, 0]]);
    expect(result.calls![0].askedSeconds).toBe(30);
  });

  it("stops a competitor when Groq asks for a wait longer than the browser waits, or too many times", async () => {
    const long = setUp2({ retryAfter: 600, always429: true });
    const run = await runFactsEval(long.deps, [{ id: "us", name: "US", competitors: [avoma] }]);
    expect(run.markets[0].runs[0].outcome).toBeNull();
    expect(run.markets[0].runs[0].waits).toEqual({ count: 0, seconds: 0 });
    expect(run.stopped).toContain("it asks to wait about 10 minutes");

    const often = setUp2({ retryAfter: 30, always429: true });
    const second = await runFactsEval(often.deps, [{ id: "us", name: "US", competitors: [avoma] }]);
    expect(second.markets[0].runs[0].outcome).toBeNull();
    expect(second.markets[0].runs[0].waits!.count).toBe(5);
  });

  it("says what became of the 7 right claims FACTS-1 lost and the 6 prices on the wrong plan it refused", async () => {
    const { deps } = setUp2();
    const run = await runFactsEval(deps, [{ id: "us", name: "US", competitors: [avoma] }]);
    const { lost, wrong } = survivalOf(run.markets);
    expect(lost).toHaveLength(LOST_IN_FACTS_1.length);
    expect(wrong).toHaveLength(WRONG_IN_FACTS_1.length);
    expect(lost.map((l) => [l.claim.label.slice(0, 11), l.standing])).toEqual([["Avoma: Ente", "kept"], ["Xero (UK, r", "not_produced"], ["Tally: Silv", "not_produced"], ["Tally: Silv", "not_produced"], ["Tally: Silv", "not_produced"], ["Tally: Gold", "not_produced"], ["Tally: Gold", "not_produced"]]);
    // Organization at $19 was written by the AI and refused (its lines hold "Team $19"); the other five were not written.
    expect(wrong.map((w) => w.standing)).toEqual(["not_produced", "not_produced", "not_produced", "not_produced", "refused", "not_produced"]);
  });

  it("writes a results file for check 2: the claims lost, the wrong prices, every call, the waits, and the extra market left out of the bars", async () => {
    const { deps } = setUp2({ retryAfter: 30 });
    const run = await runFactsEval(deps, [{ id: "us", name: "US", competitors: [avoma] }, { id: "uk", name: "UK", competitors: [competitor("Other", "other.example.com", "Home")], extra: true }]);
    const text = renderFactsResults(run, FACTS_2);
    expect(text).toContain("# Facts check 2: results");
    expect(text).toContain("`npm run eval -- facts2`");
    expect(text).toContain("`docs/evals/FACTS-2.md`");
    expect(text).toContain("## The 7 right claims that FACTS-1 lost\n\nKept again: 1 of 7. Written by the AI and refused: 0. Not written by the AI this time: 6.");
    expect(text).toContain("## The 6 prices on the wrong plan that FACTS-1 rightly refused\n\nKept: 0 of 6. Written by the AI and refused again: 1. Not written by the AI this time: 5.");
    expect(text).toContain("| US | Avoma | facts | qwen/qwen3.8-27b | 0.0 | 0.0 | 0.0 | 1 (30 s) | 1 | capacity |");
    expect(text).toContain("| US | Avoma | 1 | 31 |");
    expect(text).toContain("of 45000 allowed.");
    expect(text).toContain("## UK (run apart: not in the bars)");
    // The bars table lists only the US.
    const bars = text.split("## The support check")[0];
    expect(bars).toContain("| US | 1 of 1 |");
    expect(bars).not.toContain("| UK |");
    expect(text).not.toContain(KEY);
  });
});

describe("the pages Day 0 saved", () => {
  const saved = { url: "https://busy.in/pricing/", capturedAt: AT, headline: "Pricing", text: "Pricing\nFree", fromArchive: false, lang: "en" };
  const state = {
    version: 1,
    market: "in",
    asOf: AT,
    activeMs: 0,
    steps: {
      proposals: [{ name: "Busy", domain: "busy.in", reason: "x" }, { name: "Gone", domain: "gone.example.com", reason: "x" }],
      "domain:busy.in": { answers: true, reason: "", home: null },
      "domain:gone.example.com": { answers: true, reason: "", home: null },
      "pages:busy.in": { home: { ...saved, url: "https://busy.in/", text: "Home" }, pricing: saved, pricingAddress: saved.url, notes: [{ what: "Busy", reason: "pricing page read from the web archive" }] },
    },
  } as unknown as MarketState;

  it("become the home and pricing pages of a competitor, with Day 0's notes, and a competitor with none has none", () => {
    const [first, second] = day0Competitors(state);
    expect(first).toMatchObject({ name: "Busy", domain: "busy.in", from: "day0", notes: ["Busy: pricing page read from the web archive"] });
    expect(first.pages.map((p) => [p.kind, p.url, p.lang])).toEqual([["home", "https://busy.in/", "en"], ["pricing", "https://busy.in/pricing/", "en"]]);
    expect(second.pages).toEqual([]);
    expect(pagesFromDay0(undefined)).toEqual([]);
    expect(pagesFromDay0({ home: { ...saved, lang: undefined }, pricing: null, pricingAddress: null, notes: [] })[0].lang).toBe("");
  });
});
