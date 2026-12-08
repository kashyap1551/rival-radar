import { describe, expect, it } from "vitest";
import { createBudget } from "@/lib/ai/budget";
import { createGroqClient, GROQ_URL } from "@/lib/ai/groq";
import { Ledger, tokensOf } from "@/lib/ai/ledger";
import { runProposeEval } from "@/lib/eval/propose";
import { barsOf2, findMustHave, IDEAS_2, renderResults2, savedForFacts, TOKEN_CAP_2 } from "@/lib/eval/propose2";
import type { AppInfo } from "@/lib/sources/appstore";
import { createWebsiteReader } from "@/lib/sources/website";
import { fakeClock, fakeFetch, fakeResolver, htmlResponse, jsonResponse, textResponse } from "./helpers/fakeNet";

// Propose check 2 (docs/evals/PROPOSE-2.md), run on an invented network, an invented AI and an invented App Store. The real run is
// `npm run eval -- propose2`.

const KEY = "invented-key-never-real";

/** The products the invented AI names for each idea. The well-known one of an idea is first. */
const NAMED: Record<number, string[]> = {
  1: ["Apollo", "Leadone", "Leadtwo", "Leadthree", "Leadfour", "Leadfive"],
  2: ["Splitwise", "Flatone", "Flattwo", "Flatthree", "Flatfour", "Flatfive"],
  3: ["Mtdone", "Mtdtwo", "Mtdthree", "Mtdfour", "Mtdfive", "Mtdsix"],
  4: ["Gstone", "Gsttwo", "Gstthree", "Gstfour", "Gstfive", "Gstsix"],
};

const hostOf = (name: string) => `${name.toLowerCase()}.example.com`;

type Setup = { broken?: string[]; cap?: number; appStore?: Record<number, AppInfo[]> };

function setUp(options: Setup = {}) {
  const time = fakeClock();
  const routes: Record<string, () => Response> = {};
  const names: Record<string, string[]> = {};
  const site = (name: string) => {
    const host = hostOf(name);
    names[host] = ["93.184.216.34"];
    routes[`https://${host}/robots.txt`] = () => textResponse("User-agent: *\nDisallow: /admin\n");
    routes[`https://${host}/`] = () => htmlResponse(`<html><title>${name}</title><h1>${name}</h1></html>`);
    routes[`https://${host}/product`] = () => (options.broken?.includes(name) ? htmlResponse("oops", 500) : htmlResponse(`<h1>${name} product</h1>`));
  };
  for (const list of Object.values(NAMED)) list.forEach(site);
  for (const apps of Object.values(options.appStore ?? {})) for (const a of apps) site(a.name);

  let asked = 0;
  const net = fakeFetch((url, init) => {
    if (url === GROQ_URL) {
      const user = String(JSON.parse(String(init?.body)).messages[1].content);
      if (user.includes("already tried")) return jsonResponse({ choices: [{ message: { content: JSON.stringify({ competitors: [] }) }, finish_reason: "stop" }], usage: { prompt_tokens: 900, completion_tokens: 300 } });
      const n = ++asked;
      const competitors = NAMED[n].map((name) => ({ company: `${name} Inc`, product: name, domain: hostOf(name), productPage: `https://${hostOf(name)}/product`, reason: `Competes in idea ${n}.` }));
      return jsonResponse({ choices: [{ message: { content: JSON.stringify({ competitors, searchTerms: ["term one", "term two"] }) }, finish_reason: "stop" }], usage: { prompt_tokens: 600, completion_tokens: 1400 } });
    }
    return routes[url]?.();
  }, time.clock.now);

  const ledger = new Ledger();
  const budget = createBudget([{ label: "the propose check 2", limit: options.cap ?? TOKEN_CAP_2, used: () => tokensOf(ledger.total()) }]);
  const ai = createGroqClient({ apiKey: KEY, fetcher: net.fetcher, clock: time.clock, ledger, budget });
  const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver(names).resolver, minIntervalMs: 0 });
  // The invented App Store answers the first term of each search with the apps set for the idea (by the order the ideas are run in).
  let searchesFor = 0;
  const appStore = {
    discover: async (term: string) => {
      if (term !== "term one") return { ok: true as const, apps: [] as AppInfo[] };
      return { ok: true as const, apps: options.appStore?.[++searchesFor] ?? [] };
    },
  };
  let t = 0;
  return { deps: { ai, ledger, web, tavily: null, appStore, now: () => (t += 3000) }, calls: net.calls };
}

const app = (id: number, name: string, ratings: number): AppInfo => ({ id, name, seller: `${name} Labs`, sellerUrl: `https://${hostOf(name)}/`, bundleId: `com.example.${id}`, ratingCount: ratings });

describe("propose check 2", () => {
  it("runs the 4 ideas of docs/evals/PROPOSE-2.md, with the cap of 15,000 tokens", () => {
    expect(IDEAS_2.map((i) => [i.n, i.country, i.idea, i.mustHave?.label ?? null])).toEqual([
      [1, "US", "An AI tool that finds and ranks B2B leads for small sales teams.", "Apollo or ZoomInfo"],
      [2, "IN", "A UPI app for flatmates to split rent, bills and groceries.", "Splitwise"],
      [3, "GB", "Invoicing and tax returns for UK sole traders under Making Tax Digital.", null],
      [4, "IN", "A GST billing and invoicing app for small shops in India.", "Vyapar or myBillBook"],
    ]);
    expect(TOKEN_CAP_2).toBe(15_000);
  });

  it("meets the bar when at least 5 pass and the well-known name is among them", async () => {
    // Idea 4 names no Vyapar: the invented App Store finds it, and it passes.
    const { deps } = setUp({ appStore: { 4: [{ ...app(1, "Vyapar", 90_000), seller: "Vyapar Billing Labs" }] } });
    const run = await runProposeEval(deps, () => undefined, IDEAS_2);
    expect(run.stopped).toBeNull();
    const bars = run.results.map((r) => barsOf2(r, IDEAS_2.find((i) => i.n === r.n)!));
    expect(bars.map((b) => b.passing)).toEqual([6, 6, 6, 7]);
    expect(bars.map((b) => b.bar)).toEqual([true, true, true, true]);
    expect(bars.map((b) => b.must)).toEqual([true, true, null, true]);
    expect(bars.map((b) => b.both)).toEqual([true, true, true, true]);
    expect(findMustHave(run.results[0], IDEAS_2[0].mustHave!)?.product).toBe("Apollo");
    expect(findMustHave(run.results[3], IDEAS_2[3].mustHave!)).toMatchObject({ product: "Vyapar", origin: "app_store" });
  });

  it("fails an idea whose well-known name did not pass, or that has fewer than 5 passing", async () => {
    const { deps } = setUp({ broken: ["Splitwise", "Flatone", "Flattwo"] });
    const run = await runProposeEval(deps, () => undefined, IDEAS_2);
    const bars = run.results.map((r) => barsOf2(r, IDEAS_2.find((i) => i.n === r.n)!));
    // Idea 2: 3 of 6 pass, Splitwise is not among them. Idea 4 names no Vyapar or myBillBook and the App Store found none.
    expect(bars[1]).toEqual({ passing: 3, bar: false, must: false, both: false });
    expect(bars[3]).toMatchObject({ passing: 6, bar: true, must: false, both: false });
    expect(bars[0].both).toBe(true);
  });

  it("looks for the name ignoring case, spaces and punctuation, in the product, the company or the domain", async () => {
    const { deps } = setUp();
    const run = await runProposeEval(deps, () => undefined, IDEAS_2);
    const result = run.results[3];
    const named = { ...result.output!.proposals[0], product: "My Bill-Book", company: "x", domain: "gstone.example.com" };
    const edited = { ...result, output: { ...result.output!, proposals: [named, ...result.output!.proposals.slice(1)] } };
    expect(findMustHave(edited, IDEAS_2[3].mustHave!)?.product).toBe("My Bill-Book");
    expect(findMustHave(result, IDEAS_2[3].mustHave!)).toBeUndefined();
  });

  it("writes a results file the owner can read: bars, tokens, where each came from, the top 5, the rest with reasons, and no key", async () => {
    const { deps } = setUp({ broken: ["Leadfive", "Mtdsix"], appStore: { 4: [{ ...app(1, "Vyapar", 90_000), seller: "Vyapar Billing Labs" }, app(2, "Gstone", 500)] } });
    const text = renderResults2(await runProposeEval(deps, () => undefined, IDEAS_2));
    expect(text).toContain("| Idea | Country | Proposals | Passed all checks | Bar: at least 5 pass | Name that had to be among them | Found |");
    expect(text).toContain("| 1 | US | 6 | 5 | PASS | Apollo or ZoomInfo | PASS |");
    expect(text).toContain("| 3 | UK | 6 | 5 | PASS | none | - |");
    expect(text).toContain("| 4 | India | 7 | 7 | PASS | Vyapar or myBillBook | PASS |");
    expect(text).toContain("| Idea | Tokens | Seconds | Times the AI was asked | App Store candidates found |");
    expect(text).toContain("openai/gpt-oss-120b: 4 calls, 2400 prompt + 5600 completion = 8000 tokens.");
    expect(text).toContain("| all | 8000 of 15000 allowed |");
    expect(text).toContain("Where the proposals came from: 6 named by the AI (0 of them also found in the App Store) and 0 found only in the App Store.");
    expect(text).toContain("Where the proposals came from: 6 named by the AI (1 of them also found in the App Store) and 1 found only in the App Store.");
    expect(text).toContain("Name that had to be among the passing proposals (Vyapar or myBillBook): found, Vyapar (vyapar.example.com).");
    expect(text).toContain("Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no");
    expect(text).toContain("**Gstone** by Gstone Inc, gstone.example.com. Product page: https://gstone.example.com/product. AI and App Store, 500 ratings.");
    expect(text).toContain("| Product | Company | Domain | From | Product page tried | Result |");
    expect(text).toContain("| Leadfive | Leadfive Inc | leadfive.example.com | AI | https://leadfive.example.com/product | product page: the site answered with an error |");
    expect(text).toContain("Search candidates (Tavily): not used");
    expect(text).not.toContain(KEY);
    expect(text).not.toContain("<h1>");
  });

  it("stops before a call that would pass the cap, and says which ideas were not run", async () => {
    const { deps } = setUp({ cap: 5_000 });
    const run = await runProposeEval(deps, () => undefined, IDEAS_2);
    expect(run.results.length).toBeLessThan(4);
    expect(run.stopped).toContain("The token cap for the propose check 2 would be passed");
    const text = renderResults2(run);
    expect(text).toContain("STOPPED: The token cap");
    expect(text).toContain("| 4 | India | 0 | 0 | not run | Vyapar or myBillBook | not run |");
    expect(text).toContain("Not run:");
    expect(tokensOf(deps.ledger.total())).toBeLessThanOrEqual(5_000);
  });

  it("saves only names, domains and addresses of the passing proposals for the facts check", async () => {
    const { deps } = setUp({ broken: ["Mtdsix"] });
    const saved = savedForFacts(await runProposeEval(deps, () => undefined, IDEAS_2));
    expect(saved.map((s) => [s.n, s.passing.length])).toEqual([[1, 6], [2, 6], [3, 5], [4, 6]]);
    expect(saved[2].passing[0]).toEqual({ company: "Mtdone Inc", product: "Mtdone", domain: "mtdone.example.com", productPage: "https://mtdone.example.com/product", origin: "ai" });
    expect(JSON.stringify(saved)).not.toContain("<h1>");
  });
});
