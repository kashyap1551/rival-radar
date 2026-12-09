import { mkdirSync } from "node:fs";
import { test } from "@playwright/test";

// RR-35: the before-and-after screenshots of the three polish items, at 1280 by 800, in light. Taken only when SHOTS is "before" or "after"
// (`SHOTS=before npx playwright test e2e/shots35.e2e.ts --project=desktop`); an ordinary `npm run e2e` skips this file. No network: the pages are the site's own.

const SET = process.env.SHOTS;
const SAMPLE = "us-meeting-notes";

test.describe("RR-35 screenshots", () => {
  test.skip(SET !== "before" && SET !== "after", "set SHOTS=before or SHOTS=after");
  test.skip(({ viewport }) => viewport?.width !== 1280, "1280 by 800 only");

  test("the three items", async ({ page }) => {
    const dir = `screenshots/rr-35/${SET}`;
    mkdirSync(dir, { recursive: true });
    await page.addInitScript(() => localStorage.setItem("rr-theme", "light"));
    await page.emulateMedia({ colorScheme: "light" });
    const shoot = async (name: string, view: string, scroll?: string) => {
      await page.goto(`/samples/${SAMPLE}?view=${view}`, { waitUntil: "networkidle" });
      if (scroll) await page.locator(scroll).first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${dir}/${name}.png` });
    };
    await shoot("menu-brief", "brief");
    await shoot("menu-pricing", "pricing");
    await shoot("battlecards", "battlecards");
    await shoot("battlecards-features", "battlecards", ".b-features");
    await shoot("offer", "offer");
    await shoot("brief-table", "brief", ".b-claim");
  });
});
