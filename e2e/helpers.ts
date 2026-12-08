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

/** No serious or critical accessibility issue (docs/PRD.md section 9), and the page never scrolls sideways. */
export async function accessible(page: Page) {
  const scan = await new AxeBuilder({ page }).analyze();
  const bad = scan.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}
