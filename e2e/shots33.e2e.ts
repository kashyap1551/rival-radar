import { mkdirSync } from "node:fs";
import { test } from "@playwright/test";
import { VIEWS } from "../src/lib/report/views";

// RR-33: the before-and-after screenshots of the owner's decision, at 1280 by 800, in light and in dark. They are taken only when SHOTS is "before" or "after"
// (`SHOTS=before npx playwright test e2e/shots33.e2e.ts --project=desktop`); an ordinary `npm run e2e` skips this file. No network: the pages are the site's own.

const SET = process.env.SHOTS;
const SAMPLE = "us-meeting-notes";

test.describe("RR-33 screenshots", () => {
  test.skip(SET !== "before" && SET !== "after", "set SHOTS=before or SHOTS=after");
  test.skip(({ viewport }) => viewport?.width !== 1280, "1280 by 800 only");

  for (const theme of ["light", "dark"] as const) {
    test(`the pages, ${theme}`, async ({ page }) => {
      test.setTimeout(300_000);
      const dir = `screenshots/rr-33/${SET}/${theme}`;
      mkdirSync(dir, { recursive: true });
      await page.addInitScript((t) => localStorage.setItem("rr-theme", t), theme);
      await page.emulateMedia({ colorScheme: theme });
      const shoot = async (name: string, path: string, full = false) => {
        await page.goto(path, { waitUntil: "networkidle" });
        await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
        await page.screenshot({ path: `${dir}/${name}.png`, fullPage: full });
      };
      await shoot("home", "/");
      await shoot("home-full", "/", true);
      await page.locator("#full").scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${dir}/access-code.png` });
      await shoot("samples", "/samples");
      for (const view of VIEWS) await shoot(`report-${view}`, `/samples/${SAMPLE}?view=${view}`);
      await shoot("new-report", "/start");
      await shoot("plans", "/plans");
      await shoot("not-found", "/no-such-page");
      if (theme === "light") {
        await page.goto(`/samples/${SAMPLE}`, { waitUntil: "networkidle" });
        await page.emulateMedia({ media: "print", colorScheme: "light" });
        await page.screenshot({ path: `${dir}/print-first-page.png`, fullPage: false });
        await page.pdf({ path: `${dir}/print.pdf`, format: "A4", printBackground: true });
      }
    });
  }
});
