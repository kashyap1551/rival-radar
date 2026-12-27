import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { CARE_VIEW } from "@/app/wording";
import { sampleFile } from "@/lib/samples/list";

// RR-79: the two problems still rated big after their repair (walk findings 99 and 121).

test("a top line that the count disagrees with has the count under it, on screen and on paper", async ({ page }) => {
  const saved = JSON.parse(readFileSync(`public${sampleFile("us-meeting-notes")}`, "utf8")) as { report: { verdict?: string } };
  saved.report.verdict = "Most competitors publish no price, so publishing one would stand out.";
  await page.route(`**${sampleFile("us-meeting-notes")}`, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(saved) }));
  await page.goto("/samples/us-meeting-notes");
  const words = CARE_VIEW.countPriced(3, 5);
  await expect(page.locator("header p[data-against]")).toHaveText(words);
  await expect(page.locator("header p[data-against]")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".b-verdict .b-against")).toHaveText(words);
});

test("Busy GST's cheaper plan is told of, with the page's words, beside the price counted", async ({ page }) => {
  await page.goto("/samples/in-gst-billing");
  await expect(page.locator('[data-card="price"]')).toContainText(CARE_VIEW.planLeftOut("Busy GST", "₹11,000", "Basic Billing, Accounting for Non-GST Business ₹11,000"));
  await expect(page.getByRole("row", { name: /Busy GST/ }).first()).toContainText(CARE_VIEW.otherPlanCell("₹11,000"));
});
