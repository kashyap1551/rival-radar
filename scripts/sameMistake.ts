import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseReportFile } from "../src/lib/report/file";
import type { Report } from "../src/lib/report/types";
import type { RunRecord } from "../src/lib/run/types";
import { withoutOtherLineFacts } from "../src/lib/samples/lineFit";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import { otherCurrencies, periodProblems } from "../src/lib/samples/priceChecks";
import { withoutOtherProductPrices, type SavedCompetitor } from "../src/lib/samples/priceFit";

// Looks in every published sample for the kind of error RR-45 found in one (RR-46): a price, fact, change or feature from another of the company's product lines, a price in another currency,
// a price shown for another period than its words give. From the saved files and the saved runs that made them (.cache/samples, never committed): no network, no AI, no key.
//
//   npx tsx scripts/sameMistake.ts           says what it finds, and writes nothing
//   npx tsx scripts/sameMistake.ts --write   also writes the files that lose something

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

  const prices = withoutOtherProductPrices(file.report, saved);
  const facts = withoutOtherLineFacts(prices.report, saved);

  console.log(`\n${sample.id}`);
  for (const c of [...prices.removed, ...facts.removed]) console.log(`  another line   ${c.id} | ${c.competitor} | ${c.sourceUrl} | ${c.text}`);
  for (const p of otherCurrencies(facts.report)) console.log(`  other currency ${p.id} | ${p.competitor} | ${p.currency}`);
  for (const p of periodProblems(facts.report)) console.log(`  period ${p.problem === "contradicted" ? "CONTRADICTED" : "not in the quote"} ${p.id} | ${p.competitor} | ${p.value} a ${p.period}`);
  console.log(`  ${prices.removed.length + facts.removed.length} from another line.`);

  if (write && prices.removed.length + facts.removed.length > 0) {
    writeFileSync(path, `${JSON.stringify({ ...file, report: facts.report }, null, 2)}\n`);
    console.log(`  wrote ${path}`);
  }
}
console.log("\nTokens used: 0 (no AI, no network).");
