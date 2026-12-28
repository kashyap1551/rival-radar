import { printedPrices } from "@/lib/brief/printed";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MarketMap } from "@/app/run/[id]/MarketMap";
import { BRIEF_VIEW, MAP_VIEW } from "@/app/wording";
import { gridOf, hasMap, pagesAnchor, positioningOf } from "@/lib/map/map";
import { parseReportFile } from "@/lib/report/file";
import { proofsOf } from "@/lib/report/proof";
import type { Claim, Report } from "@/lib/report/types";
import { placeOf } from "@/lib/report/views";
import { SAMPLES } from "@/lib/samples/list";

// RR-41: the rules the market map is drawn by. Every name, price and sentence here is invented; the last block reads the three published samples.

type Invented = { name: string; audience?: string; plans?: string[]; features?: string[]; pages?: ("home" | "product" | "pricing")[]; kind?: Claim["kind"] };

const DAY = "2026-12-06T10:00:00.000Z";
const slug = (name: string) => name.toLowerCase().replace(/\s+/g, "-");

/** A full report that holds only what the map reads. */
function reportOf(competitors: Invented[], over: Partial<Report> = {}): Report {
  const claims: Claim[] = [];
  const claim = (competitor: string, text: string, kind: Claim["kind"] = "fact") => {
    const made: Claim = { id: `c${claims.length + 1}`, text, competitor, sourceUrl: `https://${slug(competitor)}.example.com/`, quote: text, capturedAt: DAY, kind };
    claims.push(made);
    return made;
  };
  const positioning = competitors.map((c) => ({ competitor: c.name, audience: c.audience ? claim(c.name, c.audience, c.kind) : null, promise: null, changes: [], notFound: [] }));
  const pricing = competitors.map((c) => ({ competitor: c.name, plans: (c.plans ?? []).map((text) => ({ name: "Plan", claimId: claim(c.name, text).id })), freeTier: "unknown" as const, freeTierClaimId: null, trial: "unknown" as const, trialClaimId: null, priceMoves: [], notFound: [] }));
  const names = [...new Set(competitors.flatMap((c) => c.features ?? []))];
  const offer = names.map((name) => ({ name, claimIdByCompetitor: Object.fromEntries(competitors.filter((c) => c.features?.includes(name)).map((c) => [c.name, claim(c.name, `It has ${name}.`, c.kind).id])), onlyOne: null }));
  return {
    mode: "full",
    idea: "An invented idea",
    countries: ["US"],
    createdAt: DAY,
    competitors: competitors.map((c) => ({ name: c.name, domain: `${slug(c.name)}.example.com`, reason: "invented" })),
    claims,
    counted: [],
    market: { players: [], summary: [] },
    positioning,
    pricing,
    offer,
    offerRead: true,
    selling: [],
    voice: [],
    lessons: [],
    sources: {
      used: competitors.flatMap((c) => (c.pages ?? ["home", "pricing"]).map((kind) => ({ url: `https://${slug(c.name)}.example.com/${kind}`, what: `${c.name}: ${kind} page`, capturedAt: DAY, readFromArchive: false }))),
      couldNotRead: [],
      claimsDropped: 0,
      lessonsDropped: [],
      tokens: {},
    },
    ...over,
  };
}

const pointsOf = (report: Report) => positioningOf(report).groups.flatMap((g) => g.points);
const point = (report: Report, name: string) => pointsOf(report).find((p) => p.name === name)!;

describe("the positioning chart", () => {
  const report = reportOf([
    { name: "Alpha", audience: "Built for small businesses.", plans: ["Alpha costs $10 per month."] },
    { name: "Beta", audience: "Built for enterprises.", plans: ["Beta costs $1,200 a year."] },
    { name: "Gamma", audience: "Built for teams.", plans: ["Gamma costs $12,000 a year."] },
    { name: "Delta", audience: "Built for startups." },
    { name: "Epsilon" },
    { name: "Zeta", audience: "Built for small and large companies.", plans: ["The Zeta plan is priced at $99."] },
    { name: "Eta", audience: "Built for freelancers.", plans: ["Eta costs £5 a month."] },
  ]);

  it("has every competitor on it once", () => {
    expect(pointsOf(report).map((p) => p.name).sort()).toEqual(report.competitors.map((c) => c.name).sort());
  });

  it("places a yearly price on a log scale, a monthly one multiplied by 12, the lowest at 0 and the highest at 100", () => {
    const chart = positioningOf(report);
    expect([chart.currency, chart.low, chart.high]).toEqual(["$", 120, 12_000]);
    expect(point(report, "Alpha").price).toMatchObject({ kind: "placed", amount: 120, left: 0 });
    expect(point(report, "Gamma").price).toMatchObject({ kind: "placed", amount: 12_000, left: 100 });
    // 1,200 is ten times 120 and a tenth of 12,000: halfway on a log scale.
    const beta = point(report, "Beta").price;
    expect(beta.kind === "placed" ? beta.left : null).toBeCloseTo(50);
  });

  it("shows a price that was not found as not found: no amount, no place on the scale", () => {
    expect(point(report, "Delta").price).toEqual({ kind: "unknown" });
    expect(point(report, "Epsilon").price).toEqual({ kind: "unknown" });
  });

  it("keeps off the scale a price with no period and a price in another currency, each with its own amount", () => {
    expect(point(report, "Zeta").price).toMatchObject({ kind: "no_period", amount: 99, currency: "$" });
    expect(point(report, "Zeta").price).not.toHaveProperty("left");
    expect(point(report, "Eta").price).toMatchObject({ kind: "other_currency", amount: 60, currency: "£" });
    expect(point(report, "Eta").price).not.toHaveProperty("left");
  });

  it("takes the currency of the report's country for the scale, and another only when no price is in that one", () => {
    const rows: Invented[] = [{ name: "Alpha", plans: ["Alpha costs £5 a month."] }, { name: "Beta", plans: ["Beta costs $5 a month."] }, { name: "Gamma", plans: ["Gamma costs $9 a month."] }];
    expect(positioningOf(reportOf(rows, { countries: ["GB"] })).currency).toBe("£");
    expect(positioningOf(reportOf(rows, { countries: ["IN"] })).currency).toBe("$");
  });

  it("puts one price in the middle of the scale, and has no scale when no price can stand on one", () => {
    expect(point(reportOf([{ name: "Alpha", plans: ["Alpha costs $5 a month."] }]), "Alpha").price).toMatchObject({ kind: "placed", left: 50 });
    const none = positioningOf(reportOf([{ name: "Alpha" }, { name: "Beta", plans: ["The plan is priced at $5."] }]));
    expect([none.currency, none.low, none.high]).toEqual([null, null, null]);
  });

  it("groups by the size words about who it is for, and keeps the unknown apart", () => {
    const groups = Object.fromEntries(positioningOf(report).groups.map((g) => [g.group, g.points.map((p) => p.name)]));
    // Alpha first, as it has a price on the scale; then the others in the report's own order.
    expect(groups).toEqual({ small: ["Alpha", "Delta", "Eta"], middle: ["Gamma", "Zeta"], large: ["Beta"], unknown: ["Epsilon"] });
  });

  it("shows the three sizes even when one is empty, and the unknown group only when it holds someone", () => {
    const chart = positioningOf(reportOf([{ name: "Alpha", audience: "Built for small businesses." }]));
    expect(chart.groups.map((g) => [g.group, g.points.length])).toEqual([["small", 1], ["middle", 0], ["large", 0]]);
  });

  it("is part of a full report only", () => {
    expect(hasMap(report)).toBe(true);
    expect(hasMap({ mode: "brief" })).toBe(false);
    expect(placeOf("?view=map", false, true).view).toBe("map");
    expect(placeOf("?view=map", false, false).view).toBe("brief");
  });
});

describe("the feature grid", () => {
  const report = reportOf([
    { name: "Alpha", features: ["call recording", "crm integration"] },
    { name: "Alpha Pro", features: ["call recording"], pages: ["home", "product"] },
    { name: "Beta" },
    { name: "Gamma", pages: [] },
  ]);
  const grid = gridOf(report);
  const states = (row: string) => Object.fromEntries(grid.rows.find((r) => r.name === row)!.cells.map((c) => [c.competitor, c.state]));

  it("has one cell for every feature and competitor", () => {
    expect(grid.rows.map((r) => r.name)).toEqual(["call recording", "crm integration"]);
    for (const row of grid.rows) expect(row.cells.map((c) => c.competitor)).toEqual(["Alpha", "Alpha Pro", "Beta", "Gamma"]);
  });

  it("says found only with a claim of that competitor, and says nothing either way where there was no list to compare", () => {
    expect(states("call recording")).toEqual({ Alpha: "found", "Alpha Pro": "found", Beta: "no_list", Gamma: "not_read" });
    expect(states("crm integration")).toEqual({ Alpha: "found", "Alpha Pro": "not_found", Beta: "no_list", Gamma: "not_read" });
    for (const cell of grid.rows.flatMap((r) => r.cells)) {
      expect(cell.claim !== null).toBe(cell.state === "found");
      if (cell.claim) expect(cell.claim.competitor).toBe(cell.competitor);
    }
  });

  it("does not show a cell as found when its claim is not in the report", () => {
    const broken = { ...report, offer: [{ name: "call recording", claimIdByCompetitor: { Alpha: "c999", "Alpha Pro": report.offer[0].claimIdByCompetitor["Alpha Pro"] }, onlyOne: null }] };
    expect(gridOf(broken).rows[0].cells.map((c) => c.state)).toEqual(["no_list", "found", "no_list", "not_read"]);
  });

  it("lists the pages features are looked for on: the home page only where there is no product page, and no copy, careers page or reviews", () => {
    const extra = ["Alpha: home page, an earlier copy", "Alpha: careers page", "Alpha: Hacker News comments"].map((what, i) => ({ url: `https://alpha.example.com/x${i}`, what, capturedAt: DAY, readFromArchive: false }));
    const columns = gridOf({ ...report, sources: { ...report.sources, used: [...report.sources.used, ...extra], couldNotRead: [{ what: "Pages of Alpha", reason: "Alpha: pricing page: not found." }] } }).columns;
    expect(columns.map((c) => c.pages.map((p) => p.kind))).toEqual([["home", "pricing"], ["product"], ["home", "pricing"], []]);
    expect(columns[0].problems).toEqual(["Alpha: pricing page: not found."]);
    expect(columns[1].problems).toEqual([]);
  });
});

/** Every link of the drawn map that stays in the report: to a claim's proof, or to the pages read. */
const linksOf = (html: string) => [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);

describe.each(SAMPLES.map((s) => s.id))("the market map of the sample %s", (id) => {
  const opened = parseReportFile(readFileSync(`public/samples/${id}.json`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  const report = opened.report;
  const html = renderToStaticMarkup(createElement(MarketMap, { report }));
  const proofs = proofsOf(report);
  const domains = new Set(report.competitors.map((c) => pagesAnchor(c.domain)));

  it("is drawn, with every competitor on the chart and every feature in the grid", () => {
    expect(hasMap(report)).toBe(true);
    expect(html.match(/data-point="/g)).toHaveLength(report.competitors.length);
    expect(html.match(/data-cell="/g)).toHaveLength(report.competitors.length * report.offer.length);
  });

  it("leads every point and cell to a quote of the report, or to the pages read where nothing was found", () => {
    const links = linksOf(html);
    for (const link of links) {
      if (link.startsWith("claim-")) expect(proofs.has(link.slice("claim-".length)), link).toBe(true);
      else expect(domains.has(link), link).toBe(true);
    }
    for (const domain of domains) expect(html).toContain(`id="${domain}"`);
    for (const cell of html.split('data-cell="').slice(1)) {
      const found = cell.startsWith("found");
      expect(linksOf(cell.split("</td>")[0])[0].startsWith(found ? "claim-" : "map-pages-")).toBe(true);
    }
    for (const row of html.split('data-point="').slice(1)) expect(linksOf(row.split("</li>")[0]).length).toBeGreaterThanOrEqual(2);
  });

  it("gives a place on the scale to a price with a claim only, and says so where none was found", () => {
    for (const p of pointsOf(report)) {
      if (p.price.kind !== "unknown") expect(proofs.has(p.price.claimId), p.name).toBe(true);
    }
    // RR-84: a company whose page prints a price with no plan named says that price, not "not found".
    const unknown = pointsOf(report).filter((p) => p.price.kind === "unknown" && !printedPrices(report).some((q) => q.name === p.name)).length;
    expect(html.split(MAP_VIEW.priceUnknown)).toHaveLength(unknown + 1);
    expect(html).toContain(BRIEF_VIEW.ladderNote);
  });
});
