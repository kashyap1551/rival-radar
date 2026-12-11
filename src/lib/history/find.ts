import { SHAPES } from "../ai/shapes";
import { AiError, type GroqClient } from "../ai/groq";
import { chooseLines, cutAtWord, onlyIn } from "../day0/text";
import { numberPages, type NumberedPage } from "../facts/lines";
import { hasAmount, numbersIn } from "../facts/rules";
import { dateInWords } from "../facts/words";
import { PAGE_NAME, type PageRecord } from "../facts/types";
import type { Mode } from "../intake/types";
import { changesAnswerSchema } from "./answer";
import { amountsIn, judgeChange, type DraftChange, type Judged } from "./judge";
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
/** Approved by the owner, 2026-12-09 (RR-04, approved in RR-23): pairs that have a changed line worth asking about, beyond the most that are asked. */
const NOT_ASKED = (n: number) => `${n} more ${n === 1 ? "pair" : "pairs"} of copies with changes worth asking about ${n === 1 ? "was" : "were"} not asked about.`;
/** Approved by the owner, 2026-12-09 (RR-04, approved in RR-23): the AI's answer for one pair could not be used, or it ran out of time. */
const PAIR_UNUSABLE = (what: string) => `The AI's answer about ${what} could not be used.`;
const PAIR_TOO_SLOW = (what: string) => `The AI ran out of time at ${what}.`;
const PAIRS_AFTER_NOT_ASKED = "The pairs after it were not asked about.";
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

/**
 * How many non-empty lines at the top of a home page copy count as its headline and audience (RR-05, answer 6). A changed line among them makes the pair
 * worth asking about, so that a change of promise or audience is found even when it holds no amount, plan word or trial word.
 */
export const TOP_LINES = 12;

/** Is a changed line of a home page copy among its first `TOP_LINES` non-empty lines? */
function changesTop(copy: NumberedPage, changed: readonly number[]): boolean {
  if (copy.page.kind !== "home") return false;
  const top = new Set<number>();
  for (let k = 0; k < copy.lines.length && top.size < TOP_LINES; k++) if (copy.lines[k].trim()) top.add(k);
  return changed.some((k) => top.has(k));
}

/**
 * How much a pair is worth asking about: 2 when the amounts on its changed lines differ, 1 when it has amounts that do not, 0 for plan or trial
 * words only, or for a changed line at the top of the home page, -1 for none.
 */
function strengthOf(pair: Pair): number {
  const lines = [...pair.gone.map((k) => pair.older.lines[k]), ...pair.added.map((k) => pair.newer.lines[k])];
  if (!lines.some(carriesSignal) && !changesTop(pair.older, pair.gone) && !changesTop(pair.newer, pair.added)) return -1;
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

// ── One pair at a time (RR-05, answer 7) ─────────────────────────────────────────────────────────────────────────
//
// The history route asks about one pair of copies in each request, so that a wait that Groq asks for never repeats the pairs already asked. The work is
// in three parts, each of which the browser can do in its own request: `planHistory` (copies, pairs, which pairs are worth asking about: no AI),
// `askPair` (one call to the AI for one pair, and the code's rules for what it answered), and `finishHistory` (all the answers put together).

/** One pair that the AI is asked about. `key` finds the pair again in the copies of a later request; `what` says which copies, for a note. */
export type HistoryAsk = { key: string; what: string };

/** What is known before the AI is asked: plain data, so that the browser keeps it between requests. */
export type HistoryPlan = {
  competitor: string;
  domain: string;
  /** When the copies were read: a later request reads the archive for this day, so that it finds the same copies. */
  asOf: string;
  copies: CopyInfo[];
  notes: string[];
  counts: HistoryCounts;
  /** "10 January 2025 and 6 December 2026", and the same as "10 January 2025 to 6 December 2026". Empty when nothing was read. */
  between: string;
  range: string;
  asks: HistoryAsk[];
  /** Set when there is nothing to ask (no history could be read, or no pair is worth asking about): the outcome is final. */
  final: HistoryOutcome | null;
};

/** One change the AI gave for a pair, with what the code's rules made of it: kept, held back by Rule 5, or refused. */
export type PairItem = { text: string; judged: Judged };

/** What the AI's answer for one pair came to. `note`: said when the answer could not be used or came too late; the pair then has no changes. */
export type PairResult = { key: string; note: string | null; tooSlow: boolean; items: PairItem[] };

/** The plan's copies are not the copies this request read: the archive answered differently. The browser plans again. */
export class StalePlanError extends Error {
  constructor() {
    super("The pair of copies is not among the copies read now.");
    this.name = "StalePlanError";
  }
}

export const PLAN_CHANGED = "The archive's copies changed while the history was being read. Try again.";

const pairKey = (pair: Pair) => `${pair.older.page.kind}|${pair.older.page.capturedAt}|${pair.newer.page.capturedAt}`;
const pairWhat = (pair: Pair) => `the ${PAGE_NAME[pair.older.page.kind]} copies of ${pair.older.page.capturedAt.slice(0, 10)} and ${pair.newer.page.capturedAt.slice(0, 10)}`;

type Planned = { plan: HistoryPlan; numbered: NumberedPage[]; chosen: Pair[] };

export function planHistory(input: HistoryInput & { asOf?: string }): Planned {
  const { competitor, domain } = input;
  const notes = [...(input.notes ?? [])];
  const asOf = input.asOf ?? new Date().toISOString();
  const pages = comparable(input.copies);
  const empty: HistoryPlan = { competitor, domain, asOf, copies: [], notes, counts: emptyCounts(), between: "", range: "", asks: [], final: null };
  if (pages.length === 0) return { plan: { ...empty, final: unreadable({ competitor, domain }, notes.length > 0 ? notes : [ONE_COPY]) }, numbered: [], chosen: [] };

  const numbered = numberPages(pages);
  const copies: CopyInfo[] = pages.map((p) => ({ page: p.kind as CopyInfo["page"], capturedAt: p.capturedAt, url: p.url, fromArchive: p.fromArchive }));
  const all = pairsOf(numbered);
  const changedPairs = all.filter((p) => p.gone.length + p.added.length > 0);
  const counts = emptyCounts();
  counts.pairs = all.length;
  counts.pairsChanged = changedPairs.length;

  // One call for each pair with a changed line that holds an amount, a plan word or a trial word, or that is at the top of the home page (RR-04, part B1;
  // RR-05, answer 6); no call for any other pair, and none for copies that are the same line for line.
  const worth = changedPairs.map((pair) => ({ pair, strength: strengthOf(pair) })).filter((p) => p.strength >= 0);
  const chosen = [...worth].sort((a, b) => b.strength - a.strength || a.pair.older.page.capturedAt.localeCompare(b.pair.older.page.capturedAt)).slice(0, MAX_PAIRS_ASKED);
  if (worth.length > chosen.length) notes.push(NOT_ASKED(worth.length - chosen.length));
  chosen.sort((a, b) => a.pair.older.page.capturedAt.localeCompare(b.pair.older.page.capturedAt) || a.pair.older.page.kind.localeCompare(b.pair.older.page.kind));
  const pairs = chosen.map((c) => c.pair);

  const plan: HistoryPlan = { competitor, domain, asOf, copies, notes, counts, between: whenText(copies), range: rangeText(copies), asks: pairs.map((pair) => ({ key: pairKey(pair), what: pairWhat(pair) })), final: null };
  if (plan.asks.length === 0) plan.final = finishHistory(plan, []);
  return { plan, numbered, chosen: pairs };
}

/** Asks the AI about one pair and judges its answer with the code's rules. An answer that cannot be used, or comes too late, gives a pair with a note and no changes. */
async function askPlanned(planned: Planned, key: string, ctx: { competitor: string; mode: Mode; ai: Pick<GroqClient, "chat">; limits?: HistoryLimits }): Promise<PairResult> {
  const pair = planned.chosen.find((p) => pairKey(p) === key);
  if (!pair) throw new StalePlanError();
  const what = pairWhat(pair);
  let drafts: DraftChange[];
  try {
    const { data } = await ctx.ai.chat({
      job: changesJob(ctx.mode),
      label: `history changes for ${ctx.competitor}, ${what}`,
      system: CHANGES.system,
      user: CHANGES.user(ctx.competitor, showPair(pair)),
      schema: changesAnswerSchema,
      shape: SHAPES.changes,
      maxCompletionTokens: CHANGES.maxCompletionTokens,
      requireComplete: true,
      timeoutMs: ctx.limits?.timeoutMs,
      deadlineAt: ctx.limits?.deadlineAt,
    });
    drafts = data.changes;
  } catch (error) {
    // What was found for the other pairs is not lost because one answer could not be read, or ran out of time. Any other stop (a cap, a
    // refused key, a wait that Groq asks for) goes on to the route, which tells the browser.
    if (!(error instanceof AiError && (error.kind === "invalid_answer" || error.kind === "unavailable"))) throw error;
    return { key, note: error.kind === "invalid_answer" ? PAIR_UNUSABLE(what) : PAIR_TOO_SLOW(what), tooSlow: error.kind === "unavailable", items: [] };
  }
  // The same change twice (the same kind, plan, lines and amounts) is one change. A second change on the same lines with other amounts is not.
  const seen = new Set<string>();
  const unique = drafts.filter((c) => {
    const id = [c.kind, (c.plan ?? "").toLowerCase(), c.before_first, c.after_first, numbersIn(c.before_text).join(","), numbersIn(c.after_text).join(",")].join("|");
    return seen.has(id) ? false : (seen.add(id), true);
  });
  const names = unique.map((draft) => draft.plan?.trim() ?? "").filter(Boolean);
  return { key, note: null, tooSlow: false, items: unique.map((draft) => ({ text: draft.text, judged: judgeChange(draft, planned.numbered, { older: pair.older, newer: pair.newer }, names) })) };
}

/** One request's work: the plan again from the copies read now, and one call for the pair `key` of the plan the browser holds. Throws `StalePlanError` when the pair is not found. */
export async function askPair(input: HistoryInput & { asOf?: string }, key: string, deps: { ai: Pick<GroqClient, "chat">; limits?: HistoryLimits }): Promise<PairResult> {
  return askPlanned(planHistory(input), key, { competitor: input.competitor, mode: input.mode, ...deps });
}

/** All the answers put together: the dated list of changes, "no change", or what could not be confirmed. */
export function finishHistory(plan: HistoryPlan, results: readonly PairResult[]): HistoryOutcome {
  if (plan.final) return plan.final;
  const notes = [...plan.notes];
  const counts: HistoryCounts = { ...plan.counts, pairsAsked: results.length };
  const outcome: HistoryOutcome = { competitor: plan.competitor, domain: plan.domain, result: "unchanged", summary: "", changes: [], held: [], dropped: [], copies: plan.copies, counts, notes };
  // Copies that are the same line for line: nothing was asked. No tokens were used.
  if (counts.pairsChanged === 0) {
    outcome.summary = `The pages did not change between ${plan.between}.`;
    return outcome;
  }

  for (const result of results) if (result.note) notes.push(result.note);
  // At most MAX_CHANGES are checked for one competitor in all; the first ones, in the order the pairs were asked.
  const judged = results.flatMap((r) => r.items);
  if (judged.length > MAX_CHANGES) notes.push(MORE_THAN_MAX(judged.length));
  const asked = judged.slice(0, MAX_CHANGES);
  counts.aiChanges = asked.length;

  const kept: HistoryChange[] = [];
  const held: HeldChange[] = [];
  const dropped: RefusedChange[] = [];
  for (const { text, judged: j } of asked) {
    if (j.kind === "kept") kept.push(j.change);
    else if (j.kind === "held") held.push(j.change);
    else {
      counts.refusedByCode++;
      dropped.push({ text, reason: j.reason, ...(j.before ? { before: j.before } : {}), ...(j.after ? { after: j.after } : {}), ...(j.cited ? { cited: j.cited } : {}) });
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
    outcome.summary = `Found ${plural(kept.length, "change", "changes")} between ${plan.between}.${heldText}`;
  } else if (asked.length === 0) {
    outcome.result = "unchanged";
    // Approved by the owner, 2026-12-09 (RR-04, answer 4, approved in RR-23): it says what was looked at, not that the pages are the same.
    outcome.summary = `No change was found in the lines we compared (${plural(counts.pairs, "pair", "pairs")} of copies, ${plan.range}).`;
  } else {
    outcome.result = "unconfirmed";
    outcome.summary = `The pages changed between ${plan.between}, but no change could be shown with a quote from both copies.${heldText}`;
  }
  return outcome;
}

/** The whole history of one competitor in one go: plan, one call for each pair, finish. The check scripts and the free brief use this. */
export async function findChanges(input: HistoryInput, deps: { ai: Pick<GroqClient, "chat">; limits?: HistoryLimits }): Promise<HistoryOutcome> {
  const planned = planHistory(input);
  if (planned.plan.final) return planned.plan.final;
  const results: PairResult[] = [];
  for (const ask of planned.plan.asks) {
    const result = await askPlanned(planned, ask.key, { competitor: input.competitor, mode: input.mode, ...deps });
    // A call that ran out of time ends the asking: the pairs after it would run out of time too (the deadline is for the whole competitor here).
    if (result.tooSlow) {
      results.push({ ...result, note: `${result.note} ${PAIRS_AFTER_NOT_ASKED}` });
      break;
    }
    results.push(result);
  }
  return finishHistory(planned.plan, results);
}
