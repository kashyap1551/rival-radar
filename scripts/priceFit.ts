import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseReportFile } from "../src/lib/report/file";
import type { Report } from "../src/lib/report/types";
import type { RunRecord } from "../src/lib/run/types";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import { withoutOtherProductPrices, type SavedCompetitor } from "../src/lib/samples/priceFit";

// Puts the published samples through the rule that a price is for the product the report is about (RR-45), from their saved files and the saved runs that made them (.cache/samples, never committed):
// no network, no AI, no key.
//
//   npx tsx scripts/priceFit.ts           says what each sample would keep and lose, and writes nothing
//   npx tsx scripts/priceFit.ts --write   also writes the files that lose something

const write = process.argv.includes("--write");

for (const sample of SAMPLES) {
  const path = `public${sampleFile(sample.id)}`;
  const text = readFileSync(path, "utf8");
  const opened = parseReportFile(text);
  if (!opened.ok) throw new Error(`${path}: ${opened.message}`);
  // The file's own object, so that the order of its keys stays.
  const file = JSON.parse(text) as { report: Report };

  const cache = `.cache/samples/${sample.id}.json`;
  if (!existsSync(cache)) throw new Error(`${cache} is needed: it holds the saved pages of this sample.`);
  const { run } = JSON.parse(readFileSync(cache, "utf8")) as { run: RunRecord };
  const saved: Record<string, SavedCompetitor> = {};
  for (const c of run.confirmed ?? []) saved[c.product] = { company: c.company, pages: run.evidence?.pages[c.domain]?.pages ?? [] };

  const result = withoutOtherProductPrices(file.report, saved);
  const gone = new Set(result.removed.map((c) => c.id));

  console.log(`\n${sample.id}`);
  for (const row of file.report.pricing) {
    for (const plan of row.plans) console.log(`  ${gone.has(plan.claimId) ? "left out" : "kept    "} ${plan.claimId} | ${row.competitor} | ${plan.name} | ${file.report.claims.find((c) => c.id === plan.claimId)?.text}`);
  }
  console.log(`  ${result.removed.length} left out.`);

  if (write && result.removed.length > 0) {
    writeFileSync(path, `${JSON.stringify({ ...file, report: result.report }, null, 2)}\n`);
    console.log(`  wrote ${path}`);
  }
}
console.log("\nTokens used: 0 (no AI, no network).");
