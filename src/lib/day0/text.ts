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
 * Chooses lines within a number of tokens: lines that speak of prices and plans first, then lines with numbers, then the rest from
 * the top. The chosen lines stay in their order; "[...]" marks what was left out between them.
 */
export function pickLines(lines: readonly string[], maxTokens: number, keepFirst = 0): string {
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
  const out: string[] = [];
  let previous = -1;
  for (const i of [...chosen].sort((a, b) => a - b)) {
    if (i !== previous + 1) out.push("[...]");
    out.push(short[i]);
    previous = i;
  }
  return out.join("\n");
}

export function condense(text: string, maxTokens: number): string {
  if (estimateTokens(text) <= maxTokens) return text;
  return pickLines(text.split("\n"), maxTokens, 8);
}

/** The lines one text has and the other has not, ignoring differences that carry no meaning. */
export function changedLines(older: string, newer: string): { removed: string[]; added: string[] } {
  const only = (from: string, against: string) => {
    const spare = new Map<string, number>();
    for (const line of against.split("\n")) {
      const key = normalize(line);
      spare.set(key, (spare.get(key) ?? 0) + 1);
    }
    return from.split("\n").filter((line) => {
      const key = normalize(line);
      if (!key) return false;
      const left = spare.get(key) ?? 0;
      if (left > 0) spare.set(key, left - 1);
      return left === 0;
    });
  };
  return { removed: only(older, newer), added: only(newer, older) };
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
