import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { BRIEF_VIEW } from "../src/app/wording";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import { fullReportFile } from "./briefFixture";
import { accessible, watch } from "./helpers";

// RR-14: the brief in a real browser, on the three published samples and on an invented full report that is as full as one can be. On the screen: readable, accessible, no sideways
// scroll, light and dark. In print: each of its two pages fits one A4 page, with its footer. Screenshots go to screenshots/rr-14/ (not kept in git).

// A4 at 96 dots an inch, the browser's own measure of a printed page.
const A4 = { width: 794, height: 1123 };

type Case = { name: string; sample: string; body: string };

const CASES: Case[] = [
  ...SAMPLES.map((s) => ({ name: s.id, sample: s.id, body: readFileSync(`public${sampleFile(s.id)}`, "utf8") })),
  // The invented full report is served under the address of the first sample.
  { name: "full-fixture", sample: SAMPLES[0].id, body: fullReportFile() },
];

async function open(page: Page, found: Case) {
  await page.route(`**/samples/${found.sample}.json`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: found.body }));
  await page.goto(`/samples/${found.sample}`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 2, name: BRIEF_VIEW.brief })).toBeVisible();
}

/** What does not fit on each sheet: content under its footer or past an edge. Empty when every sheet is one whole page. */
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
          ...(body.bottom > footer.top ? [`${name}: ${Math.ceil(body.bottom - footer.top)} px do not fit`] : []),
          ...(footer.height === 0 ? [`${name}: no footer`] : []),
          ...(wide > 0 ? [`${name}: ${wide} things stand past the right edge`] : []),
        ];
      }),
    A4,
  );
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
        for (const sheet of ["brief-1", "brief-2"]) await page.locator(`[data-sheet="${sheet}"]`).screenshot({ path: `screenshots/rr-14/${found.name}-${sheet}-${info.project.name}-${theme}.png` });
        expect(seen.outside, "requests to other hosts").toEqual([]);
        expect(seen.problems, "console errors and page errors").toEqual([]);
      });

      test(`each page of the brief of ${found.name} fits one A4 page in print`, async ({ page }, info) => {
        test.skip(info.project.name !== "desktop", "print has one size, whatever the screen is");
        await open(page, found);
        await page.setViewportSize(A4);
        await page.emulateMedia({ media: "print", colorScheme: theme });
        expect(await misfits(page)).toEqual([]);
        // Print is light whatever the screen is.
        expect(await page.locator('[data-sheet="brief-1"]').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(255, 255, 255)");
        for (const sheet of ["brief-1", "brief-2"]) await page.locator(`[data-sheet="${sheet}"]`).screenshot({ path: `screenshots/rr-14/${found.name}-${sheet}-print-${theme}.png` });
      });
    }

    test("a link of the brief opens the words it rests on", async ({ page }) => {
      await open(page, CASES[CASES.length - 1]);
      const link = page.locator('[data-sheet="brief-1"] table a[href^="#claim-"]').first();
      const target = (await link.getAttribute("href"))!;
      await link.click();
      await expect(page.locator(`${target} blockquote`)).toBeVisible();
    });
  });
}
