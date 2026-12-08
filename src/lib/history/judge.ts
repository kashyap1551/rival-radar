import { containsQuote, isLongEnough, normalize } from "../evidence/verify";
import { pageOfLine, type NumberedPage } from "../facts/lines";
import { copyQuote, HEADING_CHARS, MAX_QUOTE, NAME_LINES_UP, numbersIn, planHeadingAbove, planInQuote } from "../facts/rules";
import type { PageKind } from "../facts/types";
import type { ChangesAnswer } from "./answer";
import { HISTORY_PAGES, type CitedLines, type HeldChange, type HistoryChange, type HistoryDropReason, type HistoryPage } from "./types";

// The rules that decide whether a change of the AI is kept (RR-03, parts D2 and D3). Code, not AI. The AI points at lines of two copies in a row;
// code copies both quotes, applies the number and plan rules of RR-02 to each side, and then Rule 5 for prices (PRD section 9, rule 5).

export type DraftChange = ChangesAnswer["changes"][number];

export type Judged =
  | { kind: "kept"; change: HistoryChange }
  /** A price change that Rule 5 does not count yet. */
  | { kind: "held"; change: HeldChange }
  | { kind: "refused"; reason: HistoryDropReason; before?: string; after?: string; cited?: CitedLines };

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

/** An amount with decimals and separators ("43.20", "1,00,000", "1.234,50"), and the same as a price, with its currency before or after it. */
const AMOUNT = String.raw`\d+(?:[.,]\d+)*`;
const PRICE = String.raw`(?:(?:(?:[a-z]{1,2})?\$|[€£₹¥]|(?<![\p{L}])(?:Rs\.?|INR|USD|EUR|GBP))\s?${AMOUNT}|${AMOUNT}\s?(?:[€£₹]|(?:USD|EUR|GBP|INR)(?![\p{L}])))`;

/** A count of days, weeks, months or years, in digits or words. */
const NUM = String.raw`(?:\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)`;
/** The terms an introductory price runs for when it is said as "the first …". Days are left out: a free trial is counted in them. */
const FIRST_TERM = String.raw`(?:weeks?|months?|years?|billing (?:cycles?|periods?))`;

/** Words of a discount, a coupon or an offer: a price shown with them is a promotion, not the plan's price (RR-04, part B2; "was … now" of RR-16b; introductory offers of RR-17 and RR-17b). A saving ("Save …", "3 months free") is read below. */
const PROMOTION = new RegExp(
  [
    String.raw`\b\d+(?:\.\d+)?\s?%\s?(?:off|discount)`,
    String.raw`(?<![\p{L}\p{N}])-\s?\d+(?:\.\d+)?\s?%`,
    String.raw`\b(?:coupon|promo(?:tion(?:al)?)?|discount(?:ed)?|limited[- ]time|introductory|special offer|off for (?:the )?(?:first )?\d+)\b`,
    // The usual price beside today's: "Usually £16 Now £1.60", "Was $20, now $12". A price must follow each word.
    String.raw`\b(?:was|usually)\b\s*:?\s*${PRICE}[^$€£₹¥]{0,40}?\bnow\b\s*:?\s*(?:(?:only|just)\s+)?${PRICE}`,
    // A price for a while, then another: "£1.60 for 3 months, then £16". A price must stand on both sides, so "£750 for one month" is a price, and "Free for 14 days, then $12" is a trial.
    String.raw`${PRICE}(?:(?!\bfree\b)[^$€£₹¥]){0,40}?\bfor\s+(?:(?:the|your)\s+)?(?:first\s+)?${NUM}[\s-]+(?:days?|weeks?|months?|years?)\b[\s,.;]*(?:and\s+)?then\b[^$€£₹¥]{0,30}?${PRICE}`,
    // "for your first 3 months", "for the first year".
    String.raw`\bfor\s+(?:(?:the|your)\s+)?first\s+(?:${NUM}\s+)?${FIRST_TERM}\b`,
    String.raw`\bhalf[- ]price\b`,
    // "First month free", "Your first 3 months are free".
    String.raw`\bfirst\s+(?:${NUM}\s+)?${FIRST_TERM}\s+(?:(?:is|are)\s+)?free\b`,
    // A price for the first days (RR-17b): "$1 for your first 30 days". Without a price before it, or with "free" between, it is a trial.
    String.raw`${PRICE}(?:(?!\bfree\b|[.!?]\s)[^$€£₹¥]){0,40}?\bfor\s+(?:(?:the|your)\s+)?first\s+(?:${NUM}[\s-]+)?days?\b`,
    // The first weeks or months, then their price: "first 3 months £1.60". A comma does not join them, so "the first 14 days, $12 after" stays a trial.
    String.raw`\bfirst\s+(?:${NUM}\s+)?(?:days?|${FIRST_TERM})\s*[:–—-]?\s*(?:(?:for|at|just|only)\s+)*${PRICE}`,
    // A price for a while, with the later one after it: "£1.60 for 3 months, £16 after".
    String.raw`${PRICE}(?:(?!\bfree\b)[^$€£₹¥]){0,40}?\bfor\s+(?:(?:the|your)\s+)?(?:first\s+)?${NUM}[\s-]+(?:days?|weeks?|months?|years?)\b[\s,.;]*(?:and\s+)?${PRICE}[^$€£₹¥]{0,30}?\b(?:after(?:wards)?|thereafter|after that)\b`,
    // An offer for a day or a week, whatever billing is named beside it.
    String.raw`\b(?:today only|only today|this (?:week|weekend|month) only)\b`,
  ].join("|"),
  "iu",
);

/** Months given away: "3 months free". Not "3 months free trial", which is a trial. */
const MONTHS_FREE = String.raw`(?<![\p{N}.,$€£₹¥])\b(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+months?\s+free\b(?![\s-]*trial)`;

/** Money or a share saved: "Save £43.20", "Save 20%", "3 months free". A bare number counts when it is one digit ("save 5"), so that "save 10 hours" is not read as a discount. */
const SAVING = new RegExp(String.raw`\bsave\s+(?:up to\s+)?(?:${PRICE}|${AMOUNT}\s?%|\d\b)|${MONTHS_FREE}`, "giu");

// A saving for paying by the year is the plan's standing offer, not a discount on its monthly price (RR-17, part C). The words beside the amount must say so:
// a saving that does not clearly name the billing stays a promotion, as a false change costs more than a true one left out.
const ANNUAL = String.raw`(?:annual(?:ly)?|yearly)`;
const BILLING = String.raw`(?:billing|plans?|payments?|subscriptions?|pricing)`;
/** What may stand between the amount of a saving and the words about the billing. */
const SAVED_ON = String.raw`^(?:\s+months?(?:\s+free)?)?(?:\s+(?:a|per|each)\s+(?:year|user|seat))?(?:\s+off)?[\s,(:–—-]*`;
/** The saving for those who pay by the year: "with annual billing", "when you pay yearly", "on annual plans". */
const IF_ANNUAL = String.raw`(?:with|on|by|when|if)\s+(?:you\s+)?(?:(?:pay|paying|billed|billing|choose|choosing|switch to|switching to|go|going)\s+)?(?:(?:an?|the|our)\s+)?${ANNUAL}\b(?:\s+${BILLING}\b)?`;
/** After the amount: the same, or "(billed annually)", "annual billing". */
const ANNUAL_AFTER = new RegExp(String.raw`${SAVED_ON}(?:${IF_ANNUAL}|(?:billed|paid)\s+${ANNUAL}\b|${ANNUAL}\s+${BILLING}\b)`, "iu");
/** Before "save", and joined to it: "Annual billing: save", "Pay annually and save", "Billed yearly (save". */
const ANNUAL_BEFORE = new RegExp(String.raw`\b${ANNUAL}(?:\s+${BILLING})?\s*(?:(?:and|&|to)\s|[:(,|–—-])\s*$`, "iu");
/** A saving over a few weeks or months, or on the first ones, is an offer, whatever billing is named before it. */
const FOR_A_WHILE = new RegExp(String.raw`^(?:\s+off)?\s*(?:over|for|on|in)\s+(?:(?:the|your)\s+)?(?:first\b|${NUM}\s+(?:days?|weeks?|months?)\b)`, "iu");

/** Does the text speak of a saving that is not one for paying by the year? */
const speaksOfSaving = (text: string): boolean =>
  [...text.matchAll(SAVING)].some((saving) => {
    const after = text.slice(saving.index + saving[0].length);
    return !ANNUAL_AFTER.test(after) && !(ANNUAL_BEFORE.test(text.slice(0, saving.index)) && !FOR_A_WHILE.test(after));
  });

/** Does the text speak of a discount or an offer? */
export const speaksOfPromotion = (text: string): boolean => PROMOTION.test(text) || speaksOfSaving(text);

// ── How a plan bills (RR-17b, part B1) ──
// "$12 per month" and "$10 per month billed annually" are two ways to pay, not a price that fell. Read from words only: those that say how the plan is billed,
// and the period that stands beside a price. "20 invoices per month" and "annual accounts" are neither.

/** The saving offered for paying by the year is about the other way to pay, so it says nothing about how the price beside it is billed. */
const SAVING_IF_ANNUAL = new RegExp(String.raw`${SAVED_ON}${IF_ANNUAL}`, "iu");
const PAY_AND_SAVE = new RegExp(String.raw`\b(?:pay|paying|go|choose|switch to)\s+(?:an?\s+)?${ANNUAL}(?:\s+${BILLING})?\s+(?:and|&|to)\s+save\b`, "giu");

function withoutAnnualInvitations(text: string): string {
  let out = text.replace(PAY_AND_SAVE, " ");
  for (const saving of [...out.matchAll(SAVING)].reverse()) {
    const end = saving.index + saving[0].length;
    const invitation = SAVING_IF_ANNUAL.exec(out.slice(end));
    if (invitation) out = `${out.slice(0, saving.index)} ${out.slice(end + invitation[0].length)}`;
  }
  return out;
}

const BILLED = String.raw`\b(?:billed|charged|paid|invoiced|payable|renews?|renewed|pay|paying)\s+(?:(?:once|up ?front)\s+)?(?:(?:as|at)\s+)?(?:${PRICE}\s+)?`;
const TERMS = String.raw`(?:billing|basis|plans?|payments?|subscriptions?|pricing|price|licen[cs]es?|commitment|contract|term)`;
const BILLED_YEARLY = new RegExp(String.raw`${BILLED}(?:${ANNUAL}\b|(?:an?|per|each|every)\s+(?:year|12\s+months)\b)|\b(?:${ANNUAL}|(?:1|one)[- ]year|12[- ]months?)\s+${TERMS}\b`, "iu");
const BILLED_MONTHLY = new RegExp(String.raw`${BILLED}(?:monthly\b|(?:a|per|each|every)\s+month\b)|\bmonthly\s+${TERMS}\b|\bmonth[- ](?:to|by)[- ]month\b`, "iu");
/** The two words side by side are a choice or a switch: "billed monthly or annually", "Monthly Annually". */
const EITHER = new RegExp(String.raw`\bmonthly\s*(?:or|and|&|/|\|)?\s*${ANNUAL}\b|\b${ANNUAL}\s*(?:or|and|&|/|\|)?\s*monthly\b`, "iu");

/** "monthly reports" and "yearly tax return" are things the plan does, not how its price is billed. */
const NOT_A_THING = String.raw`(?!\s+(?:accounts?|returns?|tax|reports?|invoices?|statements?|summar|filings?|reviews?|updates?|payroll|budgets?|transactions?))`;

/** The words of a period, after a price ("£12/mo", "$39 per seat per month", "₹750 for one month") or before it ("1 Month ₹ 750", "Annual: €99"). */
const periodBeside = (after: string, before: string) =>
  new RegExp(String.raw`${PRICE}(?:(?![.!?]\s)[^$€£₹¥\d]){0,40}?(?:${after})|\b(?:${before})\s*[:–—-]?\s*${PRICE}`, "iu");
const PER_MONTH = periodBeside(
  String.raw`(?:/\s*|\b(?:per|a|each|every)\s+(?:calendar\s+)?)(?:month|mo|mth)\b|/\s*m\b|\bmonthly\b${NOT_A_THING}|(?<![\p{L}])pc?m\b|\bfor\s+(?:1|one|a)\s+month\b|(?:/\s*)?\b(?:1|one)\s+month\b`,
  String.raw`monthly|per month|(?:1|one)\s+month`,
);
const PER_YEAR = periodBeside(
  String.raw`(?:/\s*|\b(?:per|a|each|every)\s+)(?:year|yr|annum)\b|\b${ANNUAL}\b${NOT_A_THING}|\bp\.\s?a\.|\bfor\s+(?:(?:1|one|a)\s+year|12\s+months)\b|(?:/\s*)?\b(?:(?:1|one)\s+year|12\s+months)\b`,
  String.raw`${ANNUAL}|annual price|per year|(?:1|one)\s+year|12\s+months`,
);

export type Billing = "monthly" | "annual" | "both" | "unsaid";

/** How the words say a price is billed, and whether they show it as an amount for each month. */
export function billingOf(text: string): { billing: Billing; perMonth: boolean } {
  const own = withoutAnnualInvitations(text.replace(/\s+/g, " "));
  const perMonth = PER_MONTH.test(own);
  const perYear = PER_YEAR.test(own);
  const yearly = BILLED_YEARLY.test(own);
  const monthly = BILLED_MONTHLY.test(own);
  const billing: Billing =
    EITHER.test(own) || (monthly && (yearly || perYear)) || (!yearly && perYear && perMonth) ? "both" : yearly || perYear ? "annual" : monthly || perMonth ? "monthly" : "unsaid";
  return { billing, perMonth };
}

/** Do two sides name the same billing? A side that names both cannot say which one its price is. A yearly plan shown by the month on one side and by the year on the other is not the same either. */
export function sameBilling(before: string, after: string): boolean {
  const [a, b] = [billingOf(before), billingOf(after)];
  return a.billing !== "both" && a.billing === b.billing && (a.billing !== "annual" || a.perMonth === b.perMonth);
}

/** A line that only goes on about the price above it: "billed annually", "per user per month", "/month". */
const BILLING_NOTE = new RegExp(String.raw`^[("*\s]*(?:/|(?:per|a month|a year|each|billed|charged|paid|when|monthly|annually|yearly|annual billing|with annual|on annual|GBP|USD|EUR|INR|\+\s?VAT|ex\.? VAT)\b|${PRICE}\s+(?:billed|charged|paid)\b)`, "iu");

/** A side's quote and, when the cited lines end at the price, up to 2 notes about its billing on the lines just below. */
function withBillingNotes(copy: NumberedPage, last: number, quote: string): string {
  const notes: string[] = [];
  for (const line of copy.lines.slice(last - copy.first + 1).map((l) => l.trim()).filter(Boolean)) {
    if (notes.length === 2 || line.length > 80 || !BILLING_NOTE.test(line)) break;
    notes.push(line);
  }
  return [quote, ...notes].join(" ");
}

/**
 * The copies that the AI was shown for this call, when it was shown one pair (RR-04, part B): the change's two sides must be these two copies.
 * Without it, any two copies of one page in a row are accepted.
 */
export type AskedPair = { older: NumberedPage; newer: NumberedPage };

// ── The plan's name above the price (RR-07, part B1; the rule itself lives in src/lib/facts/rules.ts since RR-08, part B2, so that the facts step uses the same one) ──

export { HEADING_CHARS, NAME_LINES_UP, planHeadingAbove };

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
  // The lines the AI cited, kept on a refusal (RR-12, part D).
  const cited: CitedLines = { before: [bLo, bHi], after: [aLo, aHi] };

  // 1. Each side is in one copy.
  const older = pageOfLine(numbered, bLo);
  const newer = pageOfLine(numbered, aLo);
  if (!older || !newer || pageOfLine(numbered, bHi) !== older || pageOfLine(numbered, aHi) !== newer) return { kind: "refused", reason: "lines_not_found", cited };

  // 2. The two copies are of one page and next to each other in time.
  const at = numbered.indexOf(older);
  if (numbered[at + 1] !== newer || older.page.kind !== newer.page.kind) return { kind: "refused", reason: "not_consecutive", cited };
  // ...and, when the AI was shown one pair, they are that pair: lines of any other copy are not what it was asked about.
  if (asked && (older !== asked.older || newer !== asked.newer)) return { kind: "refused", reason: "not_consecutive", cited };

  const plan = draft.plan?.trim() ?? "";
  let beforeQuote = copyQuote(older.lines.slice(bLo - older.first, bHi - older.first + 1), draft.before_text, plan || undefined);
  let afterQuote = copyQuote(newer.lines.slice(aLo - newer.first, aHi - newer.first + 1), draft.after_text, plan || undefined);
  // A price change may stand when the plan's name is not in the cited lines but is a heading just above the price (RR-07, part B1): the quote then runs from the name to the price.
  let [bFrom, aFrom] = [bLo, aLo];
  if (draft.kind === "price" && plan) {
    ({ quote: beforeQuote, from: bFrom } = withHeading(older, bLo, bHi, beforeQuote, draft.before_text, plan, others));
    ({ quote: afterQuote, from: aFrom } = withHeading(newer, aLo, aHi, afterQuote, draft.after_text, plan, others));
  }
  const refuse = (reason: HistoryDropReason): Judged => ({ kind: "refused", reason, before: beforeQuote, after: afterQuote, cited });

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
    // Another way to pay is not another price (RR-17b, part B1).
    if (!sameBilling(withBillingNotes(older, bHi, beforeQuote), withBillingNotes(newer, aHi, afterQuote))) return refuse("billing_differs");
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
