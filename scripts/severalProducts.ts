import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseReportFile } from "../src/lib/report/file";
import type { Report } from "../src/lib/report/types";
import type { RunRecord } from "../src/lib/run/types";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import type { SavedCompetitor } from "../src/lib/samples/priceFit";
import { withSeveralProductsMarked } from "../src/lib/samples/severalProducts";

// Puts the published samples through the rule of RR-55 (a price that may be for any of several products of its company is marked), from their saved files and the saved runs that made them
// (.cache/samples, never committed): no network, no AI, no key.
//
//   npx tsx scripts/severalProducts.ts           says which prices would be marked and which would not, and writes nothing
//   npx tsx scripts/severalProducts.ts --write   also writes the files that gain a mark

const write = process.argv.includes("--write");

for (const sample of SAMPLES) {
  const path = `public${sampleFile(sample.id)}`;
  const text = readFileSync(path, "utf8");
  const opened = parseReportFile(text);
  if (!opened.ok) throw new Error(`${path}: ${opened.message}`);
  const file = JSON.parse(text) as { report: Report };

  const cache = `.cache/samples/${sample.id}.json`;
  if (!existsSync(cache)) throw new Error(`${cache} is needed: it holds the saved pages of this sample.`);
  const { run } = JSON.parse(readFileSync(cache, "utf8")) as { run: RunRecord };
  const saved: Record<string, SavedCompetitor> = {};
  for (const c of run.confirmed ?? []) saved[c.product] = { company: c.company, pages: run.evidence?.pages[c.domain]?.pages ?? [] };

  const result = withSeveralProductsMarked(file.report, saved);
  console.log(`\n${sample.id}`);
  for (const m of result.marked) console.log(`  MARKED ${m.claimId} | ${m.competitor} | ${m.plan} | ${m.text}\n         products its pages name: ${m.products.join(", ")}`);
  for (const c of result.clear) console.log(`  clear  ${c.claimId} | ${c.competitor} | ${c.plan}`);
  console.log(`  ${result.marked.length} marked, ${result.clear.length} not.`);

  if (write && result.marked.length > 0) {
    writeFileSync(path, `${JSON.stringify({ ...file, report: result.report }, null, 2)}\n`);
    console.log(`  wrote ${path}`);
  }
}
console.log("\nTokens used: 0 (no AI, no network).");
