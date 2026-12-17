import { cutAtWord } from "../day0/text";
import { amountsIn } from "../history/judge";
import type { Change, Report, Topic } from "../report/types";
import type { EntryPrice } from "./money";
import { sourceCountsOf } from "../report/sourceKinds";
import { changeRank, profilesOf } from "./profile";

export { changeRank, onlyReordered } from "./profile";

// What the top of a report shows on the screen (RR-16, part B.3; RR-18, part C): a few numbers, the prices that moved, what changed and a summary of the battlecards. Every one is
// counted or copied by code from what the report already holds. Nothing is read or asked again. Pure.

export type StatId = "price_changes" | "competitors" | "sources" | "reviews";

export type Stat = {
  id: StatId;
  figure: number;
  /** For the price changes: whose prices changed. */
  names?: string[];
  /** For the sources: how many things could not be read, said beside them. */
  notRead?: number;
  /** For the sources: what the figure is made of (RR-31): pages and copies, lists of reviews and comments, and anything else, which add up to the figure. */
  made?: { pages: number; lists: number; other: number };
};

const priceMoves = (report: Report) => report.pricing.flatMap((row) => row.priceMoves.filter((c) => c.field === "price"));

/**
 * At most three numbers, the first one filled (black with amber, RR-19): the price changes found, or else the competitors compared; then what was read (pages, copies and reviews), with what
 * could not be read beside it, and the App Store reviews. A count of nothing is left out: a report cannot show that nothing changed.
 */
export function statsOf(report: Report): Stat[] {
  const moved = priceMoves(report);
  const notRead = report.sources.couldNotRead.length;
  const made = sourceCountsOf(report.sources.used);
  const stats: Stat[] = [
    moved.length > 0 ? { id: "price_changes", figure: moved.length, names: [...new Set(moved.map((c) => c.competitor))] } : { id: "competitors", figure: report.competitors.length },
    { id: "sources", figure: report.sources.used.length, made: { pages: made.pages, lists: made.lists, other: made.other }, ...(notRead > 0 ? { notRead } : {}) },
    { id: "reviews", figure: report.voice.flatMap((row) => row.counts).reduce((sum, c) => sum + (c.source === "appstore" ? c.read : 0), 0) },
  ];
  return stats.filter((s) => s.figure > 0 || s.notRead);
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

/** Every kept change of positioning and price, ranked by kind and then the newest first (the order of the brief's "What changed"). */
export function changesOf(report: Report): Shown[] {
  const all = [...report.positioning.flatMap((p) => p.changes), ...report.pricing.flatMap((p) => p.priceMoves)];
  return all
    .sort(
      (a, b) =>
        changeRank(a) - changeRank(b) || b.capturedAt.localeCompare(a.capturedAt) || b.before.capturedAt.localeCompare(a.before.capturedAt) || a.id.localeCompare(b.id),
    )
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

/** The most characters of a page's own words in a row of the battlecard summary; the claim it links to holds them whole. */
export const SUMMARY_WORDS_CHARS = 180;

export type SummaryRow = {
  name: string;
  entry: EntryPrice | null;
  /** The words of its own page that its promise rests on: the quote that the verifier found, never the AI's sentence. */
  promise: { claimId: string; words: string; reading: boolean } | null;
  /** The tone of its tagged App Store reviews, as counted. */
  tone: { positive: number; mixed: number; negative: number; tagged: number } | null;
  /** The topic (or topics, when equal) that the most of its 1 and 2 star App Store reviews were tagged with. "other" is no topic. */
  lowStar: { topics: Topic[]; count: number } | null;
  /** The pages, copies and review lists the report says it read about it. */
  sources: number;
};

const clip = (words: string) => {
  const one = words.replace(/\s+/g, " ").trim();
  return one.length <= SUMMARY_WORDS_CHARS ? one : `${cutAtWord(one, SUMMARY_WORDS_CHARS - 1).replace(/[,;:.]$/, "")}…`;
};

/**
 * The battlecards in one table (RR-18, part C3), a row for each competitor. There is no column for what reviewers like: the report counts a tone for the reviews and a topic for the
 * reviews, but not the topics of the happy ones.
 */
export function summaryOf(report: Report): SummaryRow[] {
  return profilesOf(report).map(({ name, entry, promise }) => {
    const app = report.voice.find((v) => v.competitor === name)?.counts.find((c) => c.source === "appstore");
    const topics = (app?.topics ?? []).filter((t) => t.topic !== "other" && (t.lowStar ?? 0) > 0);
    const most = Math.max(0, ...topics.map((t) => t.lowStar ?? 0));
    return {
      name,
      entry,
      promise: promise ? { claimId: promise.id, words: clip(promise.quote), reading: promise.kind === "reading" } : null,
      tone: app && app.tagged > 0 ? { ...app.sentiments, tagged: app.tagged } : null,
      lowStar: most > 0 ? { topics: topics.filter((t) => t.lowStar === most).map((t) => t.topic), count: most } : null,
      sources: report.sources.used.filter((s) => s.what.startsWith(`${name}: `)).length,
    };
  });
}
