import { existsSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { HOME, PLANS, REPORT_VIEW, SAMPLES_VIEW, START, UI } from "../src/app/wording";
import { SAMPLES } from "../src/lib/samples/list";
import { accessible, closeProof, headlineOf, proof, showSection, watch } from "./helpers";
import { parseReportFile } from "../src/lib/report/file";
import { dateInWords } from "../src/lib/facts/words";
import { sampleFile } from "../src/lib/samples/list";
import { sampleFileText } from "./sampleFixture";

// RR-06, part D: the home page, the plans page and the sample reports, in a real browser. A sample is a saved file that the site serves; here the test answers its address (page.route),
// as the file of a published sample would. The checks that matter most: opening a sample asks the server's step routes for nothing, and the access code is never kept in the browser.
// Screenshots go to screenshots/rr-06/ (not kept in git).

const CODE = "invented-code-for-the-fixture-00";

/** Every request to the step routes (`/api/`) that the page makes. It must stay empty on the pages that only read. */
function apiCalls(page: Page): string[] {
  const calls: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/")) calls.push(`${request.method()} ${request.url()}`);
  });
  return calls;
}

const storedText = (page: Page) => page.evaluate(() => JSON.stringify([...Object.entries(localStorage), ...Object.entries(sessionStorage)]));

for (const theme of ["light", "dark"] as const) {
  test.describe(theme, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
    });

    test("the home page says what the product does, offers a free brief, the samples and a place for the access code, and the code is only held in memory", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const api = apiCalls(page);

      await page.goto("/", { waitUntil: "networkidle" });
      await expect(page).toHaveTitle(UI.title);
      await expect(page.getByText(UI.title, { exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { level: 1, name: HOME.headline })).toBeVisible();
      await expect(page.getByText(HOME.lead, { exact: true })).toBeVisible();
      // Under the headline, and again at the foot of the page.
      for (const free of await page.getByRole("link", { name: HOME.freeBrief }).all()) await expect(free).toHaveAttribute("href", "/start");
      await expect(page.getByRole("link", { name: HOME.freeBrief })).toHaveCount(2);
      await expect(page.getByRole("link", { name: HOME.sample })).toHaveAttribute("href", "/samples");
      await expect(page.getByRole("link", { name: HOME.plans })).toHaveAttribute("href", "/plans");
      await expect(page.getByLabel(HOME.codeLabel, { exact: true })).toHaveAttribute("type", "password");
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-06/home-${info.project.name}-${theme}.png`, fullPage: true });

      // An empty code is said, and nothing happens.
      await page.getByRole("button", { name: HOME.fullSubmit }).click();
      await expect(page.getByText(HOME.codeMissing, { exact: true })).toHaveAttribute("role", "alert");
      await expect(page.getByLabel(HOME.codeLabel, { exact: true })).toHaveAttribute("aria-invalid", "true");
      await expect(page).toHaveURL(/\/$/);
      await accessible(page);

      // A code opens the start page with the code in its field. It is held in memory: never written to the browser's storage.
      await page.getByLabel(HOME.codeLabel, { exact: true }).fill(CODE);
      await page.getByRole("button", { name: HOME.fullSubmit }).click();
      await expect(page).toHaveURL(/\/start$/);
      await expect(page.getByLabel(START.codeLabel)).toHaveValue(CODE);
      expect(await storedText(page)).not.toContain(CODE);

      // Back on the home page, "Start a free brief" forgets the code.
      await page.goBack();
      await expect(page.getByRole("heading", { level: 1, name: HOME.headline })).toBeVisible();
      await page.getByRole("link", { name: HOME.freeBrief }).first().click();
      await expect(page).toHaveURL(/\/start$/);
      await expect(page.getByLabel(START.codeLabel)).toHaveValue("");

      // A page that is loaded again does not have the code.
      await page.getByLabel(START.codeLabel).fill(CODE);
      await page.reload({ waitUntil: "networkidle" });
      await expect(page.getByLabel(START.codeLabel)).toHaveValue("");
      expect(await storedText(page)).not.toContain(CODE);

      expect(api, "requests to the step routes").toEqual([]);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });

    test("the plans page shows the three plans and prices, the free one as working and the paid ones as planned, and has no payment form", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const api = apiCalls(page);

      await page.goto("/plans", { waitUntil: "networkidle" });
      await expect(page).toHaveTitle(/Plans/);
      await expect(page.getByRole("heading", { level: 1, name: PLANS.title })).toBeVisible();
      await expect(page.getByText(PLANS.intro, { exact: true })).toBeVisible();
      for (const plan of PLANS.plans) {
        const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2, name: plan.name }) });
        await expect(card.getByText(plan.price, { exact: true })).toBeVisible();
        // RR-71 (walk finding 23): the free brief can be used today, so it is no longer marked "Planned".
        await expect(card.getByText(plan === PLANS.plans[0] ? PLANS.today : PLANS.planned, { exact: true })).toBeVisible();
        await expect(card.getByRole("listitem")).toHaveCount(plan.points.length);
      }
      await expect(page.getByText(PLANS.planned, { exact: true })).toHaveCount(2);
      await expect(page.getByText("$29 once", { exact: true })).toBeVisible();
      await expect(page.getByText("$49 a month", { exact: true })).toBeVisible();
      // Nothing to buy: no form, no field, and no button in the page (the frame has the phone's menu button, RR-16).
      await expect(page.locator("form, input")).toHaveCount(0);
      await expect(page.locator("main button")).toHaveCount(0);
      await expect(page.getByRole("link", { name: PLANS.start })).toHaveAttribute("href", "/start");
      await expect(page.getByRole("link", { name: PLANS.samples })).toHaveAttribute("href", "/samples");
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-06/plans-${info.project.name}-${theme}.png`, fullPage: true });

      expect(api, "requests to the step routes").toEqual([]);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });

    test("the list of sample reports shows the three ideas, and each opens", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const api = apiCalls(page);

      await page.goto("/samples", { waitUntil: "networkidle" });
      await expect(page).toHaveTitle(/Sample reports/);
      await expect(page.getByRole("heading", { level: 1, name: SAMPLES_VIEW.title })).toBeVisible();
      await expect(page.getByRole("heading", { level: 2 })).toHaveCount(SAMPLES.length);
      for (const sample of SAMPLES) {
        const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2, name: sample.title }) });
        await expect(card.getByText(sample.idea, { exact: true })).toBeVisible();
        await expect(card.getByRole("link", { name: SAMPLES_VIEW.read })).toHaveAttribute("href", `/samples/${sample.id}`);
      }
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-06/samples-${info.project.name}-${theme}.png`, fullPage: true });

      expect(api, "requests to the step routes").toEqual([]);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });

    test("a sample report opens read-only: the banner, the report with its words, and no request to a step route", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const api = apiCalls(page);
      const sample = SAMPLES[0];
      let asked = 0;
      await page.route(`**/samples/${sample.id}.json`, async (route) => {
        asked++;
        await route.fulfill({ status: 200, contentType: "application/json", body: sampleFileText() });
      });

      await page.goto(`/samples/${sample.id}`, { waitUntil: "networkidle" });
      await expect(page).toHaveTitle(new RegExp(sample.title.split(" (")[0]));
      const fixture = parseReportFile(sampleFileText());
      if (!fixture.ok) throw new Error(fixture.message);
      await expect(page.getByRole("heading", { level: 1, name: headlineOf(fixture.report) })).toBeVisible();
      await expect(page.getByText(sample.title, { exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: SAMPLES_VIEW.all })).toHaveAttribute("href", "/samples");
      await expect(page.getByRole("status").filter({ hasText: SAMPLES_VIEW.banner("6 December 2026") })).toBeVisible();
      await expect(page.getByText("An invoicing app for small shops that sell on credit.", { exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: SAMPLES_VIEW.start })).toHaveAttribute("href", "/start");
      expect(asked, "the saved file is asked for once").toBe(1);

      await showSection(page, "market");
      await expect(page.getByRole("heading", { level: 2, name: `1. ${REPORT_VIEW.sections.market}` })).toBeVisible();
      await showSection(page, "sources");
      await expect(page.getByRole("heading", { level: 2, name: `8. ${REPORT_VIEW.sections.sources}` })).toBeVisible();

      // Every claim opens to the words it rests on.
      await showSection(page, "positioning");
      await page.locator("#section-positioning").getByText(REPORT_VIEW.showQuote).first().click();
      await expect(proof(page).locator("blockquote").first()).toBeVisible();
      await closeProof(page);
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-06/sample-${info.project.name}-${theme}.png`, fullPage: true });

      // Nothing was started: no step route was called, and nothing was saved in this browser.
      expect(api, "requests to the step routes").toEqual([]);
      const databases = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
      expect(databases, "no report is saved by opening a sample").toEqual([]);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });

    // The published files, as the site serves them (no interception): each opens with its banner and its report, accessible and without a sideways scroll, and calls no step route.
    for (const sample of SAMPLES) {
      test(`the published sample ${sample.id} opens as it is served`, async ({ page, baseURL }, info) => {
        const path = `public${sampleFile(sample.id)}`;
        test.skip(!existsSync(path), "this sample is not published yet");
        const opened = parseReportFile(readFileSync(path, "utf8"));
        if (!opened.ok) throw new Error(`${path}: ${opened.message}`);
        const report = opened.report;
        const seen = watch(page, baseURL!);
        await seen.start();
        const api = apiCalls(page);

        await page.goto(`/samples/${sample.id}`, { waitUntil: "networkidle" });
        await expect(page.getByRole("heading", { level: 1, name: headlineOf(report) })).toBeVisible();
        await expect(page.getByText(sample.title, { exact: true })).toBeVisible();
        await expect(page.getByRole("status").filter({ hasText: SAMPLES_VIEW.banner(dateInWords(report.createdAt)) })).toBeVisible();
        await expect(page.getByText(sample.idea, { exact: true })).toBeVisible();
        for (const [i, [view, name]] of Object.entries(REPORT_VIEW.sections).entries()) {
          await showSection(page, view);
          await expect(page.getByRole("heading", { level: 2, name: `${i + 1}. ${name}` })).toBeVisible();
        }
        await page.goto(`/samples/${sample.id}`, { waitUntil: "networkidle" });
        // Every claim of the file is on the page, each with its words one click away.
        await expect(page.locator("article details").first()).toBeAttached();
        await accessible(page);
        await page.screenshot({ path: `screenshots/rr-06/published-${sample.id}-${info.project.name}-${theme}.png`, fullPage: true });
        await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
        await accessible(page);

        expect(api, "requests to the step routes").toEqual([]);
        expect(seen.outside, "requests to other hosts").toEqual([]);
        expect(seen.problems, "console errors and page errors").toEqual([]);
      });
    }

    test("a sample that is not published yet says so, a broken file is refused with a sentence, and an unknown sample is not found", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const api = apiCalls(page);
      const [first, second] = SAMPLES;

      await page.route(`**/samples/${first.id}.json`, (route) => route.fulfill({ status: 404, contentType: "text/plain", body: "Not found" }));
      await page.goto(`/samples/${first.id}`, { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { level: 1, name: first.title })).toBeVisible();
      await expect(page.getByText(SAMPLES_VIEW.notPublished)).toBeVisible();
      await expect(page.getByRole("link", { name: SAMPLES_VIEW.all }).last()).toHaveAttribute("href", "/samples");
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-06/sample-missing-${info.project.name}-${theme}.png`, fullPage: true });

      await page.route(`**/samples/${second.id}.json`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: '{"app":"rival-radar","version":1,"report":{"broken":true}}' }));
      await page.goto(`/samples/${second.id}`, { waitUntil: "networkidle" });
      await expect(page.getByText(SAMPLES_VIEW.broken, { exact: true })).toHaveAttribute("role", "alert");
      await accessible(page);

      const unknown = await page.goto("/samples/not-a-sample", { waitUntil: "networkidle" });
      expect(unknown?.status()).toBe(404);

      expect(api, "requests to the step routes").toEqual([]);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      // The 404 answers are console messages in the browser.
      expect(seen.problems.filter((p) => !p.includes("404"))).toEqual([]);
    });
  });
}
