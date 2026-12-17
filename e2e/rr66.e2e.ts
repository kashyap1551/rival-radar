import { expect, test } from "@playwright/test";
import { FOOTER, HOME } from "../src/app/wording";

// RR-66 (UX-1): the hero of the home page. The three ways in stand in one row of one height, starting where the headline starts; one note under them; one line of other links; on a phone the buttons stack at the
// full width and the note follows. The nav item that opens the code box is named "Enter access code". Saved pages only: no AI, no network beyond the site.

test("the three buttons are one row of one height that starts at the headline, or stack at the full width on a phone", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const hero = page.locator(".hero-actions");
  const phone = (page.viewportSize()!.width) < 768;
  const boxes = [];
  for (const name of [HOME.freeBrief, HOME.sample, HOME.fullSubmit]) boxes.push((await hero.getByRole("link", { name }).boundingBox())!);
  const title = (await page.locator("h1").boundingBox())!;
  for (const box of boxes) expect(Math.round(box.x), "starts at the headline's edge or inside the text column").toBeGreaterThanOrEqual(Math.round(title.x));
  expect(Math.round(boxes[0].x)).toBe(Math.round(title.x));
  expect(new Set(boxes.map((b) => Math.round(b.height))).size, "one height").toBe(1);
  if (phone) {
    expect(new Set(boxes.map((b) => Math.round(b.width))).size, "one width").toBe(1);
    expect(boxes[1].y).toBeGreaterThan(boxes[0].y + boxes[0].height - 1);
    expect(boxes[2].y).toBeGreaterThan(boxes[1].y + boxes[1].height - 1);
    expect(boxes[0].width, "the full width of the text").toBeGreaterThan(title.width - 2);
  } else {
    expect(new Set(boxes.map((b) => Math.round(b.y))).size, "one row").toBe(1);
  }
  // The note follows the buttons, and is not longer than two lines on a computer.
  const note = (await hero.locator(".hero-note").boundingBox())!;
  expect(note.y).toBeGreaterThan(Math.max(...boxes.map((b) => b.y + b.height)) - 1);
  if (!phone) expect(note.height).toBeLessThanOrEqual(2 * 20 + 1);
  // No line stands under a single button: nothing but links and one note are in the hero.
  await expect(hero.locator(".hero-buttons p")).toHaveCount(0);
  await expect(hero.locator(".hero-note a")).toHaveAttribute("href", "mailto:contact@chinmaykashyap.com");
});

test("the still-being-built line is once under the note and once in the footer; the other links stand in one line", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByText(FOOTER.building, { exact: true })).toHaveCount(2);
  const links = page.locator(".hero-links");
  await expect(links.getByRole("link")).toHaveText([HOME.github, "Plans", FOOTER.link]);
  await expect(links.getByRole("link", { name: HOME.github })).toHaveAttribute("href", HOME.githubHref);
  const ys = await links.getByRole("link").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().y)));
  expect(new Set(ys).size, "one line").toBe(1);
});

test("the header's way to the code box is named 'Enter access code' and goes to the code box", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("link", { name: HOME.enterCode })).toHaveAttribute("href", "#full");
  await expect(page.getByRole("link", { name: "Have an access code?" })).toHaveCount(0);
  // The code box says where to ask, and names no CV.
  const box = page.locator("#full");
  await expect(box).toContainText("Needs an access code. Ask for one at contact@chinmaykashyap.com.");
  expect(await page.locator("body").innerText()).not.toMatch(/\bCV\b/);
});
