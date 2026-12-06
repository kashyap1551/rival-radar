import { containsQuote, isLongEnough, normalize } from "../evidence/verify";
import { pageOfLine, type NumberedPage } from "../facts/lines";
import { copyQuote, MAX_QUOTE, numbersIn, planInQuote } from "../facts/rules";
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

export function judgeChange(draft: DraftChange, numbered: readonly NumberedPage[]): Judged {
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

  const plan = draft.plan?.trim() ?? "";
  const beforeQuote = copyQuote(older.lines.slice(bLo - older.first, bHi - older.first + 1), draft.before_text, plan || undefined);
  const afterQuote = copyQuote(newer.lines.slice(aLo - newer.first, aHi - newer.first + 1), draft.after_text, plan || undefined);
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

  // 5. The plan: a price or plan change names it; the name is in the quote of each side (of the newer one only, for a plan that was renamed).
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
    before: { quote: beforeQuote, sourceUrl: older.page.url, capturedAt: older.page.capturedAt, fromArchive: older.page.fromArchive, lines: [bLo, bHi] },
    after: { quote: afterQuote, sourceUrl: newer.page.url, capturedAt: newer.page.capturedAt, fromArchive: newer.page.fromArchive, lines: [aLo, aHi] },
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
