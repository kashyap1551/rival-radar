// RR-62: a lesson that repeats one of the counted tallies ("3 of 4 competitors show a free plan on the pages read") must say which four. The tally counts the competitors whose pages gave
// at least one claim that passed the check, and the report lists more competitors than that (a competitor whose pages hold no text is not in the count). The AI writes "Three of four
// competitors" and the reader takes it for all of them. This is code on the finished sentence, after the checks, and asks nothing of the AI: it finds the numbers of a counted tally that
// the sentence cites and adds the words below after the competitors, only when the tally's total is smaller than the number of competitors in the report. Pure.

/** Added after "competitors" when a tally counts fewer competitors than the report lists. DRAFT, row 390. */
export const WHOSE_PAGES_READ = "whose pages could be read";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

/** The ways a lesson may write a number: "4" or "four". */
const forms = (n: number) => [String(n), ...(WORDS[n] ? [WORDS[n]] : [])];

type Counted = { id: string; text: string };
type Sentence = { text: string; claimIds: string[] };

/** The sentence with the qualifier added after each "A of (the) M competitors" that matches a cited tally "A of M competitors ...". Other words are not touched. */
export function qualifyDenominator(text: string, claimIds: readonly string[], counted: readonly Counted[], listed: number): string {
  let out = text;
  for (const id of claimIds) {
    const tally = counted.find((c) => c.id === id)?.text.match(/^(\d+) of (\d+) competitors? shows? /);
    if (!tally) continue;
    const [have, total] = [Number(tally[1]), Number(tally[2])];
    if (total >= listed) continue;
    const pattern = new RegExp(`\\b(${forms(have).join("|")}) of (?:the )?(${forms(total).join("|")}) competitors?\\b(?! ${WHOSE_PAGES_READ})`, "gi");
    out = out.replace(pattern, (_all, a: string, m: string) => `${a} of the ${m} competitors ${WHOSE_PAGES_READ}`);
  }
  return out;
}

/**
 * A counted sentence as a screen shows it (RR-84): its own total is said to be of the companies whose pages could be read, where the report lists more, so that "1 of 4" does not stand
 * unexplained beside "of 5" on the other screens.
 */
export const countedShown = (count: Counted, listed: number): string => qualifyDenominator(count.text, [count.id], [count], listed);

/** The lessons or summary sentences with every cited tally's total made clear. */
export const qualifyDenominators = <T extends Sentence>(sentences: readonly T[], counted: readonly Counted[], listed: number): T[] =>
  sentences.map((s) => {
    const text = qualifyDenominator(s.text, s.claimIds, counted, listed);
    return text === s.text ? s : { ...s, text };
  });
