import { voiceWithoutCountedTexts } from "../report/publish";
import { createHash } from "node:crypto";
import { estimateTokens } from "../ai/groq";
import { Ledger, tokensOf, type LedgerData } from "../ai/ledger";
import { containsQuote, verifyClaims } from "../evidence/verify";
import { checkLesson } from "../generic-phrases";
import { FACT_FIELDS, type ChangeField, type Claim, type Evidence, type FactField, type VoiceCounts } from "../report/types";
import { pairsOf } from "./history";
import { cutAtWord } from "./text";
import type { CommentsRead, DomainCheck, DraftChange, DraftFact, LessonSet, MarketState, Market, Note, PairResult, Pages, Proposal, ReviewsRead, SavedPage, SetName, SavedText, Snapshots, Source, Tag } from "./types";
import { countVoice, voiceClaims } from "./voice";

// Everything the Day 0 test shows is worked out here, by code, from the saved steps: which claims the verifier keeps, what changed,
// what was counted, and whether each pass bar is met.

export const TOKEN_BAR = 150_000;
export const MINUTE_BAR = 25;
export const READ_COMPETITORS = 5;
const MAX_QUOTE = 200;

export const keys = {
  proposals: "proposals",
  domain: (d: string) => `domain:${d}`,
  pages: (d: string) => `pages:${d}`,
  facts: (d: string) => `facts:${d}`,
  history: (d: string) => `history:${d}`,
  pair: (d: string, older: SavedPage, newer: SavedPage) => `pair:${d}:${older.capturedAt}:${newer.capturedAt}`,
  reviews: (d: string) => `reviews:${d}`,
  comments: (d: string) => `comments:${d}`,
  tags: (d: string, source: Source, first: SavedText) => `tags:${d}:${source}:${first.id}`,
  blind: "blind",
  lessons: (set: SetName) => `lessons:${set}`,
};

export const stepOf = <T>(state: MarketState, key: string) => state.steps[key] as T | undefined;

export const proposalsOf = (state: MarketState) => stepOf<Proposal[]>(state, keys.proposals) ?? [];

/** The first five proposals whose domain answered. */
export const selectedOf = (state: MarketState) => proposalsOf(state).filter((p) => stepOf<DomainCheck>(state, keys.domain(p.domain))?.answers).slice(0, READ_COMPETITORS);

export type Category = "change" | "plan" | "free_tier" | "trial" | "promise" | "audience" | "sales_motion" | "voice";

export type KeptClaim = Claim & {
  category: Category;
  field?: FactField | ChangeField;
  before?: Evidence;
  value?: string;
  plan?: string;
  price?: string;
};

export type HistoryStatus = "changed" | "pages did not change" | "no meaningful change found" | "no archived copies" | "no pricing page found" | "not finished";

export type HistoryRow = { competitor: string; status: HistoryStatus; versions: string[]; changeIds: string[] };

export type VoiceRow = { competitor: string; app: { name: string; seller: string; matchedBy: string } | null; counts: VoiceCounts[] };

export type EvidenceSet = {
  claims: KeptClaim[];
  /** Claims written by the AI: how many there were, and those the verifier dropped. The pass bar is about these. */
  aiClaims: number;
  dropped: { competitor: string; text: string; reason: string }[];
  setAside: { competitor: string; text: string; reason: string }[];
  history: HistoryRow[];
  voice: VoiceRow[];
  limits: Note[];
  sources: Map<string, string>;
};

type Draft = Omit<KeptClaim, "id">;

const categoryOf = (field: FactField): Category => field;

export function evidenceOf(market: Market, state: MarketState): EvidenceSet {
  const sources = new Map<string, string>();
  const limits: Note[] = [];
  const dropped: EvidenceSet["dropped"] = [];
  const setAside: EvidenceSet["setAside"] = [];
  const history: HistoryRow[] = [];
  const voice: VoiceRow[] = [];
  const claims: KeptClaim[] = [];
  let aiClaims = 0;

  const keep = (draft: Draft) => {
    const claim: KeptClaim = { ...draft, id: `${market.id}-c${String(claims.length + 1).padStart(3, "0")}` };
    claims.push(claim);
    return claim;
  };

  for (const competitor of selectedOf(state)) {
    const { name, domain } = competitor;
    const pages = stepOf<Pages>(state, keys.pages(domain));
    const current = [pages?.home, pages?.pricing].filter((p): p is SavedPage => !!p);
    const snapshots = stepOf<Snapshots>(state, keys.history(domain));
    for (const page of [...current, ...(snapshots?.copies ?? [])]) sources.set(page.url, page.text);
    limits.push(...(pages?.notes ?? []), ...(snapshots?.notes ?? []));

    // Facts from today's pages. A true quote put under the wrong one of the two pages is moved to the page that holds it.
    const facts = (stepOf<DraftFact[]>(state, keys.facts(domain)) ?? []).map((fact) => {
      if (containsQuote(sources.get(fact.sourceUrl) ?? "", fact.quote)) return fact;
      const other = current.find((page) => containsQuote(page.text, fact.quote));
      return other ? { ...fact, sourceUrl: other.url, capturedAt: other.capturedAt } : fact;
    });
    facts.sort((a, b) => FACT_FIELDS.indexOf(a.field) - FACT_FIELDS.indexOf(b.field));
    const checkedFacts = verifyClaims(facts, sources);

    // Changes between copies.
    const pairs = pages?.pricingAddress ? pairsOf(snapshots?.copies ?? [], pages.pricing) : [];
    const results = pairs.map(([older, newer]) => stepOf<PairResult>(state, keys.pair(domain, older, newer)));
    const changes: DraftChange[] = results.flatMap((r) => r?.changes ?? []);
    setAside.push(...results.flatMap((r) => r?.setAside ?? []).map((s) => ({ competitor: name, ...s })));
    const checkedChanges = verifyClaims(changes, sources);

    aiClaims += facts.length + changes.length;
    for (const { claim, reason } of [...checkedFacts.dropped, ...checkedChanges.dropped]) dropped.push({ competitor: name, text: claim.text, reason });

    for (const fact of checkedFacts.kept) {
      const { field, text, quote, sourceUrl, capturedAt, value, plan, price } = fact;
      keep({ competitor: name, kind: "fact", category: categoryOf(field), field, text, quote, sourceUrl, capturedAt, value, plan, price });
    }
    const changeIds = checkedChanges.kept.map(({ field, text, quote, sourceUrl, capturedAt, before }) =>
      keep({ competitor: name, kind: "fact", category: "change", field, text, quote, sourceUrl, capturedAt, before }).id,
    );

    let status: HistoryStatus;
    if (!pages) status = "not finished";
    else if (!pages.pricingAddress) status = "no pricing page found";
    else if (!snapshots) status = "not finished";
    else if (snapshots.copies.length === 0 || pairs.length === 0) status = "no archived copies";
    else if (changeIds.length > 0) status = "changed";
    else if (results.some((r) => !r)) status = "not finished";
    else if (results.every((r) => r!.unchanged)) status = "pages did not change";
    else status = "no meaningful change found";
    const versions = [...new Set(pairs.flat().map((p) => p.capturedAt.slice(0, 10)))];
    history.push({ competitor: name, status, versions, changeIds });

    // Customer voice.
    const reviews = stepOf<ReviewsRead>(state, keys.reviews(domain));
    const comments = stepOf<CommentsRead>(state, keys.comments(domain));
    limits.push(...(reviews?.notes ?? []), ...(comments?.notes ?? []));
    const tags: Tag[] = Object.entries(state.steps)
      .filter(([key]) => key.startsWith(`tags:${domain}:`))
      .flatMap(([, value]) => value as Tag[]);
    const counts: VoiceCounts[] = [];
    for (const [source, texts] of [["appstore", reviews?.texts ?? []], ["hn", comments?.texts ?? []]] as const) {
      if (texts.length === 0) continue;
      for (const text of texts) sources.set(text.url, text.text);
      const known = new Set(tags.map((t) => t.textId));
      const untagged = texts.filter((t) => !known.has(t.id)).length;
      if (untagged > 0) limits.push({ what: `${name}: ${source === "appstore" ? "App Store reviews" : "Hacker News comments"}`, reason: `${untagged} of ${texts.length} read texts were not tagged` });
      const counted = countVoice(source, name, texts, tags, state.asOf);
      for (const topic of counted.topics) topic.examples = verifyClaims(topic.examples, sources).kept;
      counts.push(counted);
      for (const draft of verifyClaims(voiceClaims(name, counted), sources).kept) keep({ ...draft, category: "voice" });
    }
    const app = reviews?.app ? { name: reviews.app.name, seller: reviews.app.seller, matchedBy: reviews.app.matchedBy } : null;
    voice.push({ competitor: name, app, counts });
  }

  return { claims, aiClaims, dropped, setAside, history, voice, limits, sources };
}

// ── What the lesson writers see ─────────────────────────────────────────────────────────────────────────────────────

const ORDER: Category[] = ["change", "plan", "voice", "free_tier", "trial", "promise", "sales_motion", "audience"];

/** The claims as lines for the AI, as many as fit: every competitor's most telling claims first. */
export function evidenceLines(claims: readonly KeptClaim[], maxTokens: number): string {
  const queues = new Map<string, KeptClaim[]>();
  for (const claim of [...claims].sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category))) {
    queues.set(claim.competitor, [...(queues.get(claim.competitor) ?? []), claim]);
  }
  const turns: KeptClaim[] = [];
  for (let i = 0; turns.length < claims.length; i++) for (const queue of queues.values()) if (queue[i]) turns.push(queue[i]);
  const line = (c: KeptClaim) => {
    const dates = c.before ? ` (between ${c.before.capturedAt.slice(0, 10)} and ${c.capturedAt.slice(0, 10)})` : "";
    return `${c.id} [${c.competitor}] ${cutAtWord(c.text, 220)}${dates}`;
  };
  const chosen: string[] = [];
  let used = 0;
  for (const claim of turns) {
    const next = line(claim);
    used += estimateTokens(next) - 18;
    if (used > maxTokens) break;
    chosen.push(next);
  }
  return chosen.join("\n");
}

export const evidenceKeyOf = (lines: string) => createHash("sha256").update(lines, "utf8").digest("hex").slice(0, 16);

// ── The result of one market ────────────────────────────────────────────────────────────────────────────────────────

export type Bar = { n: number; bar: string; result: "PASS" | "FAIL" | "OWNER"; detail: string };

export type ShownLesson = { n: number; kind: string; text: string; claimIds: string[] };

export type MarketResult = {
  market: string;
  name: string;
  idea: string;
  country: string;
  asOf: string;
  complete: boolean;
  problems: Note[];
  competitors: { name: string; domain: string; reason: string; answered: boolean; note: string; read: boolean }[];
  claims: KeptClaim[];
  dropped: EvidenceSet["dropped"];
  setAside: EvidenceSet["setAside"];
  history: HistoryRow[];
  voice: VoiceRow[];
  lessonSets: Record<SetName, ShownLesson[]> | null;
  limits: Note[];
  tokens: LedgerData;
  minutes: number;
  passBars: Bar[];
};

const short = <T extends { quote: string }>(item: T): T => ({ ...item, quote: cutAtWord(item.quote, MAX_QUOTE) });

export function passBars(market: Market, state: MarketState, evidence: EvidenceSet, tokens: number): Bar[] {
  const bar = (n: number, text: string, ok: boolean, detail: string): Bar => ({ n, bar: text, result: ok ? "PASS" : "FAIL", detail });
  const proposals = proposalsOf(state);
  const answered = proposals.filter((p) => stepOf<DomainCheck>(state, keys.domain(p.domain))?.answers).length;

  const rate = evidence.aiClaims === 0 ? 0 : evidence.dropped.length / evidence.aiClaims;
  const recheck = verifyClaims(evidence.claims, evidence.sources);

  const changed = evidence.history.filter((h) => h.status === "changed").length;
  const still = evidence.history.filter((h) => h.status === "pages did not change" || h.status === "no meaningful change found").length;

  const voiced = evidence.voice.filter((v) => v.counts.some((c) => c.tagged > 0)).length;
  const withReviews = evidence.voice.filter((v) => v.counts.some((c) => c.source === "appstore" && c.tagged > 0)).length;

  const minutes = state.activeMs / 60_000;

  const kept = new Set(evidence.claims.map((c) => c.id));
  const names = selectedOf(state).map((p) => p.name);
  const sets = (["A", "B"] as const).map((set) => {
    const lessons = stepOf<LessonSet>(state, keys.lessons(set))?.lessons ?? [];
    const good = lessons.filter((l) => new Set(l.claimIds.filter((id) => kept.has(id))).size >= 2 && checkLesson(l.text, names).passes);
    return { set, written: lessons.length, good: good.length };
  });

  return [
    bar(1, "At least 5 competitors whose domains answered", answered >= READ_COMPETITORS, `${answered} of ${proposals.length} proposed domains answered`),
    bar(
      2,
      "At most 10% of claims dropped by the verifier; every kept claim's quote found",
      evidence.aiClaims > 0 && rate <= 0.1 && recheck.dropped.length === 0,
      `${evidence.dropped.length} of ${evidence.aiClaims} AI claims dropped (${(rate * 100).toFixed(1)}%); ${recheck.kept.length} of ${evidence.claims.length} kept quotes found`,
    ),
    bar(
      3,
      "History: dated changes with both quotes for at least 2 competitors, or a clear note that the pages did not change",
      changed >= 2 || changed + still >= 2,
      `${changed} with dated changes, ${still} with a note of no change${changed < 2 && changed + still >= 2 ? " (met by the note)" : ""}`,
    ),
    bar(4, `Customer voice: topic counts for at least ${market.voiceBar} competitors`, voiced >= market.voiceBar, `${voiced} competitors with counts, ${withReviews} of them with App Store reviews`),
    bar(5, `At most 150,000 tokens and ${MINUTE_BAR} minutes`, tokens <= TOKEN_BAR && minutes <= MINUTE_BAR, `${tokens.toLocaleString("en-US")} tokens, ${minutes.toFixed(1)} minutes`),
    bar(
      6,
      "Both sets have 10 lessons, each with at least 2 found citations, all passing the generic-phrase check",
      sets.every((s) => s.written === 10 && s.good === 10),
      sets.map((s) => `Set ${s.set}: ${s.good} of ${s.written} lessons pass`).join("; "),
    ),
    { n: 7, bar: "OWNER: rate both lesson sets and the competitor list", result: "OWNER", detail: "See the lists below. At least 7 of 10 specific in the set we keep." },
  ];
}

export function assemble(market: Market, state: MarketState, tokens: LedgerData, problems: Note[], complete: boolean): MarketResult {
  const evidence = evidenceOf(market, state);
  const selected = new Set(selectedOf(state).map((p) => p.domain));
  const sets = (["A", "B"] as const).map((set) => stepOf<LessonSet>(state, keys.lessons(set)));
  const shown = (set: LessonSet | undefined) => (set?.lessons ?? []).map((l, i) => ({ n: i + 1, kind: l.kind, text: l.text, claimIds: l.claimIds }));
  return {
    market: market.id,
    name: market.name,
    idea: market.idea,
    country: market.country,
    asOf: state.asOf,
    complete,
    problems,
    competitors: proposalsOf(state).map((p) => {
      const check = stepOf<DomainCheck>(state, keys.domain(p.domain));
      return { ...p, answered: !!check?.answers, note: check ? check.reason : "not checked", read: selected.has(p.domain) };
    }),
    claims: evidence.claims.map((c) => short(c.before ? { ...c, before: short(c.before) } : c)),
    dropped: evidence.dropped,
    setAside: evidence.setAside,
    history: evidence.history,
    voice: voiceWithoutCountedTexts(evidence.voice).map((v) => ({ ...v, counts: v.counts.map((c) => ({ ...c, topics: c.topics.map((t) => ({ ...t, examples: t.examples.map(short) })) })) })),
    lessonSets: sets.some(Boolean) ? { A: shown(sets[0]), B: shown(sets[1]) } : null,
    limits: evidence.limits,
    tokens,
    minutes: Math.round((state.activeMs / 60_000) * 10) / 10,
    passBars: passBars(market, state, evidence, tokensOf(new Ledger(tokens).total())),
  };
}
