import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ANSWER_VIEW, BRIEF_VIEW, FRAME, REPORT_VIEW, VOICE_VIEW } from "../src/app/wording";
import { parseReportFile } from "../src/lib/report/file";
import type { Report } from "../src/lib/report/types";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import { accessible, watch } from "./helpers";

// RR-18: the new look. Every number at the top of a report is the one that the saved file holds, counted here again from its lists; the Light, Dark and System switch; and nothing
// scrolls sideways at 375 px. The pictures of part D are taken here too (screenshots/rr-18, not committed).

const sample = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};

const number = (n: number) => n.toLocaleString("en-US");

/** The counts, made here from the report's own lists and not by the code that the page uses. */
function counted(report: Report) {
  const priceChanges = report.pricing.flatMap((p) => p.priceMoves).filter((c) => c.field === "price").length;
  const reviews = report.voice.flatMap((v) => v.apps).reduce((sum, app) => sum + app.read, 0);
  const first = priceChanges > 0 ? (["price_changes", priceChanges] as const) : (["competitors", report.competitors.length] as const);
  return {
    cards: [first, ["sources", report.sources.used.length] as const, ["reviews", reviews] as const].filter(([, n]) => n > 0),
    notRead: report.sources.couldNotRead.length,
    changes: report.positioning.flatMap((p) => p.changes).length + report.pricing.flatMap((p) => p.priceMoves).length,
  };
}

const openMenu = async (page: Page) => {
  const menu = page.getByRole("button", { name: FRAME.menu });
  if (await menu.isVisible()) await menu.click();
};

for (const { id } of SAMPLES) {
  test(`each number card of ${id} equals what the code counts for it, as do the other numbers at its top`, async ({ page }) => {
    const report = sample(id);
    const expected = counted(report);
    await page.goto(`/samples/${id}`, { waitUntil: "networkidle" });

    const cards = page.getByRole("list", { name: ANSWER_VIEW.numbers }).getByRole("listitem");
    await expect(cards.locator(".stat-number")).toHaveText(expected.cards.map(([kind, n]) => `${number(n)} ${ANSWER_VIEW.unit[kind](n)}`));
    await expect(cards.locator(".stat-pill")).toHaveText([ANSWER_VIEW.notRead(number(expected.notRead))]);
    await expect(page.locator("#changes .change-row")).toHaveCount(expected.changes);

    // The summary's rows: the sources read about each competitor, and the tone of its reviews.
    const rows = page.locator("#summary tbody tr");
    await expect(rows).toHaveCount(report.competitors.length);
    for (const [i, competitor] of report.competitors.entries()) {
      const sources = report.sources.used.filter((s) => s.what.startsWith(`${competitor.name}: `)).length;
      await expect(rows.nth(i).getByRole("link", { name: `${sources} ${ANSWER_VIEW.unit.sources(sources)}` })).toHaveCount(1);
      const app = report.voice.find((v) => v.competitor === competitor.name)?.counts.find((c) => c.source === "appstore");
      if (app && app.tagged > 0) {
        await expect(rows.nth(i)).toContainText(VOICE_VIEW.toneLine(app.sentiments.positive, app.sentiments.mixed, app.sentiments.negative));
        await expect(rows.nth(i)).toContainText(ANSWER_VIEW.tagged(app.tagged));
      }
    }

    // The sidebar: the number beside "Battlecards".
    await openMenu(page);
    const parts = page.getByRole("navigation", { name: ANSWER_VIEW.jump });
    await expect(parts.getByRole("link")).toHaveText([BRIEF_VIEW.brief, `${BRIEF_VIEW.battlecards}${report.competitors.length}`, ANSWER_VIEW.changes, ANSWER_VIEW.sources]);
  });
}

test("the sidebar of a report goes to its parts and marks the one gone to; it says that every claim has a source, and the mockup's other things are not there", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes", { waitUntil: "networkidle" });
  await openMenu(page);
  const parts = page.getByRole("navigation", { name: ANSWER_VIEW.jump });
  await expect(parts.locator("[aria-current]")).toHaveText(BRIEF_VIEW.brief);
  await expect(page.getByRole("navigation", { name: FRAME.nav }).locator("[aria-current]")).toHaveCount(0);
  await expect(page.getByText(FRAME.sourceTitle)).toBeVisible();
  await parts.getByRole("link", { name: ANSWER_VIEW.sources }).click();
  await expect(page).toHaveURL(/#section-sources$/);
  await expect(page.locator("#section-sources")).toBeInViewport();
  await openMenu(page);
  await expect(parts.locator("[aria-current]")).toHaveText(ANSWER_VIEW.sources);

  // No search box, no avatar, no button without a page behind it.
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  await expect(page.locator("input[type=search], input[type=text]")).toHaveCount(0);
  for (const name of ["Open battlecards", "Download the brief", "All changes", "Privacy", "Notifications"]) await expect(page.getByText(name, { exact: true })).toHaveCount(0);

  // An address that names a part of a report lands on it, though the report is read after the page.
  await page.goto("/samples/us-meeting-notes#battlecards", { waitUntil: "networkidle" });
  await expect(page.locator("#battlecards")).toBeInViewport();

  // Away from a report the sidebar holds the site's places only.
  await page.goto("/plans", { waitUntil: "networkidle" });
  await expect(page.getByRole("navigation", { name: ANSWER_VIEW.jump })).toHaveCount(0);
  await expect(page.getByText(FRAME.sourceTitle)).toHaveCount(0);
});

const LIGHT = "rgb(243, 244, 246)";
const DARK = "rgb(10, 11, 13)";
const canvas = (page: Page) => page.locator(".shell").evaluate((e) => getComputedStyle(e).backgroundColor);

test("Light, Dark and System: the system is followed until a choice is made, the choice is kept, and paper is always light", async ({ page, baseURL }) => {
  const seen = watch(page, baseURL!);
  await seen.start();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/start", { waitUntil: "networkidle" });
  const choose = async (name: string) => {
    await openMenu(page);
    await page.getByRole("group", { name: FRAME.theme }).getByRole("button", { name, exact: true }).click();
  };
  expect(await canvas(page)).toBe(DARK);
  await openMenu(page);
  await expect(page.getByRole("group", { name: FRAME.theme }).getByRole("button", { pressed: true })).toHaveText(FRAME.themes.system);

  await page.reload({ waitUntil: "networkidle" });
  await choose(FRAME.themes.light);
  expect(await canvas(page)).toBe(LIGHT);
  await accessible(page);
  await page.reload({ waitUntil: "networkidle" });
  expect(await canvas(page), "the choice is kept").toBe(LIGHT);

  await page.emulateMedia({ colorScheme: "light" });
  await choose(FRAME.themes.dark);
  expect(await canvas(page)).toBe(DARK);
  await accessible(page);

  // Dark chosen, and printed: the paper takes the light values.
  await page.goto("/samples/uk-mtd-bookkeeping", { waitUntil: "networkidle" });
  await expect(page.locator(".evidence")).toBeAttached();
  await page.emulateMedia({ media: "print", colorScheme: "light" });
  expect(await page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color])).toEqual(["rgb(255, 255, 255)", "rgb(17, 19, 24)"]);
  await page.emulateMedia({ media: "screen", colorScheme: "light" });

  await choose(FRAME.themes.system);
  expect(await canvas(page)).toBe(LIGHT);
  expect(await page.locator("html").getAttribute("data-theme")).toBeNull();
  expect(seen.outside, "requests to other hosts").toEqual([]);
  expect(seen.problems, "console errors and page errors").toEqual([]);
});

/** What scrolls sideways on the page: the page itself, or any box in it. */
const sideways = (page: Page) =>
  page.evaluate(() => {
    const found = document.documentElement.scrollWidth > window.innerWidth ? [`the page: ${document.documentElement.scrollWidth}`] : [];
    for (const e of document.querySelectorAll<HTMLElement>("body *")) {
      const style = getComputedStyle(e);
      if (!["auto", "scroll"].includes(style.overflowX) || e.clientWidth === 0) continue;
      if (e.scrollWidth > e.clientWidth + 1) found.push(`${e.tagName.toLowerCase()}.${e.className}: ${e.scrollWidth} in ${e.clientWidth}`);
    }
    return found;
  });

test("at 375 px nothing scrolls sideways, with every quote and fold open", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the phone's width");
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ["/", "/start", "/plans", "/samples", ...SAMPLES.map((s) => `/samples/${s.id}`), "/nothing-here"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    if (path.startsWith("/samples/")) await expect(page.locator(".evidence")).toBeAttached();
    await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
    await openMenu(page);
    expect(await sideways(page), path).toEqual([]);
  }
});

// Part D: the pictures, 1440 by 1000 on a computer and 375 wide on a phone, light and dark.
for (const theme of ["light", "dark"] as const) {
  test(`pictures of the home page and of each sample, ${theme}`, async ({ page }, info) => {
    const phone = info.project.name === "phone";
    await page.setViewportSize(phone ? { width: 375, height: 812 } : { width: 1440, height: 1000 });
    await page.emulateMedia({ colorScheme: theme });
    const take = async (name: string, fullPage = false) => page.screenshot({ path: `screenshots/rr-18/${name}-${info.project.name}-${theme}${fullPage ? "-full" : ""}.png`, fullPage });

    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await accessible(page);
    await take("home");
    await take("home", true);

    for (const { id } of SAMPLES) {
      await page.goto(`/samples/${id}`, { waitUntil: "networkidle" });
      await expect(page.locator(".evidence")).toBeAttached();
      await expect(page.getByRole("heading", { level: 2, name: ANSWER_VIEW.summaryTitle })).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: REPORT_VIEW.exportTitle })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await accessible(page);
      await take(id);
      await take(id, true);
    }
  });
}
