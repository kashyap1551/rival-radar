import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";

// The pictures of the README (RR-26, part B.3): a saved sample as the site shows it, with a claim's proof opened beside it by a click, on a computer and a phone, light and dark. The pages
// ask for their saved files only: nothing goes out from the page and no AI is used, and every key is set to empty. Make them again after the look changes:
//
//   npm run build && npx tsx scripts/readmePictures.ts            (all of them)
//   npm run build && npx tsx scripts/readmePictures.ts rr-42      (those whose name holds "rr-42")

const PORT = 3303;
const BASE = `http://127.0.0.1:${PORT}`;
const SAMPLE = "us-meeting-notes";
const SHOTS = [
  { name: "report-proof-computer-light", size: { width: 1280, height: 1100 }, scheme: "light", scale: 1, view: "pricing", open: true, tabsFrom: "map" },
  { name: "report-proof-computer-dark", size: { width: 1280, height: 800 }, scheme: "dark", scale: 1, view: "pricing", open: true },
  { name: "report-proof-phone-light", size: { width: 390, height: 500 }, scheme: "light", scale: 2, view: "pricing", open: true },
  { name: "report-brief-phone-dark", size: { width: 390, height: 844 }, scheme: "dark", scale: 2, view: "brief", open: false },
] as const;

// One part of a report's page (RR-42), in light: a battlecard that code put together, and the market map's chart. The India sample, whose chart holds the most prices.
const PARTS = [
  { name: "rr-42/battlecard-light", view: "battlecards", part: '.b-battle:has-text("myBillBook GST")', margin: 8 },
  { name: "rr-42/market-map-light", view: "map", part: 'section[aria-labelledby="h-map-position"]', margin: 16 },
] as const;
const PART_SAMPLE = "in-gst-billing";

const ONLY = process.argv[2] ?? "";
const wanted = (shot: { name: string }) => shot.name.includes(ONLY);

async function main() {
  const env = { ...process.env, GROQ_API_KEY: "", TAVILY_API_KEY: "", ACCESS_CODE: "", OPENROUTER_API_KEY: "", THINKING_PROVIDER: "", NEXT_TELEMETRY_DISABLED: "1" };
  const server = spawn("node_modules/.bin/next", ["start", "-p", String(PORT)], { env, stdio: "ignore" });
  const browser = await chromium.launch();
  try {
    for (const shot of SHOTS.filter(wanted)) {
      const context = await browser.newContext({ viewport: shot.size, deviceScaleFactor: shot.scale, colorScheme: shot.scheme, reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.route("**/*", (route) => (route.request().url().startsWith(BASE) ? route.continue() : route.abort()));
      for (let tries = 0; ; tries++) {
        try {
          await page.goto(`${BASE}/samples/${SAMPLE}?view=${shot.view}`, { waitUntil: "networkidle" });
          break;
        } catch (error) {
          if (tries === 50) throw error;
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }
      await page.locator("[data-report]").waitFor();
      await page.evaluate(() => document.fonts.ready);
      if (shot.open) {
        // The first claim of the view, opened the way a visitor opens it.
        const claim = page.locator(`[data-claim-list] a[href^="#claim-"]:visible`).first();
        await claim.scrollIntoViewIfNeeded();
        await claim.click();
        await page.locator(".proof-panel").waitFor();
      }
      if ("tabsFrom" in shot) {
        // Back to the top, where the report's parts are, and their one line moved so that this part is the first one in full.
        await page.evaluate((view) => {
          window.scrollTo(0, 0);
          const nav = document.querySelector(".view-tabs")!;
          nav.scrollLeft += nav.querySelector(`a[href="?view=${view}"]`)!.getBoundingClientRect().left - nav.getBoundingClientRect().left - 40;
        }, shot.tabsFrom);
      }
      const out = `docs/pictures/${shot.name}.jpg`;
      await page.screenshot({ path: out, type: "jpeg", quality: 80 });
      console.log(`wrote ${out}`);
      await context.close();
    }
    for (const shot of PARTS.filter(wanted)) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: "light", reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.route("**/*", (route) => (route.request().url().startsWith(BASE) ? route.continue() : route.abort()));
      for (let tries = 0; ; tries++) {
        try {
          await page.goto(`${BASE}/samples/${PART_SAMPLE}?view=${shot.view}`, { waitUntil: "networkidle" });
          break;
        } catch (error) {
          if (tries === 50) throw error;
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }
      await page.locator("[data-report]").waitFor();
      await page.evaluate(() => document.fonts.ready);
      const box = (await page.locator(shot.part).boundingBox())!;
      const out = `docs/pictures/${shot.name}.jpg`;
      await page.screenshot({ path: out, type: "jpeg", quality: 75, fullPage: true, clip: { x: box.x - shot.margin, y: box.y - shot.margin, width: box.width + 2 * shot.margin, height: box.height + 2 * shot.margin } });
      console.log(`wrote ${out}`);
      await context.close();
    }
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
