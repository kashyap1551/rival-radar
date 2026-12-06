import { existsSync, writeFileSync } from "node:fs";
import { createBudget } from "../src/lib/ai/budget";
import { createGroqClient } from "../src/lib/ai/groq";
import { Ledger, tokensOf } from "../src/lib/ai/ledger";
import { MissingSettingError, optionalSetting, requireSetting } from "../src/lib/config";
import { barsOf, renderResults, runProposeEval, TOKEN_CAP } from "../src/lib/eval/propose";
import { ROUTE_AI_LIMITS } from "../src/lib/intake/serve";
import { createTavilyClient } from "../src/lib/sources/tavily";
import { createWebsiteReader } from "../src/lib/sources/website";

// npm run eval -- propose
// LIVE: asks Groq for competitors for 3 ideas and reads the competitors' websites (docs/evals/PROPOSE-1.md), within a cap of 20,000 tokens.
// The keys come from process.env (npm loads .env.local into it at start) and are never printed. Prints the tokens it used.

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0] !== "propose") {
    console.log("Usage: npm run eval -- propose");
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

  const ledger = new Ledger();
  const budget = createBudget([{ label: "the propose check", limit: TOKEN_CAP, used: () => tokensOf(ledger.total()) }]);
  const ai = createGroqClient({ apiKey, ledger, budget, ...ROUTE_AI_LIMITS, onWait: (message) => console.log(message) });
  console.log(`Search candidates (Tavily): ${searchKey ? "key set, will be used" : "no key set, not used"}`);

  const run = await runProposeEval(
    { ai, ledger, web: createWebsiteReader(), tavily: searchKey ? createTavilyClient({ apiKey: searchKey }) : null, now: () => Date.now() },
    (line) => console.log(line),
  );

  // A second run never overwrites the first.
  let out = "docs/evals/PROPOSE-1-results.md";
  for (let n = 2; existsSync(out); n++) out = `docs/evals/PROPOSE-1-results-${n}.md`;
  writeFileSync(out, renderResults(run), "utf8");

  console.log("Tokens used:");
  for (const line of ledger.lines()) console.log(`  ${line}`);
  for (const r of run.results) {
    const bars = barsOf(r);
    console.log(`  idea ${r.n}: ${r.output ? `${bars.passing} passed all checks; bar 1 ${bars.bar1 ? "PASS" : "FAIL"}, bar 2 ${bars.bar2 ? "PASS" : "FAIL"}` : "not run"}; ${r.tokens} tokens, ${r.seconds.toFixed(1)} s`);
  }
  console.log(`Tokens used in all: ${tokensOf(ledger.total())} of ${TOKEN_CAP}`);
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
