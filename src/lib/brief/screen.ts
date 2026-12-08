import { amountsIn } from "../history/judge";
import type { Change, Report } from "../report/types";

// What the top of a report shows on the screen (RR-16, part B.3): a few numbers, the prices that moved and what changed. Every one is counted or copied by code from what the report
// already holds. Nothing is read or asked again. Pure.

export type StatId = "price_changes" | "competitors" | "sources" | "reviews" | "not_read";

export type Stat = { id: StatId; figure: number; /** For the price changes: whose prices changed. */ names?: string[] };

export const MAX_STATS = 4;

const priceMoves = (report: Report) => report.pricing.flatMap((row) => row.priceMoves.filter((c) => c.field === "price"));

/**
 * At most four numbers, the first one filled with the accent: the price changes found, or else the competitors compared; then what was read (pages, copies and reviews), the App Store
 * reviews, and what could not be read. A count of nothing is left out: a report cannot show that nothing changed.
 */
export function statsOf(report: Report): Stat[] {
  const moved = priceMoves(report);
  const stats: Stat[] = [
    moved.length > 0 ? { id: "price_changes", figure: moved.length, names: [...new Set(moved.map((c) => c.competitor))] } : { id: "competitors", figure: report.competitors.length },
    { id: "sources", figure: report.sources.used.length },
    { id: "reviews", figure: report.voice.flatMap((row) => row.counts).reduce((sum, c) => sum + (c.source === "appstore" ? c.read : 0), 0) },
    { id: "not_read", figure: report.sources.couldNotRead.length },
  ];
  return stats.filter((s) => s.figure > 0).slice(0, MAX_STATS);
}

export type Shown = {
  change: Change;
  /** What the report says was read at the newer address ("pricing page, an earlier copy"), without the competitor's name; null when the report lists no such page. */
  page: string | null;
  /** The competitor's place in the report, for the colour of its dot. */
  place: number;
};

function shown(report: Report, change: Change): Shown {
  const used = report.sources.used.find((s) => s.url === change.sourceUrl);
  const what = used ? used.what.slice(used.what.indexOf(": ") + 1).trim() : "";
  return { change, page: what ? `${what[0].toUpperCase()}${what.slice(1)}` : null, place: Math.max(0, report.competitors.findIndex((c) => c.name === change.competitor)) };
}

/** Every kept change of positioning and price, the newest first (the order of the brief's "What changed"). */
export function changesOf(report: Report): Shown[] {
  const all = [...report.positioning.flatMap((p) => p.changes), ...report.pricing.flatMap((p) => p.priceMoves)];
  return all
    .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt) || b.before.capturedAt.localeCompare(a.before.capturedAt) || a.id.localeCompare(b.id))
    .map((change) => shown(report, change));
}

const MONEY = String.raw`(?:US\$|CA\$|AU\$|C\$|A\$|\$|£|€|₹|Rs\.?)\s?\d+(?:,\d+)*(?:\.\d+)?`;
const FROM_TO = new RegExp(String.raw`\bfrom\s+(${MONEY})(?:\s[^.]*?)?\bto\s+(${MONEY})`, "i");
const digitsOf = (amount: string) => String(Number(/\d+(?:,\d+)*(?:\.\d+)?/.exec(amount)![0].replace(/,/g, "")));

/**
 * The old and the new price of a change, as its own sentence writes them ("from £1.60 to £16"), and only when each stands in the words of its side. Null otherwise: the card then
 * shows the sentence alone. A change in a report has no plan of its own and only these two points, so there is no series of prices to draw as a line.
 */
export function beforeAfter(change: Change): { from: string; to: string } | null {
  const found = FROM_TO.exec(change.text);
  if (!found) return null;
  const [, from, to] = found;
  return amountsIn(change.before.quote).includes(digitsOf(from)) && amountsIn(change.quote).includes(digitsOf(to)) ? { from, to } : null;
}

/** The changes of a price, newest first. */
export const priceChangesOf = (report: Report): Shown[] => changesOf(report).filter((s) => s.change.field === "price");
