import { expect, test } from "@playwright/test";
import { ACCESS_CODE_WHERE, FOOTER } from "../src/app/wording";

// RR-61: the footer on every page, and what the US sample now shows first. The sample is a saved file; no AI, no network beyond the site itself.

const PAGES = ["/", "/samples", "/plans", "/start", "/samples/us-meeting-notes", "/a-page-that-is-not-there"];

for (const path of PAGES) {
  test(`${path} ends with the footer, once, and its link goes to the case study`, async ({ page }) => {
    await page.goto(path, { waitUntil: "networkidle" });
    const footer = page.locator("footer", { hasText: FOOTER.by });
    await expect(footer).toHaveCount(1);
    // The home page's footer also holds the Light, Dark and System switch; the line is its own paragraph.
    await expect(footer.locator("p", { hasText: FOOTER.by })).toHaveText(`${FOOTER.by} · ${FOOTER.link}`);
    const link = footer.getByRole("link", { name: FOOTER.link });
    await expect(link).toHaveAttribute("href", FOOTER.href);
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeVisible();
    // It never makes the page wider than the screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("the footer is not printed", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes", { waitUntil: "networkidle" });
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("footer", { hasText: FOOTER.by })).toBeHidden();
});

test("the access code is said to be asked for by mail, on the start page and the home page, and no CV is named", async ({ page }) => {
  for (const path of ["/", "/start"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    const text = await page.locator("main").innerText();
    expect(text, path).toContain(ACCESS_CODE_WHERE);
    expect(text, path).not.toContain("owner's access code");
    expect(text, path).not.toMatch(/\bCV\b/);
  }
});

test("the US sample leads 'What changed' with the free plan, and puts the headline's wording last", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes?view=changes", { waitUntil: "networkidle" });
  const rows = page.locator("#changes .change-row");
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toContainText("The free tier now includes viewers");
  await expect(rows.last()).toContainText("advanced functionalities");
});

test("the US sample's price map keeps Fireflies AI under 'both sizes' and no one under large organisations", async ({ page }) => {
  await page.goto("/samples/us-meeting-notes?view=map", { waitUntil: "networkidle" });
  await expect(page.locator('[data-group="middle"]')).toContainText("Fireflies AI");
  await expect(page.locator('[data-group="large"]')).not.toContainText("Fireflies AI");
});
