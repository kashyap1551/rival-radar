import { containsQuote } from "../evidence/verify";
import type { Claim, Report, Topic } from "../report/types";
import { TOPICS } from "../report/types";
import type { RunRecord } from "../run/types";
import type { Line, LineKind } from "./types";

// The part of a battlecard that code writes (RR-39). Pure. Every line is a claim the report already shows, or a counted complaint with one of the reviews it counts, and every
// quote is looked for again in the saved text of its page or review: a line whose quote is not found there is left out.

/** The saved texts, by address. Several reviews can share an address. */
export type Sources = ReadonlyMap<string, readonly string[]>;

export function savedSources(run: Pick<RunRecord, "evidence">): Sources {
  const sources = new Map<string, string[]>();
  const add = (url: string, text: string) => sources.set(url, [...(sources.get(url) ?? []), text]);
  for (const read of Object.values(run.evidence?.pages ?? {})) for (const page of read.pages) add(page.url, page.text);
  for (const read of Object.values(run.evidence?.reviews ?? {})) for (const text of read.texts) add(text.url, text.text);
  return sources;
}

export const isFound = (line: { sourceUrl: string; quote: string }, sources: Sources): boolean => (sources.get(line.sourceUrl) ?? []).some((text) => containsQuote(text, line.quote));

/** The most lines of one kind on a card. */
const MOST: Record<Exclude<LineKind, "complaint">, number> = { promise: 1, audience: 1, price: 3, free: 2, feature: 4 };

/** An example review of 1 or 2 stars, as the count writes it (src/lib/day0/voice.ts). */
const LOW_STAR_EXAMPLE = /^A [12]-star App Store review/;

export type CardLines = { competitor: string; lines: Line[] };

export function cardLines(report: Report, sources: Sources): { cards: CardLines[]; dropped: number } {
  const claims = new Map(report.claims.map((claim) => [claim.id, claim]));
  let dropped = 0;
  const cards = report.competitors.map(({ name }): CardLines => {
    const lines: Line[] = [];
    const taken: Partial<Record<LineKind, number>> = {};
    const add = (kind: Exclude<LineKind, "complaint">, claim: Claim | null | undefined) => {
      if (!claim || (taken[kind] ?? 0) >= MOST[kind] || lines.some((line) => line.id === claim.id)) return;
      const { id, text, quote, sourceUrl, capturedAt } = claim;
      if (!isFound(claim, sources)) {
        dropped++;
        return;
      }
      taken[kind] = (taken[kind] ?? 0) + 1;
      lines.push({ id, kind, text, quote, sourceUrl, capturedAt });
    };

    const positioning = report.positioning.find((p) => p.competitor === name);
    add("promise", positioning?.promise);
    add("audience", positioning?.audience);
    const pricing = report.pricing.find((p) => p.competitor === name);
    for (const plan of pricing?.plans ?? []) add("price", claims.get(plan.claimId));
    add("free", claims.get(pricing?.freeTierClaimId ?? ""));
    add("free", claims.get(pricing?.trialClaimId ?? ""));
    // What only this one lists comes first.
    for (const feature of [...report.offer].sort((a, b) => Number(b.onlyOne === name) - Number(a.onlyOne === name))) add("feature", claims.get(feature.claimIdByCompetitor[name] ?? ""));

    // Complaints: App Store reviews of 1 or 2 stars, by topic, as code counted them. "other" says nothing.
    const counts = report.voice.find((v) => v.competitor === name)?.counts.find((c) => c.source === "appstore");
    for (const topic of [...(counts?.topics ?? [])].sort((a, b) => (b.lowStar ?? 0) - (a.lowStar ?? 0))) {
      if (topic.topic === "other" || !topic.lowStar) continue;
      const example = topic.examples.find((e) => LOW_STAR_EXAMPLE.test(e.text) && isFound(e, sources));
      if (!example) {
        dropped++;
        continue;
      }
      lines.push({ id: `complaint:${topic.topic}`, kind: "complaint", text: example.text, quote: example.quote, sourceUrl: example.sourceUrl, capturedAt: example.capturedAt, topic: topic.topic, count: topic.lowStar, of: counts!.tagged });
    }
    return { competitor: name, lines };
  });
  return { cards, dropped };
}

/** A complaint is only looked at as an opening when at least this many reviews make it. */
export const COMPLAINTS_NEEDED = 3;

export type TopicTotal = { topic: Topic; count: number; by: { competitor: string; count: number; lineId: string; quote: string }[] };

/** The complaint topics with enough reviews behind them, added up across the competitors by code, most first. Only complaints that have a line with a found quote are counted. */
export function complaintTotals(cards: readonly CardLines[]): TopicTotal[] {
  return TOPICS.flatMap((topic) => {
    const by = cards.flatMap((card) =>
      card.lines.filter((line) => line.kind === "complaint" && line.topic === topic).map((line) => ({ competitor: card.competitor, count: line.count!, lineId: line.id, quote: line.quote })),
    );
    const count = by.reduce((sum, entry) => sum + entry.count, 0);
    return count >= COMPLAINTS_NEEDED ? [{ topic, count, by: by.sort((a, b) => b.count - a.count) }] : [];
  }).sort((a, b) => b.count - a.count);
}
