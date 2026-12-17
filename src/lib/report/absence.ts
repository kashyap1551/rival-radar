// RR-65: a lesson may not turn "not found on the pages read" into "none offer". In the first real run of the restaurant-scheduling idea, a lesson said "A free plan would stand out, since
// none of the seven competitors offer one": Homebase has a free plan, and 7shifts lists a free version. A page can show that a competitor has something; it can never show that it has
// not. These are the code's two checks on a sentence of a lesson or of the summary, both run after the AI has written it and neither of them asks the AI anything. Pure.

/** Row 392, approved (RR-65). Said of a sentence that states that nothing is offered, without saying that it is the pages that show nothing. */
export const ABSENCE_UNQUALIFIED = "It says no competitor has this, but a page can only show what is on it: a fact not found on the pages read is not proof that it is missing.";
/** Row 393, approved (RR-65). Said of a sentence that says no competitor has a free plan or trial, when the counted evidence names one that does. */
export const ABSENCE_CONTRADICTED = "It says no competitor has a free plan or trial, but the counted evidence shows one that does.";

/** "none of the seven competitors", "no competitor", "nobody", "not one of them", "no one in this market". */
const NOBODY = /\b(?:none of (?:the |these |those |our |all )?(?:\w+ )?(?:competitors?|rivals?|players|tools|products|apps|companies|vendors|sites|pages|options|alternatives|them)|no (?:competitors?|rivals?|company|companies|vendors?|other (?:competitors?|products?|tools?|apps?)|one|product|tool|app)|nobody|not one (?:of )?(?:the |these |those |them)?(?:\w+ )?(?:competitors?|rivals?|players|tools|products|apps|companies|them)?|neither of (?:the |these |those )?(?:competitors?|them))\b/i;
/** What is said of them: that they have, offer, list or show something. */
const OFFERS = /\b(?:offers?|offering|has|have|having|provides?|includes?|lists?|listing|shows?|showing|publishes?|publishing|gives?|giving|sells?|selling|supports?|advertis\w+|mentions?|features?|charges?|makes?|allows?|lets?|do(?:es)?(?: not| n't)? (?:offer|have|list|show|provide|publish|give|include|charge))\b/i;
/** The words that tie the statement to the pages that were read: with one of them, "none of the pages read shows ..." says only what it knows. */
const PAGES_READ = /\b(?:pages? (?:that )?(?:we |were |was |could be |had been )?read|(?:on|in|from) (?:the|their|its) (?:\w+ )?pages?|(?:could|can) be read|we (?:read|found|saw)|was found|were found|found (?:on|in)|not found|shown on|show(?:s|n)? on)\b/i;

/** The sentences of a text. A full stop inside a number ("$2.50") or an abbreviation does not end one. */
export const sentencesOf = (text: string): string[] => text.split(/(?<=[.!?])\s+(?=[A-Z$£€₹"'(])/).map((s) => s.trim()).filter(Boolean);

/** The first sentence that says nothing is offered, in words that the pages cannot back. `null`: none does. */
export function unqualifiedAbsence(text: string): string | null {
  return sentencesOf(text).find((sentence) => NOBODY.test(sentence) && OFFERS.test(sentence) && !PAGES_READ.test(sentence)) ?? null;
}

type Topic = "free plan" | "free trial";
const TOPIC: [Topic, RegExp][] = [
  ["free plan", /\bfree (?:plans?|tiers?|versions?|forever|options?)\b|\bfreemium\b/i],
  ["free trial", /\bfree trials?\b|\btrials?\b/i],
];

/** The counted tallies of the evidence ("1 of 6 competitors show a free plan on the pages read: Homebase"): the topics for which at least one competitor shows it. */
export function topicsShown(evidence: readonly string[]): Set<Topic> {
  const shown = new Set<Topic>();
  for (const text of evidence) {
    const tally = /(\d+) of (\d+) competitors? shows? a (free plan|free trial)\b/i.exec(text);
    if (tally && Number(tally[1]) > 0) shown.add(tally[3].toLowerCase() as Topic);
  }
  return shown;
}

/** The first sentence that says nothing offers a free plan or a free trial (even in words about the pages read) when the evidence shows a competitor that does. `null`: none does. */
export function contradictedAbsence(text: string, evidence: readonly string[]): string | null {
  const shown = topicsShown(evidence);
  if (shown.size === 0) return null;
  return sentencesOf(text).find((sentence) => NOBODY.test(sentence) && TOPIC.some(([topic, pattern]) => shown.has(topic) && pattern.test(sentence))) ?? null;
}

/** Why a sentence of a lesson is refused, or `null`. `evidence`: what every entry shown to the AI says. */
export function absenceProblem(text: string, evidence: readonly string[]): string | null {
  if (unqualifiedAbsence(text)) return ABSENCE_UNQUALIFIED;
  if (contradictedAbsence(text, evidence)) return ABSENCE_CONTRADICTED;
  return null;
}
