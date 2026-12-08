import { readFileSync } from "node:fs";
import { parseReportFile } from "../report/file";
import { sampleFile, SAMPLES } from "../samples/list";
import type { WeeklySample } from "./run";

// The competitors the weekly check reads: those of the three saved samples, with the product page each report read. The samples are only read here, never changed (RR-21).

export function weeklySamples(): WeeklySample[] {
  return SAMPLES.map(({ id, countries }) => {
    const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
    if (!opened.ok) throw new Error(`${id}: ${opened.message}`);
    const { competitors, sources } = opened.report;
    return {
      id,
      countries,
      competitors: competitors.map(({ name, domain }) => ({ name, domain, productPage: sources.used.find((s) => s.what === `${name}: product page` && !s.readFromArchive)?.url ?? "" })),
    };
  });
}
