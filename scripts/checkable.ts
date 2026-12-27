import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { LOW_STAR } from "../src/lib/samples/checkable";
import { countedInSample } from "../src/lib/samples/checkable";
import { parseReportFile } from "../src/lib/report/file";
import { sumsRead } from "../src/lib/report/sums";
import { unmatchedSums } from "../src/lib/brief/sums";
import type { Report } from "../src/lib/report/types";
import type { RunRecord } from "../src/lib/run/types";

// RR-77: what the saved run behind each published sample holds and the sample does not show: the sums its pages printed that name no plan, and which reviews and comments each count
// counts (their address, stars and day, never their words). Every count must come out as published, or the source is left as it is. No AI, no network, no key.
//
//   npx tsx scripts/checkable.ts           says what it would add, and writes nothing
//   npx tsx scripts/checkable.ts --write   also writes public/samples/<id>.json

const write = process.argv.includes("--write");
for (const id of ["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]) {
  const path = `public/samples/${id}.json`;
  const text = readFileSync(path, "utf8");
  const opened = parseReportFile(text);
  if (!opened.ok) throw new Error(`${path}: ${opened.message}`);
  const file = JSON.parse(text) as { report: Report };
  const cache = `.cache/samples/${id}.json`;
  if (!existsSync(cache)) throw new Error(`${cache} is needed: it holds the saved run of this sample.`);
  const { run } = JSON.parse(readFileSync(cache, "utf8")) as { run: RunRecord };

  const { voice, listed, left } = countedInSample(file.report, run);
  const read = (run.confirmed ?? []).flatMap((c) => sumsRead(c.product, run.evidence?.facts[c.domain]?.dropped ?? [], run.evidence?.pages[c.domain]?.pages ?? []));
  // A sample keeps only the sums it shows: those of a company that no price was matched for.
  const sums = unmatchedSums({ ...file.report, sums: read }).flatMap((c) => c.sums);
  console.log(`\n${id}: ${listed} counts listed (poor means ${LOW_STAR} stars or fewer), ${left.length} left as they are`);
  for (const line of left) console.log(`  left   ${line}`);
  for (const s of sums) console.log(`  sum    ${s.competitor} | ${s.quote}`);
  if (write) {
    writeFileSync(path, `${JSON.stringify({ ...file, report: { ...file.report, voice, ...(sums.length > 0 ? { sums } : {}) } }, null, 2)}\n`);
    console.log(`  wrote ${path}`);
  }
}
