import { MissingSettingError, requireSetting } from "../src/lib/config";
import { runDay0 } from "../src/lib/day0/run";

// npm run day0 [-- --resume] [-- --market us|in]
// LIVE: reads public websites, the web archive, the App Store and Hacker News, and asks Groq, within the token caps of
// src/lib/day0/run.ts. The key comes from process.env (npm loads .env.local into it at start). Prints the tokens it used.

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const at = args.indexOf("--market");
  const only = at === -1 ? undefined : args[at + 1];
  const unknown = args.filter((a, i) => a !== "--resume" && a !== "--market" && !(at !== -1 && i === at + 1));
  if (unknown.length > 0 || (at !== -1 && only !== "us" && only !== "in")) {
    console.log("Usage: npm run day0 [-- --resume] [-- --market us|in]");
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

  const outcome = await runDay0({
    apiKey,
    resume: args.includes("--resume"),
    only: only as "us" | "in" | undefined,
    directory: "day0",
    cacheDirectory: ".cache",
    log: (line) => console.log(line),
  });
  if (outcome.stopped) console.log(`STOPPED: ${outcome.stopped}\nContinue later with: npm run day0 -- --resume`);
  else if (outcome.incomplete) console.log("Some steps failed. Try them again with: npm run day0 -- --resume");
  console.log("Report: day0/DAY0-REPORT.md");
  return outcome.stopped ? 2 : outcome.incomplete ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.log(`The Day 0 test broke: ${error instanceof Error ? (error.stack ?? error.message) : "unknown failure"}`);
    process.exit(1);
  },
);
