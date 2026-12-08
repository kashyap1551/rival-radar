import { expect, test, type Page } from "@playwright/test";
import { scanFiles } from "../src/lib/build/scan";
import { ACCESS_HEADER } from "../src/lib/access/header";
import { TOO_MANY_WRONG_CODES, WRONG_CODE } from "../src/lib/intake/serve";
import { ERROR_PAGES, RUN, START } from "../src/app/wording";
import { accessible, watch } from "./helpers";

// RR-11, part C6: what only the real production server can show. The step routes here are NOT answered by the test: the server has no keys and an invented access code
// (playwright.config.ts), so a wrong code, a lock and a page that does not exist are the server's own answers. Nothing here calls an AI or reaches another host.
// Each test gives the browser its own address (the x-forwarded-for header), so that a lock in one test is not met by the next.

/** An address from the range kept for documentation (RFC 5737), never a real visitor, and its own for each project and theme: the server keeps a lock for the whole run, and a project starts its tests again from the top. */
const addressFor = (project: string, theme: string) => `203.0.113.${10 + ["desktop", "phone"].indexOf(project) * 2 + ["light", "dark"].indexOf(theme)}`;

const IDEA = "A UPI app for flatmates to split rent, bills and groceries.";

const stepRow = (page: Page, label: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3, name: new RegExp(label) }) });

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme}, the production server`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
    });

    test("a wrong code is refused by the server, the page says so and asks again, and ten wrong codes lock the address for every route", async ({ page, baseURL, request }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const address = addressFor(info.project.name, theme);
      await page.setExtraHTTPHeaders({ "x-forwarded-for": address });

      await page.goto("/start", { waitUntil: "networkidle" });
      await page.getByLabel(START.ideaLabel).fill(IDEA);
      await page.getByLabel("United States").check();
      await page.getByLabel(START.codeLabel).fill("a-wrong-code-for-this-test-0000");
      await page.getByRole("button", { name: START.submit }).click();
      await expect(page).toHaveURL(/\/run\/[\w-]+$/);

      // The first wrong code (the server's own answer): the step says so, and the page asks for the code again.
      const row = stepRow(page, "Propose competitors");
      await expect(row.getByText(RUN.status.failed)).toBeVisible();
      await expect(row.getByText(new RegExp(WRONG_CODE.replace(".", "\\.")))).toBeVisible();
      await expect(page.getByText(RUN.codeNeeded)).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-11/wrong-code-${info.project.name}-${theme}.png`, fullPage: true });

      // Nine more wrong codes from the same address, on nine different routes: the tenth wrong code in all locks the address.
      const routes = ["check", "pages", "facts", "history", "reviews", "tags", "offer", "selling", "lessons", "confirm", "verdict"];
      const nine = routes.slice(0, 9);
      for (const [i, route] of nine.entries()) {
        const answer = await request.post(`/api/run/${route}`, { headers: { "x-forwarded-for": address, [ACCESS_HEADER]: `another-wrong-code-${i}-0000000` }, data: {} });
        const body = await answer.json();
        if (i < nine.length - 1) {
          expect(answer.status(), route).toBe(401);
          expect(body.message, route).toBe(WRONG_CODE);
        } else {
          expect(answer.status(), route).toBe(429);
          expect(body).toMatchObject({ ok: false, kind: "locked", message: TOO_MANY_WRONG_CODES });
          expect(Number(answer.headers()["retry-after"])).toBeGreaterThan(0);
          expect(Number(answer.headers()["retry-after"])).toBeLessThanOrEqual(15 * 60);
        }
      }

      // Locked: all 12 routes turn the address away, even with the right code, and no answer holds a stack.
      for (const route of ["propose", ...routes]) {
        const answer = await request.post(`/api/run/${route}`, { headers: { "x-forwarded-for": address, [ACCESS_HEADER]: "invented-e2e-access-code-000000" }, data: {} });
        expect(answer.status(), route).toBe(429);
        const text = await answer.text();
        expect(JSON.parse(text), route).toMatchObject({ kind: "locked", message: TOO_MANY_WRONG_CODES });
        expect(text, route).not.toMatch(/\bat \w|node_modules|\.tsx?:/);
      }

      // The page: another code from the locked address meets the lock. The step is stopped for now, it names the step, and it offers Try again later.
      await page.getByLabel(RUN.codeLabel).fill("invented-e2e-access-code-000000");
      await page.getByRole("button", { name: RUN.carryOn }).click();
      await expect(row.getByText(RUN.status.refused)).toBeVisible();
      await expect(row.getByText(TOO_MANY_WRONG_CODES)).toBeVisible();
      await expect(page.getByText(RUN.stoppedAt("Propose competitors", true))).toBeVisible();
      await expect(row.getByRole("button", { name: RUN.retryLater })).toBeVisible();
      await expect(page.locator("body")).not.toContainText(/node_modules|\.tsx?:\d/);
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-11/locked-${info.project.name}-${theme}.png`, fullPage: true });

      expect(seen.outside, "requests to other hosts").toEqual([]);
      // The refusals are 401 and 429 answers, which the browser reports as console messages.
      expect(seen.problems.filter((p) => !/\b(401|429)\b/.test(p))).toEqual([]);
    });

    test("an address that does not exist gets the 404 page, in the site's style, with the way back to the samples", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const response = await page.goto("/there-is-no-such-page", { waitUntil: "networkidle" });
      expect(response?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1, name: ERROR_PAGES.notFoundTitle })).toBeVisible();
      await expect(page.getByText(ERROR_PAGES.notFoundBody)).toBeVisible();
      await expect(page.getByRole("link", { name: ERROR_PAGES.home })).toHaveAttribute("href", "/");
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-11/not-found-${info.project.name}-${theme}.png`, fullPage: true });

      await page.getByRole("link", { name: ERROR_PAGES.samples }).click();
      await expect(page).toHaveURL(/\/samples$/);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems.filter((p) => !p.includes("404"))).toEqual([]);
    });

    test("a route that does not exist answers in JSON or with the 404 page, never with a stack", async ({ request }) => {
      for (const path of ["/api/run/nothing", "/run/not-a-report/nothing/else"]) {
        const answer = await request.get(path);
        expect(answer.status(), path).toBe(404);
        expect(await answer.text(), path).not.toMatch(/node_modules|\.tsx?:\d|\bat \w+ \(/);
      }
    });

    test("the files the running server hands out hold no setting name and no key", async ({ request }) => {
      const files: { path: string; text: string }[] = [];
      for (const page of ["/", "/start", "/samples", "/plans", "/there-is-no-such-page"]) {
        const html = await (await request.get(page)).text();
        files.push({ path: page, text: html });
        // Every script and style the page asks for, as the browser would.
        const assets = [...html.matchAll(/(?:src|href)="(\/_next\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
        for (const asset of assets) files.push({ path: asset, text: await (await request.get(asset)).text() });
      }
      expect(files.length, "the pages and their scripts were read").toBeGreaterThan(10);
      expect(scanFiles(files)).toEqual([]);
    });
  });
}
