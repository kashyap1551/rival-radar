import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { BEFORE_VIEW, NEXT_VIEW } from "../src/app/wording";
import { beforeYouBuild } from "../src/lib/brief/before";
import { parseReportFile } from "../src/lib/report/file";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import { accessible, watch } from "./helpers";

// RR-81: "Before you build", in a real browser. It is reached from "What to do next" on the first screen, every point on it shows the words it rests on, and a saved report that is
// not a sample has it too. What code chooses for it is tested in tests/before.test.ts.

const reportOf = (id: string) => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};

for (const theme of ["light", "dark"] as const) {
  for (const sample of SAMPLES) {
    test(`${theme}: "What to do next" of ${sample.id} leads to the page, and every point on it shows its words`, async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      await page.emulateMedia({ colorScheme: theme });
      const found = beforeYouBuild(reportOf(sample.id));
      await page.goto(`/samples/${sample.id}`, { waitUntil: "networkidle" });
      await page.locator("[data-next]:visible").getByRole("link", { name: BEFORE_VIEW.lead }).click();
      await expect(page).toHaveURL(/\?view=before$/);
      const before = page.locator("#section-before");
      await expect(before.getByRole("heading", { level: 2, name: BEFORE_VIEW.title })).toBeVisible();
      for (const [side, points] of [["for", found.speaksFor], ["against", found.speaksAgainst]] as const) {
        const column = before.locator(`[data-side="${side}"]`);
        await expect(column.locator("[data-point]")).toHaveCount(points.length);
        for (const point of points) {
          const item = column.locator(`[data-point="${point.id}"]`);
          await expect(item.getByText(point.text)).toBeVisible();
          await expect(item.locator("blockquote").first()).toBeVisible();
        }
        await expect(column.locator("[data-fewer]")).toHaveCount(points.length < 3 ? 1 : 0);
      }
      await expect(before.locator("[data-unknown]")).toHaveCount(found.unknowns.length);
      // RR-85: what was searched for and not found, or that every part was found. The heading says which (RR-86).
      await expect(before.locator("[data-unseen]")).toContainText(reportOf(sample.id).searched!.missing.length > 0 ? BEFORE_VIEW.unseenTitle : BEFORE_VIEW.unseenNoneTitle);
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-81/${sample.id}-${info.project.name}-${theme}.png`, fullPage: true });

      // A point's words open as a proof beside the page, as they do everywhere else in the report.
      await before.getByRole("link", { name: BEFORE_VIEW.proof }).first().click();
      await expect(page.getByRole("dialog").locator("blockquote").first()).toBeInViewport();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await before.getByRole("link", { name: BEFORE_VIEW.back }).click();
      await expect(page.getByRole("heading", { name: NEXT_VIEW.title }).filter({ visible: true })).toBeVisible();
      await expect(before).toBeHidden();
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });
  }
}

test("a saved report that is opened from a file has the page, and paper does not", async ({ page }, info) => {
  await page.goto("/start");
  await page.locator('input[type="file"]').setInputFiles({ name: "report.json", mimeType: "application/json", buffer: readFileSync(`public${sampleFile(SAMPLES[0].id)}`) });
  await page.waitForURL(/\/run\//);
  await page.locator("[data-next]:visible").getByRole("link", { name: BEFORE_VIEW.lead }).click();
  await expect(page.locator("#section-before [data-point]").first()).toBeVisible();
  if (info.project.name !== "desktop") return;
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#section-before")).toBeHidden();
});
