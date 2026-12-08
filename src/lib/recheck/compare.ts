import { normalize } from "../evidence/verify";
import { hasAmount } from "../facts/rules";
import { CUT_NOTE, originalOf, PAGE_KINDS, PAGE_NAME, type PageKind, type PageRecord } from "../facts/types";
import { carriesSignal } from "../history/find";
import type { RecheckLine, RecheckPage } from "../report/types";
import { RECHECK_PROBLEM } from "./words";

// RR-20, part B4: the lines of a page as it was saved with the report, beside the lines of the same page read again. Code only: it says which lines changed, never what that means.
// A line that holds an amount, a plan word or a trial word (the history step's own filter) is shown; any other changed line is only counted. Every line shown is a line of one of
// the two texts, word for word. Pure.

/** The lines of a text that are not blank, as written. */
const linesOf = (text: string): string[] => text.split("\n").flatMap((line) => (line.trim() ? [line.trim()] : []));

/** One stretch in which the two texts differ: lines of the old one and lines of the new one that stand between lines that both have. */
type Stretch = { gone: string[]; added: string[] };

/**
 * The stretches that differ, in the order of the page: the lines that both texts have, in the same order, are kept, and what is left over is what changed. A line without an amount counts
 * for more than one with: plan names and headings hold the two texts together, so that a price is set beside the price that stood in its place.
 */
function stretches(old: readonly string[], now: readonly string[]): Stretch[] {
  const a = old.map(normalize);
  const b = now.map(normalize);
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) [endA, endB] = [endA - 1, endB - 1];
  const rows = endA - start;
  const cols = endB - start;
  const weight = old.slice(start, endA).map((line) => (hasAmount(line) ? 1 : 2));
  // common[i][j]: the most weight of lines that the old text from i and the new text from j can keep.
  const common = Array.from({ length: rows + 1 }, () => new Uint32Array(cols + 1));
  for (let i = rows - 1; i >= 0; i--)
    for (let j = cols - 1; j >= 0; j--) common[i][j] = Math.max(common[i + 1][j], common[i][j + 1], a[start + i] === b[start + j] ? common[i + 1][j + 1] + weight[i] : 0);

  const out: Stretch[] = [];
  let open: Stretch | null = null;
  let i = 0;
  let j = 0;
  while (i < rows || j < cols) {
    if (i < rows && j < cols && a[start + i] === b[start + j] && common[i][j] === common[i + 1][j + 1] + weight[i]) {
      open = null;
      i++;
      j++;
      continue;
    }
    if (!open) out.push((open = { gone: [], added: [] }));
    if (j >= cols || (i < rows && common[i + 1][j] >= common[i][j + 1])) open.gone.push(old[start + i++]);
    else open.added.push(now[start + j++]);
  }
  return out;
}

/** The fewest lines in a row that are taken as a part of the page that only moved. */
const MOVED_LINES = 2;

/**
 * A part of the page that left one place and stands at another, word for word, has only moved: a plan with its name and its price, say. It is taken only when it is two lines or more and
 * does not start with an amount. A price on its own, or a price and its terms, that turns up elsewhere may now belong to another plan (two plans can swap prices), so it is shown.
 */
function withoutMoved(found: readonly Stretch[]): Stretch[] {
  const out = found.map((s) => ({ gone: [...s.gone], added: [...s.added] }));
  const same = (a: string | undefined, b: string | undefined) => a !== undefined && b !== undefined && normalize(a) === normalize(b);
  for (;;) {
    let best: { gone: string[]; from: number; added: string[]; to: number; length: number } | null = null;
    for (const { gone } of out)
      for (const { added } of out)
        for (let from = 0; from < gone.length; from++)
          for (let to = 0; to < added.length; to++) {
            if (!same(gone[from], added[to]) || hasAmount(gone[from])) continue;
            let length = 1;
            while (same(gone[from + length], added[to + length])) length++;
            if (length >= MOVED_LINES && length > (best?.length ?? 0)) best = { gone, from, added, to, length };
          }
    if (!best) return out;
    best.gone.splice(best.from, best.length);
    best.added.splice(best.to, best.length);
  }
}

/** The words of a line, with every number made the same, so that a line whose price changed is still the same line. */
const wordsOf = (line: string) => new Set(normalize(line).replace(/\d+(?:[.,]\d+)*/g, "#").split(/[^\p{L}#]+/u).filter(Boolean));

function alike(one: string, other: string): number {
  const a = wordsOf(one);
  const b = wordsOf(other);
  const shared = [...a].filter((word) => b.has(word)).length;
  return a.size + b.size === 0 ? 0 : (2 * shared) / (a.size + b.size);
}

/** The old and new lines of one stretch, side by side. One line for one line is a pair; in a longer stretch only lines that share most of their words are, and the rest stand alone. */
function paired({ gone, added }: Stretch): RecheckLine[] {
  if (gone.length === 1 && added.length === 1) return [{ before: gone[0], after: added[0] }];
  const free = new Set(added.keys());
  const out: RecheckLine[] = gone.map((before) => {
    let best: number | null = null;
    for (const i of free) if (alike(before, added[i]) > 0.5 && (best === null || alike(before, added[i]) > alike(before, added[best]))) best = i;
    if (best === null) return { before, after: null };
    free.delete(best);
    return { before, after: added[best] };
  });
  return [...out, ...[...free].map((i) => ({ before: null, after: added[i] }))];
}

export function changedLines(before: string, after: string): { lines: RecheckLine[]; otherLines: number } {
  const all = withoutMoved(stretches(linesOf(before), linesOf(after))).flatMap(paired);
  const lines = all.filter((line) => (line.before !== null && carriesSignal(line.before)) || (line.after !== null && carriesSignal(line.after)));
  return { lines, otherLines: all.length - lines.length };
}

/** An address without what does not make it another page: the scheme, "www." and a closing slash. */
const place = (address: string) => {
  const url = new URL(address);
  return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/+$/, "")}${url.search}`;
};

/** What the pages route said about a page of this kind: "pricing page: not found." gives "not found". */
function noteAbout(kind: PageKind, notes: readonly string[]): string | null {
  const start = `${PAGE_NAME[kind]}: `;
  const note = notes.find((n) => n.startsWith(start) && n !== CUT_NOTE(PAGE_NAME[kind]));
  return note ? note.slice(start.length).replace(/\.$/, "") : null;
}

function whyNot(kind: PageKind, read: readonly PageRecord[], notes: readonly string[]): string {
  const said = noteAbout(kind, notes);
  if (said) return RECHECK_PROBLEM.unread(said);
  // The pricing page is looked for from the home page: without a live one it is not looked for at all, and no note says so.
  return kind === "pricing" && !read.some((p) => p.kind === "home" && !p.fromArchive) ? RECHECK_PROBLEM.noHome : RECHECK_PROBLEM.unreadNoReason;
}

export type CompareInput = {
  /** The pages as they were saved with the report, and what was said when they were read. */
  saved: readonly PageRecord[];
  savedNotes: readonly string[];
  /** The pages as the pages route has just read them, and its notes. */
  read: readonly PageRecord[];
  notes: readonly string[];
};

export function comparePages({ saved, savedNotes, read, notes }: CompareInput): RecheckPage[] {
  return PAGE_KINDS.flatMap((kind): RecheckPage[] => {
    const old = saved.find((p) => p.kind === kind);
    const now = read.find((p) => p.kind === kind);
    if (!old) {
      // A page that is there now and was not then has nothing to be compared with, and is not passed over in silence.
      return now && !now.fromArchive ? [{ page: kind, url: now.url, savedUrl: null, savedAt: null, readAt: now.capturedAt, lines: [], otherLines: 0, problem: RECHECK_PROBLEM.notThen }] : [];
    }
    const address = (old.fromArchive && originalOf(old.url)) || old.url;
    const base = { page: kind, url: address, savedUrl: old.url, savedAt: old.capturedAt, readAt: null, lines: [], otherLines: 0 };
    if (!now) return [{ ...base, problem: whyNot(kind, read, notes) }];
    if (now.fromArchive) {
      const said = noteAbout(kind, notes);
      return [{ ...base, problem: RECHECK_PROBLEM.archived((said && /^read from the web archive \((.*)\)$/.exec(said)?.[1]) || "only the web archive had it") }];
    }
    if (place(now.url) !== place(address)) return [{ ...base, problem: RECHECK_PROBLEM.moved(now.url) }];
    const cut = [...savedNotes, ...notes].some((note) => note.endsWith(CUT_NOTE(PAGE_NAME[kind])));
    return [{ ...base, url: now.url, readAt: now.capturedAt, ...changedLines(old.text, now.text), problem: null, ...(cut ? { cut: true as const } : {}) }];
  });
}
