import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { UNKNOWN_VIEW } from "../src/app/wording";
import { buildBrief } from "../src/lib/brief/brief";
import { unknownsOf } from "../src/lib/brief/unknowns";
import { parseReportFile } from "../src/lib/report/file";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";

// RR-72: the first printed page stands alone. Someone who is handed only that page reads the idea whole, what matters for it, what the report could not find out, and where each figure on
// it comes from. That the page fits one A4 sheet is tested in rr14.

for (const sample of SAMPLES) {
  test(`page one of the printed ${sample.id} stands alone`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "print has one size, whatever the screen is");
    const opened = parseReportFile(readFileSync(`public${sampleFile(sample.id)}`, "utf8"));
    if (!opened.ok) throw new Error(opened.message);
    const { report } = opened;

    await page.goto(`/samples/${sample.id}`, { waitUntil: "networkidle" });
    await expect(page.locator(".evidence")).toBeAttached();
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await page.emulateMedia({ media: "print" });

    const first = page.locator('[data-sheet="brief-1"]');
    await expect(first.getByText(report.idea)).toBeVisible();
    await expect(first.getByRole("heading", { name: UNKNOWN_VIEW.mattersTitle })).toBeVisible();
    for (const { text } of buildBrief(report).lessons) await expect(first.getByText(text).first()).toBeVisible();
    for (const { text } of unknownsOf(report)) await expect(first.getByText(text)).toBeVisible();

    // Nothing on it that carries the answer is cut short: the idea, and the line under each figure that says which companies it counts.
    const cut = await first.locator(".b-idea, .b-source, .b-unknowns li, [data-matters] .b-clamp").evaluateAll((all) => all.filter((e) => e.getClientRects().length > 0 && e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflow !== "visible").map((e) => e.textContent?.slice(0, 60)));
    expect(cut, "cut short on page one").toEqual([]);
  });
}
