import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { RECHECK_VIEW, REPORT_VIEW, RUN } from "../src/app/wording";
import { ACCESS_HEADER } from "../src/lib/access/header";
import type { PageKind, PageRecord } from "../src/lib/facts/types";
import { RECHECKS_USED_UP } from "../src/lib/intake/dailyCap";
import { RECHECK_NEEDS_CODE } from "../src/lib/recheck/words";
import { parseReportFile, runFromReport } from "../src/lib/report/file";
import type { RunRecord } from "../src/lib/run/types";
import { E2E_ACCESS_CODE } from "../playwright.config";
import { accessible, watch } from "./helpers";

// RR-20: "Re-check now". A finished report is put into the browser's own store, and the pages route is answered here (page.route): no site is read and no AI is asked.
// Pictures go to screenshots/rr-20 (not committed).

const THEN = "2026-11-01T09:00:00.000Z";
const NOW = "2026-12-08T09:00:00.000Z";

const record = (domain: string, kind: PageKind, text: string, capturedAt = THEN): PageRecord => ({ kind, url: `https://${domain}/${kind === "home" ? "" : kind}`, capturedAt, text, fromArchive: false, lang: "en" });

const HOME = "Records sales calls\nBuilt for small shops";
const PRICING = "Pricing\nStarter\n$19 per user per month\nTeam\n$39 per user per month\nFree for 14 days\nSupport by email";

function made(mode: "full" | "brief", id: string): RunRecord {
  const opened = parseReportFile(readFileSync("tests/fixtures/report-v1.json", "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  const run = runFromReport({ ...opened.report, mode }, id, Date.parse(THEN));
  const pages = (domain: string) => ({ domain, pages: [record(domain, "home", HOME), record(domain, "pricing", PRICING)], notes: [] });
  return { ...run, openedFromFile: false, evidence: { pages: { "acme.example.com": pages("acme.example.com"), "bolt.example.com": pages("bolt.example.com") }, facts: {} } };
}

async function keep(page: Page, run: RunRecord) {
  await page.goto("/plans");
  await page.evaluate(
    (kept) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("rival-radar", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("runs", { keyPath: "id" });
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const write = open.result.transaction("runs", "readwrite");
          write.objectStore("runs").put(kept);
          write.oncomplete = () => resolve(open.result.close());
          write.onerror = () => reject(write.error);
        };
      }),
    run,
  );
  await page.goto(`/run/${run.id}`, { waitUntil: "networkidle" });
}

type Asked = { domain: string; recheck: { id: string; mode: string }; code: string | null };

/** Answers the pages route. With `changes`, Acme's price and one other line changed and Bolt's pricing page cannot be read; without, nothing changed. */
async function answer(page: Page, changes: boolean) {
  const asked: Asked[] = [];
  await page.route("**/api/run/pages", async (route) => {
    const body = route.request().postDataJSON() as { domain: string; recheck: Asked["recheck"] };
    asked.push({ domain: body.domain, recheck: body.recheck, code: await route.request().headerValue(ACCESS_HEADER) });
    const acme = body.domain === "acme.example.com";
    const pricing = changes && acme ? PRICING.replace("$19", "$24").replace("Support by email", "Support by chat") : PRICING;
    const pages = [record(body.domain, "home", HOME, NOW), ...(changes && !acme ? [] : [record(body.domain, "pricing", pricing, NOW)])];
    const notes = changes && !acme ? ["pricing page: robots.txt asks us not to read it."] : [];
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, mode: "brief", domain: body.domain, pages, notes, sources: [] }) });
  });
  return asked;
}

const results = (page: Page) => page.locator("#recheck");
const button = (page: Page) => page.getByRole("button", { name: RECHECK_VIEW.button });

test("a free brief is checked again without a code: the changed line, the unread page and the pages with no change; saved with the report", async ({ page, baseURL }) => {
  const seen = watch(page, baseURL!);
  await seen.start();
  const asked = await answer(page, true);
  await keep(page, made("brief", "recheck-brief"));
  await expect(page.getByLabel(RECHECK_VIEW.codeLabel)).toHaveCount(0);
  await button(page).click();

  await expect(results(page).getByRole("heading", { level: 2, name: RECHECK_VIEW.title })).toBeVisible();
  const changed = results(page).locator('[data-competitor="Acme"] [data-page="pricing"]');
  await expect(changed).toHaveAttribute("data-status", "changed");
  await expect(changed.locator(".changed-line")).toHaveCount(1);
  await expect(changed.getByText(RECHECK_VIEW.changed, { exact: true })).toBeVisible();
  await expect(changed.locator('[data-side="before"]')).toHaveText("$19 per user per month");
  await expect(changed.locator('[data-side="after"]')).toHaveText("$24 per user per month");
  await expect(changed.getByText(RECHECK_VIEW.others(1))).toBeVisible();
  await expect(changed.getByRole("link", { name: "https://acme.example.com/pricing" })).toBeVisible();
  await expect(changed.getByText(RECHECK_VIEW.before("1 November 2026"))).toBeVisible();
  await expect(changed.getByText(RECHECK_VIEW.after("8 December 2026"))).toBeVisible();
  await expect(results(page).locator('[data-competitor="Acme"] [data-page="home"]').getByText(RECHECK_VIEW.noChange("1 November 2026"))).toBeVisible();
  await expect(results(page).locator('[data-competitor="Bolt"] [data-page="pricing"]')).toContainText("It was not read now: robots.txt asks us not to read it.");
  // The amber mark is a border beside the word, never instead of it.
  expect(await changed.locator(".changed-line").evaluate((el) => getComputedStyle(el).borderLeftWidth)).toBe("3px");

  expect(asked.map((a) => a.domain).sort()).toEqual(["acme.example.com", "bolt.example.com"]);
  expect(new Set(asked.map((a) => a.recheck.id)).size).toBe(1);
  expect(asked.every((a) => a.recheck.mode === "brief" && a.code === null)).toBe(true);
  await accessible(page);

  // Kept with the report in this browser, and in both downloads.
  await page.reload({ waitUntil: "networkidle" });
  await expect(results(page).locator('[data-side="after"]')).toHaveText("$24 per user per month");
  await expect(page.getByRole("link", { name: RECHECK_VIEW.see })).toHaveAttribute("href", "#recheck");
  const [json] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: REPORT_VIEW.downloadJson }).click()]);
  const file = JSON.parse(readFileSync(await json.path(), "utf8"));
  expect(file.version).toBe(2);
  expect(parseReportFile(JSON.stringify(file))).toMatchObject({ ok: true, report: { recheck: { competitors: [{ competitor: "Acme" }, { competitor: "Bolt" }] } } });
  const [markdown] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: REPORT_VIEW.downloadMarkdown }).click()]);
  expect(readFileSync(await markdown.path(), "utf8")).toContain("> $24 per user per month");

  // On paper: after the battlecards, so that the print still starts with the brief.
  await page.emulateMedia({ media: "print" });
  await expect(results(page)).toBeHidden();
  const printed = await page.locator("main").innerText();
  expect(printed).toContain("$19 per user per month");
  expect(printed).toContain("$24 per user per month");
  expect(printed.toLowerCase().indexOf("battlecards")).toBeLessThan(printed.toLowerCase().indexOf(RECHECK_VIEW.title.toLowerCase()));
  expect(seen.outside).toEqual([]);
  expect(seen.problems).toEqual([]);
});

test("a full report asks for the access code, says when it is refused, and sends it in the header", async ({ page }) => {
  const asked: (string | null)[] = [];
  await page.route("**/api/run/pages", async (route) => {
    const code = await route.request().headerValue(ACCESS_HEADER);
    asked.push(code);
    if (code !== E2E_ACCESS_CODE) return route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ ok: false, kind: "access", message: RECHECK_NEEDS_CODE, tokens: 0 }) });
    const body = route.request().postDataJSON() as { domain: string };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, mode: "full", domain: body.domain, pages: [record(body.domain, "home", HOME, NOW), record(body.domain, "pricing", PRICING, NOW)], notes: [], sources: [] }) });
  });
  await keep(page, made("full", "recheck-full"));
  await button(page).click();
  await expect(page.getByText(RECHECK_NEEDS_CODE, { exact: true })).toBeVisible();
  await expect(results(page)).toHaveCount(0);
  // One request: the refusal is heard before the others are asked.
  expect(asked).toEqual([null]);
  await page.getByLabel(RECHECK_VIEW.codeLabel).fill(E2E_ACCESS_CODE);
  await button(page).click();
  await expect(results(page)).toBeVisible();
  expect(asked.slice(1)).toEqual([E2E_ACCESS_CODE, E2E_ACCESS_CODE]);
  await expect(page.getByLabel(RECHECK_VIEW.codeLabel)).toHaveCount(0);
});

test("over the day's number the page says so and links to the samples, and keeps nothing", async ({ page }) => {
  await page.route("**/api/run/pages", (route) => route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ ok: false, kind: "daily_cap", message: RECHECKS_USED_UP, tokens: 0 }) }));
  await keep(page, made("brief", "recheck-capped"));
  await button(page).click();
  await expect(page.getByText(RECHECKS_USED_UP)).toBeVisible();
  await expect(page.getByRole("link", { name: RUN.readSample })).toHaveAttribute("href", "/samples");
  await expect(results(page)).toHaveCount(0);
});

test("a report opened from a file cannot be checked again and says why; a sample has no re-check", async ({ page }) => {
  await keep(page, { ...made("brief", "recheck-file"), openedFromFile: true, evidence: undefined });
  await expect(page.getByText(RECHECK_VIEW.fromFile)).toBeVisible();
  await expect(button(page)).toHaveCount(0);
  await page.goto("/samples/us-meeting-notes", { waitUntil: "networkidle" });
  await expect(page.locator(".evidence")).toBeAttached();
  await expect(button(page)).toHaveCount(0);
});

// Part C: the pictures, with changes and with none, 1440 by 1000 on a computer and 375 wide on a phone, light and dark.
for (const theme of ["light", "dark"] as const) {
  for (const [name, changes] of [["changes", true], ["none", false]] as const) {
    test(`pictures of a re-check with ${name}, ${theme}`, async ({ page }, info) => {
      await page.setViewportSize(info.project.name === "phone" ? { width: 375, height: 812 } : { width: 1440, height: 1000 });
      await page.emulateMedia({ colorScheme: theme });
      await answer(page, changes);
      await keep(page, made("brief", `recheck-${name}-${theme}`));
      await button(page).click();
      await expect(results(page)).toBeVisible();
      if (!changes) await expect(results(page).getByText(RECHECK_VIEW.noChange("1 November 2026"))).toHaveCount(4);
      await page.evaluate(() => document.fonts.ready);
      await accessible(page);
      const path = (part: string) => `screenshots/rr-20/${name}-${part}-${info.project.name}-${theme}.png`;
      await page.screenshot({ path: path("top"), animations: "disabled" });
      await results(page).screenshot({ path: path("found"), animations: "disabled" });
    });
  }
}
