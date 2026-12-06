import { containsQuote } from "../evidence/verify";
import { dateInWords } from "../facts/words";
import type { FactClaim, FactsOutcome } from "../facts/types";
import type { ChangeKind, HistoryChange, HistoryOutcome } from "../history/types";
import { featureKey } from "../offer/key";
import type { OfferOutcome } from "../offer/types";
import { rolesCountText } from "../selling/count";
import type { CareersPage, OpenRole, SellingOutcome } from "../selling/types";
import type { Change, ChangeField, Claim, FactField, VoiceCounts } from "./types";

// What the lessons and the report are built from (RR-05, part C): every kept claim with an id (c001, c002, ...), and every number that code counted with an id of its own
// (n001, n002, ...). Pure: the same inputs give the same ids, so the step that writes the lessons and the step that puts the report together agree without saving them.

export type CompetitorInput = {
  name: string;
  domain: string;
  /** The pages as they were read. Given: each fact's quote is found in its page once more here, and a fact whose quote is not found is set aside. */
  pages?: readonly { url: string; text: string }[];
  facts?: FactsOutcome;
  history?: HistoryOutcome;
  voice?: readonly VoiceCounts[];
  /** The features its pages list (RR-06, part C1). Each is found again in the saved page, like a fact. */
  offer?: OfferOutcome;
  /** Its careers page and open roles (RR-06, part C2). Each role's quote is found again in the saved careers page. */
  selling?: SellingOutcome;
};

export type CountEntry = { id: string; competitor: string | null; text: string };

export type FactEntry = { claim: Claim; field: FactField; plan?: string; domain: string };
export type ChangeEntry = { claim: Change; kind: ChangeKind; plan?: string; domain: string };

export type SetAside = { competitor: string; text: string; reason: string };

/** A feature a competitor's pages list, as a claim of the report. `key` is the name written one way, so that the same feature on two sites is one row of the grid. */
export type FeatureEntry = { claim: Claim; name: string; key: string; domain: string };
/** The roles of one competitor that were found again in the saved careers page, and the id of the counted number that holds their count. */
export type RolesEntry = { competitor: string; domain: string; countId: string; roles: OpenRole[]; page: CareersPage };

export type BuiltEvidence = {
  facts: FactEntry[];
  changes: ChangeEntry[];
  /** The features, in the same id order as the facts and changes of their competitor (after them). */
  features: FeatureEntry[];
  roles: RolesEntry[];
  counts: CountEntry[];
  /** Facts whose quote the check did not find again in the saved page. */
  setAside: SetAside[];
};

/** What the lessons are shown, and what a rule is checked against: an id, the competitor it is about (or none), the statement, and the words it rests on. */
export type EvidenceItem = { id: string; competitor: string | null; text: string; support: string; kind: "fact" | "reading" | "count" };

const FIELD_OF_CHANGE: Record<ChangeKind, ChangeField> = { price: "price", plan: "plans", free_tier: "free_tier", trial: "trial", promise: "headline", audience: "audience" };

const pad = (n: number, letter: string) => `${letter}${String(n).padStart(3, "0")}`;

const SOURCE_WORDS = { appstore: "App Store reviews", hn: "Hacker News comments" } as const;

/** A count built on fewer texts than this carries a note, and the lessons are told never to draw a conclusion about a market from it (RR-06, part B4). Wording approved by the reviewer, 2026-12-07. */
export const SMALL_SAMPLE = 10;
export const onlyTexts = (n: number) => (n < SMALL_SAMPLE ? ` (only ${n} ${n === 1 ? "text" : "texts"})` : "");

/** "Mixed and positive": the topic is already a lower-case phrase. */
const topicsLine = (counts: VoiceCounts) =>
  [...counts.topics]
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map((t) => `${t.count} about ${t.topic}`)
    .join(", ");

export function buildEvidence(competitors: readonly CompetitorInput[]): BuiltEvidence {
  const out: BuiltEvidence = { facts: [], changes: [], features: [], roles: [], counts: [], setAside: [] };
  let claimNumber = 0;
  let countNumber = 0;
  const nextClaim = () => pad(++claimNumber, "c");
  const addCount = (competitor: string | null, text: string) => out.counts.push({ id: pad(++countNumber, "n"), competitor, text });

  const withPagesRead: string[] = [];
  const withFreePlan: string[] = [];
  const withTrial: string[] = [];

  for (const c of competitors) {
    // 1. The facts, each checked once more against the page it was copied from.
    const kept: FactClaim[] = [];
    for (const claim of c.facts?.claims ?? []) {
      const page = c.pages?.find((p) => p.url === claim.sourceUrl);
      if (c.pages && (!page || !containsQuote(page.text, claim.quote))) out.setAside.push({ competitor: c.name, text: claim.text, reason: "its quote was not found again in the saved page" });
      else kept.push(claim);
    }
    if (kept.length > 0) withPagesRead.push(c.name);
    if (kept.some((claim) => claim.field === "free_tier")) withFreePlan.push(c.name);
    if (kept.some((claim) => claim.field === "trial")) withTrial.push(c.name);
    for (const claim of kept) {
      out.facts.push({
        claim: { id: nextClaim(), text: claim.text, competitor: c.name, sourceUrl: claim.sourceUrl, quote: claim.quote, capturedAt: claim.capturedAt, kind: claim.kind },
        field: claim.field,
        plan: claim.plan,
        domain: c.domain,
      });
    }

    // 2. What changed, each with the older quote and the newer one.
    for (const change of c.history?.changes ?? []) {
      const claim: Change = {
        id: nextClaim(),
        text: `${change.text} Seen on ${dateInWords(change.before.capturedAt)}, then on ${dateInWords(change.after.capturedAt)}.`,
        competitor: c.name,
        sourceUrl: change.after.sourceUrl,
        quote: change.after.quote,
        capturedAt: change.after.capturedAt,
        kind: "fact",
        field: FIELD_OF_CHANGE[change.kind],
        before: { sourceUrl: change.before.sourceUrl, quote: change.before.quote, capturedAt: change.before.capturedAt },
      };
      out.changes.push({ claim, kind: change.kind, plan: change.plan, domain: c.domain });
      if (change.kind === "price") addCount(c.name, priceMoveText(c.name, change));
    }

    // 2b. The features its pages list, each checked once more against the page it was copied from.
    for (const feature of c.offer?.claims ?? []) {
      const page = c.pages?.find((p) => p.url === feature.sourceUrl);
      if (c.pages && (!page || !containsQuote(page.text, feature.quote))) {
        out.setAside.push({ competitor: c.name, text: feature.text, reason: "its quote was not found again in the saved page" });
        continue;
      }
      out.features.push({
        claim: { id: nextClaim(), text: `Lists ${feature.name}: ${feature.text}`, competitor: c.name, sourceUrl: feature.sourceUrl, quote: feature.quote, capturedAt: feature.capturedAt, kind: feature.kind },
        name: feature.name,
        key: featureKey(feature.name),
        domain: c.domain,
      });
    }

    // 2c. Its open roles, counted by code. Each role's line is found again in the saved careers page; one that is not found is set aside, and not counted.
    const careers = c.selling?.page;
    if (c.selling && careers) {
      const roles: OpenRole[] = [];
      for (const role of c.selling.roles) {
        if (containsQuote(careers.text, role.quote)) roles.push(role);
        else out.setAside.push({ competitor: c.name, text: role.title, reason: "its line was not found again in the saved careers page" });
      }
      if (roles.length > 0) {
        addCount(c.name, rolesCountText(c.name, { roles, page: careers }));
        out.roles.push({ competitor: c.name, domain: c.domain, countId: pad(countNumber, "n"), roles, page: careers });
      }
    }

    // 3. What customers say, counted by code.
    for (const counts of c.voice ?? []) {
      if (counts.tagged === 0) continue;
      const what = SOURCE_WORDS[counts.source];
      const newest = counts.notTagged ? ` (the newest ${counts.read - counts.notTagged} of ${counts.read} read)` : "";
      const tone = `${counts.sentiments.negative} negative, ${counts.sentiments.mixed} mixed and ${counts.sentiments.positive} positive`;
      addCount(c.name, `${c.name}: ${counts.tagged} ${what} about the product were tagged${newest}${onlyTexts(counts.tagged)}. By topic: ${topicsLine(counts)}. By tone: ${tone}.`);
      const stars = counts.topics.filter((t) => t.lowStar !== null && t.lowStar > 0).sort((a, b) => (b.lowStar ?? 0) - (a.lowStar ?? 0))[0];
      if (stars) addCount(c.name, `${c.name}: ${stars.lowStar} of the ${stars.count} ${what} about ${stars.topic} gave 1 or 2 stars${onlyTexts(stars.count)}.`);
    }
  }

  // 3b. Which features the pages list, counted across competitors. A feature the pages of one site do not list is "not listed", never "not offered".
  const gridCounts = featureCounts(out.features, competitors.filter((c) => (c.offer?.claims.length ?? 0) > 0).map((c) => c.name));
  for (const text of gridCounts) addCount(null, text);

  // 4. The tally of free plans and trials. A page cannot prove that something is missing, so these say "show", not "have no".
  if (withPagesRead.length > 0) {
    const names = (list: string[]) => (list.length > 0 ? `: ${list.join(", ")}` : "");
    addCount(null, `${withFreePlan.length} of ${withPagesRead.length} competitors show a free plan on the pages read${names(withFreePlan)}.`);
    addCount(null, `${withTrial.length} of ${withPagesRead.length} competitors show a free trial on the pages read${names(withTrial)}.`);
  }
  return out;
}

const FEATURE_SHARED_MAX = 3;
const FEATURE_ONLY_MAX = 6;

/**
 * Counted numbers about the features across competitors, written as sentences (at most 2): the features listed on the most competitors' pages, and the features that only one
 * competitor's pages list. Nothing is said when fewer than 2 competitors had features to compare. Pure.
 */
export function featureCounts(features: readonly FeatureEntry[], withFeatures: readonly string[]): string[] {
  if (withFeatures.length < 2) return [];
  const byKey = new Map<string, { name: string; names: Set<string> }>();
  for (const f of features) {
    const known = byKey.get(f.key) ?? { name: f.name, names: new Set<string>() };
    known.names.add(f.claim.competitor);
    byKey.set(f.key, known);
  }
  const rows = [...byKey.values()].map((r) => ({ name: r.name, who: [...r.names].sort((a, b) => a.localeCompare(b)) }));
  const shared = rows
    .filter((r) => r.who.length >= 2)
    .sort((a, b) => b.who.length - a.who.length || a.name.localeCompare(b.name))
    .slice(0, FEATURE_SHARED_MAX);
  const only = rows.filter((r) => r.who.length === 1).sort((a, b) => a.who[0].localeCompare(b.who[0]) || a.name.localeCompare(b.name));
  const out: string[] = [];
  if (shared.length > 0) out.push(`Features listed on the most competitors' pages, among ${withFeatures.length} competitors with features found: ${shared.map((r) => `${r.name} (${r.who.length}: ${r.who.join(", ")})`).join("; ")}.`);
  if (only.length > 0) out.push(`${only.length} ${only.length === 1 ? "feature is" : "features are"} listed on the pages of one competitor only, among ${withFeatures.length} competitors with features found${only.length > FEATURE_ONLY_MAX ? `. The first ${FEATURE_ONLY_MAX}` : ""}: ${only.slice(0, FEATURE_ONLY_MAX).map((r) => `${r.name} (${r.who[0]})`).join("; ")}.`);
  return out;
}

function priceMoveText(name: string, change: HistoryChange): string {
  return `${name} moved a price: ${change.text} It was seen on ${dateInWords(change.before.capturedAt)} and again on ${dateInWords(change.after.capturedAt)}.`;
}

/** Every claim and counted number as one list: the claims in id order, then the counted numbers. */
export function evidenceItems(built: BuiltEvidence): EvidenceItem[] {
  const claims = [
    ...built.facts.map((f): EvidenceItem => ({ id: f.claim.id, competitor: f.claim.competitor, text: f.claim.text, support: f.claim.quote, kind: f.claim.kind })),
    ...built.changes.map((c): EvidenceItem => ({ id: c.claim.id, competitor: c.claim.competitor, text: c.claim.text, support: `${c.claim.before.quote} ${c.claim.quote}`, kind: c.claim.kind })),
    ...built.features.map((f): EvidenceItem => ({ id: f.claim.id, competitor: f.claim.competitor, text: f.claim.text, support: f.claim.quote, kind: f.claim.kind })),
  ].sort((a, b) => a.id.localeCompare(b.id));
  return [...claims, ...built.counts.map((n): EvidenceItem => ({ id: n.id, competitor: n.competitor, text: n.text, support: "", kind: "count" }))];
}

/** The claims of the report, in id order (the ids run competitor by competitor: its facts, then its changes), as plain claims: a change keeps its two quotes in positioning and pricing. */
export const claimsOf = (built: BuiltEvidence): Claim[] =>
  [...built.facts.map((f) => f.claim), ...built.changes.map((c) => c.claim), ...built.features.map((f) => f.claim)]
    .map(({ id, text, competitor, sourceUrl, quote, capturedAt, kind }): Claim => ({ id, text, competitor, sourceUrl, quote, capturedAt, kind }))
    .sort((a, b) => a.id.localeCompare(b.id));

const LINE_MAX = 260;

/**
 * The lines the AI is shown, at most `maxChars` in all: what covers the whole market first, then one line at a time from each competitor in turn, so that
 * a competitor with many facts cannot crowd the others out. Returns the lines in id order and the ids that were shown.
 */
export function evidenceLines(items: readonly EvidenceItem[], maxChars: number): { lines: string[]; shown: Set<string> } {
  const line = (item: EvidenceItem) => {
    const text = item.text.length > LINE_MAX ? `${item.text.slice(0, LINE_MAX).replace(/\s+\S*$/, "")}...` : item.text;
    return `${item.id}${item.competitor ? ` [${item.competitor}]` : ""} ${text}${item.kind === "reading" ? " (a reading: the source only partly states it)" : ""}`;
  };
  const order: (string | null)[] = [null, ...new Set(items.map((i) => i.competitor).filter((c): c is string => c !== null))];
  const queues = order.map((name) => items.filter((i) => i.competitor === name));
  const chosen: EvidenceItem[] = [];
  let used = 0;
  // Everything with no competitor goes in first; then the rounds.
  for (const item of queues[0]) {
    chosen.push(item);
    used += line(item).length + 1;
  }
  for (let round = 0; ; round++) {
    let added = false;
    for (const queue of queues.slice(1)) {
      const item = queue[round];
      if (!item) continue;
      added = true;
      const size = line(item).length + 1;
      if (used + size > maxChars) continue;
      chosen.push(item);
      used += size;
    }
    if (!added) break;
  }
  const byId = new Set(chosen.map((c) => c.id));
  const sorted = items.filter((i) => byId.has(i.id));
  return { lines: sorted.map(line), shown: new Set(sorted.map((i) => i.id)) };
}
