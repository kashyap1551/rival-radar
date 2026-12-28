import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Battlecards } from "@/app/run/[id]/Battlecards";
import { Before } from "@/app/run/[id]/Before";
import { Brief } from "@/app/run/[id]/Brief";
import { MarketMap } from "@/app/run/[id]/MarketMap";
import { Matters } from "@/app/run/[id]/Matters";
import { ReportView } from "@/app/run/[id]/ReportView";
import { BEFORE_VIEW, BRIEF_VIEW, CARE_VIEW, MAP_VIEW, REPORT_VIEW } from "@/app/wording";
import { beforeYouBuild } from "@/lib/brief/before";
import { thingOf } from "@/lib/brief/ideaWords";
import { buildBrief, ladderOf } from "@/lib/brief/brief";
import { money } from "@/lib/brief/money";
import { nextSteps } from "@/lib/brief/next";
import { companiesAsking, printedPrices } from "@/lib/brief/printed";
import { profilesOf } from "@/lib/brief/profile";
import { thinSentence, unknownsOf } from "@/lib/brief/unknowns";
import { countedShown, WHOSE_PAGES_READ } from "@/lib/report/denominator";
import { parseReportFile } from "@/lib/report/file";
import type { Report, Sum } from "@/lib/report/types";
import { SAMPLES, sampleFile } from "@/lib/samples/list";
import { INVENTED, inventedFile, type InventedName } from "./helpers/inventedReports";

// RR-84: two screens of one report may not disagree about a number. A company whose own page prints a price asks money on every screen, in the same words, and no screen says that no
// price was found for it. The list of the places is in docs/rounds/RR-84.md. The data is the three saved samples, the three invented reports and two made up here.

const open = (text: string): Report => {
  const opened = parseReportFile(text);
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};
const sample = (id: string) => open(readFileSync(`public${sampleFile(id)}`, "utf8"));
const UK = sample("uk-mtd-bookkeeping");

const sumOf = (competitor: string, quote: string): Sum => ({ competitor, quote, sourceUrl: `https://www.example.com/${competitor.length}/pricing`, capturedAt: "2026-12-07T01:00:00.000Z" });
/** The US sample with no price tied to a plan anywhere: two pages print sums. */
const onlyPrinted: Report = { ...sample("us-meeting-notes"), pricing: sample("us-meeting-notes").pricing.map((row) => ({ ...row, plans: [] })), sums: [sumOf("Gong.io", "$5 a month"), sumOf("Avoma", "Costs $1,200 per year")] };

const ALL: [string, Report][] = [
  ...SAMPLES.map((s) => [s.id, sample(s.id)] as [string, Report]),
  ...(Object.keys(INVENTED) as InventedName[]).map((n) => [n, open(inventedFile(n))] as [string, Report]),
  ["only printed prices", onlyPrinted],
];

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
const screens = (report: Report): Record<string, string> => ({
  brief: text(renderToStaticMarkup(createElement(Brief, { report }))),
  first: text(renderToStaticMarkup(createElement(Matters, { report, brief: buildBrief(report), id: "screen" }))),
  before: text(renderToStaticMarkup(createElement(Before, { report }))),
  map: text(renderToStaticMarkup(createElement(MarketMap, { report }))),
});

describe("who asks money", () => {
  it.each(ALL)("is the same list on every screen: %s", (_, report) => {
    const asking = companiesAsking(report);
    const paid = [...beforeYouBuild(report).speaksFor].find((p) => p.id === "paid");
    if (paid) expect([...new Set(paid.proofs.map((p) => p.competitor))].sort()).toEqual([...asking].sort());

    // The price card names those it compares; the others are said to print a price, or one with no month or year.
    const brief = buildBrief(report);
    const card = brief.cards.find((c) => c.id === "price");
    if (card) {
      const unstated = brief.rows.filter((r) => r.entry && r.entry.value > 0 && r.entry.perYear === null).map((r) => r.name);
      expect([...card.links.map((l) => l.label), ...brief.printed.map((p) => p.name), ...unstated].sort()).toEqual([...asking].sort());
    }
  });

  it.each(ALL)("no screen says that no price was found for one of them: %s", (_, report) => {
    const asking = companiesAsking(report);
    const brief = buildBrief(report);
    // The price part's own line, what could not be found out, and Before you build's question of what they charge.
    const none = brief.ladder.onRequest.filter((name) => !brief.unmatched.includes(name));
    const unknown = unknownsOf(report).find((u) => u.id === "price")?.text ?? "";
    const charge = beforeYouBuild(report).unknowns.find((u) => u.id === "prices")?.text ?? "";
    for (const name of asking) {
      expect(none, name).not.toContain(name);
      expect(unknown, name).not.toContain(name);
      expect(charge, name).not.toContain(name);
    }
    // "What to do next" may still send a reader to look up an entry price; where one of them is named there, it also says what was found.
    const step = nextSteps(report).find((s) => s.id === "price");
    const lookUp = step?.text.match(/^Look up what (.*?) charges? before/)?.[1] ?? "";
    for (const name of asking.filter((n) => lookUp.includes(n))) {
      const said = [BRIEF_VIEW.enterpriseOnly(name), `${name} prints `].some((words) => step!.text.includes(words));
      expect(said, `${name}: ${step!.text}`).toBe(true);
    }
  });

  it.each(ALL)("a printed price stands in the same words wherever the company's price is shown: %s", (_, report) => {
    const shown = screens(report);
    for (const p of printedPrices(report)) {
      expect(shown.brief, "the table").toContain(p.price);
      expect(shown.brief, "the price part").toContain(p.sentence);
      expect(shown.first, "what to do next").toContain(p.sentence);
      expect(shown.map, "the market map").toContain(p.price);
      expect(shown.map.split(MAP_VIEW.priceUnknown).length - 1).toBe(profilesOf(report).filter((r) => !companiesAsking(report).includes(r.name)).length);
      const paid = beforeYouBuild(report).speaksFor.find((x) => x.id === "paid");
      if (paid) expect(paid.text, "Before you build").toContain(p.sentence);
    }
    if (printedPrices(report).length > 0) expect(shown.brief).toContain(CARE_VIEW.sumsTitle);
  });

  it("names the UK's three, where the price card can compare one", () => {
    expect(companiesAsking(UK)).toEqual(["FreeAgent Accounting", "Xero Accounting", "KashFlow Accounting"]);
    expect(printedPrices(UK).map((p) => p.sentence)).toEqual([
      "FreeAgent Accounting prints £33 a month (the usual price, not the lower one on offer), plan not named",
      "Xero Accounting prints £18 to £70 a month, plus VAT (the usual price, not the lower one on offer), plan not named",
    ]);
    const card = buildBrief(UK).cards.find((c) => c.id === "price")!;
    expect(card.caption).toBe(`${CARE_VIEW.tiedOne(1)}${BRIEF_VIEW.onOffer("£97")}`);
    expect(card.source).toBe(CARE_VIEW.tiedSource(1, 5));
  });

  it("names India's company whose price has no month or year among them, and says so in the same line", () => {
    const paid = beforeYouBuild(sample("in-gst-billing")).speaksFor.find((p) => p.id === "paid")!;
    expect(paid.text).toBe(`TallyPrime, Busy GST and myBillBook GST ask money for this. ${CARE_VIEW.printsUnstated("Busy GST", "₹22,000", true)}.`);
  });

  it("never says no price was found where every price is a printed one", () => {
    const brief = buildBrief(onlyPrinted);
    expect(brief.second ?? "").not.toBe("No price was found on the pages read, so a clear one would stand out.");
    expect(beforeYouBuild(onlyPrinted).unknowns.find((u) => u.id === "price")!.test.do).toContain("Gong.io prints $5 a month, plan not named.");
  });

  it("calls no step between two prices empty where a printed price stands in it", () => {
    const rows = profilesOf(sample("us-meeting-notes")).map((r) => ({ ...r, entry: r.name === "Fireflies AI" || r.name === "Avoma" ? { ...r.entry!, perYear: r.name === "Avoma" ? 2000 : 100 } : null }));
    expect(ladderOf(rows).gap).toMatchObject({ low: 100, high: 2000 });
    const between = { name: "Otter Business", currency: "$", perYear: [600], price: "", sentence: "", sum: sumOf("Otter Business", money("$", 50)) };
    expect(ladderOf(rows, new Set(), [between]).gap).toBeNull();
    expect(ladderOf(rows, new Set(), [{ ...between, perYear: [60] }]).gap).toMatchObject({ low: 100, high: 2000 });
  });
});

// A printed price and nothing else: no plan, no free plan, no free trial. None of the saved samples has such a company, a new report can.
describe("a company whose only price is a printed one, with no free plan and no free trial", () => {
  const bare: Report = { ...onlyPrinted, pricing: onlyPrinted.pricing.map((row) => ({ ...row, freeTier: "unknown", trial: "unknown", priceMoves: [], olderFreeTier: null, olderTrial: null })) };
  const card = (report: Report) => text(renderToStaticMarkup(createElement(Battlecards, { report })).split(/(?=<li class="b-card b-battle")/).find((one) => one.includes('id="card-gong.io"'))!);

  it("is not said to have no price, and its battlecard shows the printed one", () => {
    expect(thinSentence(bare, "Gong.io")).toBeNull();
    expect(card(bare)).toContain("$5 a month, plan not named");
    expect(card(bare)).not.toContain(BRIEF_VIEW.nothingFound);
  });

  it("shows the price alone in the price part, without a sentence that nothing was found", () => {
    const whole = renderToStaticMarkup(createElement(ReportView, { report: bare }));
    const part = text(whole.slice(whole.indexOf('id="section-pricing"')));
    expect(part).toContain("“$5 a month”");
    expect(part.slice(0, part.indexOf("“$5 a month”"))).not.toContain(REPORT_VIEW.nothingPriced);
  });

  it("has a card that says the price where nothing else was kept about it", () => {
    const only: Report = { ...bare, claims: bare.claims.filter((claim) => claim.competitor !== "Gong.io"), positioning: bare.positioning.filter((row) => row.competitor !== "Gong.io") };
    expect(card(only)).toContain("$5 a month, plan not named");
    expect(card(only)).not.toContain(BRIEF_VIEW.nothingFound);
  });
});

describe("other counts that stand on two screens", () => {
  it.each(ALL)("a counted number of fewer companies than the report lists says so: %s", (_, report) => {
    for (const count of report.counted) {
      const total = Number(/^\d+ of (\d+) competitors? shows? /.exec(count.text)?.[1] ?? report.competitors.length);
      const shown = countedShown(count, report.competitors.length);
      if (total < report.competitors.length) expect(shown, count.text).toContain(WHOSE_PAGES_READ);
      else expect(shown).toBe(count.text);
    }
  });

  it.each(ALL)("a company that Before you build names for a feature, and the feature grid does not, is said to be: %s", (_, report) => {
    const yours = beforeYouBuild(report).speaksAgainst.find((p) => p.id === "yours");
    for (const part of yours?.text.replace(/^.*?: /, "").split("; ") ?? []) {
      const [, feature, names] = /“(.+?)” by (.+?)(?: \(|\.?$)/.exec(part) ?? [];
      // Two names for one thing are one, as the page has them ("e-invoicing", "auto e-invoice").
      const thing = thingOf(feature.toLowerCase());
      const listed = report.offer.filter((f) => thingOf(f.name) === thing).flatMap((f) => Object.keys(f.claimIdByCompetitor));
      if (listed.length === 0) continue;
      const unlisted = report.competitors.map((c) => c.name).filter((name) => names.includes(name) && !listed.includes(name));
      for (const name of unlisted) expect(part.slice(part.indexOf(" (")), `${feature}: ${name}`).toContain(name);
    }
    expect(BEFORE_VIEW.inWordsOnly("A", 1)).toContain("A");
  });
});
