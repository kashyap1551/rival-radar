import { profilesOf, type Level, type Profile } from "../brief/profile";
import { SOURCE_WHAT } from "../report/sourceKinds";
import type { PageKind } from "../facts/types";
import type { Claim, Report } from "../report/types";

// The market map of a full report (RR-41): where each competitor's entry price stands against who it says it is for, and which features its pages list. Drawn by code from claims
// the report already holds. No AI, no network. Pure. The rules:
//  1. Every competitor is on the chart once, and every feature has one cell for every competitor.
//  2. A price stands on the scale only when a claim gives it for a month or a year, in the scale's currency. Nothing is converted, and a price that was not found is never guessed.
//  3. Every point and cell leads to a claim's quote, or, where nothing was found, to the list of pages that were read.

/** The map is part of a full report only. */
export const hasMap = (report: Pick<Report, "mode">) => report.mode === "full";

/** Where "not found" leads: the competitor's entry in the list of pages read. */
export const pagesAnchor = (domain: string) => `map-pages-${domain}`;

export const GROUPS = ["small", "middle", "large", "unknown"] as const;
/** "middle": the words name both sizes, or none. "unknown": no claim says who it is for. */
export type Group = Level | "unknown";

type Shown = { amount: number; currency: string; perSeat: boolean; claimId: string; reading: boolean };
/** `left`: the place on a log scale, from 0 (the lowest price) to 100 (the highest). The three other kinds are not on the scale. */
export type Price = (Shown & { kind: "placed"; left: number }) | (Shown & { kind: "no_period" | "other_currency" }) | { kind: "unknown" };

export type Point = { name: string; domain: string; audience: Claim | null; price: Price };

export type Positioning = {
  /** The currency of the scale; null when no price can stand on one. */
  currency: string | null;
  low: number | null;
  high: number | null;
  /** The three sizes always, so that an empty one is seen; "unknown" only when it holds someone. */
  groups: { group: Group; points: Point[] }[];
};

export const OWN_CURRENCY: Record<string, string> = { US: "$", IN: "₹", GB: "£" };

/** The report's country's currency when a price is in it; else the one most prices are in, the first of them on a tie. */
function scaleCurrency(report: Report, rows: readonly Profile[]): string | null {
  const all = rows.flatMap((r) => (r.entry && r.entry.perYear !== null ? [r.entry.currency] : []));
  const own = OWN_CURRENCY[report.countries[0]];
  if (all.includes(own)) return own;
  const count = (currency: string) => all.filter((c) => c === currency).length;
  return [...all].sort((a, b) => count(b) - count(a))[0] ?? null;
}

export function positioningOf(report: Report): Positioning {
  const rows = profilesOf(report);
  const currency = scaleCurrency(report, rows);
  const onScale = rows.flatMap((r) => (r.entry && r.entry.perYear !== null && r.entry.currency === currency ? [r.entry.perYear] : []));
  const low = onScale.length > 0 ? Math.min(...onScale) : null;
  const high = onScale.length > 0 ? Math.max(...onScale) : null;
  const place = (value: number) => (low === null || high === null || low === high ? 50 : (100 * (Math.log(value) - Math.log(low))) / (Math.log(high) - Math.log(low)));

  const priceOf = ({ entry }: Profile): Price => {
    if (!entry) return { kind: "unknown" };
    const shown = { currency: entry.currency, perSeat: entry.perSeat, claimId: entry.claimId, reading: entry.reading };
    if (entry.perYear === null) return { ...shown, kind: "no_period", amount: entry.value };
    if (entry.currency !== currency) return { ...shown, kind: "other_currency", amount: entry.perYear };
    return { ...shown, kind: "placed", amount: entry.perYear, left: place(entry.perYear) };
  };

  const points = rows.map((r) => ({ group: (r.audience ? r.level : "unknown") as Group, point: { name: r.name, domain: r.domain, audience: r.audience, price: priceOf(r) } }));
  // In a group: the priced ones from the lowest, then the others in the report's own order.
  const rank = (point: Point) => (point.price.kind === "placed" ? point.price.amount : Number.POSITIVE_INFINITY);
  const groups = GROUPS.map((group) => ({ group, points: points.filter((p) => p.group === group).map((p) => p.point).sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b))) }));
  return { currency, low, high, groups: groups.filter((g) => g.group !== "unknown" || g.points.length > 0) };
}

/**
 * A cell of the feature grid. "not_found": its pages had features and this one is not among them. "no_list": its pages were read and no feature of theirs could be kept, so its column
 * says nothing either way. "not_read": none of the pages that features are read from was read.
 */
export type CellState = "found" | "not_found" | "no_list" | "not_read";
export type Cell = { competitor: string; domain: string; state: CellState; claim: Claim | null };

export type PageRead = { kind: PageKind; url: string; capturedAt: string; fromArchive: boolean };
export type Column = { name: string; domain: string; state: "listed" | "no_list" | "not_read"; pages: PageRead[]; problems: string[] };
export type FeatureGrid = { columns: Column[]; rows: { name: string; cells: Cell[] }[] };

/** The pages features are looked for on (src/lib/offer/find.ts, `offerPages`): the product and pricing pages, and the home page when no product page was read. */
function pagesRead(report: Report, name: string): PageRead[] {
  const read = (["home", "product", "pricing"] as const).flatMap((kind) =>
    report.sources.used.filter((s) => s.what === `${name}: ${SOURCE_WHAT.page(kind)}`).map((s): PageRead => ({ kind, url: s.url, capturedAt: s.capturedAt, fromArchive: s.readFromArchive })),
  );
  return read.some((p) => p.kind === "product") ? read.filter((p) => p.kind !== "home") : read;
}

export function gridOf(report: Report): FeatureGrid {
  const claims = new Map(report.claims.map((c) => [c.id, c]));
  const claimOf = (ids: Record<string, string>, name: string) => (Object.hasOwn(ids, name) ? (claims.get(ids[name]) ?? null) : null);

  const columns = report.competitors.map(({ name, domain }): Column => {
    const pages = pagesRead(report, name);
    const listed = report.offer.some((f) => claimOf(f.claimIdByCompetitor, name));
    const problems = report.sources.couldNotRead.filter((c) => c.what === `Pages of ${name}` || c.what === `Offer of ${name}`).map((c) => c.reason);
    return { name, domain, state: listed ? "listed" : pages.length > 0 ? "no_list" : "not_read", pages, problems };
  });

  const rows = report.offer.map((feature) => ({
    name: feature.name,
    cells: columns.map((column): Cell => {
      const claim = claimOf(feature.claimIdByCompetitor, column.name);
      const state: CellState = claim ? "found" : column.state === "listed" ? "not_found" : column.state;
      return { competitor: column.name, domain: column.domain, state, claim };
    }),
  }));
  return { columns, rows };
}
