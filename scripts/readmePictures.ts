import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";
import sharp from "sharp";

// The pictures of the README (RR-26, part B.3): a saved sample as the site shows it, with a claim's proof opened beside it by a click, on a computer and a phone, light and dark. The pages
// ask for their saved files only: nothing goes out from the page and no AI is used, and every key is set to empty. Make them again after the look changes:
//
//   npm run build && npx tsx scripts/readmePictures.ts            (all of them)
//   npm run build && npx tsx scripts/readmePictures.ts rr-42      (those whose name holds "rr-42")
//   npm run build && npx tsx scripts/readmePictures.ts showcase   (the three showcase pictures, SHOWCASE-1)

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

// The showcase pictures (SHOWCASE-1): the India sample in light, as PNG, one window each. The page is scrolled so that `part` meets that edge of the window, `gap` pixels inside it,
// so that no line is cut in half: the last change of the brief that fits, the fourth of the map's five competitors (all five and the price scale do not fit), and on the phone the
// tabs at the top, with the three counts below them.
const SHOWCASE = [
  { name: "showcase/desktop-hero", size: { width: 1440, height: 900 }, scale: 2, view: "brief", part: 'li:has-text("TallyPrime: The free trial")', edge: "bottom", gap: 0 },
  { name: "showcase/desktop-new", size: { width: 1440, height: 900 }, scale: 2, view: "map", part: ".map-point >> nth=3", edge: "bottom", gap: 0 },
  { name: "showcase/phone", size: { width: 390, height: 844 }, scale: 3, view: "brief", part: ".view-tabs", edge: "top", gap: 22 },
] as const;

const ONLY = process.argv[2] ?? "";
const wanted = (shot: { name: string }) => shot.name.includes(ONLY);

async function main() {
  const env = { ...process.env, GROQ_API_KEY: "", TAVILY_API_KEY: "", ACCESS_CODE: "", OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "", THINKING_PROVIDER: "", AI_PROVIDER: "", NEXT_TELEMETRY_DISABLED: "1" };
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
    for (const shot of SHOWCASE.filter(wanted)) {
      const context = await browser.newContext({ viewport: shot.size, deviceScaleFactor: shot.scale, colorScheme: "light", reducedMotion: "reduce" });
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
      await page.locator(shot.part).first().evaluate(
        (element, { edge, gap }) => {
          const box = element.getBoundingClientRect();
          window.scrollBy(0, edge === "top" ? box.top - gap : box.bottom + gap - window.innerHeight);
        },
        { edge: shot.edge, gap: shot.gap },
      );
      const out = `docs/pictures/${shot.name}.png`;
      // Packed again with no pixel changed: the browser's own PNG of the brief is over the README's 300 KB. `sharp` comes with Next.
      await sharp(await page.screenshot({ type: "png" })).png({ compressionLevel: 9 }).toFile(out);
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
