import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { buildBrief } from "../src/lib/brief/brief";
import { shownVerdict } from "../src/lib/brief/verdict";
import type { Report } from "../src/lib/report/types";

/** The headline of a report's page (RR-16): its one-line verdict when it has one that passes the check, else the brief's first line. */
export function headlineOf(report: Report): string {
  const brief = buildBrief(report);
  return shownVerdict(report, brief) ?? brief.headline;
}

/** Collects what must stay empty: requests to other hosts, and console and page errors. */
export function watch(page: Page, baseURL: string) {
  const outside: string[] = [];
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`page: ${e.message}`));
  return {
    outside,
    problems,
    start: () =>
      page.route("**/*", (route) => {
        const url = route.request().url();
        // A download is made by the page itself, in the browser.
        if (url.startsWith(baseURL) || url.startsWith("blob:")) return route.continue();
        outside.push(url);
        return route.abort();
      }),
  };
}

/** The theme as the switch sets it (null: the system's own), once what it moves has stopped moving. */
async function wearTheme(page: Page, theme: string | null) {
  await page.evaluate((t) => (t ? document.documentElement.setAttribute("data-theme", t) : document.documentElement.removeAttribute("data-theme")), theme);
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
}

/** No serious or critical accessibility issue (docs/PRD.md section 9), and the page never scrolls sideways. */
export async function accessible(page: Page) {
  // The home page fades its words in once (RR-19): they are read when that is over, not halfway. A movement that the browser drops partway has nothing left to wait for.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
  // RR-47: moderate findings fail too, and the page is scanned in both themes. The theme is put back as it was.
  const before = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
  for (const theme of ["light", "dark"]) {
    await wearTheme(page, theme);
    const scan = await new AxeBuilder({ page }).analyze();
    const bad = scan.violations.filter((v) => v.impact === "moderate" || v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${theme}: ${v.id}: ${v.help} (${v.nodes.length}), first ${v.nodes[0].target.join(" ")}`)).toEqual([]);
  }
  await wearTheme(page, before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

/** A section of a report, from the report's own contents list (RR-24: one view is shown at a time). */
export const showSection = (page: Page, view: string) => page.locator(`[data-report] .view-tabs a[href="?view=${view}"]`).click();

/** The proof that opens beside a claim (RR-24). */
export const proof = (page: Page) => page.getByRole("dialog");

export async function closeProof(page: Page) {
  await page.keyboard.press("Escape");
  await expect(proof(page)).toHaveCount(0);
}
