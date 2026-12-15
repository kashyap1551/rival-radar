import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { OPEN_SAVED } from "../src/app/wording";
import { VIEWS } from "../src/lib/report/views";
import { sampleFile, SAMPLES } from "../src/lib/samples/list";

// RR-47: every page and every view of every sample is scanned with axe, light and dark, on a computer and a phone (the two projects). Nothing of serious or moderate weight, or above, may
// be found. The scans of the states that need a step's answer (confirm, progress, a refused step) are made by the other tests, through the same rule (e2e/helpers.ts, `accessible`).

const THEMES = ["light", "dark"] as const;
const HEAVY = new Set(["critical", "serious", "moderate"]);

async function ready(page: Page) {
  await page.waitForSelector("main, [data-report]");
  if (/\/samples\/[^/?]+/.test(page.url())) await page.waitForSelector("[data-report]");
  await page.waitForFunction(() => !document.querySelector("[role=status]")?.textContent?.match(/^Loading/i));
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
}

async function scan(page: Page, name: string, found: string[]) {
  await ready(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  for (const v of violations.filter((v) => HEAVY.has(v.impact ?? ""))) found.push(`${name}: ${v.id} [${v.impact}] ${v.help} (${v.nodes.length}), first ${v.nodes[0].target.join(" ")}`);
}

/** A page wider than the window makes a phone's visitor scroll sideways. */
async function narrow(page: Page, name: string, found: string[]) {
  if ((await page.evaluate(() => document.documentElement.scrollWidth)) > page.viewportSize()!.width) found.push(`${name}: wider than the window`);
}

for (const theme of THEMES) {
  test(`${theme}: nothing serious or moderate is found on any page or sample view`, async ({ page }, info) => {
    test.setTimeout(600_000);
    await page.route("**/api/**", (route) => route.abort());
    await page.addInitScript((t) => localStorage.setItem("rr-theme", t), theme);
    const found: string[] = [];
    let scanned = 0;
    const visit = async (name: string, url: string) => {
      await page.goto(url, { waitUntil: "load" });
      await scan(page, name, found);
      await narrow(page, name, found);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      scanned++;
    };

    await visit("home", "/");
    await visit("plans", "/plans");
    await visit("samples", "/samples");
    await visit("start", "/start");
    await visit("a page that is not there", "/not-a-page-of-this-site");
    await visit("a report that is not on this device", "/run/not-on-this-device");

    for (const sample of SAMPLES) {
      for (const view of VIEWS) await visit(`${sample.id}, ${view}`, `/samples/${sample.id}?view=${view}`);
      // The proof that opens beside a claim.
      const claim = (JSON.parse(readFileSync(`public${sampleFile(sample.id)}`, "utf8")) as { report: { claims: { id: string }[] } }).report.claims[0].id;
      await page.goto(`/samples/${sample.id}?view=brief#claim-${claim}`, { waitUntil: "load" });
      await ready(page);
      await expect(page.getByRole("dialog")).toBeVisible();
      await scan(page, `${sample.id}, a claim's proof`, found);
      scanned++;
    }

    // On a phone the sidebar is behind the menu button.
    if (info.project.name === "phone") {
      for (const url of ["/samples", `/samples/${SAMPLES[0].id}`, "/plans"]) {
        await page.goto(url, { waitUntil: "load" });
        await ready(page);
        await page.getByRole("button", { name: /menu/i }).click();
        await scan(page, `${url}, menu open`, found);
        scanned++;
      }
    }

    // A saved report opened from a file is the report's own page, /run/…, without a step being asked.
    await page.goto("/start", { waitUntil: "networkidle" });
    await page.getByLabel(OPEN_SAVED.label).setInputFiles({ name: "report.json", mimeType: "application/json", buffer: readFileSync(`public${sampleFile(SAMPLES[0].id)}`) });
    await page.waitForURL(/\/run\//);
    await scan(page, "a saved report opened", found);
    scanned++;

    console.log(`axe ${info.project.name} ${theme}: ${scanned} scans, ${found.length} findings`);
    expect(found).toEqual([]);
  });
}
