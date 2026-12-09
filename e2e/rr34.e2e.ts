import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { buildSheet, type Row } from "../scripts/approveSheet";

// RR-34: the approval sheet in a real browser, opened from a file as the owner opens it. It is built here from invented rows and two invented questions, so it needs no private file and works when the word list has nothing waiting (RR-36).

const file = path.join(mkdtempSync(path.join(tmpdir(), "approve-")), "approve.html");
const rows: Row[] = Array.from({ length: 6 }, (_, i) => ({ n: 401 + i, text: `Invented sentence ${i + 1}`, where: `Somewhere ${i + 1}`, round: "RR-34", group: i < 3 ? "A first part" : "A second part", before: i ? `Invented sentence ${i}` : "", after: "" }));

test.beforeAll(() => {
  writeFileSync(file, buildSheet("", [{ n: 1, ask: "Invented question one? yes / no.", changes: "Changes: a sentence." }, { n: 2, ask: "Invented question two?", changes: "" }], rows).html);
});

test("ticks, changes, answers and the copied line, and the ticks stay after a reload", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(`file://${file}`);
  const total = rows.length;
  await expect(page.locator("#count")).toHaveText(`0 approved, 0 to change, ${total} left`);
  await expect(page.locator("#copy")).toBeDisabled();

  const first = page.locator("[data-row]").first();
  await first.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(first).toHaveAttribute("data-state", "a");
  const second = page.locator("[data-row]").nth(1);
  await second.getByRole("button", { name: "Change", exact: true }).click();
  await second.locator("textarea").fill("new words");
  await expect(page.locator("#count")).toHaveText(`1 approved, 1 to change, ${total - 2} left`);

  await page.getByRole("button", { name: /Approve all \d+ on this page/ }).first().click();
  await page.locator("[data-question='2'] textarea").fill("home");
  await page.reload();
  await expect(first).toHaveAttribute("data-state", "a");
  await expect(second.locator("textarea")).toHaveValue("new words");
  await expect(page.locator("[data-question='2'] textarea")).toHaveValue("home");

  await page.getByRole("button", { name: "Copy for the reviewer" }).click();
  const line = await page.locator("#out").inputValue();
  const numbers = rows.map((r) => r.n);
  expect(line).toMatch(/^RIVAL RADAR approved: /);
  expect(line).toContain(`Change: ${numbers[1]} "new words".`);
  expect(line).toMatch(/ Q2: home$/);

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.locator("#count")).toHaveText(`0 approved, 0 to change, ${total} left`);
  expect(requests.filter((u) => !u.startsWith("file:"))).toEqual([]);
});

test("works in dark and on a phone without a sideways scroll", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`file://${file}`);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(14, 15, 18)");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
