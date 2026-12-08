import { createHash } from "node:crypto";
import { redact } from "../day0/redact";
import { normalize } from "../evidence/verify";
import { carriesSignal } from "../history/find";
import { changedLines } from "../recheck/compare";
import type { RecheckLine } from "../report/types";

// What is kept of a page from one week to the next (RR-21). The repository is public, so no page is copied into it: a line with an amount, a plan word or a trial word (the only
// kind that is ever shown) is kept as written, and every other line only as a short fingerprint, which says "the same line as before" and nothing else. Pure.

/** A longer line is a paragraph, not a price or a plan: only its fingerprint is kept. */
export const WATCHED_LINE_CHARS = 300;
/** The most lines of one page that are kept as written. */
export const MAX_WATCHED_LINES = 60;

const FINGERPRINT = /^~[0-9a-f]{10}$/;
const fingerprint = (line: string) => `~${createHash("sha256").update(normalize(line)).digest("hex").slice(0, 10)}`;
const linesOf = (text: string): string[] => text.split("\n").flatMap((line) => (line.trim() ? [line.trim()] : []));
/** May this line be written down as it is? Not a paragraph, and nothing in it that points at a person. */
const keepable = (line: string) => line.length <= WATCHED_LINE_CHARS && carriesSignal(line) && redact(line) === line;

export function watchedLines(text: string): string[] {
  let kept = 0;
  return linesOf(text).map((line) => (keepable(line) && kept++ < MAX_WATCHED_LINES ? line : fingerprint(line)));
}

/** The lines of the page as just read, with each line that last week only had a fingerprint of written as that fingerprint, so that the two can be compared. */
export function asWatched(text: string, before: readonly string[]): string {
  const known = new Set(before.filter((line) => FINGERPRINT.test(line)));
  return linesOf(text)
    .map((line) => (known.has(fingerprint(line)) ? fingerprint(line) : line))
    .join("\n");
}

/**
 * The comparison of a re-check, with nothing shown that may not be written down: a side that is a fingerprint, a paragraph or about a person is left empty, and a pair with both sides
 * empty is only counted. Every line that is left is a line of one of the two readings, word for word.
 */
export function shownLines(before: readonly string[], now: string): { lines: RecheckLine[]; otherLines: number } {
  const { lines, otherLines } = changedLines(before.join("\n"), now);
  const side = (line: string | null) => (line !== null && !FINGERPRINT.test(line) && keepable(line) ? line : null);
  const shown = lines.map((line) => ({ before: side(line.before), after: side(line.after) })).filter((line) => line.before !== null || line.after !== null);
  return { lines: shown, otherLines: otherLines + lines.length - shown.length };
}
