// What nobody shows yet (RR-85): the parts of the founder's own idea for which no word was found on anything that was read. The parts are cut out of the idea's own sentence with word
// lists, and a part counts as found when any one of its words is found, in any ending. Both lean the same way: a part is rather left out than said to be missing when it is there. It
// cannot know another word for the same thing, so "not found" never means that nobody has it. No AI and no network. Pure.

import type { Report } from "./types";

/** `parts` were searched for; `missing` are those of them with no word found. `pages` with real text were searched, from `companies` of the companies looked at. */
export type Searched = { parts: string[]; missing: string[]; pages: number; companies: number };

/** A saved page with less text than this gave nothing to search (a page that draws itself by script saves its title and a line). */
const REAL_PAGE = 300;

/** Words that join one part of a sentence to the next, among them the verbs that are never a thing's name. */
const JOINS = /[.,;:!?()"“”]|\b(?:and|or|but|with|for|that|which|who|whose|in|on|at|to|of|from|by|as|into|per|before|after|when|where|while|so|than|then|via|is|are|be|can|lets?|swaps?|sends?|keeps?|writes?|takes?)\b/i;
/** What an idea says it does without is not a part of it: the rest of that sentence is left aside. */
const WITHOUT = /\bwithout\b[^.;]*/gi;
/** Places say where the buyers are, not what is offered. */
const PLACES = /\b(?:the )?(?:United States|United Kingdom|India|UK|US|USA|America|Britain|England)\b/g;
/** Words that say nothing about which thing is meant: grammar, any product, any buyer. */
const EMPTY = new Set(
  (
    "i a an the their its his her them they it you your our we my me each every all any some one two three few many more most other same own new not no " +
    "app apps software tool tools platform service services product products system solution website site online mobile web simple easy small large little independent local cheap free " +
    "business businesses company companies people person user users customer customers buyer buyers owner owners someone anyone thing things way ways work works job jobs day days week weeks month months year years time " +
    "has have had was were been being will would could should may might also only just how what why up out off over again do does done"
  ).split(" "),
);
/** Verbs an idea begins a clause with. Left out only at the start of a part: "records" begins "records sales calls" and ends "digital records". */
const VERBS = new Set(
  ("record records get gets match matches make makes show shows track tracks create creates read reads turn turns find finds give gives manage manages book books see sees use uses need needs want wants save saves build builds run runs help helps helping improve improves start starts ask asks pay pays sell sells buy buys buying hire hires hiring promised").split(" "),
);

const tokens = (text: string) => text.match(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu) ?? [];
const content = (word: string) => !EMPTY.has(word.toLowerCase());

/** The parts of an idea, in its own words and its own order. Empty when the idea is too general to search for. */
export function partsOfIdea(idea: string): string[] {
  const parts = idea
    .replace(PLACES, ",")
    .replace(WITHOUT, ",")
    .split(new RegExp(JOINS.source, "gi"))
    .flatMap((chunk) => {
      const words = tokens(chunk);
      const first = words.findIndex((word) => content(word) && !VERBS.has(word.toLowerCase()));
      if (first === -1) return [];
      const last = words.findLastIndex(content);
      return [words.slice(first, last + 1).join(" ")];
    });
  return parts.filter((part, at) => parts.findIndex((other) => other.toLowerCase() === part.toLowerCase()) === at);
}

/** The start of a word that its other endings share: "invoices" and "invoicing", "groomers" and "grooming". A short word is taken whole. */
const root = (word: string) => {
  const cut = word.toLowerCase().replace(/(?<=.{3})s$/, "").replace(/(?<=.{3})ing$/, "").replace(/(?<=.{4})(?:er|e|y)$/, "");
  return cut.length >= 4 ? cut : word.toLowerCase().replace(/(?<=.{2})s$/, "");
};

/** Every word of the texts, with a joined word both whole and in its pieces ("e-way", "eway", "way"). */
export function wordsOfTexts(texts: readonly string[]): string[] {
  const all = new Set<string>();
  for (const text of texts)
    for (const word of tokens(text.toLowerCase())) {
      all.add(word);
      if (word.includes("-")) for (const piece of [word.replaceAll("-", ""), ...word.split("-")]) all.add(piece);
    }
  return [...all];
}

/** True when any one word of the part is among the words, in any ending. */
export function foundIn(part: string, words: readonly string[]): boolean {
  return tokens(part)
    .filter(content)
    .some((word) => {
      // "e-invoices" is also found as "invoicing"; a single letter of it says nothing.
      const forms = [word.replaceAll("-", ""), ...word.split("-").filter((piece) => piece.length > 3)].map(root);
      return forms.some((form) => words.some((other) => (form.length >= 4 ? other.startsWith(form) : other === form || other === `${form}s`)));
    });
}

/** The idea's parts, searched for in every text given. `pages` are the companies' own pages, by company; `other` is what else was read or quoted. */
export function searchedFor(idea: string, pages: readonly (readonly string[])[], other: readonly string[]): Searched {
  const parts = partsOfIdea(idea);
  const words = wordsOfTexts([...pages.flat(), ...other]);
  const real = pages.map((own) => own.filter((text) => text.length >= REAL_PAGE).length);
  return { parts, missing: parts.filter((part) => !foundIn(part, words)), pages: real.reduce((sum, n) => sum + n, 0), companies: real.filter((n) => n > 0).length };
}

/** How many parts with no word found are named. */
const MOST_MISSING = 3;

/** Every quote a report holds, wherever it stands. */
const quotesOf = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.flatMap(quotesOf);
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, inner]) => (key === "quote" && typeof inner === "string" ? [inner] : quotesOf(inner)));
};

/** What a report says about this: null where no page with text was searched, or the report was made before the search was. A part that any quote of the report names is never listed. */
export function unseenOf(report: Report): (Searched & { of: number }) | null {
  const searched = report.searched;
  if (!searched || searched.pages === 0) return null;
  const words = wordsOfTexts(quotesOf(report));
  return { ...searched, missing: searched.missing.filter((part) => !foundIn(part, words)).slice(0, MOST_MISSING), of: report.competitors.length };
}
