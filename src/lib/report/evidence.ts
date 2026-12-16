import { agree, count, noun } from "../text/count";
import { languageName, languageOf } from "../sources/language";
import { containsQuote } from "../evidence/verify";
import { cutAtWord } from "../day0/text";
import { dateInWords } from "../facts/words";
import type { FactClaim, FactsOutcome } from "../facts/types";
import type { ChangeKind, HistoryChange, HistoryOutcome } from "../history/types";
import { featureKey } from "../offer/key";
import type { OfferOutcome } from "../offer/types";
import { rolesCountText } from "../selling/count";
import type { CareersPage, OpenRole, SellingOutcome } from "../selling/types";
import type { Change, ChangeField, Claim, FactField, VoiceCounts, VoiceSource } from "./types";

/** A sentence ends in a full stop, so that "Seen on ..." can follow it. A closing quote mark is not an end: the stop goes after it. (RR-53) */
export const endSentence = (text: string): string => {
  const said = text.trim();
  return /[.!?…][”"')]*$/.test(said) ? said : `${said}.`;
};

// What the lessons and the report are built from (RR-05, part C): every kept claim with an id (c001, c002, ...), and every number that code counted with an id of its own
// (n001, n002, ...). Pure: the same inputs give the same ids, so the step that writes the lessons and the step that puts the report together agree without saving them.

export type CompetitorInput = {
  name: string;
  domain: string;
  /** The pages as they were read. Given: each fact's quote is found in its page once more here, and a fact whose quote is not found is set aside. */
  pages?: readonly { url: string; text: string; /** The language the page says it is in ("de"), or "". */ lang?: string }[];
  facts?: FactsOutcome;
  history?: HistoryOutcome;
  voice?: readonly VoiceCounts[];
  /** The features its pages list (RR-06, part C1). Each is found again in the saved page, like a fact. */
  offer?: OfferOutcome;
  /** Its careers page and open roles (RR-06, part C2). Each role's quote is found again in the saved careers page. */
  selling?: SellingOutcome;
  /** The texts it was tagged on, each with the topics and tone the AI gave (RR-07, part B2): the most recent texts of a counted topic are shown to the lessons. */
  recentTexts?: readonly TaggedText[];
};

/** A review or comment that was tagged: what it says, when, and the tags it got. */
export type TaggedText = { id: string; source: VoiceSource; date: string; rating: number | null; text: string; topics: readonly string[]; about: boolean };

export type CountEntry = { id: string; competitor: string | null; text: string; /** A recent text picked as an example, not a count. */ example?: true };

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
export type EvidenceItem = { id: string; competitor: string | null; text: string; support: string; kind: "fact" | "reading" | "count"; /** A recent text picked as an example, not a count (RR-07, part B2). */ example?: true };

const FIELD_OF_CHANGE: Record<ChangeKind, ChangeField> = { price: "price", plan: "plans", free_tier: "free_tier", trial: "trial", promise: "headline", audience: "audience" };

const pad = (n: number, letter: string) => `${letter}${String(n).padStart(3, "0")}`;

const SOURCE_WORDS = { appstore: "App Store review", hn: "Hacker News comment" } as const;

/** A count built on fewer texts than this carries a note, and the lessons are told never to draw a conclusion about a market from it (RR-06, part B4). Wording approved by the reviewer, 2026-12-07. */
export const SMALL_SAMPLE = 10;
export const onlyTexts = (n: number) => (n < SMALL_SAMPLE ? ` (only ${n} ${n === 1 ? "text" : "texts"})` : "");

/** A counted topic with at least this many texts gives the lessons its most recent texts (RR-07, part B2). */
export const EXAMPLE_TOPIC_MIN = 5;
export const EXAMPLES_PER_TOPIC = 2;
/** An example text is cut at this many characters. */
export const EXAMPLE_CHARS = 200;

const byNewest = (a: TaggedText, b: TaggedText) => {
  const [x, y] = [Date.parse(a.date), Date.parse(b.date)];
  return (Number.isNaN(y) ? 0 : y) - (Number.isNaN(x) ? 0 : x) || b.date.localeCompare(a.date) || a.id.localeCompare(b.id);
};

/**
 * For each counted topic of a competitor with at least `EXAMPLE_TOPIC_MIN` texts (the topic "other" says nothing, so it is left out), the `EXAMPLES_PER_TOPIC` most recent
 * texts that were tagged with it, each as one sentence cut at `EXAMPLE_CHARS` characters. A text is used once. Pure.
 */
export function exampleTexts(name: string, counts: readonly VoiceCounts[], texts: readonly TaggedText[]): string[] {
  const out: string[] = [];
  const used = new Set<string>();
  for (const count of counts) {
    for (const topic of count.topics) {
      if (topic.topic === "other" || topic.count < EXAMPLE_TOPIC_MIN) continue;
      const matching = texts.filter((t) => t.source === count.source && t.about && t.topics.includes(topic.topic) && !used.has(t.id)).sort(byNewest);
      for (const t of matching.slice(0, EXAMPLES_PER_TOPIC)) {
        used.add(t.id);
        const what = t.source === "appstore" ? `${t.rating === null ? "" : `${t.rating}-star `}App Store review` : "Hacker News comment";
        const said = cutAtWord(t.text.replace(/\s+/g, " ").trim(), EXAMPLE_CHARS);
        out.push(`${name}: a recent ${what} about ${topic.topic}, ${t.date.slice(0, 10)}: "${said}"`);
      }
    }
  }
  return out;
}

/** "Mixed and positive": the topic is already a lower-case phrase. */
const topicsLine = (counts: VoiceCounts) =>
  [...counts.topics]
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map((t) => `${t.count} about ${t.topic}`)
    .join(", ");

/** The counted sentence about the texts of one source that were tagged (also used to count a saved report again, src/lib/samples/commentFit.ts). */
export function voiceCountText(name: string, counts: VoiceCounts): string {
  const what = SOURCE_WORDS[counts.source];
  const newest = counts.notTagged ? ` (the newest ${counts.read - counts.notTagged} of ${counts.read} read)` : "";
  const tone = `${counts.sentiments.negative} negative, ${counts.sentiments.mixed} mixed and ${counts.sentiments.positive} positive`;
  return `${name}: ${count(counts.tagged, what)} about the product ${agree(counts.tagged, "was", "were")} tagged${newest}${onlyTexts(counts.tagged)}.${counts.topics.length > 0 ? ` By topic: ${topicsLine(counts)}.` : ""} By tone: ${tone}.`;
}

/** `{ quoteLanguage }` for a quote from a page that says it is in a language other than English, else nothing. */
export function languageOfQuote(pages: CompetitorInput["pages"], url: string): { quoteLanguage?: string } {
  const code = languageOf(pages?.find((p) => p.url === url)?.lang);
  return code && code !== "en" ? { quoteLanguage: languageName(code) } : {};
}

export function buildEvidence(competitors: readonly CompetitorInput[]): BuiltEvidence {
  const out: BuiltEvidence = { facts: [], changes: [], features: [], roles: [], counts: [], setAside: [] };
  let claimNumber = 0;
  let countNumber = 0;
  const nextClaim = () => pad(++claimNumber, "c");
  const addCount = (competitor: string | null, text: string, example = false) => out.counts.push({ id: pad(++countNumber, "n"), competitor, text, ...(example ? { example: true as const } : {}) });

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
        claim: { id: nextClaim(), text: claim.text, competitor: c.name, sourceUrl: claim.sourceUrl, quote: claim.quote, capturedAt: claim.capturedAt, kind: claim.kind, ...languageOfQuote(c.pages, claim.sourceUrl) },
        field: claim.field,
        plan: claim.plan,
        domain: c.domain,
      });
    }

    // 2. What changed, each with the older quote and the newer one.
    for (const change of c.history?.changes ?? []) {
      const claim: Change = {
        id: nextClaim(),
        text: `${endSentence(change.text)} Seen on ${dateInWords(change.before.capturedAt)}, then on ${dateInWords(change.after.capturedAt)}.`,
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
        claim: { id: nextClaim(), text: `Lists ${feature.name}: ${feature.text}`, competitor: c.name, sourceUrl: feature.sourceUrl, quote: feature.quote, capturedAt: feature.capturedAt, kind: feature.kind, ...languageOfQuote(c.pages, feature.sourceUrl) },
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
        addCount(c.name, rolesCountText(c.name, { roles, page: careers, board: c.selling.board }));
        out.roles.push({ competitor: c.name, domain: c.domain, countId: pad(countNumber, "n"), roles, page: careers });
      }
    }

    // 3. What customers say, counted by code.
    for (const counts of c.voice ?? []) {
      if (counts.tagged === 0) continue;
      const what = SOURCE_WORDS[counts.source];
      addCount(c.name, voiceCountText(c.name, counts));
      const stars = counts.topics.filter((t) => t.lowStar !== null && t.lowStar > 0).sort((a, b) => (b.lowStar ?? 0) - (a.lowStar ?? 0))[0];
      if (stars) addCount(c.name, `${c.name}: ${stars.lowStar} of the ${count(stars.count, what)} about ${stars.topic} gave 1 or 2 stars${onlyTexts(stars.count)}.`);
    }
  }

  // 3b. Which features the pages list, counted across competitors. A feature the pages of one site do not list is "not listed", never "not offered".
  const gridCounts = featureCounts(out.features, competitors.filter((c) => (c.offer?.claims.length ?? 0) > 0).map((c) => c.name));
  for (const text of gridCounts) addCount(null, text);

  // 4. The tally of free plans and trials. A page cannot prove that something is missing, so these say "show", not "have no".
  if (withPagesRead.length > 0) {
    const names = (list: string[]) => (list.length > 0 ? `: ${list.join(", ")}` : "");
    addCount(null, `${withFreePlan.length} of ${withPagesRead.length} ${noun(withPagesRead.length, "competitor")} ${agree(withFreePlan.length, "shows", "show")} a free plan on the pages read${names(withFreePlan)}.`);
    addCount(null, `${withTrial.length} of ${withPagesRead.length} ${noun(withPagesRead.length, "competitor")} ${agree(withTrial.length, "shows", "show")} a free trial on the pages read${names(withTrial)}.`);
  }

  // 5. What the complaint or the praise is (RR-07, part B2): the most recent texts of each counted topic. They come last, so that the ids of the counts above do not move.
  for (const c of competitors) for (const text of exampleTexts(c.name, c.voice ?? [], c.recentTexts ?? [])) addCount(c.name, text, true);
  return out;
}

const FEATURE_SHARED_MAX = 3;

/**
 * Counted numbers about the features across competitors, written as sentences (at most 1): the features listed on the most competitors' pages. The count of features that only one
 * competitor's pages list is not given to the lessons (RR-07, part B2): names are matched as written, so that count is inflated by the same feature named two ways. The grid keeps its
 * mark. Nothing is said when fewer than 2 competitors had features to compare. Pure.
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
  const out: string[] = [];
  if (shared.length > 0) out.push(`Features listed on the most competitors' pages, among ${withFeatures.length} competitors with features found: ${shared.map((r) => `${r.name} (${r.who.length}: ${r.who.join(", ")})`).join("; ")}.`);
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
  return [...claims, ...built.counts.map((n): EvidenceItem => ({ id: n.id, competitor: n.competitor, text: n.text, support: "", kind: "count", ...(n.example ? { example: true as const } : {}) }))];
}

/** The claims of the report, in id order (the ids run competitor by competitor: its facts, then its changes), as plain claims: a change keeps its two quotes in positioning and pricing. */
export const claimsOf = (built: BuiltEvidence): Claim[] =>
  [...built.facts.map((f) => f.claim), ...built.changes.map((c) => c.claim), ...built.features.map((f) => f.claim)]
    .map(({ id, text, competitor, sourceUrl, quote, capturedAt, kind, quoteLanguage }): Claim => ({ id, text, competitor, sourceUrl, quote, capturedAt, kind, ...(quoteLanguage ? { quoteLanguage } : {}) }))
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
