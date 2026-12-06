import { AiError, type GroqClient } from "../ai/groq";
import { chooseLines, cutAtWord, onlyIn } from "../day0/text";
import { numberPages, type NumberedPage } from "../facts/lines";
import { hasAmount, numbersIn } from "../facts/rules";
import { dateInWords } from "../facts/words";
import { PAGE_NAME, type PageRecord } from "../facts/types";
import type { Mode } from "../intake/types";
import { changesAnswerSchema } from "./answer";
import { amountsIn, judgeChange, type DraftChange } from "./judge";
import { CHANGES, changesJob } from "./prompts";
import { HISTORY_PAGES, type CopyInfo, type HeldChange, type HistoryChange, type HistoryCounts, type HistoryOutcome, type RefusedChange } from "./types";

// The history step for one competitor (RR-03, part D; RR-04, part B): the copies of its pages, the lines that differ between two copies in a row,
// one AI call for each pair that has a changed line worth asking about, and the code's rules (judge.ts). Every competitor ends with a dated list
// of changes, "no change was found", or the reason no history could be read.

/** About how many tokens of lines are shown to the AI for one pair of copies: the allowance is small (8,000 tokens a minute). */
export const PAIR_SHOWN_TOKENS = 600;
/**
 * The most pairs the AI is asked about for one competitor, one call each. A call costs about 1,500 tokens (the instructions are 650 of them), and the check of RR-04 has
 * 60,000 for ten competitors, seven of which have copies that differ. When more pairs qualify, the ones whose amounts differ come first, then the oldest.
 */
export const MAX_PAIRS_ASKED = 4;
/** The most changes that are checked for one competitor in all. */
export const MAX_CHANGES = 12;

export type HistoryInput = { competitor: string; domain: string; mode: Mode; copies: readonly PageRecord[]; /** What was said while the copies were read. */ notes?: readonly string[] };
export type HistoryLimits = { timeoutMs?: number; deadlineAt?: number };

const MORE_THAN_MAX = (given: number) => `The AI gave ${given} changes; the first ${MAX_CHANGES} were checked.`;
/** DRAFT (RR-04): pairs that have a changed line worth asking about, beyond the most that are asked. */
const NOT_ASKED = (n: number) => `${n} more ${n === 1 ? "pair" : "pairs"} of copies with changed prices or plans ${n === 1 ? "was" : "were"} not asked about.`;
/** DRAFT (RR-04): the AI's answer for one pair could not be used, or it ran out of time. */
const PAIR_UNUSABLE = (what: string) => `The AI's answer about ${what} could not be used.`;
const PAIR_TOO_SLOW = (what: string) => `The AI ran out of time at ${what}, so the pairs after it were not asked about.`;
const ONE_COPY = "Only one copy of each page could be read, so there is nothing to compare.";

const emptyCounts = (): HistoryCounts => ({ aiChanges: 0, refusedByCode: 0, held: 0, kept: 0, pairs: 0, pairsChanged: 0, pairsAsked: 0 });

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const day = (iso: string) => dateInWords(iso);

/** The copies of each page, oldest first, home page before pricing page: numbered across all of them. Only pages with two copies or more are compared. */
function comparable(copies: readonly PageRecord[]): PageRecord[] {
  const usable = copies.filter((c) => c.text.trim());
  return HISTORY_PAGES.flatMap((kind) => {
    const own = usable.filter((c) => c.kind === kind).sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
    return own.length >= 2 ? own : [];
  });
}

// ── Which pairs are worth asking about (RR-04, part B1) ──────────────────────────────────────────────────────────

/** Words that make a line about a plan: its price, its billing, its tier. */
const PLAN_WORD = /\b(?:plans?|tiers?|packages?|editions?|pricing|prices?|billed|billing|subscriptions?|licen[cs]es?|freemium|per (?:seat|user|member|month|year|shop|company)|annual(?:ly)?|monthly|free (?:forever|tier|version))\b|\/\s?(?:mo|month|yr|year)\b/i;
/** Words that make a line about a free trial. */
const TRIAL_WORD = /\b(?:trials?|free for \d+|money[- ]back|no credit card|try (?:it )?(?:for )?free)\b/i;

/** Does a changed line hold an amount, a plan word or a trial word? A pair with no such line is never asked about. */
export const carriesSignal = (line: string): boolean => hasAmount(line) || PLAN_WORD.test(line) || TRIAL_WORD.test(line);

/** Two copies of one page next to each other in time, and the lines that are in one and not the other (indexes in each copy's lines). */
type Pair = { older: NumberedPage; newer: NumberedPage; gone: number[]; added: number[] };

function pairsOf(numbered: readonly NumberedPage[]): Pair[] {
  return HISTORY_PAGES.flatMap((kind) => {
    const group = numbered.filter((n) => n.page.kind === kind);
    return group.slice(0, -1).map((older, i) => ({ older, newer: group[i + 1], gone: onlyIn(older.lines, group[i + 1].lines), added: onlyIn(group[i + 1].lines, older.lines) }));
  });
}

/** How much a pair is worth asking about: 2 when the amounts on its changed lines differ, 1 when it has amounts that do not, 0 for plan or trial words only, -1 for none. */
function strengthOf(pair: Pair): number {
  const lines = [...pair.gone.map((k) => pair.older.lines[k]), ...pair.added.map((k) => pair.newer.lines[k])];
  if (!lines.some(carriesSignal)) return -1;
  const before = new Set(pair.gone.flatMap((k) => amountsIn(pair.older.lines[k])));
  const after = new Set(pair.added.flatMap((k) => amountsIn(pair.newer.lines[k])));
  if (before.size + after.size === 0) return 0;
  return [...before].some((a) => !after.has(a)) || [...after].some((a) => !before.has(a)) ? 2 : 1;
}

/** The changed lines of a copy and the lines around them: two before, one after, never a blank line. They carry the plan's name and what the price is for. */
function withContext(copy: NumberedPage, found: readonly number[]): number[] {
  const filled = new Set(found);
  for (const at of found) {
    let taken = 0;
    for (let k = at - 1; k >= 0 && taken < 2; k--) {
      if (!copy.lines[k].trim()) continue;
      filled.add(k);
      taken++;
    }
    const after = copy.lines.findIndex((line, k) => k > at && line.trim() !== "");
    if (after !== -1) filled.add(after);
  }
  return [...filled].filter((k) => copy.lines[k].trim()).sort((a, b) => a - b);
}

const copyLabel = (copy: NumberedPage) => `${PAGE_NAME[copy.page.kind].toUpperCase()}, ${copy.page.fromArchive ? "archived copy" : "the page today"} of ${copy.page.capturedAt.slice(0, 10)}`;

/** What the AI is shown for one pair: the two copies, each with its changed lines and a few around them, with their numbers. */
export function showPair(pair: Pair, budget = PAIR_SHOWN_TOKENS): string {
  const share = Math.max(150, Math.floor(budget / 2));
  const block = (title: string, copy: NumberedPage, changed: readonly number[]) => {
    const at = withContext(copy, changed);
    const texts = at.map((k) => copy.lines[k].trim());
    const out: string[] = [];
    let previous = -2;
    for (const j of chooseLines(texts, share, 0)) {
      if (at[j] !== previous + 1) out.push("[...]");
      out.push(`[${copy.first + at[j]}] ${cutAtWord(texts[j], 300)}`);
      previous = at[j];
    }
    return `=== ${title}: ${copyLabel(copy)} (lines ${copy.first} to ${copy.first + copy.lines.length - 1}) ===\n${out.join("\n")}`;
  };
  const kind = PAGE_NAME[pair.older.page.kind];
  return [`Two copies of the ${kind}, taken ${pair.older.page.capturedAt.slice(0, 10)} (older) and ${pair.newer.page.capturedAt.slice(0, 10)} (newer), next to each other in time.`, block("OLDER COPY", pair.older, pair.gone), block("NEWER COPY", pair.newer, pair.added)].join("\n\n");
}

export type { Pair };

function whenText(copies: readonly CopyInfo[]): string {
  const dates = copies.map((c) => c.capturedAt).sort();
  return `${day(dates[0])} and ${day(dates[dates.length - 1])}`;
}

/** "10 January 2025 to 6 December 2026". */
function rangeText(copies: readonly CopyInfo[]): string {
  const dates = copies.map((c) => c.capturedAt).sort();
  return `${day(dates[0])} to ${day(dates[dates.length - 1])}`;
}

export function unreadable(input: Pick<HistoryInput, "competitor" | "domain">, notes: readonly string[]): HistoryOutcome {
  const why = notes.length > 0 ? notes.join(" ") : ONE_COPY;
  return { competitor: input.competitor, domain: input.domain, result: "unreadable", summary: `No history could be read. ${why}`, changes: [], held: [], dropped: [], copies: [], counts: emptyCounts(), notes: [...notes] };
}

export async function findChanges(input: HistoryInput, deps: { ai: Pick<GroqClient, "chat">; limits?: HistoryLimits }): Promise<HistoryOutcome> {
  const { competitor, domain, mode } = input;
  const notes = [...(input.notes ?? [])];
  const pages = comparable(input.copies);
  if (pages.length === 0) return unreadable({ competitor, domain }, notes.length > 0 ? notes : [ONE_COPY]);

  const numbered = numberPages(pages);
  const copies: CopyInfo[] = pages.map((p) => ({ page: p.kind as CopyInfo["page"], capturedAt: p.capturedAt, url: p.url, fromArchive: p.fromArchive }));
  const outcome: HistoryOutcome = { competitor, domain, result: "unchanged", summary: "", changes: [], held: [], dropped: [], copies, counts: emptyCounts(), notes };
  const counts = outcome.counts;
  const all = pairsOf(numbered);
  const changedPairs = all.filter((p) => p.gone.length + p.added.length > 0);
  counts.pairs = all.length;
  counts.pairsChanged = changedPairs.length;
  const between = whenText(copies);
  const range = rangeText(copies);

  // Copies that are the same line for line: nothing to ask. No tokens are used.
  if (changedPairs.length === 0) {
    outcome.summary = `The pages did not change between ${between}.`;
    return outcome;
  }

  // One call for each pair with a changed line that holds an amount, a plan word or a trial word (RR-04, part B1); no call for any other pair.
  const worth = changedPairs.map((pair) => ({ pair, strength: strengthOf(pair) })).filter((p) => p.strength >= 0);
  const chosen = [...worth].sort((a, b) => b.strength - a.strength || a.pair.older.page.capturedAt.localeCompare(b.pair.older.page.capturedAt)).slice(0, MAX_PAIRS_ASKED);
  if (worth.length > chosen.length) notes.push(NOT_ASKED(worth.length - chosen.length));
  chosen.sort((a, b) => a.pair.older.page.capturedAt.localeCompare(b.pair.older.page.capturedAt) || a.pair.older.page.kind.localeCompare(b.pair.older.page.kind));

  const drafts: { draft: DraftChange; pair: Pair }[] = [];
  for (const { pair } of chosen) {
    const what = `the ${PAGE_NAME[pair.older.page.kind]} copies of ${pair.older.page.capturedAt.slice(0, 10)} and ${pair.newer.page.capturedAt.slice(0, 10)}`;
    try {
      const { data } = await deps.ai.chat({
        job: changesJob(mode),
        label: `history changes for ${competitor}, ${what}`,
        system: CHANGES.system,
        user: CHANGES.user(competitor, showPair(pair)),
        schema: changesAnswerSchema,
        maxCompletionTokens: CHANGES.maxCompletionTokens,
        timeoutMs: deps.limits?.timeoutMs,
        deadlineAt: deps.limits?.deadlineAt,
      });
      counts.pairsAsked++;
      for (const draft of data.changes) drafts.push({ draft, pair });
    } catch (error) {
      // What was found for the other pairs is not lost because one answer could not be read, or ran out of time. Any other stop (a cap, a
      // refused key, a wait that Groq asks for) goes on to the route, which tells the browser.
      if (!(error instanceof AiError && (error.kind === "invalid_answer" || error.kind === "unavailable"))) throw error;
      counts.pairsAsked++;
      notes.push(error.kind === "invalid_answer" ? PAIR_UNUSABLE(what) : PAIR_TOO_SLOW(what));
      if (error.kind === "unavailable") break;
    }
  }

  // The same change twice (the same kind, plan, lines and amounts) is one change. A second change on the same lines with other amounts is not.
  const seen = new Set<string>();
  const unique = drafts.filter(({ draft: c }) => {
    const key = [c.kind, (c.plan ?? "").toLowerCase(), c.before_first, c.after_first, numbersIn(c.before_text).join(","), numbersIn(c.after_text).join(",")].join("|");
    return seen.has(key) ? false : (seen.add(key), true);
  });
  if (unique.length > MAX_CHANGES) notes.push(MORE_THAN_MAX(unique.length));
  const asked = unique.slice(0, MAX_CHANGES);
  counts.aiChanges = asked.length;

  const kept: HistoryChange[] = [];
  const held: HeldChange[] = [];
  const dropped: RefusedChange[] = [];
  for (const { draft, pair } of asked) {
    const judged = judgeChange(draft, numbered, { older: pair.older, newer: pair.newer });
    if (judged.kind === "kept") kept.push(judged.change);
    else if (judged.kind === "held") held.push(judged.change);
    else {
      counts.refusedByCode++;
      dropped.push({ text: draft.text, reason: judged.reason, ...(judged.before ? { before: judged.before } : {}), ...(judged.after ? { after: judged.after } : {}) });
    }
  }
  const byDate = (a: HistoryChange, b: HistoryChange) => a.after.capturedAt.localeCompare(b.after.capturedAt) || a.page.localeCompare(b.page);
  outcome.changes = kept.sort(byDate);
  outcome.held = held.sort(byDate);
  outcome.dropped = dropped;
  counts.kept = kept.length;
  counts.held = held.length;

  const heldText = held.length > 0 ? ` ${plural(held.length, "price change was", "price changes were")} held back: the new price was not seen in two copies in a row.` : "";
  if (kept.length > 0) {
    outcome.result = "changes";
    outcome.summary = `Found ${plural(kept.length, "change", "changes")} between ${between}.${heldText}`;
  } else if (asked.length === 0) {
    outcome.result = "unchanged";
    // DRAFT (RR-04, answer 4): it says what was looked at, not that the pages are the same.
    outcome.summary = `No change was found in the lines we compared (${plural(counts.pairs, "pair", "pairs")} of copies, ${range}).`;
  } else {
    outcome.result = "unconfirmed";
    outcome.summary = `The pages changed between ${between}, but no change could be shown with a quote from both copies.${heldText}`;
  }
  return outcome;
}
