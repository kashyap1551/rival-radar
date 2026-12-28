import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ANSWER_VIEW, BRIEF_VIEW, FRAME, HOME, REPORT_VIEW } from "../src/app/wording";
import { changesOf, priceChangesOf, statsOf } from "../src/lib/brief/screen";
import { parseReportFile } from "../src/lib/report/file";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import { accessible, watch } from "./helpers";

// RR-16, part C: the printed brief is tighter and drops nothing. `printed-words.json` holds every word that each published sample put on paper before the new look, with how often.
// A later print may add words; it may not lose one. When a sample is made again, record its words again: RECORD_PRINT=1 npx playwright test e2e/rr16.e2e.ts --project=desktop
// Recorded again in RR-24: the claim lists print whole, so some "and N more in the report on screen" lines are gone. Their words were the only ones lost.

// Recorded again for us-meeting-notes in RR-61b (17 December 2026), approved by the reviewer (an AI), at the owner's request: "What changed" now leads with Avoma's free plan, so Avoma's audience change (c046) is no longer on the card. That sentence was the only words lost, and the free plan sentence (c043) the only words gained.

// Recorded again in RR-71 (27 December 2026), NOT yet approved by the owner or the reviewer: the brief's pages no longer print the lessons a second and a third time, some words were
// replaced (rows 394 on of docs/WORDS-TO-APPROVE.md), and links that only work on a screen are not printed. docs/rounds/RR-71.md says which words went. The test after this one keeps
// every lesson whole on paper.

// Recorded again in RR-73 (27 December 2026), NOT yet approved by the owner or the reviewer: sentences that misled readers were reworded or left out. docs/rounds/RR-73.md says which words went.

// Recorded again in RR-75 (27 December 2026), NOT yet approved by the owner or the reviewer: lessons the evidence cannot carry are no longer printed as lessons (they stand among the dropped ones),
// a card leads with the change that matters most, and price lines say "found" where they said "publish". docs/rounds/RR-75.md says which words went.

// Recorded again for uk-mtd-bookkeeping only in RR-84 (28 December 2026), NOT yet approved by the owner or the reviewer: prices that name no plan are printed as prices, under a new heading, and
// "price was found" reads "price is tied to a plan". docs/rounds/RR-84.md says which lines changed.

// Recorded again for all three in RR-86 (28 December 2026), NOT yet approved by the owner or the reviewer: the price card says how many companies its figures come from, the line on App
// Store apps says the search can miss one, an offer price is worded as one, and the UK page no longer doubts the country of prices printed in pounds. docs/rounds/RR-86.md says which.

// The rest of this file is the new look on the screen (parts B and D).

/**
 * The most pages each sample may print in (RR-16, part C2); it was 33, 32 and 29 before. RR-24, part D, prints every claim list whole and the market section again, which takes the
 * US and India samples from 24 and 23 pages to 31 and 28.
 */
const MOST_PAGES: Record<string, number> = { "us-meeting-notes": 31, "in-gst-billing": 28, "uk-mtd-bookkeeping": 25 };

const RECORD = process.env.RECORD_PRINT === "1";
const FILE = "e2e/printed-words.json";

type Printed = Record<string, { madeAt: string; words: Record<string, number> }>;

/** Every word on paper: the text of the report that takes room in print, with every quote open. What only a screen reader hears is not on paper. */
const wordsOnPaper = (page: Page) =>
  page.locator("article").evaluate((article) => {
    const words: Record<string, number> = {};
    const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement!;
      if (parent.closest(".sr-only, style, script")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      if (range.getClientRects().length === 0 || getComputedStyle(parent).visibility !== "visible") continue;
      for (const word of (node.textContent ?? "").split(/\s+/)) if (word) words[word] = (words[word] ?? 0) + 1;
    }
    return words;
  });

async function openForPrint(page: Page, id: string) {
  await page.goto(`/samples/${id}`, { waitUntil: "networkidle" });
  await expect(page.locator(".evidence")).toBeAttached();
  await page.emulateMedia({ media: "print" });
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
}

for (const sample of SAMPLES) {
  test(`the printed ${sample.id} keeps every word it printed before the new look`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "print has one size, whatever the screen is");
    const opened = parseReportFile(readFileSync(`public${sampleFile(sample.id)}`, "utf8"));
    if (!opened.ok) throw new Error(opened.message);
    await openForPrint(page, sample.id);
    const words = await wordsOnPaper(page);

    const kept: Printed = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
    if (RECORD) {
      kept[sample.id] = { madeAt: opened.report.createdAt, words: Object.fromEntries(Object.entries(words).sort(([a], [b]) => (a < b ? -1 : 1))) };
      writeFileSync(FILE, `${JSON.stringify(kept)}\n`);
      return;
    }
    const before = kept[sample.id];
    expect(before?.madeAt, "the sample was made again: record its printed words again (see the top of this file)").toBe(opened.report.createdAt);
    // Not by case: a feature's name is printed in sentence case now (RR-35), so "crm" was a word and "CRM" is the same word.
    const folded = (counts: Record<string, number>) => Object.entries(counts).reduce<Record<string, number>>((all, [word, times]) => ({ ...all, [word.toLowerCase()]: (all[word.toLowerCase()] ?? 0) + times }), {});
    const now = folded(words);
    const lost = Object.entries(folded(before.words)).flatMap(([word, times]) => ((now[word] ?? 0) < times ? [`${word} (${now[word] ?? 0} of ${times})`] : []));
    expect(lost, "words that are no longer printed").toEqual([]);
  });

  test(`the printed ${sample.id} has every lesson whole`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "print has one size, whatever the screen is");
    const opened = parseReportFile(readFileSync(`public${sampleFile(sample.id)}`, "utf8"));
    if (!opened.ok) throw new Error(opened.message);
    await openForPrint(page, sample.id);
    for (const lesson of opened.report.lessons) await expect(page.locator("article").getByText(lesson.text).filter({ visible: true }).first()).toBeVisible();
  });

  test(`the printed ${sample.id} takes at most ${MOST_PAGES[sample.id]} pages`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "print has one size, whatever the screen is");
    await page.goto(`/samples/${sample.id}`, { waitUntil: "networkidle" });
    await expect(page.locator(".evidence")).toBeAttached();
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    const pages = pdf.toString("latin1").match(/\/Type\s*\/Page(?![a-zA-Z])/g)?.length ?? 0;
    console.log(`pages, ${sample.id}: ${pages}`);
    expect(pages).toBeLessThanOrEqual(MOST_PAGES[sample.id]);
  });
}

/** The primary buttons a visitor sees: one to a view (part B.3). */
const primaries = (page: Page) => page.locator(".ui-btn.bg-accent").filter({ visible: true });

for (const theme of ["light", "dark"] as const) {
  test.describe(`the new look, ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
    });

    test("every page but the home page has the frame, with the current place marked; on a phone it opens from a menu button", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      await page.goto("/plans", { waitUntil: "networkidle" });
      const nav = page.getByRole("navigation", { name: FRAME.nav });
      const menu = page.getByRole("button", { name: FRAME.menu });

      if (info.project.name === "phone") {
        await expect(nav).toBeHidden();
        await expect(menu).toHaveAttribute("aria-expanded", "false");
        await menu.click();
        await expect(menu).toHaveAttribute("aria-expanded", "true");
        await accessible(page);
        await page.screenshot({ path: `screenshots/rr-16/after/menu-${info.project.name}-${theme}.png` });
        await page.keyboard.press("Escape");
        await expect(nav).toBeHidden();
        await menu.click();
      } else {
        await expect(menu).toBeHidden();
      }
      await expect(nav.getByRole("link")).toHaveText([FRAME.newReport, FRAME.samples, FRAME.plans]);
      await expect(nav.getByRole("link", { name: FRAME.plans })).toHaveAttribute("aria-current", "page");
      await expect(nav.locator("[aria-current]")).toHaveCount(1);

      await nav.getByRole("link", { name: FRAME.samples }).click();
      await expect(page).toHaveURL(/\/samples$/);
      // Going to another page closes the phone's menu.
      if (info.project.name === "phone") await expect(nav).toBeHidden();

      for (const path of ["/start", "/samples", "/samples/us-meeting-notes", "/plans", "/nothing-here"]) {
        await page.goto(path, { waitUntil: "networkidle" });
        await expect(page.locator(".shell .panel main"), path).toBeVisible();
        expect(await primaries(page).count(), `primary buttons on ${path}`).toBeLessThanOrEqual(1);
        await accessible(page);
      }
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems.filter((p) => !p.includes("404"))).toEqual([]);
    });

    test("the home page follows the theme, with a picture of a sample brief that its frame cuts off", async ({ page, baseURL }) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      await page.goto("/", { waitUntil: "networkidle" });
      await expect(page.locator(".shell")).toHaveCount(0);
      const picture = page.getByRole("img", { name: HOME.pictureAlt });
      await expect(picture).toBeVisible();
      expect(await picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), "the picture is loaded").toBe(true);
      const [frame, image] = await Promise.all([page.locator(".home-shot").boundingBox(), picture.boundingBox()]);
      expect(image!.height, "the picture goes on past its frame").toBeGreaterThan(frame!.height);
      // The calm look (RR-33): the page is white in light and near black in dark, as every other page is.
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(theme === "light" ? "rgb(255, 255, 255)" : "rgb(15, 17, 21)");
      await expect(page.getByRole("link", { name: HOME.enterCode })).toHaveAttribute("href", "#full");
      await accessible(page);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });

    for (const sample of SAMPLES) {
      test(`the top of ${sample.id} gives the answer, then numbers, prices and changes that the saved file holds`, async ({ page }, info) => {
        const opened = parseReportFile(readFileSync(`public${sampleFile(sample.id)}`, "utf8"));
        if (!opened.ok) throw new Error(opened.message);
        const report = opened.report;
        await page.goto(`/samples/${sample.id}`, { waitUntil: "networkidle" });

        const stats = statsOf(report);
        const cards = page.getByRole("list", { name: ANSWER_VIEW.numbers }).getByRole("listitem");
        await expect(cards).toHaveCount(stats.length);
        for (const [i, stat] of stats.entries()) await expect(cards.nth(i)).toContainText(`${stat.figure.toLocaleString("en-US")} ${ANSWER_VIEW.unit[stat.id](stat.figure)}`);
        // No card is filled with a colour of its own (RR-33): all stand on the same soft grey.
        const filled = await cards.evaluateAll((all) => all.map((e) => getComputedStyle(e).backgroundColor));
        expect(new Set(filled).size).toBe(1);

        await expect(page.locator("[data-move]")).toHaveCount(priceChangesOf(report).length);
        await expect(page.locator("#changes .change-row")).toHaveCount(changesOf(report).length);
        // The parts of the report are in its one list (RR-33), and the side menu holds the pages of the app only.
        const parts = page.getByRole("navigation", { name: REPORT_VIEW.contents });
        await expect(parts.getByRole("link")).toHaveCount(changesOf(report).length > 0 ? 12 : 11);
        for (const link of await parts.getByRole("link").all()) expect(await link.getAttribute("href")).toMatch(/^\?view=(brief|battlecards|changes|map|market|positioning|pricing|offer|selling|voice|lessons|sources)$/);
        await expect(page.getByRole("navigation", { name: ANSWER_VIEW.jump })).toHaveCount(0);
        await expect(primaries(page)).toHaveText(REPORT_VIEW.print);
        await accessible(page);
        // A change opens the words it rests on.
        const first = page.locator("#changes .change-row a[href^='#claim-']").first();
        await first.click();
        await expect(page.getByRole("dialog").locator("blockquote").first()).toBeInViewport();
        await page.goto(`/samples/${sample.id}`, { waitUntil: "networkidle" });
        await expect(page.getByRole("heading", { level: 2, name: BRIEF_VIEW.changeTitle })).toBeVisible();
        await page.screenshot({ path: `screenshots/rr-16/after/top-${sample.id}-${info.project.name}-${theme}.png`, fullPage: false });
      });
    }
  });
}
