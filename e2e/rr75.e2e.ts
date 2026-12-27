import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { BRIEF_VIEW, CARE_VIEW, FRAME, NEXT_VIEW, REPORT_VIEW } from "../src/app/wording";

// RR-75: the problems the second walk left open, as a browser sees them (docs/rounds/RR-75.md). No network: the saved sample files.

const UK = "/samples/uk-mtd-bookkeeping";

test("the first view says what to do next, in order, with the prices to look up and a way to the reviews", async ({ page }) => {
  await page.goto(UK);
  const next = page.locator("[data-next]:visible");
  await expect(next.getByRole("heading", { name: NEXT_VIEW.title })).toBeVisible();
  await expect(next.getByRole("listitem")).toHaveCount(3);
  await expect(next.getByRole("listitem").first()).toContainText("KashFlow Accounting from £97 a year plus VAT");
  await expect(next.getByRole("link", { name: "xero.com" })).toHaveAttribute("href", /^https:\/\/(www\.)?xero\.com/);
  await next.getByRole("link", { name: NEXT_VIEW.reviews }).click();
  await expect(page.locator("#section-voice")).toBeVisible();
});

test("a doubt under a lesson is one sentence, not one inside another", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes?view=lessons");
  await expect(page.locator("#section-lessons [data-unproven]").first()).toBeVisible();
  const doubts = await page.locator("#section-lessons [data-unproven]").allInnerTexts();
  expect(doubts.length).toBeGreaterThan(0);
  for (const doubt of doubts) expect(doubt.match(/Check that before you act/g)).toHaveLength(1);
});

test("a feature a company lists under a nearby name opens to that entry", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes?view=offer");
  const named = page.getByRole("link", { name: `${CARE_VIEW.see("CRM data entry")}: Avoma, CRM integration` });
  await named.click();
  await expect(page.getByRole("dialog")).toContainText("CRM");
});

test("a company with nothing says why", async ({ page }) => {
  await page.goto("/samples/in-gst-billing?view=battlecards");
  await expect(page.locator("[data-why]:visible")).toContainText("robots.txt");
});

test("the menu leads back to the saved reports, and only once there is one", async ({ page }, info) => {
  const openMenu = async () => {
    if (info.project.name === "phone") await page.getByRole("button", { name: FRAME.menu }).click();
  };
  const nav = page.getByRole("navigation", { name: FRAME.nav });
  await page.goto("/plans");
  await openMenu();
  await expect(nav.getByRole("link")).toHaveCount(3);
  await page.goto("/start");
  await page.locator('input[type="file"]').setInputFiles({ name: "report.json", mimeType: "application/json", buffer: readFileSync("public/samples/us-meeting-notes.json") });
  await page.waitForURL(/\/run\//);
  await page.goto("/plans");
  await openMenu();
  await nav.getByRole("link", { name: NEXT_VIEW.yourReports }).click();
  await expect(page).toHaveURL(/\/start#your-reports$/);
  await expect(page.locator("#your-reports")).toBeInViewport();
});

test("the report's dropped lessons say why a saved one is not shown", async ({ page }) => {
  await page.goto(`${UK}?view=sources`);
  await page.getByText(REPORT_VIEW.lessonsDroppedWhy).click();
  await expect(page.locator("#section-sources")).toContainText("so it does not show a gap");
});

test("a battlecard holds everything read about its company, and each line opens to its words", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes?view=battlecards");
  const card = page.locator(".b-battle:visible").filter({ hasText: "avoma.com" });
  await card.getByText(/^Everything read about Avoma \(\d+\)$/).click();
  await card.locator(".b-all li a").first().click();
  await expect(page.getByRole("dialog").locator("blockquote").first()).toBeVisible();
});

test("a change shows the words before and after it, with their days", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes?view=changes");
  const words = page.locator("#changes details").filter({ has: page.getByText(CARE_VIEW.words, { exact: true }) }).first();
  await words.locator("summary").click();
  await expect(words.locator("p")).toHaveCount(2);
});

test("the table says which price is an Enterprise plan's and which free plan is for viewing", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes");
  const row = page.getByRole("region", { name: BRIEF_VIEW.fieldTitle }).getByRole("row").filter({ hasText: "Avoma" });
  await expect(row).toContainText(`(${CARE_VIEW.enterprise})`);
  await expect(row).toContainText(CARE_VIEW.viewers);
});
