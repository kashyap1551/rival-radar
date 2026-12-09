import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { REPORT_VIEW } from "../src/app/wording";
import { parseReportFile } from "../src/lib/report/file";
import { dropRepeats } from "../src/lib/report/lessons";
import { sampleFile, SAMPLES } from "../src/lib/samples/list";
import { accessible, headlineOf, showSection, watch } from "./helpers";

// RR-08: the India and UK samples are served as published, read-only. Their runs of docs/evals/SAMPLES-3.md did not finish (RR-08 report), so the files are still those of RR-06; the test is ready for the files that a finished run writes. A sample made after one lesson for each complaint was built (part B3) holds no lesson
// whose cited ids are all cited by another lesson of the same kind. Nothing here reaches a step route, another host or an AI. Screenshots go to screenshots/rr-08/ (not kept in git).

/** When part B3 was committed: a sample report made after it was written with the rule. */
const B3_COMMITTED = "2026-12-07T01:09:19Z";

for (const id of ["in-gst-billing", "uk-mtd-bookkeeping"]) {
  const sample = SAMPLES.find((s) => s.id === id)!;
  for (const theme of ["light", "dark"] as const) {
    test.describe(`${id}, ${theme}`, () => {
      test.beforeEach(async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme });
      });

      test("opens as published, every id a lesson cites is in the file, and a report made after part B3 has one lesson for each complaint", async ({ page, baseURL }, info) => {
        const path = `public${sampleFile(id)}`;
        test.skip(!existsSync(path), "this sample is not published");
        const opened = parseReportFile(readFileSync(path, "utf8"));
        if (!opened.ok) throw new Error(`${path}: ${opened.message}`);
        const known = new Set([...opened.report.claims.map((c) => c.id), ...opened.report.counted.map((n) => n.id)]);
        for (const lesson of opened.report.lessons) for (const cited of lesson.claimIds) expect(known.has(cited), `${cited} is in the report`).toBe(true);
        if (Date.parse(opened.report.createdAt) >= Date.parse(B3_COMMITTED)) {
          expect(dropRepeats(opened.report.lessons).dropped.map((l) => l.text), "lessons that repeat another").toEqual([]);
        }

        const seen = watch(page, baseURL!);
        await seen.start();
        await page.goto(`/samples/${id}`, { waitUntil: "networkidle" });
        await expect(page.getByRole("heading", { level: 1, name: headlineOf(opened.report) })).toBeVisible();
        await expect(page.getByText(sample.title, { exact: true })).toBeVisible();
        await showSection(page, "lessons");
        await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
        await expect(page.getByText(REPORT_VIEW.counted, { exact: true }).filter({ visible: true }).first()).toBeVisible();
        await accessible(page);
        await page.screenshot({ path: `screenshots/rr-08/sample-${id}-${info.project.name}-${theme}.png`, fullPage: true });
        expect(seen.outside, "requests to other hosts").toEqual([]);
        expect(seen.problems, "console errors and page errors").toEqual([]);
      });
    });
  }
}
