import type { PageKind } from "../facts/types";

// What the history step finds (RR-03, part D): changes between two archived copies of a competitor's page in a row, or between the last copy
// and the page as it is today. Every change carries two quotes, one from each copy, copied by code.

/** The kinds of change that are looked for. */
export const CHANGE_KINDS = ["price", "plan", "free_tier", "trial", "promise", "audience"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];

/** The words a user sees for a kind. Approved by the owner, 2026-12-09 (RR-23). */
export const KIND_NAME: Record<ChangeKind, string> = { price: "Price", plan: "Plan", free_tier: "Free tier", trial: "Trial", promise: "Promise", audience: "Audience" };

/** The pages whose history is read: the home page and the pricing page. */
export const HISTORY_PAGES = ["home", "pricing"] as const satisfies readonly PageKind[];
export type HistoryPage = (typeof HISTORY_PAGES)[number];

/** One side of a change: what the copy says, where, and when it was captured. */
export type Side = { quote: string; sourceUrl: string; capturedAt: string; fromArchive: boolean; lines: [number, number] };

export type HistoryChange = {
  kind: ChangeKind;
  /** One plain sentence saying what changed, written by the AI; every number in it stands in the two quotes. */
  text: string;
  plan?: string;
  page: HistoryPage;
  before: Side;
  after: Side;
};

/** A price change that Rule 5 does not count yet, with the reason in words. */
export type HeldChange = HistoryChange & { why: string };

export const DROP_REASONS = ["lines_not_found", "not_consecutive", "quote_too_short", "no_amount", "number_not_in_quote", "plan_not_named", "plan_not_in_quote", "no_change_shown", "currency_differs", "old_price_still_shown", "promotion", "billing_differs", "quote_not_found", "other_product", "other_line"] as const;
export type HistoryDropReason = (typeof DROP_REASONS)[number];

/** Approved by the owner, 2026-12-09 (RR-23): why a change was set aside, in words for the list of what was set aside. `other_product` is DRAFT (RR-45), `other_line` is DRAFT (RR-46). */
export const DROP_TEXT: Record<HistoryDropReason, string> = {
  lines_not_found: "the lines it points to are not in the copies",
  not_consecutive: "the two sides are not from two copies of the same page in a row",
  quote_too_short: "a quote is too short to prove it",
  no_amount: "a price change must show an amount on both sides",
  number_not_in_quote: "a number in it is not in its quote",
  plan_not_named: "it gives a price but names no plan",
  plan_not_in_quote: "the plan's name is not in the quote",
  no_change_shown: "the two quotes do not show a change",
  currency_differs: "the two copies show different currencies, which is more likely the visitor's country than a change",
  old_price_still_shown: "the old price is still shown next to the new one, which is a discount and not a change of price",
  promotion: "the quote speaks of a discount, a coupon or an offer, which is not a change of price",
  billing_differs: "the two copies do not name the same billing, so it cannot be told whether the price changed",
  quote_not_found: "a quote was not found in its saved copy",
  other_product: "neither its page nor its plan's name says it is for this product",
  other_line: "neither its page nor its words name this product",
};

/** `cited`: the lines the AI cited for the two sides of the change (first and last of each, in the numbers of the copies it was shown), kept since RR-12, part D; left out in an older record. Never shown to a user. */
export type CitedLines = { before: [number, number]; after: [number, number] };
export type RefusedChange = { text: string; reason: HistoryDropReason; before?: string; after?: string; cited?: CitedLines };

/** The copies that were compared: the date and address of each, so that the report can say what it read. */
export type CopyInfo = { page: HistoryPage; capturedAt: string; url: string; fromArchive: boolean };

export type HistoryCounts = {
  /** What the AI gave. */
  aiChanges: number;
  /** Refused by the rules of the code. A price change that Rule 5 holds back is counted in `held`, not here. */
  refusedByCode: number;
  held: number;
  kept: number;
  /** How many pairs of copies in a row were compared, and how many of them had lines that differ. */
  pairs: number;
  pairsChanged: number;
  /** How many pairs the AI was asked about, one call each (RR-04, part B): the pairs with a changed line that holds an amount, a plan word or a trial word. */
  pairsAsked: number;
};

/**
 * How a competitor ends. "changes": a dated list. "unchanged": the pages did not change (or no change of the kinds looked for was found).
 * "unconfirmed": the pages changed but nothing could be shown with two quotes, or only price changes that Rule 5 holds back.
 * "unreadable": no history could be read, and the summary says why.
 */
export type HistoryResult = "changes" | "unchanged" | "unconfirmed" | "unreadable";

export type HistoryOutcome = {
  competitor: string;
  domain: string;
  result: HistoryResult;
  /** One plain sentence for the end of the competitor's line. Approved by the owner, 2026-12-09 (RR-23). */
  summary: string;
  changes: HistoryChange[];
  held: HeldChange[];
  dropped: RefusedChange[];
  copies: CopyInfo[];
  counts: HistoryCounts;
  notes: string[];
};
