// The evidence verifier. Code, not AI: a claim is kept only if its quote stands in the saved text of its source. Differences that
// carry no meaning are ignored (case, spacing, kinds of quote marks and dashes, characters of no width). Nothing else is.

export type Quote = { sourceUrl: string; quote: string };

/** A change over time carries a second quote, from the older version. Both must be found. */
export type Quoted = Quote & { before?: Quote };

export type DropReason = "quote_too_short" | "source_not_saved" | "quote_not_found" | "old_quote_not_found";

export type Verification<T> = { kept: T[]; dropped: { claim: T; reason: DropReason }[]; dropRate: number };

/** The saved text of every source, by its address. */
export type SourceTexts = ReadonlyMap<string, string>;

export function normalize(text: string): string {
  return (
    text
      // Quote marks first: the next step would take some of them apart.
      .replace(/[‘’‚‛′‵`´]/g, "'")
      .replace(/[“”„‟″‶«»]/g, '"')
      .normalize("NFKC")
      .replace(/[­​-‏⁠﻿]/g, "")
      .replace(/[‐-―−﹘﹣]/g, "-")
      .toLowerCase()
      .replace(/\s+/g, " ")
      // "10 - 20", "10-20" and "10 – 20" are one thing.
      .replace(/ ?- ?/g, "-")
      .trim()
  );
}

/** A quote shorter than this proves nothing, unless it holds a number ("$19"). */
const MIN_LENGTH = 8;
const MIN_LENGTH_WITH_NUMBER = 2;

export function isLongEnough(quote: string): boolean {
  const q = normalize(quote);
  return q.length >= MIN_LENGTH || (q.length >= MIN_LENGTH_WITH_NUMBER && /\p{N}/u.test(q));
}

// Letters of scripts that put spaces between words, and digits.
const WORD = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{N}]/u;
const DIGIT = /\p{N}/u;

/**
 * Is the quote in the text? It must not cut a word or a number in two: "$1" is not found in "$10" or "$1.50",
 * and "5 users" is not found in "15 users".
 */
export function containsQuote(sourceText: string, quote: string): boolean {
  if (!isLongEnough(quote)) return false;
  const text = normalize(sourceText);
  const wanted = normalize(quote);
  const first = wanted[0];
  const last = wanted[wanted.length - 1];
  for (let at = text.indexOf(wanted); at !== -1; at = text.indexOf(wanted, at + 1)) {
    const end = at + wanted.length;
    const before = text[at - 1] ?? "";
    const after = text[end] ?? "";
    const cutsStart = (WORD.test(first) && WORD.test(before)) || (DIGIT.test(first) && /[.,]/.test(before) && DIGIT.test(text[at - 2] ?? ""));
    const cutsEnd = (WORD.test(last) && WORD.test(after)) || (DIGIT.test(last) && /[.,]/.test(after) && DIGIT.test(text[end + 1] ?? ""));
    if (!cutsStart && !cutsEnd) return true;
  }
  return false;
}

function reasonToDrop(claim: Quoted, sources: SourceTexts): DropReason | null {
  if (!isLongEnough(claim.quote) || (claim.before && !isLongEnough(claim.before.quote))) return "quote_too_short";
  const text = sources.get(claim.sourceUrl);
  const oldText = claim.before ? sources.get(claim.before.sourceUrl) : "";
  if (text === undefined || oldText === undefined) return "source_not_saved";
  if (!containsQuote(text, claim.quote)) return "quote_not_found";
  if (claim.before && !containsQuote(oldText, claim.before.quote)) return "old_quote_not_found";
  return null;
}

export function verifyClaims<T extends Quoted>(claims: readonly T[], sources: SourceTexts): Verification<T> {
  const kept: T[] = [];
  const dropped: Verification<T>["dropped"] = [];
  for (const claim of claims) {
    const reason = reasonToDrop(claim, sources);
    if (reason) dropped.push({ claim, reason });
    else kept.push(claim);
  }
  return { kept, dropped, dropRate: claims.length === 0 ? 0 : dropped.length / claims.length };
}
