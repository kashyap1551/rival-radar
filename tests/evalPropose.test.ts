import { describe, expect, it } from "vitest";
import { createBudget } from "@/lib/ai/budget";
import { createGroqClient, GROQ_URL } from "@/lib/ai/groq";
import { Ledger, tokensOf } from "@/lib/ai/ledger";
import { barsOf, IDEAS, renderResults, runProposeEval, TOKEN_CAP, topFive, type IdeaResult } from "@/lib/eval/propose";
import type { Proposal } from "@/lib/intake/types";
import { createWebsiteReader } from "@/lib/sources/website";
import { fakeClock, fakeFetch, fakeResolver, htmlResponse, jsonResponse, textResponse } from "./helpers/fakeNet";

// Propose check 1 (docs/evals/PROPOSE-1.md), run on an invented network with an invented AI. The real run is `npm run eval -- propose`.

const KEY = "invented-key-never-real";

type Routes = Record<string, () => Response>;

/** Per idea, 8 products; the ones named in `broken` fail their checks. */
function setUp(options: { broken?: string[]; cap?: number; usage?: { prompt_tokens: number; completion_tokens: number } } = {}) {
  const time = fakeClock();
  const routes: Routes = {};
  const names: Record<string, string[]> = {};
  const answers = IDEAS.map((idea) =>
    Array.from({ length: 8 }, (_, i) => {
      const slug = `idea${idea.n}p${i + 1}`;
      const host = `${slug}.example.com`;
      names[host] = ["93.184.216.34"];
      routes[`https://${host}/robots.txt`] = () => textResponse("User-agent: *\nDisallow: /admin\n");
      routes[`https://${host}/`] = () => htmlResponse(`<html><title>${slug}</title><h1>${slug}</h1></html>`);
      routes[`https://${host}/product`] = () => (options.broken?.includes(slug) ? htmlResponse("oops", 500) : htmlResponse(`<h1>${slug} product</h1>`));
      return { company: `Company ${slug}`, product: `Product ${slug}`, domain: host, productPage: `https://${host}/product`, reason: `Competes with idea ${idea.n}.` };
    }),
  );
  let asked = 0;
  const net = fakeFetch((url, init) => {
    if (url === GROQ_URL) {
      // The second request for names (RR-02), made when too few passed: it gets no new names.
      const again = String(JSON.parse(String(init?.body)).messages[1].content).includes("already tried");
      const idea = again ? [] : answers[asked++];
      return jsonResponse({ choices: [{ message: { content: JSON.stringify({ competitors: idea }) }, finish_reason: "stop" }], usage: options.usage ?? { prompt_tokens: 600, completion_tokens: 1400 } });
    }
    return routes[url]?.();
  }, time.clock.now);
  const ledger = new Ledger();
  const budget = createBudget([{ label: "the propose check", limit: options.cap ?? TOKEN_CAP, used: () => tokensOf(ledger.total()) }]);
  const ai = createGroqClient({ apiKey: KEY, fetcher: net.fetcher, clock: time.clock, ledger, budget });
  const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver(names).resolver, minIntervalMs: 0 });
  let t = 0;
  return { deps: { ai, ledger, web, tavily: null, now: () => (t += 2000) }, calls: net.calls };
}

describe("propose check 1", () => {
  it("runs the 3 ideas of docs/evals/PROPOSE-1.md", () => {
    expect(IDEAS.map((i) => [i.country, i.idea])).toEqual([
      ["US", "An AI tool that finds and ranks B2B leads for small sales teams."],
      ["IN", "A UPI app for flatmates to split rent, bills and groceries."],
      ["GB", "Invoicing and tax returns for UK sole traders under Making Tax Digital."],
    ]);
    expect(TOKEN_CAP).toBe(20_000);
  });

  it("asks once for each idea, checks every proposal, and meets both bars when enough pass", async () => {
    const { deps, calls } = setUp({ broken: ["idea2p1", "idea2p2", "idea2p3", "idea2p4"] });
    const run = await runProposeEval(deps);

    expect(run.stopped).toBeNull();
    expect(run.results.map((r) => r.output?.proposals.length)).toEqual([8, 8, 8]);
    expect(run.results.map((r) => barsOf(r).passing)).toEqual([8, 4, 8]);
    expect(run.results.map((r) => barsOf(r).both)).toEqual([true, false, true]); // idea 2 had only 4 left
    expect(run.results.map((r) => r.tokens)).toEqual([2000, 4000, 2000]); // idea 2 had 4 passing, so it was asked once more
    expect(run.results.map((r) => r.seconds)).toEqual([2, 2, 2]);
    expect(calls.filter((c) => c.url === GROQ_URL)).toHaveLength(4);
    expect(tokensOf(deps.ledger.total())).toBe(8000);
    // Each idea was asked in its own country.
    const asked = calls
      .filter((c) => c.url === GROQ_URL)
      .map((c) => JSON.parse(String(c.init?.body)).messages[1].content as string)
      .filter((question) => !question.includes("already tried"));
    expect(asked[0]).toContain("Countries: United States");
    expect(asked[1]).toContain("Countries: India");
    expect(asked[2]).toContain("Countries: United Kingdom");
    expect(asked.every((q) => q.includes("up to 8 existing products"))).toBe(true);
  });

  it("lists the first 5 that passed, in the AI's order, for the owner to judge", async () => {
    const { deps } = setUp({ broken: ["idea1p1", "idea1p3"] });
    const run = await runProposeEval(deps);
    expect(topFive(run.results[0]).map((p) => p.product)).toEqual(["Product idea1p2", "Product idea1p4", "Product idea1p5", "Product idea1p6", "Product idea1p7"]);
  });

  it("checks that a passing proposal has its product page on its own domain", () => {
    const proposal = (productPage: string): Proposal => ({
      company: "A", product: "A", domain: "a.example.com", productPage, reason: "", origin: "ai", ticked: true, check: { ok: true, sources: [] },
    });
    const result = (pages: string[]): IdeaResult => ({ n: 1, countryName: "US", idea: "x", seconds: 1, tokens: 1, stopped: null, output: { proposals: pages.map(proposal), sources: [], notes: [], model: "openai/gpt-oss-120b", searched: false, asked: 1, appStoreCandidates: 0 } });
    expect(barsOf(result(Array(5).fill("https://a.example.com/p"))).both).toBe(true);
    expect(barsOf(result(Array(5).fill("https://docs.a.example.com/p"))).bar2).toBe(true);
    const off = barsOf(result([...Array(4).fill("https://a.example.com/p"), "https://evil.example.org/a.example.com"]));
    expect(off).toMatchObject({ bar1: true, bar2: false, both: false });
    expect(barsOf(result(Array(4).fill("https://a.example.com/p"))).bar1).toBe(false);
    expect(barsOf(result([])).bar2).toBe(false);
  });

  it("stops before a call that would pass the cap, and says which ideas were not run", async () => {
    const { deps, calls } = setUp({ cap: 4_000 });
    const run = await runProposeEval(deps);
    // A call is set aside at its largest possible size (the question plus 2,400 answer tokens, about 3,000). The first fits in 4,000; after it used 2,000 the second does not.
    expect(run.results.map((r) => !!r.output)).toEqual([true, false]);
    expect(run.stopped).toContain("The token cap for the propose check would be passed");
    expect(calls.filter((c) => c.url === GROQ_URL)).toHaveLength(1);
    const text = renderResults(run);
    expect(text).toContain("STOPPED: The token cap");
    expect(text).toContain("Not run:");
    expect(tokensOf(deps.ledger.total())).toBeLessThanOrEqual(4_000);
  });

  it("writes a results file the owner can read: bars, tokens, the top 5, the rest with reasons, and no key", async () => {
    const { deps } = setUp({ broken: ["idea3p6"] });
    const text = renderResults(await runProposeEval(deps));
    expect(text).toContain("| Idea | Country | Proposals | Passed all checks | Bar 1: at least 5 pass | Bar 2: product page on its own domain |");
    expect(text).toContain("| 1 | US | 8 | 8 | PASS | PASS |");
    expect(text).toContain("| 3 | UK | 8 | 7 | PASS | PASS |");
    expect(text).toContain("| all | 6000 of 20000 allowed |");
    expect(text).toContain("openai/gpt-oss-120b: 3 calls, 1800 prompt + 4200 completion = 6000 tokens.");
    expect(text).toContain("Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no");
    expect(text).toContain("1. **Product idea1p1** by Company idea1p1, idea1p1.example.com. Product page: https://idea1p1.example.com/product.");
    expect(text).toContain("| Product idea3p6 | Company idea3p6 | idea3p6.example.com | https://idea3p6.example.com/product | product page: the site answered with an error |");
    expect(text).toContain("Search candidates (Tavily): not used");
    expect(text).not.toContain(KEY);
    expect(text).not.toContain("<h1>");
  });

  it("says so when fewer than 5 passed, instead of asking about 5", async () => {
    const { deps } = setUp({ broken: ["idea1p1", "idea1p2", "idea1p3", "idea1p4", "idea1p5", "idea1p6"] });
    const text = renderResults(await runProposeEval(deps));
    expect(text).toContain("Only 2 passed, so there are not 5 to judge. Would you name these 2? [ ] yes  [ ] no");
    expect(text).toContain("Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no"); // ideas 2 and 3 had 8 passing
  });

  it("says when the search was used", async () => {
    const { deps } = setUp();
    const run = await runProposeEval(deps);
    expect(run.searchUsed).toBe(false);
    expect(renderResults({ ...run, searchUsed: true })).toContain("Search candidates (Tavily): used.");
  });
});
