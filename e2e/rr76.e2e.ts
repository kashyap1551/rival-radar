import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { CARE_VIEW, NEXT_VIEW } from "../src/app/wording";

// RR-76: a price a reviewer names, an example that does not name its topic, and a count that can be checked (docs/rounds/RR-76.md). No network: the saved sample files.

test("a company with no price has what a reviewer says they pay, and the review to read", async ({ page }) => {
  await page.goto("/samples/uk-mtd-bookkeeping");
  const price = page.locator("[data-next]:visible").getByRole("listitem").first();
  await expect(price).toContainText("costs me £50 a month");
  await expect(price).toContainText("not a list price");
  await expect(price.getByRole("link", { name: NEXT_VIEW.readSaid })).toHaveAttribute("href", /^https:\/\/apps\.apple\.com\//);
});

test("an example whose words do not name its topic says so", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes?view=voice");
  const example = page.locator("#section-voice li", { hasText: "All of the functionality that I need!" }).last();
  await expect(example.locator("[data-loose]")).toHaveText(CARE_VIEW.looseTopic);
  const named = page.locator("#section-voice li", { hasText: "Login loops always throwing errors" }).last();
  await expect(named.locator("[data-loose]")).toHaveCount(0);
  await expect(page.locator("#section-voice")).toContainText(CARE_VIEW.listedOne);
});

test("a report that keeps every counted review links to each one", async ({ page }) => {
  const report = JSON.parse(readFileSync("public/samples/us-meeting-notes.json", "utf8"));
  const body = report.report ?? report;
  for (const row of body.voice) {
    for (const counts of row.counts) {
      for (const topic of counts.topics) topic.each = Array.from({ length: topic.count }, (_, i) => ({ url: `https://example.com/review/${topic.topic.replace(/ /g, "-")}-${i + 1}`, rating: 1, quote: `Counted review number ${i + 1} about ${topic.topic}.` }));
    }
  }
  await page.goto("/start");
  await page.locator('input[type="file"]').setInputFiles({ name: "report.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(report)) });
  await page.waitForURL(/\/run\//);
  await page.goto(`${page.url().split("?")[0]}?view=voice`);
  const voice = page.locator("#section-voice");
  await expect(voice).toContainText(CARE_VIEW.everyOne);
  const all = voice.locator("details", { hasText: CARE_VIEW.allCounted(12) }).first();
  await all.locator("summary").click();
  await expect(all.getByRole("link")).toHaveCount(12);
  await expect(all.getByRole("listitem").first()).toContainText("Counted review number 1");
  await expect(all.getByRole("listitem").first()).toContainText(CARE_VIEW.stars(1));
});

test("a company with no matched price has its page's own sums, on the first view and under pricing", async ({ page }) => {
  await page.goto("/samples/uk-mtd-bookkeeping");
  const price = page.locator("[data-next]:visible").getByRole("listitem").first();
  await expect(price.getByRole("link", { name: /Then £70 per month/ })).toHaveAttribute("href", /^https:\/\/www\.xero\.com\//);
  await expect(price).toContainText("Regular price: £33/month");
  await page.goto("/samples/uk-mtd-bookkeeping?view=pricing");
  await expect(page.locator("#section-pricing [data-sums]")).toHaveCount(2);
  await expect(page.locator("#section-pricing")).toContainText(CARE_VIEW.sumsTitle);
});

test("a sample's count opens to every review it counts, by number and stars", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes?view=voice");
  const all = page.locator("#section-voice details", { hasText: CARE_VIEW.allCounted(12) }).first();
  await all.locator("summary").click();
  await expect(all.getByRole("listitem")).toHaveCount(12);
  await expect(all.getByRole("listitem").first()).toContainText(/Review \d+/);
  await expect(all.getByRole("listitem").first()).toContainText(CARE_VIEW.stars(1));
  await expect(all.getByRole("link", { name: CARE_VIEW.appleList("US") })).toHaveAttribute("href", /^https:\/\/itunes\.apple\.com\/us\/rss\/customerreviews\//);
});
