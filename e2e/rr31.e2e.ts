import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { ANSWER_VIEW, FRAME, HOME, HOME_LOOK, REPORT_VIEW, SAMPLES_VIEW } from "../src/app/wording";
import { statsOf, summaryOf } from "../src/lib/brief/screen";
import { PICTURE_SAMPLE } from "../src/lib/home/facts";
import { parseReportFile } from "../src/lib/report/file";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";
import { accessible } from "./helpers";

// RR-31: what the reviewer found by using the live site by hand. Each test failed before the change it guards.

const report = (id: string) => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};

// 2. The picture on the home page is one link.
test("the picture of a sample report on the home page is one link to that report, says so in words, and looks like one", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const link = page.locator("a.home-shot-link");
  await expect(link).toHaveCount(1);
  expect(await link.getAttribute("href")).toBe(`/samples/${PICTURE_SAMPLE}`);
  await expect(link).toContainText(HOME_LOOK.openSample);
  await expect(link.getByRole("img", { name: HOME.pictureAlt })).toBeVisible();
  expect(await link.evaluate((e) => getComputedStyle(e).cursor)).toBe("pointer");
  await link.scrollIntoViewIfNeeded();
  // The label is seen without pointing at anything, and is big enough to press.
  const label = link.locator(".home-shot-open");
  await expect(label).toBeInViewport({ ratio: 1 });
  const box = (await label.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await accessible(page);
  // Pressing the picture opens the report, wherever on it the press is.
  const where = (await link.boundingBox())!;
  await page.mouse.click(where.x + where.width / 3, where.y + Math.min(where.height, 300) / 2);
  await expect(page).toHaveURL(new RegExp(`/samples/${PICTURE_SAMPLE}$`));
  await expect(page.locator("[data-report]")).toBeVisible();
});

// 3. What is read is a list, not tabs.
test("the row of what is read is a plain list: no boxes, no borders between its items", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const items = page.getByRole("list", { name: HOME_LOOK.reads }).getByRole("listitem");
  expect(await items.count()).toBeGreaterThan(5);
  const looks = await items.evaluateAll((all) =>
    all.map((e) => {
      const s = getComputedStyle(e);
      return { border: [s.borderLeftWidth, s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth], background: s.backgroundColor, cursor: s.cursor };
    }),
  );
  for (const look of looks) expect(look).toEqual({ border: ["0px", "0px", "0px", "0px"], background: "rgba(0, 0, 0, 0)", cursor: "auto" });
  // A line of text that wraps as words do, not a grid of cells: the list is a wrapping row, and no item is as tall as a cell was.
  expect(await items.first().evaluate((e) => [getComputedStyle(e.parentElement!).display, getComputedStyle(e.parentElement!).flexWrap])).toEqual(["flex", "wrap"]);
  const tops = await items.evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().height)));
  expect(Math.max(...tops)).toBeLessThan(40);
});

// 4. One word for a sample.
test("a sample is a report in the menu, on the list, on its button and on the home page: nothing calls it a brief or just a sample", async ({ page }, info) => {
  const seen: string[] = [];
  for (const path of ["/", "/samples", "/plans", "/start", `/samples/${PICTURE_SAMPLE}`]) {
    await page.goto(path, { waitUntil: "networkidle" });
    if (info.project.name === "phone" && path !== "/") await page.getByRole("button", { name: FRAME.menu }).click();
    const words = await page.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll("[alt], [aria-label]")].map((e) => e.getAttribute("alt") ?? e.getAttribute("aria-label") ?? "")].join("\n"));
    seen.push(`${path}\n${words}`);
    expect(words, `${path} says "sample brief"`).not.toMatch(/sample briefs?\b/i);
    expect(words, `${path} says "Read this sample" and stops`).not.toMatch(/read this sample(?! report)/i);
  }
  // The menu and the page agree, and the button says what it opens.
  expect(FRAME.samples).toBe(SAMPLES_VIEW.title);
  expect(seen[1]).toContain(FRAME.samples);
  await page.goto("/samples", { waitUntil: "networkidle" });
  await expect(page.getByRole("link", { name: SAMPLES_VIEW.read })).toHaveCount(SAMPLES.length);
  expect(SAMPLES_VIEW.read).toBe("Read this sample report");
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator(".home-status")).toContainText(HOME_LOOK.briefStatus);
  expect(HOME_LOOK.briefStatus).toBe("Sample report");
});

// 1. The numbers of one screen.
for (const sample of SAMPLES) {
  test(`${sample.id}: the sources card says what its figure is made of, and the three numbers on the screen add up the way they say`, async ({ page }) => {
    const stats = statsOf(report(sample.id));
    const sources = stats.find((s) => s.id === "sources")!;
    const reviews = stats.find((s) => s.id === "reviews");
    await page.goto(`/samples/${sample.id}`, { waitUntil: "networkidle" });
    const card = page.locator('[data-stat="sources"]');
    await expect(card).toContainText(`${sources.figure.toLocaleString("en-US")} ${ANSWER_VIEW.unit.sources(sources.figure)}`);
    await expect(card).toContainText(ANSWER_VIEW.madeOf(sources.made!.pages, sources.made!.lists, sources.made!.other));
    // The label is made of the figure: pages and lists are all of it.
    expect(sources.made!.pages + sources.made!.lists + sources.made!.other).toBe(sources.figure);
    // The reviews have their own card, with their own label: they are not counted among the sources.
    if (reviews) await expect(page.locator('[data-stat="reviews"]')).toContainText(ANSWER_VIEW.reviewsRead);
    await expect(card).not.toContainText(REPORT_VIEW.usedTitle);
  });
}

test("the home page's strip counts the same pages and copies as the sources card of the sample it shows", async ({ page }) => {
  const sources = statsOf(report(PICTURE_SAMPLE)).find((s) => s.id === "sources")!;
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator('[data-count="pages"]')).toHaveText(HOME_LOOK.pagesRead(sources.made!.pages));
  await expect(page.locator('[data-count="pages"]')).toHaveText(`${sources.made!.pages} pages and copies read`);
});

// 5. The "Reading" chip is explained where it shows.
for (const sample of SAMPLES) {
  test(`${sample.id}: the battlecard summary explains its "Reading" chip when it shows one, and only then`, async ({ page }) => {
    const rows = summaryOf(report(sample.id));
    const chips = rows.filter((row) => row.entry?.reading).length + rows.filter((row) => row.promise?.reading).length;
    await page.goto(`/samples/${sample.id}?view=battlecards`, { waitUntil: "networkidle" });
    const summary = page.locator("#summary");
    await expect(summary).toBeVisible();
    await expect(summary.locator(".ui-pill", { hasText: REPORT_VIEW.reading })).toHaveCount(chips);
    if (chips > 0) await expect(summary).toContainText(REPORT_VIEW.readingHelp);
    else await expect(summary).not.toContainText(REPORT_VIEW.readingHelp);
  });
}
