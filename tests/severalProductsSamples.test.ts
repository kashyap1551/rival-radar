import { describe, expect, it } from "vitest";
import { withSeveralProductsMarked } from "@/lib/samples/severalProducts";
import { assembleReport } from "@/lib/report/assemble";
import { LESSONS, page, readRun } from "./helpers/reportRun";

// RR-55: a saved report put through the rule, from the report and the saved pages. Invented data (the helper's Acme and Bolt).

const home = "Acme\nAcme Engage for sales. Acme Forecast for managers.";

function world(withHome: boolean) {
  const run = readRun();
  const acme = "acme.example.com";
  const pages = withHome ? [page(acme, { kind: "home", url: `https://${acme}/`, text: home }), ...run.evidence!.pages[acme].pages] : run.evidence!.pages[acme].pages;
  const evidence = { ...run.evidence!, pages: { ...run.evidence!.pages, [acme]: { ...run.evidence!.pages[acme], pages } }, lessons: LESSONS };
  const full = { ...run, evidence };
  const report = assembleReport(full);
  const saved = Object.fromEntries((full.confirmed ?? []).map((c) => [c.product, { company: c.company, pages: (full.evidence!.pages as Record<string, { pages: typeof pages }>)[c.domain]?.pages ?? [] }]));
  return { report, saved };
}

describe("a saved report put through the rule of RR-55", () => {
  it("marks the competitor whose price may cover several products, and says which price", () => {
    const { report, saved } = world(true);
    // The report was assembled with the rule on; take the mark off, as a file made before this round has it, and put it back.
    const before = { ...report, pricing: report.pricing.map((row) => ({ ...row, severalProducts: undefined })) };
    const result = withSeveralProductsMarked(before, saved);
    expect(result.marked.map((m) => m.competitor)).toEqual(["Acme"]);
    expect(result.marked[0].products).toEqual(["Acme Engage", "Acme Forecast"]);
    expect(result.report.pricing.find((r) => r.competitor === "Acme")?.severalProducts).toBe(true);
    expect(result.report.pricing.find((r) => r.competitor === "Bolt")?.severalProducts).toBeUndefined();
    expect(result.report.claims).toEqual(before.claims);
  });

  it("changes nothing when no price is marked, and returns the same report", () => {
    const { report, saved } = world(false);
    const result = withSeveralProductsMarked(report, saved);
    expect(result.marked).toEqual([]);
    expect(result.report).toBe(report);
  });

  it("stops, rather than guesses, when a competitor's pages are not saved", () => {
    const { report } = world(true);
    expect(() => withSeveralProductsMarked(report, {})).toThrow(/No saved pages/);
  });
});
