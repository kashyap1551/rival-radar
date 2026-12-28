import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { assembleReport } from "../src/lib/report/assemble";
import { parseReportFile } from "../src/lib/report/file";
import type { RunRecord } from "../src/lib/run/types";

// RR-85: which parts of each sample's idea were found in what its saved run read. The sample keeps quotes and not whole pages, so this is worked out from the run, by the same code that
// puts a new report together, and only `searched` is added: no quote, date, source or count of the sample is touched. No AI, no network, no key.
//
//   npx tsx scripts/searched.ts           says what it would add, and writes nothing
//   npx tsx scripts/searched.ts --write   also writes public/samples/<id>.json

const write = process.argv.includes("--write");
for (const id of ["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]) {
  const path = `public/samples/${id}.json`;
  const text = readFileSync(path, "utf8");
  const opened = parseReportFile(text);
  if (!opened.ok) throw new Error(`${path}: ${opened.message}`);
  const cache = `.cache/samples/${id}.json`;
  if (!existsSync(cache)) throw new Error(`${cache} is needed: it holds the saved run of this sample.`);
  const { run } = JSON.parse(readFileSync(cache, "utf8")) as { run: RunRecord };
  const { searched } = assembleReport(run);
  console.log(`${id}: ${JSON.stringify(searched)}`);
  if (write && searched) {
    const file = JSON.parse(text) as { report: object };
    writeFileSync(path, `${JSON.stringify({ ...file, report: { ...file.report, searched } }, null, 2)}\n`);
    console.log(`  wrote ${path}`);
  }
}
