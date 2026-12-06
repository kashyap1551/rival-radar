import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createBudget } from "../src/lib/ai/budget";
import { createGroqClient } from "../src/lib/ai/groq";
import { Ledger, tokensOf } from "../src/lib/ai/ledger";
import { MODELS } from "../src/lib/ai/models";
import type { MarketState } from "../src/lib/day0/types";
import { CAPS, day0Competitors, renderFactsResults, runFactsEval, barsOf as factsBarsOf, type EvalCompetitor, type EvalMarket } from "../src/lib/eval/facts";
import { readCompetitorPages } from "../src/lib/facts/pages";
import { createMemoryCache } from "../src/lib/sources/cache";
import { createWaybackClient } from "../src/lib/sources/wayback";
import { MissingSettingError, optionalSetting, requireSetting } from "../src/lib/config";
import { barsOf, IDEAS, renderResults, runProposeEval, TOKEN_CAP } from "../src/lib/eval/propose";
import { barsOf2, IDEAS_2, renderResults2, savedForFacts, TOKEN_CAP_2 } from "../src/lib/eval/propose2";
import { ROUTE_AI_LIMITS } from "../src/lib/intake/serve";
import { createAppStoreClient } from "../src/lib/sources/appstore";
import { createTavilyClient } from "../src/lib/sources/tavily";
import { createWebsiteReader } from "../src/lib/sources/website";

// npm run eval -- propose    (docs/evals/PROPOSE-1.md: 3 ideas, cap 20,000 tokens)
// npm run eval -- propose2   (docs/evals/PROPOSE-2.md: 4 ideas, cap 15,000 tokens)
// npm run eval -- facts      (docs/evals/FACTS-1.md: 3 markets, cap 90,000 tokens: 60,000 on qwen, 30,000 on gpt-oss-20b)
// LIVE: asks Groq for competitors and reads the competitors' websites (and, for propose2, the App Store's search). The keys come from
// process.env (npm loads .env.local into it at start) and are never printed. Prints the tokens it used.

const USAGE = "Usage: npm run eval -- propose | propose2 | facts";

/** A second run never overwrites the first. */
function freeName(first: string, later: (n: number) => string): string {
  let out = first;
  for (let n = 2; existsSync(out); n++) out = later(n);
  return out;
}


/** The highest-numbered saved result of the last propose2 run: day0/raw/propose-2.json, propose-2-2.json, ... */
function latestProposeFile(): string | null {
  if (!existsSync("day0/raw")) return null;
  const files = readdirSync("day0/raw").filter((f) => /^propose-2(-\d+)?\.json$/.test(f));
  const number = (f: string) => Number(/-(\d+)\.json$/.exec(f)?.[1] ?? 1);
  files.sort((a, b) => number(a) - number(b));
  const last = files.at(-1);
  return last ? `day0/raw/${last}` : null;
}

async function runFacts(apiKey: string): Promise<number> {
  const ledger = new Ledger();
  const used = (model: string) => () => tokensOf(ledger.usage(model));
  const budget = createBudget([
    { label: "the facts check", limit: CAPS.total, used: () => tokensOf(ledger.total()) },
    { label: "the facts check on qwen/qwen3.8-27b", limit: CAPS.qwen, used: used(MODELS.qwen), model: MODELS.qwen },
    { label: "the facts check on openai/gpt-oss-20b", limit: CAPS.small, used: used(MODELS.gptOss20b), model: MODELS.gptOss20b },
  ]);
  const ai = createGroqClient({ apiKey, ledger, budget, onWait: (message) => console.log(message) });
  const web = createWebsiteReader();
  const wayback = createWaybackClient({ cache: createMemoryCache(), timeoutMs: 8_000, retryDelaysMs: [] });

  const markets: EvalMarket[] = [];
  // US and India: the pages Day 0 saved. A competitor with no saved page at all is read live.
  for (const [id, name] of [["us", "US"], ["in", "India"]] as const) {
    const file = `day0/raw/${id}/state.json`;
    if (!existsSync(file)) {
      console.log(`${name}: ${file} is missing, so this market cannot be run.`);
      markets.push({ id, name, competitors: [] });
      continue;
    }
    const competitors: EvalCompetitor[] = [];
    for (const c of day0Competitors(JSON.parse(readFileSync(file, "utf8")) as MarketState)) {
      if (c.pages.length > 0) competitors.push(c);
      else {
        console.log(`${name}: ${c.name} has no saved page; reading it live`);
        const read = await readCompetitorPages({ domain: c.domain, productPage: "" }, { web, wayback });
        competitors.push({ ...c, from: "live", pages: read.pages, notes: read.notes });
      }
    }
    markets.push({ id, name, competitors });
  }

  // UK: the first 5 passing proposals of the Making Tax Digital idea, read live.
  const proposeFile = latestProposeFile();
  const uk: EvalCompetitor[] = [];
  if (!proposeFile) console.log("UK: no day0/raw/propose-2*.json found, so this market cannot be run.");
  else {
    const saved = JSON.parse(readFileSync(proposeFile, "utf8")) as { n: number; passing: { product: string; domain: string; productPage: string }[] }[];
    for (const p of (saved.find((s) => s.n === 3)?.passing ?? []).slice(0, 5)) {
      console.log(`UK: reading the pages of ${p.product}`);
      const read = await readCompetitorPages({ domain: p.domain, productPage: p.productPage }, { web, wayback });
      uk.push({ name: p.product, domain: p.domain, from: "live", pages: read.pages, notes: read.notes });
    }
  }
  markets.push({ id: "uk", name: "UK", competitors: uk });

  const run = await runFactsEval({ ai, ledger, now: () => Date.now() }, markets, (line) => console.log(line));
  const out = freeName("docs/evals/FACTS-1-results.md", (n) => `docs/evals/FACTS-1-results-${n}.md`);
  writeFileSync(out, renderFactsResults(run), "utf8");
  // The full outcomes, for the owner: never committed.
  mkdirSync("day0/raw", { recursive: true });
  writeFileSync(freeName("day0/raw/facts-1.json", (n) => `day0/raw/facts-1-${n}.json`), `${JSON.stringify(run, null, 2)}\n`, "utf8");

  console.log("Tokens used:");
  for (const line of ledger.lines()) console.log(`  ${line}`);
  for (const market of run.markets) {
    const b = factsBarsOf(market);
    console.log(`  ${market.name}: ${b.aiClaims} claims, ${b.refusedByCode} refused by code (${(b.refusedRate * 100).toFixed(1)}%), bar 1 ${b.bar1 ? "PASS" : "FAIL"}; ${b.keptQuotes} kept quotes, ${b.quotesNotFound} not found, bar 2 ${b.bar2 ? "PASS" : "FAIL"}; ${market.seconds.toFixed(1)} s`);
  }
  console.log(`Tokens used in all: ${tokensOf(ledger.total())} of ${CAPS.total}`);
  console.log(`Results: ${out}`);
  if (run.stopped) console.log(`STOPPED: ${run.stopped}`);
  return run.stopped ? 2 : 0;
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const which = args[0];
  if (args.length !== 1 || (which !== "propose" && which !== "propose2" && which !== "facts")) {
    console.log(USAGE);
    return 1;
  }

  let apiKey: string;
  try {
    apiKey = requireSetting("GROQ_API_KEY");
  } catch (error) {
    if (!(error instanceof MissingSettingError)) throw error;
    console.log(`OWNER: add the Groq key to .env.local. ${error.message}`);
    console.log("Tokens used: 0");
    return 2;
  }
  if (which === "facts") return runFacts(apiKey);
  const searchKey = optionalSetting("TAVILY_API_KEY");

  const cap = which === "propose" ? TOKEN_CAP : TOKEN_CAP_2;
  const ledger = new Ledger();
  const budget = createBudget([{ label: which === "propose" ? "the propose check" : "the propose check 2", limit: cap, used: () => tokensOf(ledger.total()) }]);
  const ai = createGroqClient({ apiKey, ledger, budget, ...ROUTE_AI_LIMITS, onWait: (message) => console.log(message) });
  console.log(`Search candidates (Tavily): ${searchKey ? "key set, will be used" : "no key set, not used"}`);

  const deps = {
    ai,
    ledger,
    web: createWebsiteReader(),
    tavily: searchKey ? createTavilyClient({ apiKey: searchKey }) : null,
    // Check 1 was run before the App Store was searched; check 2 searches it, as the live product does.
    appStore: which === "propose2" ? createAppStoreClient() : null,
    now: () => Date.now(),
  };
  const run = await runProposeEval(deps, (line) => console.log(line), which === "propose" ? IDEAS : IDEAS_2);

  let out: string;
  if (which === "propose") {
    out = freeName("docs/evals/PROPOSE-1-results.md", (n) => `docs/evals/PROPOSE-1-results-${n}.md`);
    writeFileSync(out, renderResults(run), "utf8");
  } else {
    out = freeName("docs/evals/PROPOSE-2-results.md", (n) => `docs/evals/PROPOSE-2-results-${n}.md`);
    writeFileSync(out, renderResults2(run), "utf8");
    // For the facts check: names, domains and addresses only, in a folder that is never committed.
    mkdirSync("day0/raw", { recursive: true });
    writeFileSync(freeName("day0/raw/propose-2.json", (n) => `day0/raw/propose-2-${n}.json`), `${JSON.stringify(savedForFacts(run), null, 2)}\n`, "utf8");
  }

  console.log("Tokens used:");
  for (const line of ledger.lines()) console.log(`  ${line}`);
  for (const r of run.results) {
    let verdict = "not run";
    if (r.output && which === "propose") {
      const bars = barsOf(r);
      verdict = `${bars.passing} passed all checks; bar 1 ${bars.bar1 ? "PASS" : "FAIL"}, bar 2 ${bars.bar2 ? "PASS" : "FAIL"}`;
    } else if (r.output) {
      const idea = IDEAS_2.find((i) => i.n === r.n)!;
      const bars = barsOf2(r, idea);
      verdict = `${bars.passing} passed all checks; bar ${bars.bar ? "PASS" : "FAIL"}${bars.must === null ? "" : `, ${idea.mustHave!.label} ${bars.must ? "found" : "NOT found"}`}; AI asked ${r.output.asked} time(s), ${r.output.appStoreCandidates} App Store candidates`;
    }
    console.log(`  idea ${r.n}: ${verdict}; ${r.tokens} tokens, ${r.seconds.toFixed(1)} s`);
  }
  console.log(`Tokens used in all: ${tokensOf(ledger.total())} of ${cap}`);
  console.log(`Results: ${out}`);
  if (run.stopped) console.log(`STOPPED: ${run.stopped}`);
  return run.stopped ? 2 : 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.log(`The check broke: ${error instanceof Error ? (error.stack ?? error.message) : "unknown failure"}`);
    process.exit(1);
  },
);
