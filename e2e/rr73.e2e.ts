import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { ANSWER_VIEW, BRIEF_VIEW, REPORT_VIEW, START } from "../src/app/wording";

// RR-73: repairs from the second walk that only a browser can see (docs/rounds/RR-73.md).

const US = "/samples/us-meeting-notes";

test("the offer's table has no scroll of its own on a wide screen, and nothing sticks out at 1024", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "a wide screen");
  for (const width of [1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${US}?view=offer`);
    const grid = page.getByRole("region", { name: REPORT_VIEW.offerGridLabel });
    await expect(grid).toBeVisible();
    expect(await grid.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("the downloads come after the price cards", async ({ page }) => {
  await page.goto(US);
  const price = page.getByText(BRIEF_VIEW.priceTitle, { exact: true }).locator("visible=true").first();
  const downloads = page.getByRole("heading", { name: REPORT_VIEW.exportTitle });
  await expect(price).toBeVisible();
  expect((await downloads.boundingBox())!.y).toBeGreaterThan((await price.boundingBox())!.y);
});

test("on a phone the list of all parts has an edge, as a thing to press has", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the phone");
  await page.goto(US);
  const opener = page.locator(".all-parts summary");
  await expect(opener).toHaveText(ANSWER_VIEW.allParts);
  expect(await opener.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("1px");
});

test("a returning visitor's reports come before the note about what is sent", async ({ page }) => {
  await page.goto("/start");
  await page.locator('input[type="file"]').setInputFiles({ name: "report.json", mimeType: "application/json", buffer: readFileSync("public/samples/us-meeting-notes.json") });
  await page.waitForURL(/\/run\//);
  await page.goto("/start");
  const saved = page.getByRole("heading", { name: START.continueTitle });
  await expect(saved).toBeVisible();
  const order = await page.evaluate(() => [...document.querySelectorAll("main h2")].map((h) => h.id));
  expect(order.indexOf("your-reports")).toBeLessThan(order.indexOf("h-ai-sent"));
});

test("on a phone every company's name in the price ladder's list is at least 24 px high", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the phone");
  await page.goto(US);
  const names = page.locator(".b-ladder-list a").filter({ visible: true });
  await expect(names.first()).toBeVisible();
  for (const box of await names.evaluateAll((all) => all.map((a) => a.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(24);
});
