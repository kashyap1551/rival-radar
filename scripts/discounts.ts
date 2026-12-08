import { readFileSync, writeFileSync } from "node:fs";
import { parseReportFile } from "../src/lib/report/file";
import type { Report } from "../src/lib/report/types";
import { withoutDiscountPrices } from "../src/lib/samples/discounts";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";

// Puts the published samples through today's discount rule (RR-16b, part C), from their saved files only: no network, no AI, no key.
//
//   npx tsx scripts/discounts.ts           says what each sample would keep and lose, and writes nothing
//   npx tsx scripts/discounts.ts --write   also writes the files that lose something

const write = process.argv.includes("--write");

for (const sample of SAMPLES) {
  const path = `public${sampleFile(sample.id)}`;
  const text = readFileSync(path, "utf8");
  const opened = parseReportFile(text);
  if (!opened.ok) throw new Error(`${path}: ${opened.message}`);
  // The file's own object, so that the order of its keys stays.
  const file = JSON.parse(text) as { report: Report };
  const result = withoutDiscountPrices(file.report);
  const gone = new Set(result.changes.map((c) => c.id));

  console.log(`\n${sample.id}`);
  for (const change of [...file.report.positioning.flatMap((p) => p.changes), ...file.report.pricing.flatMap((p) => p.priceMoves)]) {
    console.log(`  ${gone.has(change.id) ? "dropped" : "kept   "} ${change.id} ${change.field} | ${change.competitor} | ${change.text}`);
  }
  for (const sentence of [...result.counted, ...result.summary]) console.log(`  also goes: ${sentence}`);

  if (write && result.changes.length > 0) {
    writeFileSync(path, `${JSON.stringify({ ...file, report: result.report }, null, 2)}\n`);
    console.log(`  wrote ${path}`);
  }
}
