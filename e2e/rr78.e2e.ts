import { readFileSync } from "node:fs";
import { expect, test, type Route } from "@playwright/test";
import { BRIEF_VIEW, CARE_VIEW } from "@/app/wording";
import { sampleFile } from "@/lib/samples/list";

test("the price ladder does not say no price was found for a company whose page showed sums", async ({ page }) => {
  await page.goto("/samples/uk-mtd-bookkeeping");
  const ladder = page.locator('section[aria-labelledby="brief-ladder"]');
  // RR-84: they stand under a heading of their own, each with the price its page prints.
  await expect(ladder.locator("[data-printed]")).toContainText(CARE_VIEW.sumsTitle);
  for (const name of ["FreeAgent Accounting", "Xero Accounting"]) await expect(ladder.locator("[data-printed]")).toContainText(`${name} prints £`);
  const none = ladder.locator("p", { hasText: BRIEF_VIEW.ladderOnRequest });
  await expect(none).toContainText("QuickBooks Self-Employed");
  await expect(none).not.toContainText("Xero");
  // One price is not a scale: no line is drawn for it.
  await expect(ladder.locator(".b-line")).toHaveCount(0);
});

test("no lesson reads 'Avoid Avoid', no review 'mentions other', and reading words are explained", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes?view=lessons");
  await expect(page.locator("#section-lessons")).toContainText("Avoid");
  expect(await page.locator("#section-lessons").innerText()).not.toMatch(/Avoid\s+Avoid|Worth copying\s+Copy/);
  await page.goto("/samples/us-meeting-notes?view=voice");
  await expect(page.locator("#section-voice")).toContainText(CARE_VIEW.aboutElse);
  await expect(page.locator("#section-voice")).not.toContainText("that mentions other");
  await page.goto("/samples/in-gst-billing?view=sources");
  await expect(page.locator("#section-sources")).toContainText(CARE_VIEW.readingRefused);
});

test("on a phone the prices are one press from the top", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a computer shows the tabs and the price card beside the top");
  await page.goto("/samples/in-gst-billing");
  const link = page.getByRole("link", { name: CARE_VIEW.seePrices });
  await expect(link).toBeInViewport();
  await link.click();
  await expect(page.locator("#section-pricing")).toBeVisible();
});

test("the report that loads later brings nothing larger than what a sample page first drew", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the speed bar is measured on a phone");
  // A slow phone: the first words are drawn before the font and the code arrive.
  const late = (ms: number) => async (route: Route) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await route.continue();
  };
  await page.route("**/*.woff2", late(1000));
  await page.route("**/_next/static/**/*.js", late(2000));
  await page.addInitScript(
    "window.__paints = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__paints.push(Boolean(e.element && e.element.closest('[data-report]'))); }).observe({ type: 'largest-contentful-paint', buffered: true });",
  );
  for (const id of ["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]) {
    await page.goto(`/samples/${id}`, { waitUntil: "networkidle" });
    await page.locator("[data-report]").waitFor();
    await page.waitForTimeout(1000);
    const fromTheReport = (await page.evaluate("window.__paints")) as boolean[];
    expect(fromTheReport, id).not.toContain(true);
  }
});

test("an AI's top line says what code did not check about it", async ({ page }) => {
  // No sample holds such a line; one is put into the US sample's file as it is served to this page.
  const id = "us-meeting-notes";
  const line = "Founders should compare the prices before they set their own.";
  const file = JSON.parse(readFileSync(`public${sampleFile(id)}`, "utf8")) as { report: { verdict?: string } };
  file.report.verdict = line;
  await page.route(`**${sampleFile(id)}`, (route) => route.fulfill({ json: file }));
  await page.goto(`/samples/${id}`);
  await expect(page.getByRole("heading", { level: 1, name: line })).toBeVisible();
  await expect(page.getByText(CARE_VIEW.lineLimit).filter({ visible: true })).toBeVisible();
});
