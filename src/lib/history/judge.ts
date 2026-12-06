import { containsQuote, isLongEnough, normalize } from "../evidence/verify";
import { pageOfLine, type NumberedPage } from "../facts/lines";
import { copyQuote, hasAmount, isExactly, MAX_QUOTE, numbersIn, planInQuote } from "../facts/rules";
import type { PageKind } from "../facts/types";
import type { ChangesAnswer } from "./answer";
import { HISTORY_PAGES, type HeldChange, type HistoryChange, type HistoryDropReason, type HistoryPage } from "./types";

// The rules that decide whether a change of the AI is kept (RR-03, parts D2 and D3). Code, not AI. The AI points at lines of two copies in a row;
// code copies both quotes, applies the number and plan rules of RR-02 to each side, and then Rule 5 for prices (PRD section 9, rule 5).

export type DraftChange = ChangesAnswer["changes"][number];

export type Judged =
  | { kind: "kept"; change: HistoryChange }
  /** A price change that Rule 5 does not count yet. */
  | { kind: "held"; change: HeldChange }
  | { kind: "refused"; reason: HistoryDropReason; before?: string; after?: string };

const currencyOf = (text: string) => new Set(text.match(/[$€£₹¥]|\b(?:usd|eur|gbp|inr|rs)\b/gi)?.map((c) => c.toLowerCase().replace(/^rs$|^inr$/, "₹").replace(/^usd$/, "$")) ?? []);

const sameNumbers = (a: readonly string[], b: readonly string[]) => a.length === b.length && [...a].sort().every((n, i) => n === [...b].sort()[i]);

/**
 * Does a run of lines of at most 300 characters hold all of these numbers and, when a plan is given, its name? "The new price appears in a copy"
 * means this: the numbers of the side and its plan together in one place, not scattered over the page.
 */
export function holds(lines: readonly string[], numbers: readonly string[], plan?: string): boolean {
  const clean = lines.map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  const wanted = [...new Set(numbers)];
  if (wanted.length === 0) return false;
  for (let i = 0; i < clean.length; i++) {
    const have = new Set<string>();
    let text = "";
    for (let j = i; j < clean.length; j++) {
      text = j === i ? clean[j] : `${text} ${clean[j]}`;
      if (text.length > MAX_QUOTE) break;
      for (const n of numbersIn(clean[j])) have.add(n);
      if (wanted.every((n) => have.has(n)) && (!plan || planInQuote(plan, text))) return true;
    }
  }
  return false;
}

export const NEW_PRICE_ONCE = "The new price is seen in one copy only, so it is not counted as a change yet.";
export const NEW_PRICE_LAST = "The new price is seen in the last copy only, so it is not counted as a change yet.";
export const OLD_PRICE_ONCE = "The old price is seen in one copy only, between copies that do not show it, so it is not counted as a change.";

/** The amounts of money in a text, as plain digits: "$1,100.50" and "1100.50 USD" both give "1100.5". */
export function amountsIn(text: string): string[] {
  const amount = /(?:[$€£₹¥]|(?<![\p{L}])(?:USD|EUR|GBP|INR|Rs\.?))\s?(\d+(?:,\d+)*(?:\.\d+)?)|(\d+(?:,\d+)*(?:\.\d+)?)\s?(?:USD|EUR|GBP|INR|Rs\.?)(?![\p{L}])/giu;
  return [...text.matchAll(amount)].map((m) => String(Number((m[1] ?? m[2]).replace(/,/g, ""))));
}

/** Words of a discount, a coupon or an offer: a price shown with them is a promotion, not the plan's price (RR-04, part B2). */
const PROMOTION = /\b\d+(?:\.\d+)?\s?%\s?(?:off|discount)|(?<![\p{L}\p{N}])-\s?\d+(?:\.\d+)?\s?%|\b(?:coupon|promo(?:tion(?:al)?)?|discount(?:ed)?|save\s+(?:up to\s+)?[$€£₹]?\d|limited[- ]time|introductory|special offer|off for (?:the )?(?:first )?\d+)\b/iu;

/** Does the text speak of a discount or an offer? */
export const speaksOfPromotion = (text: string): boolean => PROMOTION.test(text);

/**
 * The copies that the AI was shown for this call, when it was shown one pair (RR-04, part B): the change's two sides must be these two copies.
 * Without it, any two copies of one page in a row are accepted.
 */
export type AskedPair = { older: NumberedPage; newer: NumberedPage };

// ── The plan's name above the price (RR-07, part B1) ──────────────────────────────────────────────────────────────

/** How many lines up from the price a plan's name may stand, counting only lines with text. */
export const NAME_LINES_UP = 3;
/** A line that names a plan is a heading, not a sentence that mentions the plan: at most this many characters. */
export const HEADING_CHARS = 60;
/** Names that pricing tables use for a plan. A line between a plan's name and its price that is exactly one of these (other than the plan's own) is another plan's heading. */
const COMMON_PLAN_NAMES = ["free", "starter", "basic", "essentials", "standard", "plus", "pro", "professional", "premium", "premier", "advanced", "business", "team", "teams", "growth", "scale", "enterprise", "ultimate", "unlimited", "individual", "personal", "solo", "lite"] as const;

/**
 * The plan's name as a heading above the price (RR-07, part B1): the line index, in `lines`, of the nearest line that holds the plan's name, when it
 * stands at most `NAME_LINES_UP` lines above the first line of the price (blank lines do not count), is a heading (at most `HEADING_CHARS` characters,
 * no amount in it), and no line between it and the price holds an amount or is another plan's heading (a line that is exactly another plan's name, as
 * "Team" or "Team plan" is: "For teams" and "Free 14-day trial" are not). `others`: the names of other plans (the common ones are always added).
 * Returns null when there is no such line.
 */
export function planHeadingAbove(lines: readonly string[], firstIndex: number, plan: string, others: readonly string[] = []): number | null {
  const rivals = [...new Set([...others, ...COMMON_PLAN_NAMES])].filter((name) => name.trim() && !planInQuote(name, plan) && !planInQuote(plan, name));
  const rival = (line: string) => rivals.some((name) => isExactly(name, line));
  let seen = 0;
  for (let k = firstIndex - 1; k >= 0 && seen < NAME_LINES_UP; k--) {
    const line = lines[k].replace(/\s+/g, " ").trim();
    if (!line) continue;
    seen++;
    if (planInQuote(plan, line)) return line.length <= HEADING_CHARS && !hasAmount(line) && !rival(line) ? k : null;
    if (hasAmount(line) || rival(line)) return null;
  }
  return null;
}

/** The quote of one side with the plan's name: the quote as it is when it holds the name, otherwise (a price change only) from the heading above the price to the price. */
function withHeading(copy: NumberedPage, lo: number, hi: number, quote: string, sideText: string, plan: string, others: readonly string[]): { quote: string; from: number } {
  if (planInQuote(plan, quote)) return { quote, from: lo };
  const at = planHeadingAbove(copy.lines, lo - copy.first, plan, others);
  if (at === null) return { quote, from: lo };
  const extended = copyQuote(copy.lines.slice(at, hi - copy.first + 1), sideText, plan);
  return planInQuote(plan, extended) ? { quote: extended, from: copy.first + at } : { quote, from: lo };
}

/**
 * `others`: the plan names that the AI gave for the other changes of the same pair, so that a line between a plan's name and its price that names
 * one of them is seen as another plan's (RR-07, part B1).
 */
export function judgeChange(draft: DraftChange, numbered: readonly NumberedPage[], asked?: AskedPair, others: readonly string[] = []): Judged {
  const ordered = (a: number, b: number | undefined): [number, number] => (b === undefined || a <= b ? [a, b ?? a] : [b, a]);
  const [bLo, bHi] = ordered(draft.before_first, draft.before_last);
  const [aLo, aHi] = ordered(draft.after_first, draft.after_last);

  // 1. Each side is in one copy.
  const older = pageOfLine(numbered, bLo);
  const newer = pageOfLine(numbered, aLo);
  if (!older || !newer || pageOfLine(numbered, bHi) !== older || pageOfLine(numbered, aHi) !== newer) return { kind: "refused", reason: "lines_not_found" };

  // 2. The two copies are of one page and next to each other in time.
  const at = numbered.indexOf(older);
  if (numbered[at + 1] !== newer || older.page.kind !== newer.page.kind) return { kind: "refused", reason: "not_consecutive" };
  // ...and, when the AI was shown one pair, they are that pair: lines of any other copy are not what it was asked about.
  if (asked && (older !== asked.older || newer !== asked.newer)) return { kind: "refused", reason: "not_consecutive" };

  const plan = draft.plan?.trim() ?? "";
  let beforeQuote = copyQuote(older.lines.slice(bLo - older.first, bHi - older.first + 1), draft.before_text, plan || undefined);
  let afterQuote = copyQuote(newer.lines.slice(aLo - newer.first, aHi - newer.first + 1), draft.after_text, plan || undefined);
  // A price change may stand when the plan's name is not in the cited lines but is a heading just above the price (RR-07, part B1): the quote then runs from the name to the price.
  let [bFrom, aFrom] = [bLo, aLo];
  if (draft.kind === "price" && plan) {
    ({ quote: beforeQuote, from: bFrom } = withHeading(older, bLo, bHi, beforeQuote, draft.before_text, plan, others));
    ({ quote: afterQuote, from: aFrom } = withHeading(newer, aLo, aHi, afterQuote, draft.after_text, plan, others));
  }
  const refuse = (reason: HistoryDropReason): Judged => ({ kind: "refused", reason, before: beforeQuote, after: afterQuote });

  // 3. Both quotes must say something.
  if (!isLongEnough(beforeQuote) || !isLongEnough(afterQuote)) return refuse("quote_too_short");

  // 4. Every number and amount of a side is in that side's quote; every number of the sentence is in one of them.
  const inBefore = new Set(numbersIn(beforeQuote));
  const inAfter = new Set(numbersIn(afterQuote));
  const beforeNumbers = numbersIn(draft.before_text);
  const afterNumbers = numbersIn(draft.after_text);
  if (beforeNumbers.some((n) => !inBefore.has(n)) || afterNumbers.some((n) => !inAfter.has(n)) || numbersIn(draft.text).some((n) => !inBefore.has(n) && !inAfter.has(n))) return refuse("number_not_in_quote");
  if (draft.kind === "price" && (beforeNumbers.length === 0 || afterNumbers.length === 0)) return refuse("no_amount");

  // 5. The plan: a price or plan change names it; the name is in the quote of each side (of the newer one only, for a plan that was renamed). For a price, the
  // quote may have been taken up to the name's heading above the price (above).
  if ((draft.kind === "price" || draft.kind === "plan") && !plan) return refuse("plan_not_named");
  if (plan) {
    const needed = draft.kind === "plan" ? [afterQuote] : [beforeQuote, afterQuote];
    if (needed.some((quote) => !planInQuote(plan, quote))) return refuse("plan_not_in_quote");
  }

  // 6. The quotes must show a change.
  if (normalize(beforeQuote) === normalize(afterQuote)) return refuse("no_change_shown");
  if (containsQuote(newer.page.text, beforeQuote) && containsQuote(older.page.text, afterQuote)) return refuse("no_change_shown");
  if (draft.kind === "price") {
    if (sameNumbers(beforeNumbers, afterNumbers)) return refuse("no_change_shown");
    // A discount is not a change of price (RR-04, part B2): the old price is still shown beside the new one ("$18 $10 -40%", "$30 $24 20% off
    // for 3 months"), or a side speaks of a discount, a coupon or an offer. The plan's usual price did not change, or cannot be told.
    const oldAmounts = amountsIn(beforeQuote).filter((n) => beforeNumbers.includes(n));
    const shownAfter = amountsIn(afterQuote);
    if (oldAmounts.length > 0 && oldAmounts.every((n) => shownAfter.includes(n))) return refuse("old_price_still_shown");
    if (speaksOfPromotion(beforeQuote) || speaksOfPromotion(afterQuote)) return refuse("promotion");
    const [from, to] = [currencyOf(draft.before_text + beforeQuote), currencyOf(draft.after_text + afterQuote)];
    if (from.size > 0 && to.size > 0 && ![...from].some((c) => to.has(c))) return refuse("currency_differs");
  }

  // 7. The verifier: each quote stands in the saved text of its copy. It was copied from there, so a miss is a fault that must show.
  if (!containsQuote(older.page.text, beforeQuote) || !containsQuote(newer.page.text, afterQuote)) return refuse("quote_not_found");

  const change: HistoryChange = {
    kind: draft.kind,
    text: draft.text,
    ...(plan ? { plan } : {}),
    page: newer.page.kind as HistoryPage,
    before: { quote: beforeQuote, sourceUrl: older.page.url, capturedAt: older.page.capturedAt, fromArchive: older.page.fromArchive, lines: [bFrom, bHi] },
    after: { quote: afterQuote, sourceUrl: newer.page.url, capturedAt: newer.page.capturedAt, fromArchive: newer.page.fromArchive, lines: [aFrom, aHi] },
  };
  if (draft.kind !== "price") return { kind: "kept", change };

  // 8. Rule 5. A price change counts only if the new price appears in two copies in a row (or in one copy and the live page, which is the last
  // copy). The old price must be as steady: it must appear in the copy before the older one too, unless the older one is the first copy we have.
  // Without that, a price that stood in one copy only (the Tally copy of 2025-06-10) would still give a change when it ends.
  const kind = newer.page.kind as PageKind;
  const copies = numbered.filter((n) => n.page.kind === kind);
  const index = copies.indexOf(newer);
  const next = copies[index + 1];
  const previous = copies[copies.indexOf(older) - 1];
  const withPlan = plan || undefined;
  if (!next) return { kind: "held", change: { ...change, why: NEW_PRICE_LAST } };
  if (!holds(newer.lines, afterNumbers, withPlan) || !holds(next.lines, afterNumbers, withPlan)) return { kind: "held", change: { ...change, why: NEW_PRICE_ONCE } };
  if (previous && !(holds(older.lines, beforeNumbers, withPlan) && holds(previous.lines, beforeNumbers, withPlan))) return { kind: "held", change: { ...change, why: OLD_PRICE_ONCE } };
  return { kind: "kept", change };
}

/** The pages whose copies are compared, in the order they are numbered. */
export const PAGE_ORDER: readonly HistoryPage[] = HISTORY_PAGES;
