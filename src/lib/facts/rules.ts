import { isLongEnough, normalize } from "../evidence/verify";
import type { FactField } from "../report/types";
import { pageOfLine, type NumberedPage } from "./lines";
import type { DropReason, PageRecord } from "./types";

// The rules that decide whether a claim of the AI is kept (RR-02, part C3). Code, not AI. A claim is a sentence and the first and last
// line it rests on; the quote is copied by code from those lines, so the AI never writes one.

export type FactPage = PageRecord;

/** What the AI gives for one claim. */
export type DraftClaim = { field: FactField; text: string; first: number; last: number; plan?: string };

/** The longest quote. A longer span of lines is cut down to the shortest run that holds the claim's numbers and plan name (RR-03). */
export const MAX_QUOTE = 300;

// ── Numbers ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A number as plain digits: "₹1,100" gives "1100", "$19.99" gives "19.99", "19.90" gives "19.9". Digits stuck to letters ("B2B", "v2") are not numbers. */
const NUMBER = /(?<![\p{L}\p{N}]|\p{N}[.,])\d+(?:,\d+)*(?:\.\d+)?/gu;

export const canonicalNumber = (raw: string): string => String(Number(raw.replace(/,/g, "")));

export const numbersIn = (text: string): string[] => [...text.matchAll(NUMBER)].map((m) => canonicalNumber(m[0]));

// ── Absence ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Words that say something is missing: "no free plan", "does not offer", "not mentioned". A page cannot prove it, only fail to show it. */
const ABSENT =
  /\b(?:there (?:is|are) no|has no|have no|offers? no|no (?:free|public|published|listed|visible|fixed|pricing|trial|plan)|(?:does|do|did) not (?:offer|have|include|mention|list|publish|provide|show|state)|(?:doesn['’]t|don['’]t|didn['’]t) (?:offer|have|include|mention|list|publish|provide|show|state)|not (?:mentioned|available|offered|listed|published|found|stated|shown|specified)|without (?:a |an )?(?:free|trial|public))\b/i;

export const statesAbsence = (text: string): boolean => ABSENT.test(text);

/** What a claim that says "no free plan" or "no free trial" was about, in the words of a "not found" line. */
export function absentThings(field: FactField, text: string): string[] {
  const plan = /\bfree (?:plan|tier|version)|freemium/i.test(text);
  const trial = /\btrial/i.test(text);
  if (plan || trial) return [...(plan ? ["a free plan"] : []), ...(trial ? ["a free trial"] : [])];
  return [field === "trial" ? "a free trial" : "a free plan"];
}

// ── The plan ────────────────────────────────────────────────────────────────────────────────────────────────────────

const planWords = (plan: string) => normalize(plan).replace(/\b(?:plan|tier|package|edition)\b/g, " ").replace(/\s+/g, " ").trim();

/** Is the plan's name in the quote, as a whole word or words? "Pro" is not in "Professional". */
export function planInQuote(plan: string, quote: string): boolean {
  const wanted = planWords(plan);
  if (!wanted) return false;
  const escaped = wanted.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "u").test(normalize(quote));
}

// ── Copying the quote ───────────────────────────────────────────────────────────────────────────────────────────────

function pieceAround(line: string, at: number): string {
  let start = Math.max(0, at - 100);
  if (start > 0) {
    const space = line.indexOf(" ", start);
    start = space === -1 ? start : space + 1;
  }
  let piece = line.slice(start, start + MAX_QUOTE);
  if (start + MAX_QUOTE < line.length) {
    const space = piece.lastIndexOf(" ");
    if (space > MAX_QUOTE / 2) piece = piece.slice(0, space);
  }
  return piece.trim();
}

/**
 * The quote for lines `first` to `last` of one page, copied from them: the lines joined with a space. When that is longer than 300
 * characters (RR-03, part B2) it is cut to the shortest run of those lines, of at most 300 characters, that holds every number of the
 * claim and, when the claim names a plan, the plan's name: so the name comes with the price. If no run holds both, the shortest run that
 * holds the numbers (the plan rule then refuses the claim, with that quote to show). If none holds the numbers, the one line that holds
 * most of them (the first line when the claim has none), and for a line that is itself longer, the piece of it around the first of
 * those numbers.
 */
export function copyQuote(lines: readonly string[], claimText: string, plan?: string): string {
  const clean = lines.map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  const joined = clean.join(" ");
  if (joined.length <= MAX_QUOTE) return joined;

  const wanted = [...new Set(numbersIn(claimText))];
  const named = plan?.trim() ? plan : "";
  const inLine = clean.map((line) => new Set(numbersIn(line)));

  /** The shortest run of lines, at most 300 characters, that holds all the numbers and (when asked) the plan's name, and ends on a number; the later of two equal ones. */
  function shortestRun(withPlan: boolean): string | null {
    let best: string | null = null;
    for (let i = 0; i < clean.length; i++) {
      const have = new Set<string>();
      let text = "";
      for (let j = i; j < clean.length; j++) {
        text = j === i ? clean[j] : `${text} ${clean[j]}`;
        if (text.length > MAX_QUOTE) break;
        for (const n of inLine[j]) have.add(n);
        if (!wanted.every((n) => have.has(n))) continue;
        if (withPlan && !planInQuote(named, text)) continue;
        // The run ends on a line that holds one of the numbers: a plan's name counts when it comes before the price, not after it,
        // where it belongs to the next plan.
        if (wanted.length > 0 && !wanted.some((n) => inLine[j].has(n))) continue;
        if (!best || text.length <= best.length) best = text;
        break;
      }
    }
    return best;
  }

  if (named || wanted.length > 0) {
    const run = (named ? shortestRun(true) : null) ?? (wanted.length > 0 ? shortestRun(false) : null);
    if (run) return run;
  }

  let best = -1;
  let bestCount = 0;
  clean.forEach((line, i) => {
    const count = wanted.filter((n) => inLine[i].has(n)).length;
    if (count > bestCount) [best, bestCount] = [i, count];
  });
  const line = best >= 0 ? clean[best] : (clean[0] ?? "");
  if (line.length <= MAX_QUOTE) return line;
  const at = best >= 0 ? [...line.matchAll(NUMBER)].find((m) => wanted.includes(canonicalNumber(m[0])))?.index : 0;
  return pieceAround(line, at ?? 0);
}

// ── The plan's name on the line above (RR-04, answer 1c) ───────────────────────────────────────────────────────────

/** A line with an amount of money in it: a currency sign next to a number, or a number next to a currency word. */
const AMOUNT = /[$€£₹¥]\s?\d|(?<![\p{L}])(?:USD|EUR|GBP|INR|Rs\.?)\s?\d|\d\s?(?:USD|EUR|GBP|INR|Rs\.?)(?![\p{L}])/iu;

/** Does the line show an amount of money? */
export const hasAmount = (line: string): boolean => AMOUNT.test(line);

/** Is the line exactly the plan's name (and nothing else), once case, quote marks and the word "plan" are set aside? "Pro" is not "Pro features". */
export function isExactly(plan: string, line: string): boolean {
  const wanted = planWords(plan);
  return wanted !== "" && planWords(line) === wanted;
}

// ── The plan's name above the price (RR-07, part B1, used by the facts step too since RR-08, part B2) ─────────────────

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

/** The index of the nearest line above `index` that is not blank, or -1. */
const lineAbove = (lines: readonly string[], index: number): number => {
  let at = index - 1;
  while (at >= 0 && !lines[at].trim()) at--;
  return at;
};

/**
 * The plan's name as a heading above the cited lines (RR-04, answer 1c; the heading rule of RR-07 part B1 since RR-08, part B2): the nearest line
 * above `firstIndex` that holds the claim's own plan name, at most 3 lines up (blank lines do not count), a heading of at most 60 characters with no
 * amount in it, with no other plan's name or any amount between it and the cited lines (`planHeadingAbove`). The claim's plan must be one of the plan
 * names the AI gave for this competitor (`plans`, which are also the other plans' names that stop the search). It is not used when a line with an
 * amount stands directly above the name itself: there the name follows its price ("$19", "Startup", "$29", "Organization"), and the line above a
 * price is the name of the plan before it. A name that comes after a price is never used. Returns the index of that line in `lines`, or null when
 * there is no such line.
 */
export function planLineAbove(lines: readonly string[], firstIndex: number, plan: string, plans: readonly string[]): number | null {
  if (!plan.trim() || !plans.some((name) => isExactly(name, plan))) return null;
  const at = planHeadingAbove(lines, firstIndex, plan, plans);
  if (at === null) return null;
  const before = lineAbove(lines, at);
  return before >= 0 && hasAmount(lines[before]) ? null : at;
}

// ── The decision ────────────────────────────────────────────────────────────────────────────────────────────────────

export type Judged =
  | { kind: "kept"; quote: string; page: NumberedPage; lines: [number, number] }
  | { kind: "refused"; reason: DropReason; quote?: string }
  /** The claim says that something is absent: it is not a claim but a "not found". `what`: the things it was about. */
  | { kind: "not_found"; what: string[] };

/** Does the claim stand on its lines? Applies the rules of part C3 in this order, and the first that fails is the reason. */
export function judgeClaim(draft: DraftClaim, numbered: readonly NumberedPage[], plans: readonly string[] = []): Judged {
  // 1. A free plan or trial that is "not there" is a not-found answer, whatever the lines say.
  if ((draft.field === "free_tier" || draft.field === "trial") && statesAbsence(draft.text)) return { kind: "not_found", what: absentThings(draft.field, draft.text) };

  // 2. The lines must be on one page.
  const [lo, hi] = draft.first <= draft.last ? [draft.first, draft.last] : [draft.last, draft.first];
  const page = pageOfLine(numbered, lo);
  if (!page || pageOfLine(numbered, hi) !== page) return { kind: "refused", reason: "lines_not_found" };
  const cited = page.lines.slice(lo - page.first, hi - page.first + 1);
  let quote = copyQuote(cited, draft.text, draft.plan);
  let from = lo;
  // The plan's name is a heading above the lines the AI cited, at most 3 lines up (RR-04, answer 1c; RR-08, part B2): the quote takes it, still within 300 characters.
  if (draft.plan?.trim() && !planInQuote(draft.plan, quote)) {
    const at = planLineAbove(page.lines, lo - page.first, draft.plan, plans);
    if (at !== null) {
      // From the heading down to the last cited line, so that the quote is one unbroken piece of the page, also when lines stand between the name and the price.
      const withName = copyQuote(page.lines.slice(at, hi - page.first + 1), draft.text, draft.plan);
      if (planInQuote(draft.plan, withName)) [quote, from] = [withName, page.first + at];
    }
  }

  // 3. The quote must say something (the rule of RR-00: 8 characters, or 2 with a digit).
  if (!isLongEnough(quote)) return { kind: "refused", reason: "quote_too_short", quote };

  // 4. Every number and amount in the claim must be in the quote.
  const inQuote = new Set(numbersIn(quote));
  if (numbersIn(draft.text).some((n) => !inQuote.has(n))) return { kind: "refused", reason: "number_not_in_quote", quote };

  // 5. A plan claim names its plan, and the name is in the quote. Any other claim that names a plan has it in the quote too.
  const plan = draft.plan?.trim() ?? "";
  if (draft.field === "plan" && !plan) return { kind: "refused", reason: "plan_not_named", quote };
  if (plan && !planInQuote(plan, quote)) return { kind: "refused", reason: "plan_not_in_quote", quote };

  // 6. "Not offered" cannot be shown by a quote that does not say it.
  if (statesAbsence(draft.text) && !statesAbsence(quote)) return { kind: "refused", reason: "states_absence", quote };

  return { kind: "kept", quote, page, lines: [from, hi] };
}
