import { expect, test } from "@playwright/test";
import { REPORT_VIEW } from "../src/app/wording";

// RR-51: the fixes of the walk, in a real browser on the saved US sample (no network: the pages are the saved files).

const US = "/samples/us-meeting-notes";

test("the brief view says its headline once on the screen, and the paper keeps the brief's own", async ({ page }) => {
  await page.goto(`${US}?view=brief`, { waitUntil: "networkidle" });
  const h1 = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
  expect(h1.length).toBeGreaterThan(10);
  // The sample has no one-line verdict, so the page's headline is the brief's first line: the same words are not drawn a second time.
  await expect(page.locator("[data-verdict]")).toBeHidden();
  await expect(page.locator(".b-headline")).toBeHidden();
  expect(await page.getByText(h1, { exact: true }).filter({ visible: true }).count(), "the headline is on the screen once").toBe(1);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".b-headline")).toBeVisible();
  await expect(page.locator(".b-headline")).toHaveText(h1);
});

test("a competitor with nothing priced is one line, and one with prices keeps its headings", async ({ page }) => {
  await page.goto(`${US}?view=pricing`, { waitUntil: "networkidle" });
  const rows = page.locator("#section-pricing > ul > li");
  const gong = rows.filter({ has: page.getByRole("heading", { level: 3, name: "Gong.io" }) });
  await expect(gong.getByText(REPORT_VIEW.nothingPriced)).toBeVisible();
  await expect(gong.getByRole("heading", { level: 4 })).toHaveCount(0);
  // What was looked for, and on which pages and day, still stands under the line.
  await expect(gong.getByText(/Not found on the pages read: a free plan/)).toBeVisible();
  const fireflies = rows.filter({ has: page.getByRole("heading", { level: 3, name: "Fireflies AI" }) });
  await expect(fireflies.getByRole("heading", { level: 4, name: REPORT_VIEW.plansTitle })).toBeVisible();
  await expect(fireflies.getByText(REPORT_VIEW.nothingPriced)).toHaveCount(0);
});

test("the four numbers do not fill the first screens of a phone", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "only the phone's size is in question");
  await page.goto(`${US}?view=brief`, { waitUntil: "networkidle" });
  const box = (await page.locator(".stats").boundingBox())!;
  expect(box.height, "the numbers take less than half of a phone's height").toBeLessThan(page.viewportSize()!.height / 2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  for (const card of await page.locator(".stats > li").all()) {
    const inner = await card.evaluate((e) => [...e.querySelectorAll("*")].filter((c) => c.getBoundingClientRect().right > e.getBoundingClientRect().right + 0.5).length);
    expect(inner, "nothing pokes out of a card").toBe(0);
  }
});

test("a closed 'Based on' shows that it opens, and the sign turns when it is open", async ({ page }) => {
  await page.goto(`${US}?view=lessons`, { waitUntil: "networkidle" });
  const details = page.locator("#section-lessons details").first();
  const summary = details.locator("summary");
  await expect(summary).toBeVisible();
  const sign = () =>
    summary.evaluate((e) => {
      const s = getComputedStyle(e, "::before");
      return { content: s.content, width: parseFloat(s.width), transform: s.transform };
    });
  const closed = await sign();
  expect(closed.content, "a sign is drawn before the words").not.toBe("none");
  expect(closed.width).toBeGreaterThan(3);
  await summary.click();
  await expect(details).toHaveAttribute("open", "");
  expect((await sign()).transform, "the sign turns when it opens").not.toBe(closed.transform);
});
