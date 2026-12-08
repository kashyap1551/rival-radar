import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { beforeAfter, changesOf, MAX_STATS, priceChangesOf, statsOf } from "@/lib/brief/screen";
import { parseReportFile } from "@/lib/report/file";
import type { Change, Report } from "@/lib/report/types";
import { SAMPLES, sampleFile } from "@/lib/samples/list";

// RR-16, part B.3: the numbers, the price changes and the list of changes at the top of a report come from what the report already holds. Read here from the three saved samples, and
// from changes of an invented company.

function sample(id: string): Report {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
}

const side = (quote: string, date: string) => ({ quote, sourceUrl: `https://example.com/${date}`, capturedAt: `${date}T00:00:00.000Z` });
const change = (text: string, before: string, after: string): Change => ({ id: "c001", competitor: "Zephyr", field: "price", kind: "fact", text, ...side(after, "2026-03-01"), before: side(before, "2025-03-01") });

describe("the numbers of a report", () => {
  it.each(SAMPLES.map((s) => s.id))("are counted from the lists of the sample %s itself", (id) => {
    const report = sample(id);
    const prices = report.pricing.flatMap((p) => p.priceMoves).filter((c) => c.field === "price").length;
    const reviews = report.voice.flatMap((v) => v.apps).reduce((sum, app) => sum + app.read, 0);
    const expected = { price_changes: prices, competitors: report.competitors.length, sources: report.sources.used.length, reviews, not_read: report.sources.couldNotRead.length };
    const stats = statsOf(report);
    expect(stats.length).toBeLessThanOrEqual(MAX_STATS);
    for (const stat of stats) expect(stat.figure, stat.id).toBe(expected[stat.id]);
    // The first card, the one filled with the accent: the price changes when there are any, else the competitors.
    expect(stats[0].id).toBe(prices > 0 ? "price_changes" : "competitors");
  });

  it("leave out a count of nothing", () => {
    const report = { ...sample("us-meeting-notes"), voice: [] };
    report.sources = { ...report.sources, couldNotRead: [] };
    expect(statsOf(report).map((s) => s.id)).toEqual(["competitors", "sources"]);
  });
});

describe("what changed", () => {
  it.each(SAMPLES.map((s) => s.id))("lists every change of the sample %s, the newest first, each with the page the report says it read", (id) => {
    const report = sample(id);
    const all = [...report.positioning.flatMap((p) => p.changes), ...report.pricing.flatMap((p) => p.priceMoves)];
    const shown = changesOf(report);
    expect(shown.map((s) => s.change.id).sort()).toEqual(all.map((c) => c.id).sort());
    expect(shown.map((s) => s.change.capturedAt)).toEqual(shown.map((s) => s.change.capturedAt).sort().reverse());
    for (const s of shown) expect(s.page, s.change.id).toMatch(/^(Home|Pricing|Product) page/);
    expect(priceChangesOf(report).every((s) => s.change.field === "price")).toBe(true);
  });
});

describe("a price before and after", () => {
  it("is read from the change's own sentence", () => {
    expect(beforeAfter(change("Team price increased from €11 to €14.", "Team €11 per user a month", "Team €14 per user a month"))).toEqual({ from: "€11", to: "€14" });
    expect(beforeAfter(change("Pro went from Rs. 1,200 a year to Rs. 1,500.", "Pro Rs. 1,200 a year", "Pro Rs. 1,500 a year"))).toEqual({ from: "Rs. 1,200", to: "Rs. 1,500" });
  });

  it("is not shown when an amount does not stand in the words of its side, or the sentence gives none", () => {
    expect(beforeAfter(change("Team price increased from €11 to €14.", "Team €12 per user a month", "Team €14 per user a month"))).toBeNull();
    expect(beforeAfter(change("Team price increased from €11 to €14.", "Team €14 per user a month", "Team €11 per user a month"))).toBeNull();
    expect(beforeAfter(change("The Team price went up.", "Team €11", "Team €14"))).toBeNull();
  });
});
