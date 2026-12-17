import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ANSWER_VIEW, HOME_LOOK } from "@/app/wording";
import { buildBrief } from "@/lib/brief/brief";
import { beforeAfter, changeRank, changesOf, onlyReordered, priceChangesOf, statsOf, summaryOf, SUMMARY_WORDS_CHARS } from "@/lib/brief/screen";
import { briefCountsOf } from "@/lib/home/facts";
import { profilesOf } from "@/lib/brief/profile";
import { parseReportFile } from "@/lib/report/file";
import { sourceCountsOf } from "@/lib/report/sourceKinds";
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
    const expected = { price_changes: prices, competitors: report.competitors.length, sources: report.sources.used.length, reviews };
    const stats = statsOf(report);
    expect(stats.map((s) => s.id)).toEqual([prices > 0 ? "price_changes" : "competitors", "sources", "reviews"]);
    for (const stat of stats) expect(stat.figure, stat.id).toBe(expected[stat.id]);
    // What could not be read stands beside what was read.
    expect(stats[1].notRead).toBe(report.sources.couldNotRead.length);
    // The first card, the one filled with the accent: the price changes when there are any, else the competitors.
    expect(stats[0].id).toBe(prices > 0 ? "price_changes" : "competitors");
  });

  it("leave out a count of nothing", () => {
    const report = { ...sample("us-meeting-notes"), voice: [] };
    report.sources = { ...report.sources, couldNotRead: [] };
    expect(statsOf(report).map((s) => s.id)).toEqual(["competitors", "sources"]);
    expect(statsOf(report)[1]).toMatchObject({ id: "sources", figure: report.sources.used.length });
    expect(statsOf(report)[1].notRead).toBeUndefined();
  });

  it("keep what could not be read even where nothing was read", () => {
    const report = sample("us-meeting-notes");
    report.sources = { ...report.sources, used: [] };
    expect(statsOf(report)[1]).toMatchObject({ id: "sources", figure: 0, notRead: report.sources.couldNotRead.length });
  });
});

describe("the numbers on one screen add up the way their labels say (RR-31)", () => {
  it.each(SAMPLES.map((s) => s.id))("%s: the sources are the pages and copies plus the lists of reviews and comments, and the strip on the home page counts the same pages", (id) => {
    const report = sample(id);
    const sources = statsOf(report).find((s) => s.id === "sources")!;
    const reviews = statsOf(report).find((s) => s.id === "reviews")!;
    // Every entry of the list is one of the two kinds: nothing is left over, so the label cannot leave something out.
    expect(sources.made!.other).toBe(0);
    expect(sources.made!.pages + sources.made!.lists + sources.made!.other).toBe(sources.figure);
    expect(briefCountsOf(report).pages).toBe(sources.made!.pages);
    // The label says exactly those numbers, in its own words.
    const label = ANSWER_VIEW.madeOf(sources.made!.pages, sources.made!.lists, sources.made!.other);
    expect(label).toContain(`${sources.made!.pages} pages and copies`);
    expect(label).toContain(`${sources.made!.lists} lists of reviews or comments`);
    // The reviews are inside the lists, not beside the sources: there are more reviews than lists, which is why the two numbers are labelled apart.
    expect(reviews.figure).toBeGreaterThan(sources.made!.lists);
    expect(ANSWER_VIEW.reviewsRead).toBe("App Store reviews read");
    // The strip and the card use the same unit for the same pages.
    expect(HOME_LOOK.pagesRead(sources.made!.pages)).toBe(`${sources.made!.pages} pages and copies read`);
  });

  it("counts an entry that no step words as 'other', so that the parts still add up", () => {
    const counts = sourceCountsOf([{ what: "Avoma: home page" }, { what: "Avoma: Hacker News comments" }, { what: "Somebody: something else" }]);
    expect(counts).toEqual({ pages: 1, lists: 1, other: 1, total: 3 });
    expect(ANSWER_VIEW.madeOf(1, 1, 1)).toBe("1 page or copy, 1 list of reviews or comments, 1 other");
  });
});

describe("what changed", () => {
  it.each(SAMPLES.map((s) => s.id))("lists every change of the sample %s, the newest first, each with the page the report says it read", (id) => {
    const report = sample(id);
    const all = [...report.positioning.flatMap((p) => p.changes), ...report.pricing.flatMap((p) => p.priceMoves)];
    const shown = changesOf(report);
    expect(shown.map((s) => s.change.id).sort()).toEqual(all.map((c) => c.id).sort());
    // Ranked by kind (RR-61), the newest first inside a kind.
    const ranks = shown.map((s) => changeRank(s.change));
    expect(ranks).toEqual([...ranks].sort((x, y) => x - y));
    for (const rank of new Set(ranks)) {
      const same = shown.filter((s) => changeRank(s.change) === rank).map((s) => s.change.capturedAt);
      expect(same).toEqual([...same].sort().reverse());
    }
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

// RR-18, part C: the battlecard summary, and why the mockup's price chart is not drawn.

describe("the battlecard summary", () => {
  it.each(SAMPLES.map((s) => s.id))("has a row for each competitor of the sample %s, with the words and counts the file holds", (id) => {
    const report = sample(id);
    const rows = summaryOf(report);
    expect(rows.map((r) => r.name)).toEqual(report.competitors.map((c) => c.name));
    for (const row of rows) {
      const promise = report.positioning.find((p) => p.competitor === row.name)?.promise ?? null;
      expect(row.promise?.claimId ?? null, row.name).toBe(promise?.id ?? null);
      if (row.promise) {
        expect(row.promise.words.length).toBeLessThanOrEqual(SUMMARY_WORDS_CHARS);
        // The page's own words, not the AI's sentence about them.
        expect(promise!.quote.replace(/\s+/g, " ")).toContain(row.promise.words.replace(/…$/, ""));
      }
      const app = report.voice.find((v) => v.competitor === row.name)?.counts.find((c) => c.source === "appstore");
      expect(row.tone, row.name).toEqual(app && app.tagged > 0 ? { ...app.sentiments, tagged: app.tagged } : null);
      expect(row.sources, row.name).toBe(report.sources.used.filter((s) => s.what.startsWith(`${row.name}: `)).length);
      expect(row.entry).toEqual(profilesOf(report).find((p) => p.name === row.name)!.entry);
    }
    // Every source read belongs to one row.
    expect(rows.reduce((sum, r) => sum + r.sources, 0)).toBe(report.sources.used.length);
  });

  it("names the topic that the most 1 and 2 star reviews were tagged with, never \"other\", and every one when they are equal", () => {
    const low = (id: string) => Object.fromEntries(summaryOf(sample(id)).map((r) => [r.name, r.lowStar && `${r.lowStar.topics.join(", ")} ${r.lowStar.count}`]));
    expect(low("us-meeting-notes")).toEqual({ "Gong.io": "bugs 6", Chorus: "bugs 11", "Fireflies AI": "bugs 9", "Otter Business": null, Avoma: "bugs 2" });
    expect(low("in-gst-billing")).toEqual({ "ClearTax GST": null, "Zoho Books": "missing features 2", "TallyPrime": null, "Busy GST": "support, missing features 6", "myBillBook GST": null });
  });
});

describe("the price line of the mockup", () => {
  it.each(SAMPLES.map((s) => s.id))("has nothing to draw in the sample %s: no competitor has prices at three dates", (id) => {
    const report = sample(id);
    const claims = new Map(report.claims.map((c) => [c.id, c]));
    for (const row of report.pricing) {
      const dates = new Set([
        ...row.plans.flatMap((p) => claims.get(p.claimId)?.capturedAt.slice(0, 10) ?? []),
        ...row.priceMoves.filter((m) => m.field === "price").flatMap((m) => [m.before.capturedAt.slice(0, 10), m.capturedAt.slice(0, 10)]),
      ]);
      expect(dates.size, row.competitor).toBeLessThan(3);
    }
  });
});

describe("the order of what changed (RR-61)", () => {
  const us = () => changesOf(sample("us-meeting-notes")).map((s) => `${s.change.field}: ${s.change.competitor}`);

  it("puts the free plan and the free trial before who it is for, and who it is for before a headline: the US sample's five changes", () => {
    expect(us()).toEqual(["free_tier: Avoma", "trial: Avoma", "audience: Avoma", "headline: Gong.io", "headline: Avoma"]);
  });

  it("ends with the headline whose wording changed ('advanced functionalities' became 'advanced value'), and never leads with it", () => {
    const last = changesOf(sample("us-meeting-notes")).at(-1)!.change;
    expect(last.field).toBe("headline");
    expect(last.text).toMatch(/advanced functionalities/);
    expect(changesOf(sample("us-meeting-notes"))[0].change.text).not.toMatch(/advanced/);
  });

  it("ranks the India sample's changes: a plan first, then the free plan and trial, then who it is for, the headline last", () => {
    const fields = changesOf(sample("in-gst-billing")).map((s) => s.change.field);
    expect(fields).toEqual(["plans", "free_tier", "trial", "audience", "headline"]);
  });

  it("leads the brief's card 'What changed' with the same change as the list: the free plan of Avoma, not a headline", () => {
    const card = buildBrief(sample("us-meeting-notes")).cards.find((c) => c.id === "change");
    expect(card?.value).toBe("Avoma");
    expect(card?.caption).toMatch(/free tier now includes viewers/);
  });

  it("puts a change that only moves the same words about after every other", () => {
    const base = { field: "audience" as const, quote: "Teams and small shops", before: { quote: "Small shops and teams" } };
    expect(onlyReordered(base)).toBe(true);
    expect(onlyReordered({ ...base, quote: "Teams and small shops, worldwide" })).toBe(false);
    expect(changeRank(base)).toBeGreaterThan(changeRank({ ...base, field: "headline", quote: "A new promise", before: { quote: "An old promise" } }));
    expect(changeRank({ ...base, field: "price", quote: "$12", before: { quote: "$10" } })).toBe(0);
  });
});
