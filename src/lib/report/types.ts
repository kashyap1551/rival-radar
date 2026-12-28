import type { Searched } from "./searched";
import { z } from "zod";
import type { LedgerData } from "../ai/ledger";
import type { BattlecardSet } from "../battlecards/types";
import type { PageKind } from "../facts/types";
import type { Mode } from "../intake/types";
import type { AppUsed, NoApp } from "../voice/types";

// The report (docs/PRD.md section 5): the claim every line rests on, the eight sections, and a schema for everything the AI returns.
// Addresses, dates and counts are never taken from the AI: code adds them.

export const TOPICS = ["ease of use", "price", "bugs", "speed", "support", "missing features", "integrations", "accuracy", "other"] as const;
export const SENTIMENTS = ["positive", "mixed", "negative"] as const;
export const FACT_FIELDS = ["audience", "promise", "plan", "free_tier", "trial", "sales_motion"] as const;
export const CHANGE_FIELDS = ["price", "plans", "free_tier", "trial", "headline", "audience"] as const;
export const LESSON_KINDS = ["gap", "copy", "avoid", "pitch", "price"] as const;
export const PLAYER_ROLES = ["leader", "challenger", "newcomer"] as const;
export const SALES_MOTIONS = ["self-serve", "talk to sales", "both", "unknown"] as const;
export const COUNTRIES = ["US", "IN", "GB"] as const;

export type Topic = (typeof TOPICS)[number];
export type Sentiment = (typeof SENTIMENTS)[number];
export type FactField = (typeof FACT_FIELDS)[number];
export type ChangeField = (typeof CHANGE_FIELDS)[number];
export type LessonKind = (typeof LESSON_KINDS)[number];
export type PlayerRole = (typeof PLAYER_ROLES)[number];
export type SalesMotion = (typeof SALES_MOTIONS)[number];
export type Country = (typeof COUNTRIES)[number];
export type YesNoUnknown = "yes" | "no" | "unknown";

// ── The claim ───────────────────────────────────────────────────────────────────────────────────────────────────────

export const claimSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  competitor: z.string().min(1),
  sourceUrl: z.url({ protocol: /^https?$/ }),
  quote: z.string().min(1),
  capturedAt: z.string().min(1),
  /** "fact": the source says it. "reading": our interpretation of sources, and labelled so. */
  kind: z.enum(["fact", "reading"]),
  /** The language of the quote, in words ("German"), when its page is not in English (RR-49). Left out for an English page, and for a page that does not say. */
  quoteLanguage: z.string().min(1).optional(),
});

export type Claim = z.infer<typeof claimSchema>;

export type Evidence = Pick<Claim, "sourceUrl" | "quote" | "capturedAt">;

/** Something that changed: the claim shows the newer quote, `before` the older one. */
export type Change = Claim & { field: ChangeField; before: Evidence };

// ── The eight sections ──────────────────────────────────────────────────────────────────────────────────────────────

export type Competitor = { name: string; domain: string; reason: string };

/** `role: null` is "not enough evidence": the AI named no role, or cited no claim or counted number that exists (RR-05). */
export type Player = { competitor: string; role: PlayerRole | null; claimIds: string[] };

export type MarketPage = {
  players: Player[];
  /** What is changing, in the AI's words, each citing the claims and counts it rests on. */
  summary: { text: string; claimIds: string[] }[];
};

/** `notFound`: what was looked for on the pages and not found, each as the sentence shown ("Not found on the pages read: ..."). */
export type Positioning = { competitor: string; audience: Claim | null; promise: Claim | null; changes: Change[]; notFound: string[] };

export type PricingRow = {
  competitor: string;
  /** Prices stay in their own currency; nothing is converted. The claim holds the price in the page's own words. */
  plans: { name: string; claimId: string }[];
  /** "yes" when a claim shows it; otherwise "unknown": a page cannot prove that something is missing, so "no" is never said. */
  freeTier: YesNoUnknown;
  /** The claim that shows it, when it is shown. */
  freeTierClaimId: string | null;
  trial: YesNoUnknown;
  trialClaimId: string | null;
  priceMoves: Change[];
  notFound: string[];
  /** When a free plan or a free trial is not found today but the history shows an older copy that had one: the date of that copy (RR-06, answer to RR-05 question 4). */
  olderFreeTier?: string | null;
  olderTrial?: string | null;
  /** RR-55: true when a price kept for this competitor may cover several of its company's products (its name is its company's, the company sells several, and the page does not say which one the price is for). Absent otherwise. */
  severalProducts?: true;
};

/**
 * One row of the feature grid (RR-06, part C1). `claimIdByCompetitor` has a competitor's name only when its pages list the feature: a missing name means "not listed on the pages
 * read", never "does not have it". `onlyOne`: the one competitor whose pages list it, set only when at least 2 competitors had features to compare.
 */
export type Feature = { name: string; claimIdByCompetitor: Record<string, string>; onlyOne: string | null };

/** A role listed on a careers page, with the line it stands in (the words that were found again in the saved page). */
export type OpenRoleShown = { title: string; team: string; quote: string };

/**
 * How one competitor sells (RR-06, part C2). `motion`, `freeTrial` and `demoCall` come from facts found on the pages (their claim ids say which); "unknown" is "not found on the pages
 * read". `openRoles` counts the roles by team, each count citing the one counted number (`rolesCountId`) that the roles were counted into.
 */
export type Selling = {
  competitor: string;
  motion: SalesMotion;
  freeTrial: YesNoUnknown;
  demoCall: YesNoUnknown;
  openRoles: { team: string; count: number; claimIds: string[] }[];
  motionClaimId?: string | null;
  trialClaimId?: string | null;
  demoClaimId?: string | null;
  rolesCountId?: string | null;
  /** The careers page that was read; null when none was found (the notes say why). */
  careers?: { url: string; capturedAt: string } | null;
  roles?: OpenRoleShown[];
  notes?: string[];
};

export type VoiceSource = "appstore" | "hn";

/** Fewer Hacker News comments about a product than this are too few to count by topic (RR-14, part E1). */
export const HN_MIN_ABOUT = 5;

/** `quote` is missing in the published samples, which keep no review's words beyond the examples. */
export type CountedText = { url: string; rating: number | null; date?: string; quote?: string };

/** A sum of money read on a company's page that names no plan (RR-77, src/lib/report/sums.ts). */
export type Sum = { competitor: string; quote: string; sourceUrl: string; capturedAt: string };

export type TopicCount = {
  topic: Topic;
  count: number;
  /** App Store only: how many of those reviews gave 1 or 2 stars. Null for a source without stars. */
  lowStar: number | null;
  examples: Claim[];
  /**
   * Every text counted, with its words, so the count can be checked (RR-76). Kept in the reader's own report only: it is taken out before a report or a result is published
   * (`withoutCountedTexts`), and a report made before RR-76 has none.
   */
  each?: CountedText[];
};

/** Every number here is counted by code from the AI's tags. */
/**
 * `read` texts were read; `tagged` of them are about the product and were tagged (the counts below are out of these); `notAbout` were tagged
 * as about something else; `untagged` got no tag at all (the AI left them out, or its answer could not be used). `notTagged`: texts read that were
 * never sent to the AI, because only the newest ones of a competitor are tagged (RR-05, answer 3); left out in a report made before that.
 * read = tagged + notAbout + untagged + notTagged. `byCode` (RR-14): those of `notAbout` that code set aside without asking the AI.
 */
export type VoiceCounts = { source: VoiceSource; read: number; tagged: number; notAbout: number; untagged: number; notTagged?: number; byCode?: number; sentiments: Record<Sentiment, number>; topics: TopicCount[] };

/** `apps` and `noApp`: which App Store app each country's reviews came from, or why none (RR-04). */
export type CustomerVoice = { competitor: string; counts: VoiceCounts[]; whyPay: Claim[]; whyLeave: Claim[]; apps: AppUsed[]; noApp: NoApp[]; notes: string[] };

/**
 * `reading`: the second check said that the cited entries only partly state it, or it could not be made (RR-06). `ourSuggestion`: a "price" lesson that writes one price
 * which no cited entry writes, between two that do (RR-06, part B5).
 */
export type Lesson = { id: string; kind: LessonKind; text: string; claimIds: string[]; reading?: boolean; ourSuggestion?: boolean };

/** A lesson the code turned down, and why (RR-05). */
export type DroppedLesson = { text: string; reasons: string[] };

export type SourcesAndLimits = {
  used: { url: string; what: string; capturedAt: string; readFromArchive: boolean }[];
  couldNotRead: { what: string; reason: string }[];
  /** Claims the verifier or the checks set aside, counted by code. */
  claimsDropped: number;
  lessonsDropped: DroppedLesson[];
  /** Tokens used, by model. */
  tokens: LedgerData;
};

/** The version of the saved file (RR-05). 2 since RR-20, which added the re-check; a file saved as version 1 still opens (src/lib/report/file.ts). A file of another version is refused. */
export const REPORT_VERSION = 2;

// ── "Re-check now" (RR-20) ──────────────────────────────────────────────────────────────────────────────────────────

/** A changed line, as it is written on each side. Null: that side of the page has no such line. */
export type RecheckLine = { before: string | null; after: string | null };

export type RecheckPage = {
  page: PageKind;
  /** The address read now; for a page that could not be read, the address the report read. */
  url: string;
  /** The address and the day of the saved text; null for a page that the report did not read. */
  savedUrl: string | null;
  savedAt: string | null;
  /** The day it was read again; null when it was not. */
  readAt: string | null;
  /** The changed lines that hold an amount, a plan word or a trial word. */
  lines: RecheckLine[];
  /** How many other lines changed. */
  otherLines: number;
  /** Why nothing was compared, as a sentence; null when the page was compared. */
  problem: string | null;
  /** True when the page is longer than what is kept of one, so only its first part was compared. */
  cut?: true;
};

/** What reading the pages again found: no AI, and nothing about what a change means. A competitor with no pages had none saved. */
export type Recheck = { checkedAt: string; competitors: { competitor: string; pages: RecheckPage[] }[] };

/** A number that code counted (a voice count, a price move with its dates, a tally of free plans), written as one sentence. */
export type CountedNumber = { id: string; competitor: string | null; text: string; /** True for a recent review or comment that code picked as an example of a counted topic (RR-07, part B2): it is not a count. */ example?: true };

export type Report = {
  mode: Mode;
  idea: string;
  countries: Country[];
  createdAt: string;
  competitors: Competitor[];
  claims: Claim[];
  /** Absent when there are none, and in a report made before RR-76. */
  sums?: Sum[];
  /** The parts of the idea searched for in what was read, and those with no word found (RR-85). Absent in a report made before. */
  searched?: Searched;
  /** The numbers that code counted, each with the id that lessons cite (n001, ...). */
  counted: CountedNumber[];
  market: MarketPage;
  positioning: Positioning[];
  pricing: PricingRow[];
  offer: Feature[];
  /** True when the offer step ran, so that an empty grid says "no features could be kept" and not "not in this report yet" (RR-06). */
  offerRead?: boolean;
  selling: Selling[];
  voice: CustomerVoice[];
  lessons: Lesson[];
  sources: SourcesAndLimits;
  /** The brief's one-line verdict, written by AI and checked by code (RR-15). It is checked again every time it is drawn (src/lib/brief/verdict.ts). Absent in an older report; null when no answer passed. */
  verdict?: string | null;
  /** The last re-check of the pages (RR-20). Absent until one is run. */
  recheck?: Recheck;
  /** The battlecards written from this report (RR-39). Absent until somebody asks for them. */
  battlecards?: BattlecardSet;
};

// ── What the AI returns ─────────────────────────────────────────────────────────────────────────────────────────────

const words = z.string().trim().min(1);

/** "Ease_of_use" and " ease of use " are the same answer. */
export const oneOf = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess((raw) => {
    if (typeof raw !== "string") return raw;
    const given = raw.trim().toLowerCase();
    return values.find((v) => v === given || v.replace(/[ _-]/g, "") === given.replace(/[ _-]/g, "")) ?? given;
  }, z.enum(values));

/**
 * A list in which one badly shaped entry is left out rather than the whole answer thrown away. A list in which NO entry has the
 * shape is a wrong answer.
 */
export function listOf<T>(entry: z.ZodType<T>) {
  return z.array(z.unknown()).transform((raw, context): T[] => {
    const read = raw.map((item) => entry.safeParse(item));
    const good = read.flatMap((r) => (r.success ? [r.data] : []));
    if (raw.length > 0 && good.length === 0) {
      const issue = read[0].error?.issues[0];
      context.addIssue({ code: "custom", message: `no entry has the described shape (${issue?.path.join(".") ?? ""}: ${issue?.message ?? ""})` });
      return z.NEVER;
    }
    return good;
  });
}

const nonEmpty = <T>(list: z.ZodType<T[]>) => list.refine((entries) => entries.length > 0, "the list is empty");

const claimIds = z.array(z.string().trim()).default([]);

export const proposalsAnswerSchema = z.object({
  competitors: nonEmpty(listOf(z.object({ name: words, domain: words, reason: words }))),
});

export const pageFactsAnswerSchema = z.object({
  facts: listOf(
    z.object({
      field: oneOf(FACT_FIELDS),
      text: words,
      quote: words,
      page: oneOf(["home", "pricing"]),
      /** free_tier and trial: yes or no. sales_motion: self-serve, talk to sales or both. */
      value: z.string().trim().optional().catch(undefined),
      plan: z.string().trim().optional().catch(undefined),
      price: z.coerce.string().trim().optional().catch(undefined),
    }),
  ),
});

export const historyAnswerSchema = z.object({
  changes: listOf(z.object({ field: oneOf(CHANGE_FIELDS), text: words, before_quote: words, after_quote: words })),
});

export const taggingAnswerSchema = z.object({
  items: nonEmpty(
    listOf(
      z.object({
        n: z.coerce.number().int().positive(),
        // A topic that is not on the list counts as "other"; the same topic twice counts once.
        topics: z.array(oneOf(TOPICS).catch("other")).transform((topics) => [...new Set(topics)]),
        sentiment: oneOf(SENTIMENTS),
        /** False when the text is not about the product asked about. */
        about: z.boolean().default(true).catch(true),
      }),
    ),
  ),
});

export const lessonsAnswerSchema = z.object({
  lessons: nonEmpty(listOf(z.object({ kind: oneOf(LESSON_KINDS).catch("gap"), text: words, claim_ids: claimIds }))),
});

/**
 * What the "Write the lessons" step asks for in one call (RR-05): the lessons, and with them the market's players and what is changing. The players and the
 * summary are optional: an answer without them, or with them badly shaped, still gives its lessons.
 */
export const lessonsStepAnswerSchema = z.object({
  lessons: nonEmpty(listOf(z.object({ kind: oneOf(LESSON_KINDS).catch("gap"), text: words, claim_ids: claimIds }))),
  players: listOf(z.object({ competitor: words, role: z.string().trim().catch(""), claim_ids: claimIds })).catch([]),
  summary: listOf(z.object({ text: words, claim_ids: claimIds })).catch([]),
});

export const marketSummaryAnswerSchema = z.object({
  summary: listOf(z.object({ text: words, claim_ids: claimIds })),
  players: listOf(z.object({ competitor: words, role: oneOf(PLAYER_ROLES), claim_ids: claimIds })),
});

export const reasonsAnswerSchema = z.object({
  why_pay: listOf(z.object({ text: words, claim_ids: claimIds })),
  why_leave: listOf(z.object({ text: words, claim_ids: claimIds })),
});

export const featuresAnswerSchema = z.object({
  features: listOf(z.object({ name: words, quote: words, page: words })),
});

export const openRolesAnswerSchema = z.object({
  roles: listOf(z.object({ title: words, team: words, quote: words })),
});

export type ProposalsAnswer = z.infer<typeof proposalsAnswerSchema>;
export type PageFactsAnswer = z.infer<typeof pageFactsAnswerSchema>;
export type HistoryAnswer = z.infer<typeof historyAnswerSchema>;
export type TaggingAnswer = z.infer<typeof taggingAnswerSchema>;
export type LessonsAnswer = z.infer<typeof lessonsAnswerSchema>;
export type LessonsStepAnswer = z.infer<typeof lessonsStepAnswerSchema>;
export type MarketSummaryAnswer = z.infer<typeof marketSummaryAnswerSchema>;
