import type { FactField } from "../report/types";

// Facts with evidence (RR-02, part C): what the pages step saves and what the facts step finds. Plain data, so that the browser can keep
// it (IndexedDB) and send a competitor's pages to the server again.

export const PAGE_KINDS = ["home", "product", "pricing"] as const;
export type PageKind = (typeof PAGE_KINDS)[number];

/** How a page is called in a sentence. */
export const PAGE_NAME: Record<PageKind, string> = { home: "home page", product: "product page", pricing: "pricing page" };

/** One page as it was read and saved. `url`: the address that was read, or the archive's address for a copy. `lang`: its language, or "". */
export type PageRecord = {
  kind: PageKind;
  url: string;
  capturedAt: string;
  text: string;
  fromArchive: boolean;
  lang: string;
  /** Added by the pages route: it signs the report's id, the address, a hash of the text and the read time (src/lib/facts/sign.ts). The facts route needs it. */
  signature?: string;
};

/** The longest text kept of one page. A page that is longer is cut at a line, and the report says so. */
export const MAX_PAGE_CHARS = 40_000;

/** What is said of a page that was cut. */
export const CUT_NOTE = (what: string) => `${what}: long, so only its first part is kept.`;

/** The address a page had before the web archive served it: the part of a snapshot address after its time stamp. */
export function originalOf(url: string): string | null {
  return /^https:\/\/web\.archive\.org\/web\/\d{14}[a-z]{0,3}_?\/(https?:\/\/.+)$/.exec(url)?.[1] ?? null;
}

/** `cited`: the first and last line the AI cited for the claim, in the numbers of the pages it was shown (RR-12, part D); left out in a record made before that. Never shown to a user. */
export type Dropped = { text: string; reason: DropReason; quote?: string; cited?: [number, number] };

/**
 * Why a claim was set aside. The first seven are code's own refusals (part C3); `not_supported` is the support check's "no" (part C4);
 * `other_product` is code's refusal of a price that may be for another of the company's products (RR-45, src/lib/facts/fit.ts), and `other_line` of any other fact that may be (RR-46).
 */
export const DROP_REASONS = ["lines_not_found", "quote_too_short", "number_not_in_quote", "plan_not_named", "plan_not_in_quote", "states_absence", "quote_not_found", "not_supported", "other_product", "other_line"] as const;
export type DropReason = (typeof DROP_REASONS)[number];

/** In words a user sees. Approved by the owner, 2026-12-09 (RR-23); `other_product` is DRAFT (RR-45), `other_line` is DRAFT (RR-46). */
export const DROP_TEXT: Record<DropReason, string> = {
  lines_not_found: "the lines it named are not on the pages",
  quote_too_short: "the quote is too short to prove it",
  number_not_in_quote: "a number in it is not in the quote",
  plan_not_named: "it gives a price but names no plan",
  plan_not_in_quote: "the plan's name is not in the quote",
  states_absence: "it says something is missing, which a page cannot prove",
  quote_not_found: "the quote was not found in the saved page",
  not_supported: "the quote does not state it",
  other_product: "neither its page nor its plan's name says it is for this product",
  other_line: "neither its page nor its words name this product",
};

/** What a claim is a claim about: kept as a "fact" (the quote states it) or a "reading" (the quote only partly states it). */
export type FactClaim = {
  field: FactField;
  text: string;
  plan?: string;
  quote: string;
  sourceUrl: string;
  capturedAt: string;
  page: PageKind;
  fromArchive: boolean;
  /** The first and last line of the page that the quote was copied from, numbered across the pages given. */
  lines: [number, number];
  kind: "fact" | "reading";
};

/** "Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026)." */
export type NotFound = { what: string; text: string };

export type SupportCounts = { yes: number; partly: number; no: number; unanswered: number };

export type FactsCounts = {
  /** The claims the AI wrote, whatever became of them. */
  aiClaims: number;
  /** Refused by code's rules (part C3), including a quote that the verifier did not find. */
  refusedByCode: number;
  /** Claims that said something was absent and became "not found" instead. */
  movedToNotFound: number;
  support: SupportCounts;
  kept: number;
};

export type FactsOutcome = {
  competitor: string;
  domain: string;
  claims: FactClaim[];
  notFound: NotFound[];
  dropped: Dropped[];
  counts: FactsCounts;
  notes: string[];
};

/** What is kept of one competitor in the report in progress. */
export type CompetitorPages = { domain: string; pages: PageRecord[]; notes: string[] };
