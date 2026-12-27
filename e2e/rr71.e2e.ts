import { expect, test } from "@playwright/test";
import { COULD_NOT_REACH } from "../src/lib/run/api";
import { ANSWER_VIEW, PRIVACY, START, UNKNOWN_VIEW } from "../src/app/wording";
import { accessible, watch } from "./helpers";

// RR-71: the repairs from the walks and the breaking that only a real browser can show (docs/rounds/RR-68-issues.md; its numbers are below). No network: the saved sample files,
// and hand-written answers where a step asks the server.

const US = "/samples/us-meeting-notes";
const LONG_WORD = `An app for ${"verylongword".repeat(20)} that keeps the rota of a small cafe in one place for the people who work there.`;

test("without a connection the idea stays on the start page, with a sentence (issue 64)", async ({ page, context }) => {
  await page.goto("/start", { waitUntil: "networkidle" });
  await page.getByLabel(START.ideaLabel).fill("A rota app for small cafes in one town.");
  await page.getByLabel("United States").check();
  await context.setOffline(true);
  await page.getByRole("button", { name: START.submit }).click();
  await expect(page.getByRole("alert").filter({ hasText: COULD_NOT_REACH })).toBeVisible();
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByLabel(START.ideaLabel)).toHaveValue("A rota app for small cafes in one town.");
});

test("a very long word in the idea does not make the report's page scroll sideways (issue 62)", async ({ page }) => {
  await page.route("**/api/run/**", (route) => route.fulfill({ status: 502, json: { ok: false, kind: "failed", message: "An invented fault.", tokens: 0 } }));
  await page.goto("/start", { waitUntil: "networkidle" });
  await page.getByLabel(START.ideaLabel).fill(LONG_WORD);
  await page.getByLabel("United States").check();
  await page.getByRole("button", { name: START.submit }).click();
  await expect(page.getByText("An invented fault.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("the first view of a report says what matters and what was not found, each proof one press away (issue 5)", async ({ page, baseURL }) => {
  const seen = watch(page, baseURL!);
  await seen.start();
  await page.goto(`${US}?view=brief`, { waitUntil: "networkidle" });
  const matters = page.locator(".b-matters:visible");
  await expect(matters.getByRole("heading", { level: 2, name: UNKNOWN_VIEW.mattersTitle })).toBeVisible();
  await expect(matters.getByRole("heading", { level: 2, name: UNKNOWN_VIEW.title })).toBeVisible();
  await matters.getByRole("link", { name: UNKNOWN_VIEW.proof }).first().click();
  await expect(page.getByRole("dialog").locator("blockquote").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await accessible(page);
  expect(seen.problems).toEqual([]);
});

test("on a phone the buttons are 44 px and every part of a report can be reached from one list (issues 15, 21)", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "only the phone's size is in question");
  await page.goto(`${US}?view=brief`, { waitUntil: "networkidle" });
  expect((await page.getByRole("button", { name: "Menu" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.getByText(ANSWER_VIEW.allParts).click();
  const sources = page.locator(".all-parts").getByRole("link", { name: "Sources and limits" });
  await expect(sources).toBeVisible();
  await sources.click();
  await expect(page.locator("#section-sources")).toBeVisible();
});

test("the privacy page says what is kept and sent, and every page links to it (issue 70)", async ({ page }) => {
  await page.goto("/start", { waitUntil: "networkidle" });
  await page.getByRole("contentinfo").getByRole("link", { name: "What is kept and sent" }).click();
  await expect(page.getByRole("heading", { level: 1, name: PRIVACY.title })).toBeVisible();
  await accessible(page);
});

test("every page comes with its security headers, and none of its own files is blocked by them", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text())) blocked.push(message.text());
  });
  for (const path of ["/", "/start", "/samples/us-meeting-notes", "/samples/us-meeting-notes?view=map", "/plans", "/privacy"]) {
    const response = await page.goto(path, { waitUntil: "networkidle" });
    expect(response!.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(response!.headers()["x-content-type-options"]).toBe("nosniff");
  }
  expect(blocked).toEqual([]);
});

