import { stemOf, tellingWords, wordsOf } from "../text/words";

// Is a Hacker News comment about the competitor, or only about a word that is also its name (RR-14, part E1)? Decided by code, before anything is sent to the AI. It is about the
// product when it names the competitor's web address, or links to its site, or names the product beside a word for what it does. Pure.

/** How near a word for what the product does has to stand to its name: this many words before or after. */
export const NEAR_WORDS = 8;

export type Target = { name: string; domain: string };

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The words for what the product does: the telling words of the idea and of the competitor's own audience fact, less its own name. */
export function categoryWords(idea: string, audience: string, target: Target): ReadonlySet<string> {
  const own = new Set(wordsOf(`${target.name} ${target.domain}`));
  return tellingWords(`${idea} ${audience}`, own);
}

const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
};

export function isAboutProduct(comment: { text: string; links?: readonly string[] }, target: Target, words: ReadonlySet<string>): boolean {
  const domain = target.domain.toLowerCase();
  if ((comment.links ?? []).some((link) => hostOf(link) === domain || hostOf(link).endsWith(`.${domain}`))) return true;
  // "uncanny.io" is not "canny.io".
  if (new RegExp(`(?<![\\p{L}\\p{N}-])${escapeRegExp(domain)}(?![\\p{L}\\p{N}-])`, "iu").test(comment.text)) return true;

  const name = target.name.trim();
  if (name.length < 3) return false;
  // The name as a word of its own: "un-Canny" is another word. A one-word name is written with its own capitals.
  const named = new RegExp(`(?<![\\p{L}\\p{N}-])${escapeRegExp(name)}(?![\\p{L}\\p{N}]|-[\\p{L}\\p{N}])`, /\s/.test(name) ? "giu" : "gu");
  for (const match of comment.text.matchAll(named)) {
    const around = [...wordsOf(comment.text.slice(0, match.index)).slice(-NEAR_WORDS), ...wordsOf(comment.text.slice(match.index + match[0].length)).slice(0, NEAR_WORDS)];
    if (around.some((word) => words.has(stemOf(word)))) return true;
  }
  return false;
}
