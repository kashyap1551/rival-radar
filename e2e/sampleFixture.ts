import { assembleReport } from "../src/lib/report/assemble";
import { exportReportJson } from "../src/lib/report/file";
import { LESSONS, NOW, readRunWithOfferAndSelling } from "../tests/helpers/reportRun";

/** A saved report file as `npm run sample` writes one, built from the invented world of the unit tests. Only the e2e specs use it, to stand in for a published sample. */
export function sampleFileText(): string {
  const run = readRunWithOfferAndSelling();
  const report = assembleReport({ ...run, evidence: { ...run.evidence!, lessons: LESSONS } });
  return exportReportJson(report, new Date(NOW));
}
