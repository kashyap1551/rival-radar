import type { Report } from "../report/types";
import type { Openings, Suggestions } from "./ask";
import { cardLines, complaintTotals, type Sources, type TopicTotal } from "./lines";
import type { CompanySays } from "./prompts";
import type { BattlecardSet, Card, Line } from "./types";

// One report's battlecards from start to end (RR-39): code builds the lines, asks for suggestions where there is enough to ask about, and looks for openings. The asking is
// handed in: the browser asks the server, a script asks the AI itself.

export type Asker = {
  card: (input: { competitor: string; lines: Line[] }) => Promise<Suggestions>;
  openings: (input: { totals: TopicTotal[]; companies: CompanySays[] }) => Promise<Openings>;
};

/** A card with fewer lines than this is not asked about: there is nothing to rest a suggestion on, and asking costs tokens. */
export const LINES_NEEDED = 2;

export const hasEnough = (lines: readonly Line[]): boolean => lines.length >= LINES_NEEDED;

/** What each competitor says of itself, for the openings: its promise, who it is for and the features it lists. */
export const companiesSay = (cards: readonly { competitor: string; lines: Line[] }[]): CompanySays[] =>
  cards.map((card) => ({ name: card.competitor, says: card.lines.filter((l) => l.kind === "promise" || l.kind === "audience" || l.kind === "feature").map((l) => l.quote) }));

export async function makeBattlecards(report: Report, sources: Sources, asker: Asker, options: { now: () => number; onProgress?: (done: number, total: number) => void }): Promise<BattlecardSet> {
  const built = cardLines(report, sources);
  let dropped = built.dropped;
  const withLines = built.cards.filter((card) => card.lines.length > 0);
  const cards: Card[] = [];
  options.onProgress?.(0, withLines.length);
  for (const card of withLines) {
    const suggestions = hasEnough(card.lines) ? await asker.card(card) : { win: [], objections: [], dropped: 0 };
    dropped += suggestions.dropped;
    cards.push({ ...card, win: suggestions.win, objections: suggestions.objections });
    options.onProgress?.(cards.length, withLines.length);
  }

  const totals = complaintTotals(withLines);
  const set = { madeAt: new Date(options.now()).toISOString(), cards, openings: [], noOpenings: "too_few" as const, dropped };
  if (totals.length === 0) return set;
  const answer = await asker.openings({ totals, companies: companiesSay(withLines) });
  const openings = answer.found.map(({ topic, text }) => {
    const total = totals.find((t) => t.topic === topic)!;
    return { topic, text, count: total.count, by: total.by.map(({ competitor, count, lineId }) => ({ competitor, count, lineId })) };
  });
  openings.sort((a, b) => b.count - a.count);
  return { ...set, openings, noOpenings: openings.length > 0 ? null : "all_answered", dropped: dropped + answer.dropped };
}
