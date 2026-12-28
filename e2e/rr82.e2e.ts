import { expect, test } from "@playwright/test";
import { BEFORE_VIEW } from "../src/app/wording";
import { accessible, watch } from "./helpers";

// RR-82: what the walk through "Before you build" asked for, in a real browser: the way to the page is a button that is easy to press, and where prices are missing from a
// figure, the sums the pages did print are one press away. What the page says is tested in tests/before.test.ts.

test("the way to the page is a button, and the sums that name no plan are one press from it", async ({ page, baseURL }, info) => {
  const seen = watch(page, baseURL!);
  await seen.start();
  await page.goto("/samples/uk-mtd-bookkeeping", { waitUntil: "networkidle" });
  const way = page.locator("[data-next]:visible").getByRole("link", { name: BEFORE_VIEW.lead });
  expect((await way.boundingBox())!.height).toBeGreaterThanOrEqual(40);
  await expect(way).toHaveCSS("border-top-style", "solid");
  await way.click();
  const before = page.locator("#section-before");
  await expect(before.getByText(BEFORE_VIEW.elsewhere)).toBeVisible();
  // RR-90: both of this sample's gap ideas are set aside, so the page does not send the reader to the brief for one.
  await expect(before.getByText(BEFORE_VIEW.gapsOnBrief)).toHaveCount(0);
  await accessible(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `screenshots/rr-82/uk-before-${info.project.name}.png`, fullPage: true });
  await before.getByRole("link", { name: BEFORE_VIEW.sumsLink }).click();
  await expect(page).toHaveURL(/\?view=pricing/);
  await expect(page.getByText("£39 per month").filter({ visible: true }).first()).toBeVisible();
  expect(seen.problems, "console errors and page errors").toEqual([]);
});
