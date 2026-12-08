import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { RECHECK_VIEW, WEEKLY_VIEW } from "../src/app/wording";
import type { RecheckPage } from "../src/lib/report/types";
import { SAMPLES } from "../src/lib/samples/list";
import { parseChanges, type Changes } from "../src/lib/weekly/types";
import { accessible, watch } from "./helpers";

// RR-21: "What changed this week" on a sample page. The weekly file is answered here (page.route): no site is read and no AI is asked. The report itself is the published sample.
// Pictures go to screenshots/rr-21 (not committed).

const SAMPLE = SAMPLES[0];
const THEN = "2026-12-07T05:17:00.000Z";
const NOW = "2026-12-14T05:17:00.000Z";

const compared = (domain: string, kind: "home" | "pricing", more: Partial<RecheckPage> = {}): RecheckPage => {
  const url = `https://${domain}/${kind === "home" ? "" : kind}`;
  return { page: kind, url, savedUrl: url, savedAt: THEN, readAt: NOW, lines: [], otherLines: 0, problem: null, ...more };
};

const LINES = [
  { before: "$19 per user per month", after: "$24 per user per month" },
  { before: "Free for 14 days", after: null },
];

/** An invented week: one competitor with two changed lines and one other, one with nothing changed, one whose pricing page could not be read. */
const WEEK: Changes = {
  version: 1,
  ranAt: NOW,
  samples: [
    {
      id: SAMPLE.id,
      competitors: [
        { competitor: "Acme", domain: "acme.example.com", watched: [], pages: [compared("acme.example.com", "home"), compared("acme.example.com", "pricing", { lines: LINES, otherLines: 1 })] },
        { competitor: "Bolt", domain: "bolt.example.com", watched: [], pages: [compared("bolt.example.com", "home"), compared("bolt.example.com", "pricing")] },
        { competitor: "Cleo", domain: "cleo.example.com", watched: [], pages: [compared("cleo.example.com", "home"), compared("cleo.example.com", "pricing", { readAt: null, problem: "It was not read now: robots.txt asks us not to read it." })] },
      ],
    },
  ],
};

const serve = (page: Page, body: string, status = 200) => page.route("**/samples/changes.json", (route) => route.fulfill({ status, contentType: "application/json", body }));
const section = (page: Page) => page.locator("#weekly");

test("a sample shows the last run: the changed lines word for word, no change, and why a page was not read", async ({ page, baseURL }) => {
  const seen = watch(page, baseURL!);
  await seen.start();
  expect(parseChanges(JSON.stringify(WEEK)).ok).toBe(true);
  await serve(page, JSON.stringify(WEEK));
  await page.goto(`/samples/${SAMPLE.id}`, { waitUntil: "networkidle" });

  await expect(section(page).getByRole("heading", { level: 2, name: WEEKLY_VIEW.title })).toBeVisible();
  await expect(section(page).getByText(WEEKLY_VIEW.last("14 December 2026"))).toBeVisible();
  const acme = section(page).locator('[data-competitor="Acme"] [data-page="pricing"]');
  await expect(acme.locator(".changed-line")).toHaveCount(2);
  await expect(acme.getByText(RECHECK_VIEW.notNow)).toBeVisible();
  await expect(acme.getByText(RECHECK_VIEW.others(1))).toBeVisible();
  await expect(acme.getByRole("link", { name: "https://acme.example.com/pricing" })).toBeVisible();
  await expect(section(page).locator('[data-competitor="Bolt"]')).toContainText(WEEKLY_VIEW.noChange);
  await expect(section(page).locator('[data-competitor="Cleo"] [data-page="pricing"]')).toContainText("It was not read now: robots.txt");

  // The gate: every line shown is a line of the file.
  const inFile = WEEK.samples[0].competitors.flatMap((c) => c.pages.flatMap((p) => p.lines.flatMap((l) => [l.before, l.after])));
  const shown = (await section(page).locator("dd[data-side]").allTextContents()).filter((words) => words !== RECHECK_VIEW.notNow && words !== RECHECK_VIEW.notThen);
  expect(shown).toEqual(["$19 per user per month", "$24 per user per month", "Free for 14 days"]);
  for (const words of shown) expect(inFile).toContain(words);

  await accessible(page);
  // The screen only: the printed report is as it was.
  await page.emulateMedia({ media: "print" });
  await expect(section(page)).toBeHidden();
  expect(seen.outside).toEqual([]);
  expect(seen.problems).toEqual([]);
});

test("the file in the repository is served and read: before the first run the section says there has been none", async ({ page, baseURL }) => {
  const seen = watch(page, baseURL!);
  await seen.start();
  const kept = parseChanges(readFileSync("public/samples/changes.json", "utf8"));
  if (!kept.ok) throw new Error("public/samples/changes.json is not readable");
  test.skip(kept.changes.ranAt !== null, "the weekly check has run since this was written");
  for (const { id } of SAMPLES) {
    await page.goto(`/samples/${id}`, { waitUntil: "networkidle" });
    await expect(section(page).getByText(WEEKLY_VIEW.never)).toBeVisible();
  }
  expect(seen.problems).toEqual([]);
});

for (const [name, body, status] of [["missing", "Not found", 404], ["broken", '{"version":1,"ranAt":"x","samples":[{}]}', 200]] as const) {
  test(`a weekly file that is ${name} is said to be so, and the report still works`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await serve(page, body, status);
    await page.goto(`/samples/${SAMPLE.id}`, { waitUntil: "networkidle" });
    await expect(section(page).getByText(WEEKLY_VIEW.unavailable)).toBeVisible();
    await expect(section(page).locator("[data-competitor]")).toHaveCount(0);
    await expect(page.locator(".evidence")).toBeAttached();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await accessible(page);
    expect(errors).toEqual([]);
  });
}

// The pictures, with changes and with none: 1440 by 1000 on a computer and 375 wide on a phone, light and dark.
const QUIET: Changes = { ...WEEK, samples: [{ id: SAMPLE.id, competitors: [WEEK.samples[0].competitors[1]] }] };
for (const theme of ["light", "dark"] as const) {
  for (const [name, week] of [["changes", WEEK], ["none", QUIET]] as const) {
    test(`pictures of a week with ${name}, ${theme}`, async ({ page }, info) => {
      await page.setViewportSize(info.project.name === "phone" ? { width: 375, height: 812 } : { width: 1440, height: 1000 });
      await page.emulateMedia({ colorScheme: theme });
      await serve(page, JSON.stringify(week));
      await page.goto(`/samples/${SAMPLE.id}`, { waitUntil: "networkidle" });
      await expect(section(page).getByText(WEEKLY_VIEW.last("14 December 2026"))).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await accessible(page);
      const path = (part: string) => `screenshots/rr-21/${name}-${part}-${info.project.name}-${theme}.png`;
      await page.screenshot({ path: path("top"), animations: "disabled" });
      await section(page).screenshot({ path: path("section"), animations: "disabled" });
    });
  }
}
