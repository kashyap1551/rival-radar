import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { featureLabel } from "../src/lib/brief/featureLabel";
import { parseReportFile } from "../src/lib/report/file";
import { sampleFile } from "../src/lib/samples/list";

// RR-35: three small polish items after the calm look. Each failed before the change it guards.

const SAMPLE = "us-meeting-notes";
const opened = parseReportFile(readFileSync(`public${sampleFile(SAMPLE)}`, "utf8"));
if (!opened.ok) throw new Error(opened.message);
const report = opened.report;
const touch = (page: Page) => page.viewportSize()!.width < 600;

/** The page is drawn when its first link of the kind is: the report is read in the browser, so a test that counts first would count nothing. */
const drawn = (page: Page, selector: string) => expect(page.locator(selector).first()).toBeVisible();

const line = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) => els.map((e) => ({ text: e.textContent?.trim() ?? "", line: getComputedStyle(e).textDecorationLine, style: getComputedStyle(e).textDecorationStyle })));

test("the report's parts are one line that scrolls, with a fade only where there is more", async ({ page }) => {
  await page.goto(`/samples/${SAMPLE}?view=brief`);
  await drawn(page, ".view-tabs a");
  const tops = await page.locator(".view-tabs a").evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().top)))]);
  expect(tops, "every part on one line").toHaveLength(1);
  const nav = page.locator(".view-tabs");
  await expect(nav).toHaveAttribute("data-right", "true");
  await expect(nav).toHaveAttribute("data-left", "false");
  expect(await nav.evaluate((e) => getComputedStyle(e).overflowX)).toBe("auto");

  // The last part is the page: it is in view, and the fade has moved to the other edge.
  await page.goto(`/samples/${SAMPLE}?view=sources`);
  await drawn(page, ".view-tabs a");
  await expect(nav).toHaveAttribute("data-left", "true");
  await expect(nav.locator("a[aria-current]")).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("a feature's name is shown in sentence case, and the stored name is kept", async ({ page }) => {
  const stored = report.offer.map((f) => f.name);
  expect(stored.some((name) => name === "crm integration")).toBe(true);
  await page.goto(`/samples/${SAMPLE}?view=battlecards`);
  await expect(page.locator(".b-features li").first()).toBeVisible();
  const chips = (await page.locator(".b-features li").allTextContents()).map((t) => t.trim());
  expect(chips).toContain("CRM integration");
  expect(chips.filter((t) => t !== featureLabel(t) || /^\p{Ll}/u.test(t))).toEqual([]);
  await page.goto(`/samples/${SAMPLE}?view=offer`);
  await expect(page.locator("tbody th.font-medium").first()).toBeVisible();
  const rows = (await page.locator("tbody th.font-medium").allTextContents()).map((t) => t.trim());
  expect(rows.filter((t) => /^\p{Ll}/u.test(t))).toEqual([]);
});

test("a quote is not underlined everywhere: the first of a card is, the others when pointed at or focused", async ({ page }) => {
  test.skip(touch(page), "a screen that cannot point keeps every line: next test");
  await page.goto(`/samples/${SAMPLE}?view=battlecards`);
  await drawn(page, ".b-battle a.b-claim");
  const card = page.locator(".b-battle").first();
  const links = card.locator("a.b-claim");
  expect(await links.count()).toBeGreaterThan(2);
  const lines = await line(page, ".b-battle >> nth=0 >> a.b-claim");
  expect(lines[0]).toMatchObject({ line: "underline", style: "dotted" });
  expect(lines.slice(1).map((l) => l.line)).toEqual(lines.slice(1).map(() => "none"));

  // Pattern 9, looks clickable and is not: the others say they open when pointed at, with the pointer, and when reached by keyboard.
  const second = links.nth(1);
  expect(await second.evaluate((e) => getComputedStyle(e).cursor)).toBe("pointer");
  await second.hover();
  expect(await second.evaluate((e) => getComputedStyle(e).textDecorationLine)).toBe("underline");
  await page.mouse.move(0, 0);
  expect(await second.evaluate((e) => getComputedStyle(e).textDecorationLine)).toBe("none");
  await second.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(await second.evaluate((e) => getComputedStyle(e).textDecorationLine)).toBe("underline");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("on a screen that cannot point every quote keeps its dotted line", async ({ page }) => {
  test.skip(!touch(page), "phone only");
  await page.goto(`/samples/${SAMPLE}?view=battlecards`);
  await drawn(page, ".b-battle a.b-claim");
  const lines = await line(page, ".b-battle a.b-claim");
  expect(lines.length).toBeGreaterThan(2);
  expect(lines.filter((l) => l.line !== "underline" || l.style !== "dotted")).toEqual([]);
});

test("the brief's table and cards mark the first quote of each row and card", async ({ page }) => {
  test.skip(touch(page), "desktop");
  await page.goto(`/samples/${SAMPLE}?view=brief`);
  await drawn(page, ".b-table a.b-claim");
  const perRow = await page.locator(".b-table tbody tr").evaluateAll((rows) => rows.map((r) => [...r.querySelectorAll("a.b-claim")].filter((a) => getComputedStyle(a).textDecorationLine === "underline").length));
  expect(perRow.every((n) => n <= 1)).toBe(true);
  expect(perRow.some((n) => n === 1)).toBe(true);
  const perCard = await page.locator(".b-cards .b-card").evaluateAll((cards) => cards.map((r) => [...r.querySelectorAll("a.b-claim")].filter((a) => getComputedStyle(a).textDecorationLine === "underline").length));
  expect(perCard.every((n) => n <= 1)).toBe(true);
});
