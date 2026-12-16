import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { OPEN_SAVED, REPORT_VIEW } from "../src/app/wording";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";

// RR-55: a saved report whose first competitor's price may cover several products shows the mark beside the price, and only there. No sample carries the mark (the rule found none to mark), so the file is made here
// from a saved sample with one row marked.

test("the mark is shown under 'Plans and prices' of the marked competitor, and of no other", async ({ page }) => {
  const file = JSON.parse(readFileSync(`public${sampleFile(SAMPLES[0].id)}`, "utf8")) as { report: { pricing: { competitor: string; plans: unknown[]; severalProducts?: true }[] } };
  const marked = file.report.pricing.find((row) => row.plans.length > 0)!;
  marked.severalProducts = true;

  await page.goto("/start", { waitUntil: "networkidle" });
  await page.getByLabel(OPEN_SAVED.label).setInputFiles({ name: "report.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
  await page.waitForURL(/\/run\//);
  await page.goto(`${new URL(page.url()).pathname}?view=pricing`, { waitUntil: "networkidle" });

  const notes = page.locator("[data-several-products]");
  await expect(notes).toHaveCount(1);
  await expect(notes).toHaveText(REPORT_VIEW.severalProducts);
  // It sits in the card of the marked competitor, above its plans.
  const card = page.locator("li", { has: page.getByRole("heading", { level: 3, name: marked.competitor, exact: true }) }).filter({ has: notes }).last();
  await expect(card).toContainText(REPORT_VIEW.plansTitle);
  await expect(card.locator("[data-several-products]")).toBeVisible();
});
