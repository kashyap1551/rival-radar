import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { MAP_VIEW, REPORT_VIEW } from "../src/app/wording";
import { gridOf, positioningOf } from "../src/lib/map/map";
import type { Report } from "../src/lib/report/types";
import { SAMPLES } from "../src/lib/samples/list";
import { accessible, closeProof, proof, watch } from "./helpers";

// RR-41, the market map in a browser: on each sample, on a phone and on a computer, in light and in dark. A dot stands at its price, a point and a cell open their quote, "not found"
// leads to the pages read, and the page never scrolls sideways. The pictures are saved under screenshots/rr-41, which is not committed.

const sample = (id: string) => (JSON.parse(readFileSync(`public/samples/${id}.json`, "utf8")) as { report: Report }).report;

for (const { id } of SAMPLES) {
  for (const theme of ["light", "dark"] as const) {
    test(`${id}, ${theme}: the market map is readable, and a point and a cell lead to what they rest on`, async ({ page, baseURL }, info) => {
      const report = sample(id);
      const seen = watch(page, baseURL!);
      await seen.start();
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(`/samples/${id}`, { waitUntil: "networkidle" });
      await page.getByRole("navigation", { name: REPORT_VIEW.contents }).getByRole("link", { name: MAP_VIEW.title }).click();
      await expect(page).toHaveURL(/\?view=map$/);
      const map = page.locator("#section-map");
      await expect(map.getByRole("heading", { name: MAP_VIEW.title })).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-41/${id}-${info.project.name}-${theme}.png`, fullPage: true });

      // Every competitor is on the chart, and each dot on the scale stands inside its line.
      await expect(map.locator("[data-point]")).toHaveCount(report.competitors.length);
      const placed = positioningOf(report).groups.flatMap((g) => g.points).filter((p) => p.price.kind === "placed");
      await expect(map.locator('[data-price="placed"]')).toHaveCount(placed.length);
      for (const point of placed) {
        const row = map.locator(`[data-point="${point.domain}"]`);
        const track = (await row.locator(".map-scale").boundingBox())!;
        const dot = (await row.locator(".map-dot").boundingBox())!;
        const at = (dot.x + dot.width / 2 - track.x) / track.width;
        expect(Math.abs(at * 100 - (point.price.kind === "placed" ? point.price.left : -1)), point.name).toBeLessThan(1);
      }

      // The amounts at the top stand where their dots do: both ends of the scale, or the middle when there is one price.
      if (placed.length > 0) {
        const chart = positioningOf(report);
        const labels = map.locator(".map-ends > span");
        await expect(labels).toHaveCount(chart.high! > chart.low! ? 2 : 1);
        if (chart.high === chart.low) {
          const label = (await labels.boundingBox())!;
          const dot = (await map.locator('[data-price="placed"] .map-dot').first().boundingBox())!;
          expect(Math.abs(label.x + label.width / 2 - (dot.x + dot.width / 2))).toBeLessThan(3);
        }
      }

      // The first point opens its quote beside the report, and so does the first found cell.
      const priced = map.locator(`[data-price]:not([data-price="unknown"]) .map-link`).first();
      await priced.click();
      await expect(proof(page)).toBeVisible();
      await closeProof(page);
      const grid = gridOf(report);
      await expect(map.locator("[data-cell]")).toHaveCount(grid.columns.length * grid.rows.length);
      await map.locator('[data-cell="found"] a').first().click();
      await expect(proof(page)).toBeVisible();
      await closeProof(page);

      // A cell with nothing found leads to the pages that were read for that competitor.
      const missing = grid.rows.flatMap((r) => r.cells).find((c) => c.state !== "found")!;
      await map.locator(`[data-cell="${missing.state}"] a[href="#map-pages-${missing.domain}"]`).first().click();
      await expect(page.locator(`[id="map-pages-${missing.domain}"]`)).toBeInViewport();
      await expect(map).toBeVisible();
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems).toEqual([]);
    });
  }
}

test("on paper the market map is left out: the brief and the evidence print what it rests on", async ({ page }) => {
  await page.goto(`/samples/${SAMPLES[0].id}?view=map`, { waitUntil: "networkidle" });
  await expect(page.locator("#section-map")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#section-map")).toBeHidden();
});

test("with eight competitors the grid moves sideways inside its own box, the feature's name stays, and the page does not move", async ({ page }, info) => {
  const { id } = SAMPLES[0];
  const file = JSON.parse(readFileSync(`public/samples/${id}.json`, "utf8")) as { report: Report };
  const report = file.report;
  for (const extra of ["Invented Sixth Product", "Invented Seventh Product", "Invented Eighth Product"]) report.competitors.push({ name: extra, domain: `${extra.split(" ")[1].toLowerCase()}.example.com`, reason: "invented" });
  await page.route(`**/samples/${id}.json`, (route) => route.fulfill({ json: file }));
  await page.goto(`/samples/${id}?view=map`, { waitUntil: "networkidle" });
  const box = page.getByRole("region", { name: MAP_VIEW.gridTitle });
  await expect(box.locator("thead th")).toHaveCount(9);
  await accessible(page);
  if (info.project.name !== "phone") return;
  const name = box.locator("tbody th").first();
  const before = (await name.boundingBox())!.x;
  expect(await box.evaluate((e) => ((e.scrollLeft = e.scrollWidth), e.scrollLeft))).toBeGreaterThan(0);
  expect(Math.abs((await name.boundingBox())!.x - before)).toBeLessThan(1);
  // Nothing of the cells that moved shows beside it: it stands at the box's own edge, inside its 1 px line.
  expect((await name.boundingBox())!.x - (await box.boundingBox())!.x).toBeLessThanOrEqual(1.5);
  // Compared by their boxes: the grid is far down the page, and scrolling to the cell would move the grid sideways itself.
  const [edge, last] = [(await box.boundingBox())!, (await box.locator("tbody tr").first().locator("td").last().boundingBox())!];
  expect(last.x + last.width).toBeLessThanOrEqual(edge.x + edge.width + 1);
  await box.evaluate((e) => e.scrollIntoView());
  await page.screenshot({ path: "screenshots/rr-41/eight-competitors-phone.png" });
});
