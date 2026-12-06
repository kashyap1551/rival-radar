import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COUNTRY_NAMES, ideaProblem, isCountry } from "@/lib/intake/types";
import { exportReportJson, parseReportFile } from "@/lib/report/file";
import { assembleReport } from "@/lib/report/assemble";
import { sampleById, sampleFile, SAMPLES } from "@/lib/samples/list";
import { LESSONS, NOW, readRunWithOfferAndSelling } from "./helpers/reportRun";

// RR-06, part D: the three sample reports. The list is fixed (docs/evals/SAMPLES-1.md); a file in public/samples, once committed, must be a report that the site can open.

describe("the list of sample reports", () => {
  it("holds the three ideas, one for each country that comes first, with ids that make a web address", () => {
    expect(SAMPLES.map((s) => s.countries)).toEqual([["US"], ["IN"], ["GB"]]);
    expect(new Set(SAMPLES.map((s) => s.id)).size).toBe(3);
    for (const sample of SAMPLES) {
      expect(sample.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(sampleFile(sample.id)).toBe(`/samples/${sample.id}.json`);
      expect(sampleById(sample.id)).toBe(sample);
    }
    expect(sampleById("nothing")).toBeUndefined();
  });

  it("holds ideas that the start page would accept, for countries that exist", () => {
    for (const sample of SAMPLES) {
      expect(ideaProblem(sample.idea), sample.id).toBeNull();
      for (const country of sample.countries) {
        expect(isCountry(country)).toBe(true);
        expect(COUNTRY_NAMES[country]).toBeTruthy();
      }
    }
  });

  it("holds titles that name the country, and ideas that the eval file holds word for word once it is written", () => {
    // docs/evals/SAMPLES-1.md is committed before any live call (part E), so that the ideas were fixed first.
    const eval1 = existsSync("docs/evals/SAMPLES-1.md") ? readFileSync("docs/evals/SAMPLES-1.md", "utf8") : null;
    for (const sample of SAMPLES) {
      expect(sample.title).toContain(`(${COUNTRY_NAMES[sample.countries[0]]})`);
      if (eval1) expect(eval1, sample.id).toContain(sample.idea);
    }
  });
});

describe("the files in public/samples", () => {
  it("opens every file that is there as a saved report, for the idea and the country of its sample", () => {
    for (const sample of SAMPLES) {
      const path = `public${sampleFile(sample.id)}`;
      if (!existsSync(path)) continue;
      const opened = parseReportFile(readFileSync(path, "utf8"));
      expect(opened.ok, `${path}: ${opened.ok ? "" : opened.message}`).toBe(true);
      if (!opened.ok) continue;
      expect(opened.report.idea).toBe(sample.idea);
      expect(opened.report.countries).toEqual(sample.countries);
      expect(opened.report.mode).toBe("full");
    }
  });

  it("is a file that a report can be saved to and opened from again, without change", () => {
    const run = readRunWithOfferAndSelling();
    const report = assembleReport({ ...run, evidence: { ...run.evidence!, lessons: LESSONS } });
    const text = exportReportJson(report, new Date(NOW));
    const opened = parseReportFile(text);
    expect(opened.ok && opened.report).toEqual(report);
  });
});
