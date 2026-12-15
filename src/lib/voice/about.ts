import { namesAnotherLine } from "../facts/fit";
import { stemOf, tellingWords, wordsOf } from "../text/words";

// Is a Hacker News comment about the competitor, or only about a word that is also its name (RR-14, part E1)? Decided by code, before anything is sent to the AI. It is about the
// product when it names the competitor's web address, or links to its site, or names the product beside a word for what it does, or names it in full when the name is more than one
// word ("Zoho Books"), or stands in a thread whose title is about the product by the same tests (RR-49). It is not about the product when it names another product of the company and not this one (RR-49). Pure.

/** How near a word for what the product does has to stand to its name: this many words before or after. */
export const NEAR_WORDS = 8;

/** `company`: the product's company, given so that a comment about another of its products is told from one about this one (RR-49). */
export type Target = { name: string; domain: string; company?: string };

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

/** Does this text speak of the product, by its own words alone? */
function speaksOf(comment: { text: string; links?: readonly string[] }, target: Target, words: ReadonlySet<string>): boolean {
  const domain = target.domain.toLowerCase();
  if ((comment.links ?? []).some((link) => hostOf(link) === domain || hostOf(link).endsWith(`.${domain}`))) return true;
  // "uncanny.io" is not "canny.io".
  if (new RegExp(`(?<![\\p{L}\\p{N}-])${escapeRegExp(domain)}(?![\\p{L}\\p{N}-])`, "iu").test(comment.text)) return true;

  const name = target.name.trim();
  if (name.length < 3) return false;
  // The name as a word of its own: "un-Canny" is another word. A one-word name is written with its own capitals.
  const many = /\s/.test(name);
  const named = new RegExp(`(?<![\\p{L}\\p{N}-])${escapeRegExp(name)}(?![\\p{L}\\p{N}]|-[\\p{L}\\p{N}])`, many ? "giu" : "gu");
  for (const match of comment.text.matchAll(named)) {
    // A name of two words or more, written in full, is not another product's by chance ("Zoho Books"); a single word may be ("Chorus", a storage tool).
    if (many) return true;
    const around = [...wordsOf(comment.text.slice(0, match.index)).slice(-NEAR_WORDS), ...wordsOf(comment.text.slice(match.index + match[0].length)).slice(0, NEAR_WORDS)];
    if (around.some((word) => words.has(stemOf(word)))) return true;
  }
  return false;
}

/** `storyTitle`: the title of the thread the comment stands in. A comment in a thread that is about the product is about it too. */
export function isAboutProduct(comment: { text: string; links?: readonly string[]; storyTitle?: string }, target: Target, words: ReadonlySet<string>): boolean {
  // A comment that names another product of the company and not this one is about the other, however it was found (RR-49).
  if (target.company && namesAnotherLine(comment.text, { product: target.name, company: target.company, domain: target.domain, idea: "" })) return false;
  if (speaksOf(comment, target, words)) return true;
  return Boolean(comment.storyTitle) && speaksOf({ text: comment.storyTitle! }, target, words);
}
