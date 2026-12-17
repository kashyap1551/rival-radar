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

test("the home page says it once under the hero note, and once in its footer", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByText(FOOTER.building, { exact: true })).toHaveCount(2);
  const hero = page.locator(".hero-actions");
  await expect(hero.getByText(FOOTER.building, { exact: true })).toHaveCount(1);
  // RR-66: it stands under the three buttons and their one note.
  const note = await hero.locator(".hero-note").boundingBox();
  const line = await hero.getByText(FOOTER.building, { exact: true }).boundingBox();
  expect(line!.y).toBeGreaterThan(note!.y + note!.height - 1);
});

test("a first-time visitor sees all three ways in at the top of the home page, without scrolling", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const hero = page.locator(".hero-actions");
  const height = page.viewportSize()!.height;
  for (const name of [HOME.freeBrief, HOME.sample, HOME.fullSubmit]) {
    const way = hero.getByRole("link", { name });
    await expect(way).toBeVisible();
    // The phone's first screen is short: each way in starts within it or just below the fold of a 844 px phone.
    expect((await way.boundingBox())!.y).toBeLessThan(height);
  }
  // RR-66: one note says what needs a code and what does not. No button has a line of its own.
  await expect(hero.locator(".hero-note")).toHaveText(HOME.heroNote);
  await expect(hero.locator(".hero-buttons p")).toHaveCount(0);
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
  // The home page shows it beside the field; the note under the buttons has its own words (RR-66).
  await page.goto("/", { waitUntil: "networkidle" });
  expect((await page.locator("main").innerText()).split(ACCESS_CODE_WHERE).length - 1).toBe(1);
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
