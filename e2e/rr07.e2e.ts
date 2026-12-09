import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { HOME, PLANS, REPORT_VIEW } from "../src/app/wording";
import { parseReportFile } from "../src/lib/report/file";
import { sampleFile, SAMPLES } from "../src/lib/samples/list";
import { accessible, headlineOf, showSection, watch } from "./helpers";

// RR-07: what a person can now see. The US sample, made again with the new lessons, shows "Picked by code" next to a recent review or comment that code picked as an example of a counted
// topic (it is not a count); the home and plans pages carry the reviewer's wording. The published file is served as it is; nothing here reaches a step route, another host or an AI.
// Screenshots go to screenshots/rr-07/ (not kept in git).

const US = SAMPLES[0];

for (const theme of ["light", "dark"] as const) {
  test.describe(theme, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
    });

    test("the new US sample report opens, and a lesson's evidence shows a text that code picked, marked as picked and not as a count", async ({ page, baseURL }, info) => {
      const path = `public${sampleFile(US.id)}`;
      test.skip(!existsSync(path), "this sample is not published yet");
      const opened = parseReportFile(readFileSync(path, "utf8"));
      if (!opened.ok) throw new Error(`${path}: ${opened.message}`);
      const examples = opened.report.counted.filter((n) => n.example);
      expect(examples.length, "the new sample holds picked texts").toBeGreaterThan(0);
      // Every id that a lesson cites exists in the file: a picked text is one of them.
      const known = new Set([...opened.report.claims.map((c) => c.id), ...opened.report.counted.map((n) => n.id)]);
      for (const lesson of opened.report.lessons) for (const id of lesson.claimIds) expect(known.has(id), `${id} is in the report`).toBe(true);
      const cited = opened.report.lessons.flatMap((l) => l.claimIds).filter((id) => examples.some((n) => n.id === id));
      expect(cited.length, "a lesson cites a picked text").toBeGreaterThan(0);

      const seen = watch(page, baseURL!);
      await seen.start();
      await page.goto(`/samples/${US.id}`, { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { level: 1, name: headlineOf(opened.report) })).toBeVisible();
      await expect(page.getByText(US.title, { exact: true })).toBeVisible();
      await showSection(page, "lessons");
      await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
      const picked = page.getByText(REPORT_VIEW.picked, { exact: true }).filter({ visible: true });
      await expect(picked.first()).toBeVisible();
      await expect(page.getByText(REPORT_VIEW.counted, { exact: true }).filter({ visible: true }).first()).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-07/sample-us-${info.project.name}-${theme}.png`, fullPage: true });
      await picked.first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: `screenshots/rr-07/sample-us-picked-${info.project.name}-${theme}.png` });

      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });

    test("the home page and the plans page carry the approved wording", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      await page.goto("/", { waitUntil: "networkidle" });
      await expect(page.getByRole("link", { name: HOME.plans })).toHaveAttribute("href", "/plans");
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-07/home-${info.project.name}-${theme}.png`, fullPage: true });
      await page.goto("/plans", { waitUntil: "networkidle" });
      await expect(page.getByText(PLANS.intro, { exact: true })).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-07/plans-${info.project.name}-${theme}.png`, fullPage: true });
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });
  });
}
