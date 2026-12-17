import { expect, test } from "@playwright/test";
import { ACCESS_CODE_WHERE, FOOTER, HOME, RUN } from "../src/app/wording";

// RR-63: the "still being built" line, the one sentence about where the access code is, the three ways in on the home page, and no dead end. Saved samples and the site's own pages only: no AI, no network beyond the site.

const PAGES = ["/", "/samples", "/plans", "/start", "/samples/us-meeting-notes", "/run/not-a-run", "/a-page-that-is-not-there"];

for (const path of PAGES) {
  test(`${path} says in its footer that the site is still being built`, async ({ page }) => {
    await page.goto(path, { waitUntil: "networkidle" });
    const footer = page.locator("footer", { hasText: FOOTER.by });
    await expect(footer).toHaveCount(1);
    await expect(footer.locator("p", { hasText: FOOTER.building })).toHaveCount(1);
    await expect(footer.locator("p", { hasText: FOOTER.building })).toHaveText(FOOTER.building);
    // The top menu is there too: the site's own side menu, or the home page's header.
    await expect(page.locator("nav a", { hasText: /sample reports/i }).first()).toBeAttached();
  });
}

test("the home page says it once under the two buttons, and once in its footer", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByText(FOOTER.building, { exact: true })).toHaveCount(2);
  const hero = page.locator(".hero-actions");
  await expect(hero.getByText(FOOTER.building, { exact: true })).toHaveCount(1);
  // It stands under the two buttons.
  const free = await hero.getByRole("link", { name: HOME.freeBrief }).boundingBox();
  const sample = await hero.getByRole("link", { name: HOME.sample }).boundingBox();
  const line = await hero.getByText(FOOTER.building, { exact: true }).boundingBox();
  expect(line!.y).toBeGreaterThan(Math.max(free!.y + free!.height, sample!.y + sample!.height));
});

test("a first-time visitor sees all three ways in at the top of the home page, without scrolling", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const hero = page.locator(".hero-actions");
  const height = page.viewportSize()!.height;
  for (const [name, help] of [
    [HOME.sample, "uses no AI"],
    [HOME.freeBrief, "No code needed"],
    [HOME.fullSubmit, HOME.fullShort],
  ] as const) {
    const way = hero.getByRole("link", { name });
    await expect(way).toBeVisible();
    await expect(hero).toContainText(help);
    // The phone's first screen is short: each way in starts within it or just below the fold of a 844 px phone.
    expect((await way.boundingBox())!.y).toBeLessThan(height);
  }
  // The full report's link goes to the access code field further down the page.
  await expect(hero.getByRole("link", { name: HOME.fullSubmit })).toHaveAttribute("href", "#full");
});

test("every place that speaks of the access code says exactly where it is", async ({ page }) => {
  for (const path of ["/", "/start", "/plans"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    const text = await page.locator("main").innerText();
    expect(text, path).toContain(ACCESS_CODE_WHERE);
    // The address in it is a link to write to.
    await expect(page.locator("main").getByRole("link", { name: "contact@chinmaykashyap.com" }).first()).toHaveAttribute("href", "mailto:contact@chinmaykashyap.com");
  }
  // The home page shows it beside the field and under the third way in: twice.
  await page.goto("/", { waitUntil: "networkidle" });
  expect((await page.locator("main").innerText()).split(ACCESS_CODE_WHERE).length - 1).toBe(2);
});

test("a report that is not on this device offers a sample as well as a new report", async ({ page }) => {
  await page.goto("/run/not-a-run", { waitUntil: "networkidle" });
  await expect(page.getByRole("link", { name: RUN.startNew })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: RUN.readSample })).toHaveAttribute("href", "/samples");
});

test("the sample list and the plans page end with a way on", async ({ page }) => {
  await page.goto("/samples", { waitUntil: "networkidle" });
  await expect(page.getByRole("main").getByRole("link", { name: HOME.freeBrief })).toHaveAttribute("href", "/start");
  await page.goto("/plans", { waitUntil: "networkidle" });
  await expect(page.getByRole("main").getByRole("link", { name: HOME.fullTitle })).toHaveAttribute("href", "/#full");
});
