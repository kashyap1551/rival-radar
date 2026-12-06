import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createBudget } from "../src/lib/ai/budget";
import { createGroqClient } from "../src/lib/ai/groq";
import { Ledger, tokensOf } from "../src/lib/ai/ledger";
import { MissingSettingError, optionalSetting, requireSetting } from "../src/lib/config";
import { barsOf, IDEAS, renderResults, runProposeEval, TOKEN_CAP } from "../src/lib/eval/propose";
import { barsOf2, IDEAS_2, renderResults2, savedForFacts, TOKEN_CAP_2 } from "../src/lib/eval/propose2";
import { ROUTE_AI_LIMITS } from "../src/lib/intake/serve";
import { createAppStoreClient } from "../src/lib/sources/appstore";
import { createTavilyClient } from "../src/lib/sources/tavily";
import { createWebsiteReader } from "../src/lib/sources/website";

// npm run eval -- propose    (docs/evals/PROPOSE-1.md: 3 ideas, cap 20,000 tokens)
// npm run eval -- propose2   (docs/evals/PROPOSE-2.md: 4 ideas, cap 15,000 tokens)
// LIVE: asks Groq for competitors and reads the competitors' websites (and, for propose2, the App Store's search). The keys come from
// process.env (npm loads .env.local into it at start) and are never printed. Prints the tokens it used.

const USAGE = "Usage: npm run eval -- propose | propose2";

/** A second run never overwrites the first. */
function freeName(first: string, later: (n: number) => string): string {
  let out = first;
  for (let n = 2; existsSync(out); n++) out = later(n);
  return out;
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const which = args[0];
  if (args.length !== 1 || (which !== "propose" && which !== "propose2")) {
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
