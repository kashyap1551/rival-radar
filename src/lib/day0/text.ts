import { estimateTokens } from "../ai/groq";
import { normalize } from "../evidence/verify";

// Fitting pages into the AI's small allowance without rewording them: whole lines are kept or left out, so that every quote the
// AI takes from what it is given can still be found in the saved text.

export function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const space = cut.search(/\s\S*$/);
  return (space > max * 0.5 ? cut.slice(0, space) : text.slice(0, max)).trimEnd();
}

const SIGNAL = /[$€£₹]|\brs\.?\s?\d|\b(pric\w*|plans?|free|trial|month\w*|year\w*|annual\w*|billed|users?|seats?|sales|demo|starter|pro|team|business|enterprise|premium|basic|gst|invoic\w*)\b/i;

const MAX_LINE = 300;

/**
 * Which lines to show, within a number of tokens: lines that speak of prices and plans first, then lines with numbers, then the rest
 * from the top. The first `keepFirst` lines count as the most important. Returns the positions of the chosen lines, in order.
 */
export function chooseLines(lines: readonly string[], maxTokens: number, keepFirst = 0): number[] {
  const short = lines.map((line) => cutAtWord(line, MAX_LINE));
  const rank = (i: number) => (i < keepFirst ? 3 : SIGNAL.test(short[i]) ? 2 : /\d/.test(short[i]) ? 1 : 0);
  const order = short.map((_, i) => i).sort((a, b) => rank(b) - rank(a) || a - b);
  const chosen = new Set<number>();
  let used = 0;
  for (const i of order) {
    const cost = estimateTokens(short[i]) - 18;
    if (used + cost > maxTokens) continue;
    used += cost;
    chosen.add(i);
  }
  return [...chosen].sort((a, b) => a - b);
}

/**
 * Chooses lines within a number of tokens (see `chooseLines`). The chosen lines stay in their order; "[...]" marks what was left out
 * between them.
 */
export function pickLines(lines: readonly string[], maxTokens: number, keepFirst = 0, at: readonly number[] = lines.map((_, i) => i)): string {
  const out: string[] = [];
  let previous = -1;
  for (const i of chooseLines(lines, maxTokens, keepFirst)) {
    // "at" says where each line stands in its page: lines that are not neighbours there are never shown as neighbours.
    if (at[i] !== previous + 1) out.push("[...]");
    out.push(cutAtWord(lines[i], MAX_LINE));
    previous = at[i];
  }
  return out.join("\n");
}

export function condense(text: string, maxTokens: number): string {
  if (estimateTokens(text) <= maxTokens) return text;
  return pickLines(text.split("\n"), maxTokens, 8);
}

/** Where the lines stand that one text has and the other has not, ignoring differences that carry no meaning. */
export function onlyIn(from: readonly string[], against: readonly string[]): number[] {
  const spare = new Map<string, number>();
  for (const line of against) {
    const key = normalize(line);
    spare.set(key, (spare.get(key) ?? 0) + 1);
  }
  return from.flatMap((line, i) => {
    const key = normalize(line);
    if (!key) return [];
    const left = spare.get(key) ?? 0;
    if (left > 0) spare.set(key, left - 1);
    return left === 0 ? [i] : [];
  });
}

export function changedLines(older: string, newer: string): { removed: string[]; added: string[] } {
  const before = older.split("\n");
  const after = newer.split("\n");
  return { removed: onlyIn(before, after).map((i) => before[i]), added: onlyIn(after, before).map((i) => after[i]) };
}

/**
 * The changed lines of each text as they stand in it, each with the line before and after, so that a price keeps the words around
 * it. What is shown as one run of lines is one run in the page, so a quote taken across them can be found there.
 */
export function changedRuns(older: string, newer: string, maxTokens: number): { older: string; newer: string } {
  const before = older.split("\n");
  const after = newer.split("\n");
  const runs = (lines: string[], other: string[]) => {
    const near = new Set(onlyIn(lines, other).flatMap((i) => [i - 1, i, i + 1]));
    const at = [...near].filter((i) => i >= 0 && i < lines.length).sort((a, b) => a - b);
    return pickLines(at.map((i) => lines[i]), maxTokens, 0, at);
  };
  return { older: runs(before, after), newer: runs(after, before) };
}

/** A stretch of a long text around the first mention of a name. */
export function excerptAround(text: string, name: string, max: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const at = flat.toLowerCase().indexOf(name.toLowerCase());
  const from = at > max / 2 ? flat.indexOf(" ", at - Math.floor(max / 3)) + 1 : 0;
  return cutAtWord(flat.slice(from), max);
}

/** The start of a text, up to the last full sentence or word within the limit: a quote taken as it stands. */
export function quoteFrom(text: string, max: number): string {
  const first = text.split("\n").find((line) => line.trim())?.trim() ?? "";
  if (first.length <= max) return first;
  const sentence = /^[\s\S]*[.!?](?=\s)/.exec(first.slice(0, max + 1))?.[0];
  return sentence && sentence.length >= max / 3 ? sentence : cutAtWord(first, max);
}
