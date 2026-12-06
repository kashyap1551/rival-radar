import type { GroqClient } from "../ai/groq";
import { chooseLines, cutAtWord, onlyIn } from "../day0/text";
import { numberPages, type NumberedPage } from "../facts/lines";
import { numbersIn } from "../facts/rules";
import { dateInWords } from "../facts/words";
import { PAGE_NAME, type PageRecord } from "../facts/types";
import type { Mode } from "../intake/types";
import { changesAnswerSchema } from "./answer";
import { judgeChange, type DraftChange } from "./judge";
import { CHANGES, changesJob } from "./prompts";
import { HISTORY_PAGES, type CopyInfo, type HeldChange, type HistoryChange, type HistoryCounts, type HistoryOutcome, type RefusedChange } from "./types";

// The history step for one competitor (RR-03, part D): the copies of its pages, the lines that differ between two copies in a row, one AI call
// that points at those lines, and the code's rules (judge.ts). Every competitor ends with a dated list of changes, "the pages did not change",
// or the reason no history could be read (part D4).

/** About how many tokens of lines are shown to the AI in all: the allowance is small (8,000 tokens a minute). */
export const SHOWN_TOKENS = 2_000;
/** The most changes the AI is asked for, and the most that are checked. */
export const MAX_CHANGES = 12;

export type HistoryInput = { competitor: string; domain: string; mode: Mode; copies: readonly PageRecord[]; /** What was said while the copies were read. */ notes?: readonly string[] };
export type HistoryLimits = { timeoutMs?: number; deadlineAt?: number };

const MORE_THAN_MAX = (given: number) => `The AI gave ${given} changes; the first ${MAX_CHANGES} were checked.`;
const ONE_COPY = "Only one copy of each page could be read, so there is nothing to compare.";

const emptyCounts = (): HistoryCounts => ({ aiChanges: 0, refusedByCode: 0, held: 0, kept: 0, pairs: 0, pairsChanged: 0 });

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

/** For each copy, the lines that are not in the copy before it or not in the copy after it, with the lines around them. */
function changedLines(numbered: readonly NumberedPage[]): { marks: Map<NumberedPage, number[]>; pairs: number; pairsChanged: number } {
  const marks = new Map<NumberedPage, number[]>();
  let pairs = 0;
  let pairsChanged = 0;
  for (const kind of HISTORY_PAGES) {
    const group = numbered.filter((n) => n.page.kind === kind);
    group.forEach((copy, i) => {
      const found = new Set<number>();
      const next = group[i + 1];
      if (next) {
        pairs++;
        const gone = onlyIn(copy.lines, next.lines);
        const added = onlyIn(next.lines, copy.lines);
        if (gone.length > 0 || added.length > 0) pairsChanged++;
        gone.forEach((n) => found.add(n));
      }
      const previous = group[i - 1];
      if (previous) onlyIn(copy.lines, previous.lines).forEach((n) => found.add(n));
      if (found.size === 0) return;
      // The lines around a changed line carry the plan's name and what the price is for: two before, one after, never a blank line.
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
      marks.set(copy, [...filled].filter((k) => copy.lines[k].trim()).sort((a, b) => a - b));
    });
  }
  return { marks, pairs, pairsChanged };
}

const copyLabel = (copy: NumberedPage) => `${PAGE_NAME[copy.page.kind].toUpperCase()}, ${copy.page.fromArchive ? "archived copy" : "the page today"} of ${copy.page.capturedAt.slice(0, 10)}`;

/** What the AI is shown: the list of copies, then for each copy that has changed lines, those lines with their numbers. */
export function showChanges(numbered: readonly NumberedPage[], marks: ReadonlyMap<NumberedPage, number[]>, budget = SHOWN_TOKENS): string {
  const order = HISTORY_PAGES.flatMap((kind) => {
    const group = numbered.filter((n) => n.page.kind === kind);
    return group.length === 0 ? [] : [`Copies of the ${PAGE_NAME[kind]}, oldest first: ${group.map((c) => `${c.page.capturedAt.slice(0, 10)} (lines ${c.first} to ${c.first + c.lines.length - 1})`).join(", ")}.`];
  });
  const shown = numbered.filter((copy) => (marks.get(copy)?.length ?? 0) > 0);
  const share = Math.max(150, Math.floor(budget / Math.max(1, shown.length)));
  const blocks = shown.map((copy) => {
    const at = marks.get(copy)!;
    const texts = at.map((k) => copy.lines[k].trim());
    const out: string[] = [];
    let previous = -2;
    for (const j of chooseLines(texts, share, 0)) {
      if (at[j] !== previous + 1) out.push("[...]");
      out.push(`[${copy.first + at[j]}] ${cutAtWord(texts[j], 300)}`);
      previous = at[j];
    }
    return `=== ${copyLabel(copy)} (lines ${copy.first} to ${copy.first + copy.lines.length - 1}) ===\n${out.join("\n")}`;
  });
  return [order.join("\n"), ...blocks].join("\n\n");
}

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
  const { marks, pairs, pairsChanged } = changedLines(numbered);
  counts.pairs = pairs;
  counts.pairsChanged = pairsChanged;
  const between = whenText(copies);
  const range = rangeText(copies);

  // Copies that are the same line for line: nothing to ask. No tokens are used.
  if (pairsChanged === 0) {
    outcome.summary = `The pages did not change between ${between}.`;
    return outcome;
  }

  const { data } = await deps.ai.chat({
    job: changesJob(mode),
    label: `history changes for ${competitor}`,
    system: CHANGES.system,
    user: CHANGES.user(competitor, showChanges(numbered, marks)),
    schema: changesAnswerSchema,
    maxCompletionTokens: CHANGES.maxCompletionTokens,
    timeoutMs: deps.limits?.timeoutMs,
    deadlineAt: deps.limits?.deadlineAt,
  });

  // The same change twice (the same kind, plan, lines and amounts) is one change. A second change on the same lines with other amounts is not.
  const seen = new Set<string>();
  const unique = data.changes.filter((c: DraftChange) => {
    const key = [c.kind, (c.plan ?? "").toLowerCase(), c.before_first, c.after_first, numbersIn(c.before_text).join(","), numbersIn(c.after_text).join(",")].join("|");
    return seen.has(key) ? false : (seen.add(key), true);
  });
  if (unique.length > MAX_CHANGES) notes.push(MORE_THAN_MAX(unique.length));
  const asked = unique.slice(0, MAX_CHANGES);
  counts.aiChanges = asked.length;

  const kept: HistoryChange[] = [];
  const held: HeldChange[] = [];
  const dropped: RefusedChange[] = [];
  for (const draft of asked) {
    const judged = judgeChange(draft, numbered);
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
