// Words, for the two checks that ask whether something is about the same kind of thing (RR-14, parts E1 and E4). Pure.

/** Words that say nothing about what a product is for: the small words of a sentence, and words that fit any product. */
export const COMMON_WORDS: ReadonlySet<string> = new Set(
  (
    "a about after all also an and any are as at be been before being best better between both but by can could do does each easy even every few for from get got had has have help helps how if in into is it its just like made make makes many may more most much must my new no not now of off on one only or other our out over own per same see should so some such than that the their them then there these they thing things this those through to too turn turns under up use used uses using very want wants was way we well were what when where which who why will with without would you your " +
    "app apps software tool tools platform product products service services system solution solutions company companies business businesses online web website digital people person user users team teams customer customers " +
    "small large big simple fast free mobile pro plus plan plans idea startup startups designed built based aimed " +
    "ai us usa uk united states kingdom india indian american british"
  ).split(" "),
);

/** The words of a text, in lower case. */
export const wordsOf = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** "tickets" and "ticket" are the same word. */
export const stemOf = (word: string): string => (word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word);

/** The words of a text that say what it is about: at least 3 letters, none of the common ones. `also` adds words to leave out. */
export function tellingWords(text: string, also: ReadonlySet<string> = new Set()): Set<string> {
  return new Set(
    wordsOf(text)
      .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !COMMON_WORDS.has(w) && !also.has(w))
      .map(stemOf),
  );
}
