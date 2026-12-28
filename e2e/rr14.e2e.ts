import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { BRIEF_VIEW, REPORT_VIEW } from "../src/app/wording";
import { PRINT_LIST_ITEMS, PRINT_QUOTE_CHARS } from "../src/lib/brief/print";
import { parseReportFile } from "../src/lib/report/file";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import { fullReportFile } from "./briefFixture";
import { accessible, watch } from "./helpers";

// RR-14: the brief in a real browser, on the three published samples and on an invented full report that is as full as one can be. On the screen: readable, accessible, no sideways
// scroll, light and dark. In print: each of its two pages fits one A4 page, with its footer; the appendix starts a new page, keeps to the width of the paper and carries a numbered
// footer. Screenshots and the printed files go to screenshots/rr-14/ (not kept in git).

// A4 at 96 dots an inch, the browser's own measure of a printed page. The appendix has 12 mm margins at the sides, so it is 704 dots wide.
const A4 = { width: 794, height: 1123 };
const APPENDIX_WIDTH = 704;
// The room a printed sheet keeps between its body and its footer (RR-14b, part B2), so that a computer that draws the words a little differently still fits them.
const ROOM = 24;

/** How many pages a printed file has. */
const pagesOf = (pdf: Buffer) => pdf.toString("latin1").match(/\/Type\s*\/Page(?![a-zA-Z])/g)?.length ?? 0;

/** What the browser's own print does: it says so first (the page opens every quote), then prints with the page rules the page gives. */
async function print(page: Page, path?: string) {
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  return page.pdf({ path, preferCSSPageSize: true, printBackground: true });
}

type Case = { name: string; sample: string; body: string };

const CASES: Case[] = [
  ...SAMPLES.map((s) => ({ name: s.id, sample: s.id, body: readFileSync(`public${sampleFile(s.id)}`, "utf8") })),
  // The invented full report is served under the address of the first sample.
  { name: "full-fixture", sample: SAMPLES[0].id, body: fullReportFile() },
];

/** The words of the line that counts what a printed list leaves out. */
const MORE = new RegExp(`^${REPORT_VIEW.printMore(1).replace("1", "(\\d+)")}$`);

/** The printed appendix, as it stands now: what its cuts leave on the paper. Call it in print, with every quote open. */
const appendix = (page: Page) =>
  page.evaluate(
    ({ pattern }) => {
      const more = new RegExp(pattern);
      const shown = (e: Element) => e.getClientRects().length > 0;
      const evidence = document.querySelector(".evidence")!;
      const lists = [...evidence.querySelectorAll("ul")].flatMap((list) => {
        const items = [...list.children];
        const last = items[items.length - 1];
        const said = last && more.exec(last.textContent ?? "");
        return said && shown(list) ? [{ printed: items.slice(0, -1).filter(shown).length, left: Number(said[1]), all: items.length - 1, line: shown(last) }] : [];
      });
      return {
        quotes: [...evidence.querySelectorAll("blockquote")].filter(shown).map((q) => [...(q as HTMLElement).innerText].length),
        lists,
        // The targets of the brief's and the battlecards' links that are not on the paper.
        missing: [...document.querySelectorAll("#brief a[href^='#claim-'], #battlecards a[href^='#claim-']")].map((a) => a.getAttribute("href")!.slice(1)).filter((id) => !shown(document.getElementById(id)!)),
      };
    },
    { pattern: MORE.source },
  );

async function open(page: Page, found: Case) {
  await page.route(`**/samples/${found.sample}.json`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: found.body }));
  await page.goto(`/samples/${found.sample}`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 2, name: BRIEF_VIEW.brief })).toBeVisible();
}

/** The words are measured in the Geist the site serves (Inter before RR-33), not in a stand-in or in one the computer happens to have. */
async function interLoaded(page: Page) {
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((font) => font.family.replace(/["']/g, "") === "Geist" && font.status === "loaded");
  });
  expect(loaded, "the site's own Geist is loaded").toBe(true);
  const family = await page.locator('[data-sheet="brief-1"]').evaluate((e) => getComputedStyle(e).fontFamily);
  expect(family.replace(/["']/g, ""), "the brief is set in it first").toMatch(/^Geist,/);
}

/** The room of each sheet, in pixels: from the bottom of its body to the top of its footer. */
const rooms = (page: Page) =>
  page.locator(".sheet").evaluateAll((sheets) =>
    sheets.map((sheet) => ({
      name: sheet.getAttribute("data-sheet")!,
      room: Math.floor(sheet.querySelector(".sheet-footer")!.getBoundingClientRect().top - sheet.querySelector(".sheet-body")!.getBoundingClientRect().bottom),
    })),
  );

// RR-80: the same page is drawn a little taller on GitHub's computer than on this one, and a page that fits here can fail there. So each page is measured once more with every letter
// and every line made 4% larger: what still has its room then, has it on a computer that draws the words a little differently.
// RR-83: GitHub's computer drew them about 6% larger, so each page is measured with 7% as well.
const TALLER = [1.04, 1.07];

async function drawTaller(page: Page, by: number) {
  await page.locator(".sheet").evaluateAll((sheets, factor) => {
    const all = sheets.flatMap((sheet) => [sheet, ...sheet.querySelectorAll("*")]) as HTMLElement[];
    // Every size is read before any is set, so that no element grows twice through its parent.
    const sizes = all.map((e) => ({ font: parseFloat(getComputedStyle(e).fontSize), line: parseFloat(getComputedStyle(e).lineHeight) }));
    all.forEach((e, i) => {
      if (Number.isFinite(sizes[i].font)) e.style.fontSize = `${sizes[i].font * factor}px`;
      if (Number.isFinite(sizes[i].line)) e.style.lineHeight = `${sizes[i].line * factor}px`;
    });
  }, by);
}

/** What does not fit on each sheet: too little room above its footer, or content past an edge. Empty when every sheet is one whole page with room to spare. */
async function misfits(page: Page) {
  return page.locator(".sheet").evaluateAll(
    (sheets, limit) =>
      sheets.flatMap((sheet) => {
        const name = sheet.getAttribute("data-sheet");
        const box = sheet.getBoundingClientRect();
        const body = sheet.querySelector(".sheet-body")!.getBoundingClientRect();
        const footer = sheet.querySelector(".sheet-footer")!.getBoundingClientRect();
        const wide = [...sheet.querySelectorAll(".sheet-body *")].filter((e) => !e.closest(".sr-only") && e.getBoundingClientRect().right > box.right + 0.5).length;
        return [
          ...(box.height > limit.height ? [`${name}: the page is ${box.height} high`] : []),
          ...(footer.top - body.bottom < limit.room ? [`${name}: ${Math.floor(footer.top - body.bottom)} px of room, ${limit.room} are needed`] : []),
          ...(footer.height === 0 ? [`${name}: no footer`] : []),
          ...(wide > 0 ? [`${name}: ${wide} things stand past the right edge`] : []),
        ];
      }),
    { height: A4.height, room: ROOM },
  );
}

// The one-line verdict (RR-15, part C) takes room on the first page, so every case is measured with the longest one the check lets through: 30 words, most of them long.
const LINE =
  "Most competitors keep their prices behind a conversation, so a founder who publishes one straightforward introductory price with unlimited participants could attract independent businesses comparing alternatives before committing anything whatsoever.";

function withLine(found: Case, line: string): Case {
  const file = JSON.parse(found.body) as { report: { verdict?: string } };
  file.report.verdict = line;
  return { ...found, body: JSON.stringify(file) };
}

for (const theme of ["light", "dark"] as const) {
  test.describe(theme, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
    });

    for (const found of CASES) {
      test(`the brief of ${found.name} reads on the screen`, async ({ page, baseURL }, info) => {
        const seen = watch(page, baseURL!);
        await seen.start();
        await open(page, found);

        const first = page.locator('[data-sheet="brief-1"]');
        await expect(first.getByRole("heading", { level: 3, name: BRIEF_VIEW.fieldTitle })).toBeVisible();
        await expect(page.locator('[data-sheet="brief-2"]').getByRole("heading", { level: 3, name: BRIEF_VIEW.mapTitle })).toBeVisible();
        // Every link of the brief leads to something on the page.
        const lost = await page.locator("#brief a[href^='#']").evaluateAll((links) => links.map((a) => a.getAttribute("href")!.slice(1)).filter((id) => !document.getElementById(id)));
        expect(lost, "links of the brief that lead nowhere").toEqual([]);
        const ids = await page.locator("[id]").evaluateAll((all) => all.map((e) => e.id));
        expect(ids.length, "names on the page are not repeated").toBe(new Set(ids).size);
        await accessible(page);
        // The screen leaves nothing out: the lines that count what the print leaves out are not on it (RR-14b, part E).
        await expect(page.getByText(MORE).filter({ visible: true })).toHaveCount(0);
        for (const sheet of ["brief-1", "brief-2"]) await page.locator(`[data-sheet="${sheet}"]`).screenshot({ path: `screenshots/rr-14/${found.name}-${sheet}-${info.project.name}-${theme}.png` });
        // One battlecard for each competitor, two to a page, and every link of a card leads to its claim.
        const opened = parseReportFile(found.body);
        if (!opened.ok) throw new Error(opened.message);
        const competitors = opened.report.competitors.length;
        // The battlecards are a view of their own (RR-24).
        await page.goto(`/samples/${found.sample}?view=battlecards`, { waitUntil: "networkidle" });
        await expect(page.getByRole("heading", { level: 2, name: BRIEF_VIEW.battlecards })).toBeVisible();
        await expect(page.locator("#battlecards .b-battle")).toHaveCount(competitors);
        await expect(page.locator("#battlecards .sheet")).toHaveCount(Math.ceil(competitors / 2));
        const dead = await page.locator("#battlecards a[href^='#']").evaluateAll((links) => links.map((a) => a.getAttribute("href")!.slice(1)).filter((id) => !document.getElementById(id)));
        expect(dead, "links of the battlecards that lead nowhere").toEqual([]);
        await page.locator('[data-sheet="cards-1"]').screenshot({ path: `screenshots/rr-14/${found.name}-cards-1-${info.project.name}-${theme}.png` });
        expect(seen.outside, "requests to other hosts").toEqual([]);
        expect(seen.problems, "console errors and page errors").toEqual([]);
      });

      test(`each page of the brief and the battlecards of ${found.name} fits one A4 page in print`, async ({ page }, info) => {
        test.skip(info.project.name !== "desktop", "print has one size, whatever the screen is");
        await open(page, found);
        await page.setViewportSize(A4);
        await page.emulateMedia({ media: "print", colorScheme: theme });
        await interLoaded(page);
        const all = await rooms(page);
        const smallest = all.reduce((a, b) => (b.room < a.room ? b : a));
        console.log(`smallest room, ${found.name}, ${theme}: ${smallest.room} px on ${smallest.name} (${all.map((s) => `${s.name} ${s.room}`).join(", ")})`);
        expect(await misfits(page)).toEqual([]);
        // Print is light whatever the screen is.
        expect(await page.locator('[data-sheet="brief-1"]').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(255, 255, 255)");
        for (const sheet of ["brief-1", "brief-2", "cards-1"]) await page.locator(`[data-sheet="${sheet}"]`).screenshot({ path: `screenshots/rr-14/${found.name}-${sheet}-print-${theme}.png` });
      });
    }

    for (const found of CASES) {
      test(`the printed ${found.name} is the brief on pages of its own, then the appendix`, async ({ page }, info) => {
        test.skip(info.project.name !== "desktop" || theme === "dark", "print has one look and one size");
        await open(page, found);
        const whole = await print(page, `screenshots/rr-14/${found.name}.pdf`);
        // The appendix: its quotes are open, nothing in it is wider than the paper, and its pages carry the footer with a number.
        await page.setViewportSize({ width: APPENDIX_WIDTH, height: A4.height });
        await page.emulateMedia({ media: "print" });
        await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
        await expect(page.locator(".evidence details:not([open])")).toHaveCount(0);
        const wide = await page.locator(".evidence").evaluate((root) => {
          const edge = root.getBoundingClientRect().right + 0.5;
          return [...root.querySelectorAll("*")].filter((e) => !e.closest(".sr-only") && e.getBoundingClientRect().right > edge).map((e) => `${e.tagName} ${e.textContent?.slice(0, 40)}`);
        });
        expect(wide, "things wider than the paper").toEqual([]);
        // The shorter appendix (RR-14b, part E): no quote over 300 characters, long lists cut to 5 and counted, and no link of the front pages left without its target.
        const cut = await appendix(page);
        expect(Math.max(...cut.quotes), "the longest printed quote").toBeLessThanOrEqual(PRINT_QUOTE_CHARS);
        expect(cut.lists.length, "lists that are cut").toBeGreaterThan(0);
        for (const list of cut.lists) {
          expect(list.line, "the line that counts the rest is printed").toBe(true);
          expect(list.printed).toBeGreaterThanOrEqual(PRINT_LIST_ITEMS);
          expect(list.printed + list.left, "what is printed and what is counted are the whole list").toBe(list.all);
        }
        expect(cut.missing, "claims that the brief or a card links to and the paper leaves out").toEqual([]);
        // "What could not be read" is printed whole (RR-15, part F).
        const opened = parseReportFile(found.body);
        if (!opened.ok) throw new Error(opened.message);
        await expect(page.locator('[data-list="could-not-read"] > li').filter({ visible: true })).toHaveCount(opened.report.sources.couldNotRead.length);
        const rules = await page.locator("article > style").textContent();
        expect(rules).toContain("@page evidence");
        expect(rules).toContain("counter(page)");
        // Without the appendix, what is left is the pages before it, each exactly one page.
        const sheets = await page.locator(".sheet").count();
        await page.addStyleTag({ content: ".evidence { display: none !important; }" });
        const front = await print(page);
        expect(pagesOf(front)).toBe(sheets);
        expect(pagesOf(whole)).toBeGreaterThan(sheets);
        console.log(`printed pages, ${found.name}: ${pagesOf(whole)}`);
      });
    }

    for (const found of CASES.map((c) => withLine(c, LINE))) {
      test(`the one-line verdict of ${found.name} stands above the headline, and every page keeps its room in print`, async ({ page }, info) => {
        await open(page, found);
        const block = page.locator('[data-sheet="brief-1"] [data-verdict]');
        // On the screen the page's own headline says the line, so the brief does not say it again (RR-51); the paper has no such headline and keeps it, above the brief's first line.
        await expect(page.getByRole("heading", { level: 1 }).getByText(LINE)).toBeVisible();
        await expect(block).toBeHidden();
        await accessible(page);
        await page.locator('[data-sheet="brief-1"]').screenshot({ path: `screenshots/rr-15/${found.name}-brief-1-${info.project.name}-${theme}.png` });
        if (info.project.name !== "desktop") return;
        await page.setViewportSize(A4);
        await page.emulateMedia({ media: "print", colorScheme: theme });
        await interLoaded(page);
        await expect(block.getByRole("heading", { level: 3, name: BRIEF_VIEW.verdictTitle })).toBeVisible();
        await expect(block.getByText(LINE)).toBeVisible();
        await expect(block.getByText(BRIEF_VIEW.verdictNote)).toBeVisible();
        const [line, headline] = await Promise.all([block.boundingBox(), page.locator(".b-headline").boundingBox()]);
        expect(line!.y + line!.height, "the line is above the brief's first line").toBeLessThanOrEqual(headline!.y);
        const all = await rooms(page);
        console.log(`room with a verdict, ${found.name}, ${theme}: ${all.map((s) => `${s.name} ${s.room}`).slice(0, 2).join(", ")}`);
        expect(await misfits(page)).toEqual([]);
        await page.locator('[data-sheet="brief-1"]').screenshot({ path: `screenshots/rr-15/${found.name}-brief-1-print-${theme}.png` });
      });
    }

    for (const taller of TALLER) for (const found of [...CASES, ...CASES.map((c) => ({ ...withLine(c, LINE), name: `${c.name} with the one line` }))]) {
      const percent = Math.round((taller - 1) * 100);
      test(`every printed page of ${found.name} keeps its room when the words are drawn ${percent}% larger`, async ({ page }, info) => {
        test.skip(info.project.name !== "desktop", "print has one size, whatever the screen is");
        await open(page, found);
        await page.setViewportSize(A4);
        await page.emulateMedia({ media: "print", colorScheme: theme });
        await interLoaded(page);
        const before = await page.locator('[data-sheet="brief-1"] .sheet-body').evaluate((e) => e.getBoundingClientRect().height);
        await drawTaller(page, taller);
        const after = await page.locator('[data-sheet="brief-1"] .sheet-body').evaluate((e) => e.getBoundingClientRect().height);
        expect(after, "the words are in fact larger").toBeGreaterThan(before);
        const all = await rooms(page);
        console.log(`room ${percent}% larger, ${found.name}, ${theme}: ${all.map((s) => `${s.name} ${s.room}`).slice(0, 2).join(", ")}`);
        expect(await misfits(page)).toEqual([]);
      });
    }

    test("a saved line that does not pass the check is not shown", async ({ page }) => {
      await open(page, withLine(CASES[CASES.length - 1], "Zephyr sells this for $3 a year."));
      await expect(page.locator("[data-verdict]")).toHaveCount(0);
      await expect(page.getByText("Zephyr")).toHaveCount(0);
    });

    test("a link of the brief opens the words it rests on", async ({ page }) => {
      await open(page, CASES[CASES.length - 1]);
      const link = page.locator('[data-sheet="brief-1"] table a[href^="#claim-"]').first();
      const target = (await link.getAttribute("href"))!;
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${target}$`));
      await expect(page.getByRole("dialog").locator("blockquote").first()).toBeInViewport();
    });
  });
}
