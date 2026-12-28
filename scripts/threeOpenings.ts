import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { openingsOf, type Opening } from "../src/lib/brief/openings";
import { parseReportFile } from "../src/lib/report/file";
import { sampleFile } from "../src/lib/samples/list";

// The page for showing three openings to people (RR-88): the first screen of one sample as a phone draws it, three times, with only the big line and what it was counted from changed.
// Nothing on the site changes, nothing is sent anywhere and no AI is asked. It needs the built site running: npx tsx scripts/threeOpenings.ts http://127.0.0.1:3300
// It writes into private/, which git ignores. A folder and another order may follow, for a second set of readers: ... http://127.0.0.1:3300 /tmp/x today,prices,complaint

const SAMPLE = "us-meeting-notes";
/** The order they are shown in, mixed on purpose. Which is which is written to a second file, not into the page. */
const MIXED = ["prices", "complaint", "today"] as const;
type Which = (typeof MIXED)[number];
const NAMES = { today: "A, today's line", prices: "B, what companies charge", complaint: "C, what poor app reviews name most" };

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function main() {
  const base = process.argv[2] ?? "http://127.0.0.1:3300";
  const folder = process.argv[3] ?? "private";
  const ORDER = (process.argv[4]?.split(",") as Which[] | undefined) ?? [...MIXED];
  const opened = parseReportFile(readFileSync(`public${sampleFile(SAMPLE)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  const openings = openingsOf(opened.report);
  const browser = await chromium.launch();
  const pictures: { picture: string; opening: Opening }[] = [];
  for (const which of ORDER) {
    const opening = openings[which];
    if (!opening) throw new Error(`There is no honest opening "${which}" for ${SAMPLE}: ${openings.none}`);
    const page = await browser.newPage({ viewport: { width: 390, height: 1200 }, deviceScaleFactor: 2, isMobile: true, colorScheme: "light", reducedMotion: "reduce" });
    await page.goto(`${base}/samples/${SAMPLE}`, { waitUntil: "networkidle" });
    await page.locator("h1.ui-title").waitFor();
    // Only the big line and the grey line under it: the rest of the screen is the same for all three, and is cut off below them.
    const height = await page.evaluate(({ line, from }) => {
      const title = document.querySelector("h1.ui-title")!;
      title.textContent = line;
      const under = title.nextElementSibling as HTMLElement;
      under.textContent = from;
      while (under.nextElementSibling) under.nextElementSibling.remove();
      return Math.ceil(under.getBoundingClientRect().bottom + 10);
    }, opening);
    const shot = await page.screenshot({ clip: { x: 0, y: 0, width: 390, height } });
    pictures.push({ picture: `data:image/png;base64,${shot.toString("base64")}`, opening });
    await page.close();
  }

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Three ways a report could begin</title>
<style>
  body { margin: 0 auto; max-width: 430px; padding: 20px; font: 17px/1.45 -apple-system, system-ui, sans-serif; color: #16181d; background: #fff; }
  h1 { font-size: 22px; line-height: 1.25; margin: 0 0 8px; }
  h2 { font-size: 40px; margin: 32px 0 8px; }
  img { display: block; width: 100%; height: auto; border: 1px solid #c9ccd3; border-radius: 12px; }
  ol { padding-left: 22px; }
  li { margin-bottom: 12px; font-weight: 600; }
  .idea { background: #f2f3f5; border-radius: 10px; padding: 12px 14px; }
</style>
</head>
<body>
<h1>Three ways a report could begin</h1>
<p class="idea">Imagine you want to build this: ${escape(opened.report.idea.replace(/^An app/, "an app"))}</p>
<p>You asked for a report on who else does it. Below are three ways it could begin.</p>
${pictures.map((p, i) => `<h2>${i + 1}</h2>\n<img src="${p.picture}" alt="${escape(`${i + 1}: ${p.opening.line} ${p.opening.from}`)}">`).join("\n")}
<h2>?</h2>
<ol>
<li>Which one tells you most about whether there is room for you?</li>
<li>What would you do next?</li>
</ol>
</body>
</html>
`;
  mkdirSync(folder, { recursive: true });
  writeFileSync(`${folder}/THREE-OPENINGS.html`, html);
  writeFileSync(`${folder}/THREE-OPENINGS-key.txt`, `Which is which (do not show this to the person):\n${ORDER.map((w, i) => `${i + 1} = ${NAMES[w]}: ${openings[w]!.line}`).join("\n")}\n`);
  // The same page as one tall picture, for a phone's photo app.
  const page = await browser.newPage({ viewport: { width: 430, height: 800 }, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: "load" });
  await page.screenshot({ path: `${folder}/THREE-OPENINGS.png`, fullPage: true });
  await browser.close();
  console.log(`${folder}/THREE-OPENINGS.html (${Math.round(Buffer.byteLength(html) / 1024)} KB), with the same as a .png and the key beside it`);
}

void main();
