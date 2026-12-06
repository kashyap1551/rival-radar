import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import type { Confirmed, Proposal } from "../src/lib/intake/types";
import { CONFIRM, RUN, START } from "../src/app/wording";
import { accessible, watch } from "./helpers";

// RR-01: the start page, the report page with its progress view, and the confirm step, in a real browser. The server's step routes are
// answered by the test (page.route), so nothing here reaches a website or an AI. Screenshots go to screenshots/rr-01/ (not kept in git).

const IDEA = "A UPI app for flatmates to split rent, bills and groceries.";

const ok = (n: number, name: string): Proposal => ({
  company: `${name} Labs`,
  product: name,
  domain: `${name.toLowerCase()}.example.com`,
  productPage: `https://${name.toLowerCase()}.example.com/product`,
  reason: `${name} also helps flatmates share costs.`,
  origin: "ai",
  check: {
    ok: true,
    sources: [
      { url: `https://${name.toLowerCase()}.example.com/`, what: "home page" },
      { url: `https://${name.toLowerCase()}.example.com/product`, what: "product page" },
    ],
  },
  ticked: n <= 6,
});

const PROPOSALS: Proposal[] = [
  ...["Splitly", "Billmate", "Roomfund", "Chorepay"].map((name, i) => ok(i + 1, name)),
  // The AI's product page was not found: the home page stands in, and the App Store found it too (RR-02).
  {
    ...ok(5, "Flatwise"),
    appStore: { name: "Flatwise", ratingCount: 2500, url: "https://apps.apple.com/us/app/id5" },
    check: { ok: true as const, sources: [{ url: "https://flatwise.example.com/", what: "home page" }], note: "Product page not found; the home page is used.", fallback: "home" as const },
    productPage: "https://flatwise.example.com/",
  },
  // Found only in the App Store (RR-02).
  { ...ok(6, "Housepot"), origin: "app_store" as const, reason: "Found in the App Store (12,345 ratings).", appStore: { name: "Housepot", ratingCount: 12345, url: "https://apps.apple.com/us/app/id6" } },
  { ...ok(7, "Rentcircle"), check: { ok: false, reason: "its robots.txt asks us not to read it", where: "product page" }, ticked: false },
  { ...ok(8, "Localbank"), check: { ok: false, reason: "not an ordinary public web address", where: "home page" }, ticked: false },
];

type Calls = { propose: number; check: number; confirm: number; confirmBody: { confirmed: Confirmed[] } | null; code: string | null };

/** Answers the three step routes. `propose` may be replaced to test a refused step. */
async function fakeSteps(page: Page, calls: Calls, propose?: () => object) {
  await page.route("**/api/run/propose", async (route) => {
    calls.propose++;
    calls.code = route.request().headers()["x-rival-radar-access-code"] ?? null;
    const body = propose?.() ?? { ok: true, mode: "full", proposals: PROPOSALS, sources: PROPOSALS.flatMap((p) => (p.check.ok ? p.check.sources : [])), notes: [], tokens: 2480, usage: {} };
    await route.fulfill({ status: (body as { ok: boolean }).ok ? 200 : 429, json: body });
  });
  await page.route("**/api/run/check", async (route) => {
    calls.check++;
    const added: Proposal = { ...ok(9, "Paypool"), origin: "added", reason: "Added by you.", ticked: true };
    await route.fulfill({ json: { ok: true, mode: "full", proposal: added } });
  });
  await page.route("**/api/run/confirm", async (route) => {
    calls.confirm++;
    calls.confirmBody = route.request().postDataJSON() as Calls["confirmBody"];
    await route.fulfill({ json: { ok: true, mode: "full", confirmed: calls.confirmBody!.confirmed, range: { min: 5, max: 8 } } });
  });
}

const newCalls = (): Calls => ({ propose: 0, check: 0, confirm: 0, confirmBody: null, code: null });

async function startReport(page: Page) {
  await page.goto("/start", { waitUntil: "networkidle" });
  await page.getByLabel(START.ideaLabel).fill(IDEA);
  await page.getByLabel("United States").check();
  await page.getByLabel("India").check();
  await page.getByLabel(START.codeLabel).fill("invented-code-for-the-fixture-00");
  await page.getByRole("button", { name: START.submit }).click();
  await expect(page).toHaveURL(/\/run\/[\w-]+$/);
}

const stepRow = (page: Page, label: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3, name: new RegExp(label) }) });

for (const theme of ["light", "dark"] as const) {
  test.describe(theme, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
    });

    test("the start page asks for an idea and countries, explains what is missing, and opens the report", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      await fakeSteps(page, newCalls());
      await page.goto("/start", { waitUntil: "networkidle" });
      await expect(page).toHaveTitle(/Start a report/);
      await expect(page.getByRole("heading", { level: 1, name: START.title })).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-01/start-${info.project.name}-${theme}.png`, fullPage: true });

      // Nothing filled in: both problems are said, and the idea gets the focus.
      await page.getByRole("button", { name: START.submit }).click();
      await expect(page.getByText("Write at least 20 characters about your idea.")).toBeVisible();
      await expect(page.getByText("Pick at least one country.")).toBeVisible();
      await expect(page.getByLabel(START.ideaLabel)).toBeFocused();
      await expect(page.getByLabel(START.ideaLabel)).toHaveAttribute("aria-invalid", "true");
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-01/start-problems-${info.project.name}-${theme}.png`, fullPage: true });

      await page.getByLabel(START.ideaLabel).fill(IDEA);
      await expect(page.getByText(START.ideaCount(IDEA.length))).toBeVisible();
      await page.getByRole("button", { name: START.submit }).click();
      await expect(page.getByText("Write at least 20 characters about your idea.")).toHaveCount(0);
      await expect(page.getByText("Pick at least one country.")).toBeVisible();
      await expect(page.getByLabel("United States")).toBeFocused();

      // Too long.
      await page.getByLabel(START.ideaLabel).fill("x".repeat(601));
      await page.getByLabel("India").check();
      await page.getByRole("button", { name: START.submit }).click();
      await expect(page.getByText("Keep your idea to 600 characters or fewer.")).toBeVisible();
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });

    test("the report page shows the progress, the confirm step and what the user changes, and resumes after a reload and after the tab is closed", async ({ page, context, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      await fakeSteps(page, calls);

      await startReport(page);
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      expect(calls.propose).toBe(1);
      expect(calls.code, "the access code travels in its header").toBe("invented-code-for-the-fixture-00");

      // The progress view.
      await expect(page.getByRole("heading", { level: 1, name: RUN.title })).toBeVisible();
      await expect(page.getByText(IDEA, { exact: true })).toBeVisible();
      await expect(page.getByText("Full report · United States, India")).toBeVisible();
      await expect(stepRow(page, "Propose competitors").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(page, "Propose competitors").getByText(RUN.sources(11))).toBeVisible();
      await expect(stepRow(page, "Propose competitors").getByText(RUN.stepTokens(2480))).toBeVisible();
      await expect(stepRow(page, "Confirm competitors").getByText(RUN.status.needs_you)).toBeVisible();
      await expect(stepRow(page, "Read their pages").getByText(RUN.status.waiting)).toBeVisible();
      await expect(page.getByText(RUN.tokens(2480, 150000))).toBeVisible();
      await expect(page.getByText(/About \d+ minutes? left/).first()).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-01/confirm-${info.project.name}-${theme}.png`, fullPage: true });

      // The competitors: six tick-able, two that failed a check, each with its reason.
      await expect(page.getByRole("checkbox")).toHaveCount(8);
      // Where a competitor came from (RR-02).
      await expect(page.getByText("Found in the App Store (12,345 ratings).")).toBeVisible();
      await expect(page.getByText(CONFIRM.alsoInAppStore(2500))).toBeVisible();
      await expect(page.getByText(`${CONFIRM.homeAnswers} Product page not found; the home page is used.`)).toBeVisible();
      await expect(page.getByText(CONFIRM.unusable("Product page: its robots.txt asks us not to read it"))).toBeVisible();
      await expect(page.getByText(CONFIRM.unusable("Home page: not an ordinary public web address"))).toBeVisible();
      await expect(page.getByRole("checkbox", { name: /Rentcircle/ })).toBeDisabled();
      await expect(page.getByText(CONFIRM.chosen(6, null))).toBeVisible();

      // Picking too few is said, and stops the button.
      await page.getByRole("checkbox", { name: /Housepot/ }).uncheck();
      await page.getByRole("checkbox", { name: /Flatwise/ }).uncheck();
      await expect(page.getByText(CONFIRM.chosen(4, "Pick 5 to 8 competitors. You have picked 4."))).toBeVisible();
      await expect(page.getByRole("button", { name: CONFIRM.submit })).toBeDisabled();
      await page.getByRole("button", { name: CONFIRM.remove("Rentcircle") }).click();
      await expect(page.getByRole("checkbox")).toHaveCount(7);

      // Adding one by domain.
      await page.getByLabel(CONFIRM.domainLabel).fill("paypool.example.com");
      await page.getByRole("button", { name: CONFIRM.addButton }).click();
      await expect(page.getByRole("checkbox", { name: /Paypool/ })).toBeChecked();
      expect(calls.check).toBe(1);
      await expect(page.getByText(CONFIRM.chosen(5, null))).toBeVisible();
      await expect(page.getByRole("button", { name: CONFIRM.submit })).toBeEnabled();

      // A reload: the step is not asked again, and the user's changes are still there.
      await page.reload({ waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(page.getByRole("checkbox")).toHaveCount(8);
      await expect(page.getByRole("checkbox", { name: /Housepot/ })).not.toBeChecked();
      await expect(page.getByRole("checkbox", { name: /Paypool/ })).toBeChecked();
      await expect(page.getByText(CONFIRM.chosen(5, null))).toBeVisible();
      expect(calls.propose, "no second proposal after a reload").toBe(1);

      // The tab is closed and the report is opened again from its address.
      const address = page.url();
      await page.close();
      const reopened = await openAgain(context, address, calls, theme);
      // The code was kept in the closed tab only (RR-02): the report asks for it, and sends nothing until it is answered.
      await expect(reopened.getByText(RUN.codeNeeded)).toBeVisible();
      await expect(reopened.getByRole("heading", { level: 2, name: CONFIRM.title })).toHaveCount(0);
      await accessible(reopened);
      await reopened.screenshot({ path: `screenshots/rr-02/run-code-${info.project.name}-${theme}.png`, fullPage: true });
      await reopened.getByLabel(RUN.codeLabel).fill("invented-code-for-the-fixture-00");
      await reopened.getByRole("button", { name: RUN.carryOn }).click();
      await expect(reopened.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(reopened.getByText(RUN.codeNeeded)).toHaveCount(0);
      await expect(reopened.getByRole("checkbox", { name: /Paypool/ })).toBeChecked();
      expect(calls.propose, "no second proposal after the tab was closed").toBe(1);

      // It is also listed on the start page.
      await reopened.goto("/start", { waitUntil: "networkidle" });
      await expect(reopened.getByRole("heading", { level: 2, name: START.continueTitle })).toBeVisible();
      await expect(reopened.getByRole("link", { name: IDEA })).toBeVisible();
      await expect(reopened.getByText(RUN.status.needs_you)).toBeVisible();
      await accessible(reopened);
      await reopened.getByRole("link", { name: IDEA }).click();
      await expect(reopened.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();

      // Confirming: the server is sent the chosen competitors, and the steps that are not built say so.
      await reopened.getByRole("button", { name: CONFIRM.submit }).click();
      await expect(reopened.getByRole("heading", { level: 2, name: CONFIRM.confirmedTitle })).toBeVisible();
      expect(calls.confirm).toBe(1);
      expect(calls.confirmBody!.confirmed.map((c) => c.product).sort()).toEqual(["Billmate", "Chorepay", "Paypool", "Roomfund", "Splitly"]);
      await expect(stepRow(reopened, "Confirm competitors").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(reopened, "Read their pages").getByText(RUN.status.not_built)).toBeVisible();
      await expect(stepRow(reopened, "Put the report together").getByText(RUN.status.not_built)).toBeVisible();
      await expect(reopened.getByText(RUN.nothingMoreBuilt)).toBeVisible();
      await expect(reopened.getByRole("checkbox")).toHaveCount(0);
      await accessible(reopened);
      await reopened.screenshot({ path: `screenshots/rr-01/run-confirmed-${info.project.name}-${theme}.png`, fullPage: true });
      expect(seen.outside, "requests to other hosts").toEqual([]);
    });

    test("a full report opened in a new tab asks for the code, and with the field left empty it continues as a free brief of exactly 3", async ({ page, context, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      await fakeSteps(page, calls);
      await startReport(page);
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(page.getByLabel(RUN.codeLabel)).toHaveCount(0);

      const address = page.url();
      await page.close();
      const reopened = await openAgain(context, address, calls, theme);
      await expect(reopened.getByText(RUN.codeNeeded)).toBeVisible();
      await expect(reopened.getByText("Full report · United States, India")).toBeVisible();
      await reopened.getByRole("button", { name: RUN.carryOn }).click();

      await expect(reopened.getByText("Free brief · United States, India")).toBeVisible();
      await expect(reopened.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(reopened.getByText(CONFIRM.helpBrief)).toBeVisible();
      await expect(reopened.getByText(CONFIRM.chosen(3, null))).toBeVisible();
      await expect(reopened.getByRole("checkbox", { checked: true })).toHaveCount(3);
      await expect(reopened.getByRole("button", { name: CONFIRM.submit })).toBeEnabled();
      await expect(reopened.getByText(RUN.codeNeeded)).toHaveCount(0);
      expect(calls.propose, "the proposals were not asked for again").toBe(1);
      await accessible(reopened);

      // The change is kept: another reload does not ask again, because the report is now a brief.
      await reopened.reload({ waitUntil: "networkidle" });
      await expect(reopened.getByText("Free brief · United States, India")).toBeVisible();
      await expect(reopened.getByText(RUN.codeNeeded)).toHaveCount(0);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      void info;
    });

    test("a step that is refused says so, offers to try again, and goes on when it works", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      let tries = 0;
      const stopped = { ok: false, kind: "capacity", message: "Groq's limit for openai/gpt-oss-120b is used up for now (it asks to wait about 2 hours). Stopped at \"competitor proposals\". Try again later.", tokens: 120 };
      await fakeSteps(page, calls, () => (++tries === 1 ? stopped : { ok: true, mode: "full", proposals: PROPOSALS, sources: [], notes: ["The AI named 8 competitors."], tokens: 2000, usage: {} }));

      await startReport(page);
      const row = stepRow(page, "Propose competitors");
      await expect(row.getByText(RUN.status.refused)).toBeVisible();
      await expect(row.getByText(/Try again later\./)).toBeVisible();
      await expect(row.getByText(RUN.stepTokens(120))).toBeVisible();
      await expect(stepRow(page, "Confirm competitors").getByText(RUN.status.waiting)).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toHaveCount(0);
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-01/run-refused-${info.project.name}-${theme}.png`, fullPage: true });

      // A reload shows the same, and does not try by itself.
      await page.reload({ waitUntil: "networkidle" });
      await expect(row.getByText(RUN.status.refused)).toBeVisible();
      expect(calls.propose).toBe(1);

      await row.getByRole("button", { name: RUN.retry }).click();
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(row.getByText(RUN.status.done)).toBeVisible();
      await expect(row.getByText("The AI named 8 competitors.")).toBeVisible();
      await expect(row.getByText(RUN.stepTokens(2120))).toBeVisible();
      expect(calls.propose).toBe(2);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      // The refusal itself is a 429 answer, which the browser reports as a console message.
      expect(seen.problems.filter((p) => !p.includes("429"))).toEqual([]);
    });

    test("a report that is not on this device says so", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      await page.goto("/run/00000000-0000-4000-8000-000000000000", { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { level: 1, name: RUN.missingTitle })).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-01/run-missing-${info.project.name}-${theme}.png`, fullPage: true });
      await page.getByRole("link", { name: RUN.startNew }).click();
      await expect(page).toHaveURL(/\/start$/);
      expect(seen.problems).toEqual([]);
    });
  });
}

/** A new tab in the same browser: its IndexedDB is the one the closed tab used. */
async function openAgain(context: BrowserContext, address: string, calls: Calls, theme: "light" | "dark"): Promise<Page> {
  const page = await context.newPage();
  await page.emulateMedia({ colorScheme: theme });
  await fakeSteps(page, calls);
  await page.goto(address, { waitUntil: "networkidle" });
  return page;
}
