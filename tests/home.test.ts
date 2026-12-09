import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOME_LOOK } from "@/app/wording";
import { briefCountsOf, heroPieceOf, labelCellOf, offerCellOf, offersLeftOut, PICTURE_SAMPLE, PIECE_QUOTE_CHARS, priceCellOf, type Saved } from "@/lib/home/facts";
import { savedSamples } from "@/lib/home/samples";
import { leftOutAsBilling, leftOutAsDiscount } from "@/lib/report/assemble";
import { parseReportFile } from "@/lib/report/file";
import { SOURCE_KINDS, SOURCE_WHAT, sourceKindOf } from "@/lib/report/sourceKinds";
import type { Change, Report } from "@/lib/report/types";
import { SAMPLES, sampleFile } from "@/lib/samples/list";

// RR-19, part C2; RR-33: every piece, cell and count of the home page is read by code from the saved samples. The page itself is checked against the saved files in e2e/rr19.e2e.ts and e2e/rr33.e2e.ts.

const file = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};
const saved: Saved[] = SAMPLES.map(({ id }) => ({ id, report: file(id) }));

/** A sample with nothing on it that the home page could show, to put invented things into. */
const bare = (): Report => {
  const report = file("us-meeting-notes");
  return { ...report, positioning: [], pricing: [], market: { players: [], summary: [] }, sources: { ...report.sources, couldNotRead: [] } };
};

const side = (quote: string, date: string) => ({ quote, sourceUrl: `https://example.com/${date}`, capturedAt: `${date}T00:00:00.000Z` });
const change = (id: string, field: Change["field"], text: string, before: string, after: string): Change => ({ id, competitor: "Zephyr", field, kind: "fact", text, ...side(after, "2026-03-01"), before: side(before, "2025-03-01") });
const price = change("c001", "price", "The price rose from $11 to $14.", "Team $11 a month", "Team $14 a month");
const promise = change("c002", "headline", "The headline changed.", "Old words here", "New words here");
const row = (moves: Change[]): Report["pricing"][number] => ({ competitor: "Zephyr", plans: [], freeTier: "unknown", freeTierClaimId: null, trial: "unknown", trialClaimId: null, priceMoves: moves, notFound: [] });
const discount = { what: "Price changes of Zephyr", reason: leftOutAsDiscount(2) };

describe("the home page's facts", () => {
  it("are read from the three samples as they are saved", () => {
    expect(savedSamples()).toEqual(saved);
  });

  it("shows beside the headline the newest price change, else the newest change of a headline, else of an audience, of the pictured sample, so that the piece has a claim to open (RR-33)", () => {
    const at = (report: Report) => heroPieceOf([{ id: PICTURE_SAMPLE, report }]);
    const report = bare();
    expect(at(report)).toBeNull();
    report.positioning = [{ competitor: "Zephyr", audience: null, promise: null, changes: [promise], notFound: [] }];
    expect(at(report)).toMatchObject({ sample: PICTURE_SAMPLE, claimId: "c002", competitor: "Zephyr", claim: "The headline changed.", before: { quote: "Old words here" }, after: { quote: "New words here" } });
    // An offer that was left out is no claim, so it is no piece.
    report.sources.couldNotRead = [discount];
    expect(at(report)?.claimId).toBe("c002");
    report.pricing = [row([price])];
    expect(at(report)).toMatchObject({ claimId: "c001", before: { quote: "Team $11 a month" }, after: { quote: "Team $14 a month" } });
  });

  it("has a piece only in the pictured sample, and never one whose words are too long to show whole", () => {
    const report = bare();
    report.positioning = [{ competitor: "Zephyr", audience: null, promise: null, changes: [promise], notFound: [] }];
    expect(heroPieceOf([{ id: "another", report }])).toBeNull();
    const long = change("c004", "headline", "The headline changed.", "Old words here", "x".repeat(PIECE_QUOTE_CHARS + 1));
    report.positioning = [{ competitor: "Zephyr", audience: null, promise: null, changes: [long], notFound: [] }];
    expect(heroPieceOf([{ id: PICTURE_SAMPLE, report }])).toBeNull();
  });

  it("shows, for the three samples as saved, a piece whose words are the page's own, found in the saved report", () => {
    const piece = heroPieceOf(saved)!;
    expect(piece).not.toBeNull();
    const report = file(PICTURE_SAMPLE);
    const claim = report.positioning.flatMap((p) => p.changes).find((c) => c.id === piece.claimId)!;
    expect([piece.before.quote, piece.after.quote]).toEqual([claim.before.quote, claim.quote]);
    expect(piece.domain).toBe(report.competitors.find((c) => c.name === piece.competitor)!.domain);
  });

  it("takes a change of a free plan or a trial for neither a price change nor a change of self-description", () => {
    const report = bare();
    report.pricing = [row([change("c003", "trial", "The trial changed.", "14 days free", "30 days free")])];
    expect(heroPieceOf([{ id: PICTURE_SAMPLE, report }])).toBeNull();
    expect(priceCellOf([{ id: "x", report }])).toBeNull();
  });

  it("reads an offer from the report's own sentence only, not from the one about billing", () => {
    const report = bare();
    report.sources.couldNotRead = [{ what: "Price changes of Zephyr", reason: leftOutAsBilling(1) }, { what: "Pages of Zephyr", reason: leftOutAsDiscount(1) }];
    expect(offersLeftOut(report)).toEqual([]);
    report.sources.couldNotRead = [discount];
    expect(offersLeftOut(report)).toEqual([{ competitor: "Zephyr", count: 2, ...discount }]);
  });

  it("draws a price cell only where a sample holds a price change; none of the three does today, so there are two cells", () => {
    expect(priceCellOf(saved)).toBeNull();
    const report = bare();
    report.pricing = [row([price])];
    expect(priceCellOf([...saved, { id: "x", report }])).toMatchObject({ sample: "x", competitor: "Zephyr", prices: { from: "$11", to: "$14" }, capturedAt: price.capturedAt });
    expect(offerCellOf(saved)?.sample).toBe("uk-mtd-bookkeeping");
    expect(labelCellOf(saved)).toMatchObject({ sample: "us-meeting-notes" });
    expect(offerCellOf([{ id: "x", report: bare() }])).toBeNull();
    expect(labelCellOf([{ id: "x", report: bare() }])).toBeNull();
  });

  it("counts the pictured sample's competitors, and its pages without the lists of reviews and comments", () => {
    const report = file(PICTURE_SAMPLE);
    const lists = report.sources.used.filter((s) => s.what.includes(": App Store reviews in ") || s.what.endsWith(": Hacker News comments")).length;
    expect(lists).toBeGreaterThan(0);
    expect(briefCountsOf(report)).toEqual({ competitors: report.competitors.length, pages: report.sources.used.length - lists });
  });
});

describe("the strip of what is read", () => {
  it("names exactly the code's kinds of source", () => {
    expect(Object.keys(HOME_LOOK.readKinds).sort()).toEqual([...SOURCE_KINDS].sort());
  });

  it("has a kind for every source that a sample says it read, and a sample for every kind", () => {
    const kinds = saved.flatMap(({ report }) => report.sources.used.map((s) => sourceKindOf(s.what) ?? `unknown: ${s.what}`));
    expect([...new Set(kinds)].sort()).toEqual([...SOURCE_KINDS].sort());
  });

  it("is what the assembler writes: every source it adds to a report is worded by the same list", () => {
    const added = readFileSync("src/lib/report/assemble.ts", "utf8").split("\n").filter((line) => /(?<![.\w])add\(/.test(line));
    expect(added).toHaveLength(5);
    for (const line of added) expect(line).toContain("SOURCE_WHAT.");
    for (const what of [SOURCE_WHAT.page("pricing"), SOURCE_WHAT.earlierCopy("home"), SOURCE_WHAT.careers, SOURCE_WHAT.appstore("US", "App"), SOURCE_WHAT.hn]) expect(sourceKindOf(`Zephyr: ${what}`)).not.toBeNull();
    expect(sourceKindOf("Zephyr: LinkedIn posts")).toBeNull();
  });
});

// Nothing is typed in: no competitor of a sample and no price stands in the files that draw the home page.
describe.each(["src/app/page.tsx", "src/app/HomeActions.tsx", "src/lib/home/facts.ts", "src/lib/home/samples.ts", "src/app/wording.ts"])("%s", (path) => {
  const source = readFileSync(path, "utf8");
  // The plans page's planned prices are in wording.ts, and are not a competitor's.
  const home = path === "src/app/wording.ts" ? source.slice(source.indexOf("export const HOME_LOOK"), source.indexOf("// The frame of every page")) + source.slice(source.indexOf("export const HOME = {"), source.indexOf("export const HOME_LOOK")) : source;

  it("names no competitor of a sample", () => {
    const names = saved.flatMap(({ report }) => report.competitors.flatMap((c) => [c.name, c.domain]));
    expect(names.filter((name) => home.includes(name))).toEqual([]);
  });

  it("writes no price", () => {
    expect(home.match(/[$£€₹]\s?\d/g)).toBeNull();
  });
});
