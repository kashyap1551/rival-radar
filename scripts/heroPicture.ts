import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";
import { PICTURE_SAMPLE } from "../src/lib/home/facts";
import { sampleById } from "../src/lib/samples/list";

// The picture of a sample brief on the home page (RR-16, part B.4; RR-18; RR-19): the page of a saved sample as the site shows it, in light (the calm look, RR-33), the size of the mockup's window, at twice the size for sharp screens. Nothing is read
// from outside and no AI is used: the page asks for its saved file only. Make it again after the look or the sample changes:
//
//   npm run build && npx tsx scripts/heroPicture.ts

const SAMPLE = sampleById(PICTURE_SAMPLE)!;
const PORT = 3302;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "public/home-brief.png";

async function main() {
  // Every key set to empty, whatever the shell or a local settings file says.
  const env = { ...process.env, GROQ_API_KEY: "", TAVILY_API_KEY: "", ACCESS_CODE: "", OPENROUTER_API_KEY: "", THINKING_PROVIDER: "", NEXT_TELEMETRY_DISABLED: "1" };
  const server = spawn("node_modules/.bin/next", ["start", "-p", String(PORT)], { env, stdio: "ignore" });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1040 }, deviceScaleFactor: 2, colorScheme: "light" });
    await page.route("**/*", (route) => (route.request().url().startsWith(BASE) ? route.continue() : route.abort()));
    // The server takes a moment to start.
    for (let tries = 0; ; tries++) {
      try {
        await page.goto(`${BASE}/samples/${SAMPLE.id}`, { waitUntil: "networkidle" });
        break;
      } catch (error) {
        if (tries === 50) throw error;
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
    await page.locator('[data-stat]').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: OUT });
    console.log(`wrote ${OUT} from the sample ${SAMPLE.id}`);
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
