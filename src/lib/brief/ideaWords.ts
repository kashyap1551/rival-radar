// Whether an idea's own words name a thing that a company's page speaks of (RR-82). Two kinds of thing: a feature of the report's grid, found in the idea only when every word of
// it that says which thing it is stands there, so that "WhatsApp marketing" is not found in an idea about reminders on WhatsApp; and a name the idea writes with capitals, such as
// "Making Tax Digital" or "WhatsApp". A word list and a crude cut of endings: it can miss another way of saying a thing, and finds nothing then. Pure.

/** Words that say how a thing is done or offered, not which thing: they need not stand in the idea. */
const FILLER = new Set(["and", "the", "for", "with", "auto", "automated", "integration", "integrations", "management", "tracking", "app", "tool", "tools", "feature", "features"]);
/** How near to each other, in words, the words of one thing must stand in a company's quote to be read as that thing. */
const NEAR = 5;

/** A plural "s" first, then the ending, so that "meetings" and "meeting" come to the same. A short word keeps its "e", or "note" would come to "not". */
const stem = (word: string) => word.replace(/(?<=.{3})s$/, "").replace(/(?<=.{3})ing$/, "").replace(/(?<=.{4})e$/, "");
const wordsOf = (text: string) => (text.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? []).filter((w) => !FILLER.has(w)).map(stem);

/** The same for two names of one thing, such as "e-invoicing" and "auto e-invoice". */
export const thingOf = (feature: string): string => [...new Set(wordsOf(feature))].sort().join(" ");

export function namedIn(idea: string, feature: string): boolean {
  const said = new Set(wordsOf(idea));
  const words = wordsOf(feature);
  return words.length > 0 && words.every((word) => said.has(word));
}

/** True when a quote speaks of the thing: all its words, near each other. */
export function speaksOf(quote: string, feature: string): boolean {
  const wanted = [...new Set(wordsOf(feature))];
  const words = wordsOf(quote);
  return wanted.length > 0 && words.some((_, at) => wanted.every((word) => words.slice(at, at + NEAR).includes(word)));
}

/** Names of places: they say where the buyers are, not what is offered. */
const PLACES = new Set(["United States", "United Kingdom", "India", "UK", "US", "USA", "America", "Britain", "England"]);

/** The names an idea writes with capitals, other than places and the word that begins a sentence: "CRM", "WhatsApp", "Making Tax Digital". */
export function namesOfIdea(idea: string): string[] {
  const found: string[] = [];
  for (const sentence of idea.split(/(?<=[.!?])\s+/)) {
    const rest = sentence.replace(/^\s*\S+/, "");
    for (const match of rest.matchAll(/\b\p{Lu}[\p{L}\p{N}]*(?:\s+\p{Lu}[\p{L}\p{N}]*)*/gu)) if (!PLACES.has(match[0])) found.push(match[0]);
  }
  return [...new Set(found)];
}

/** True when a quote writes the name, or the initials of a name of three words or more ("MTD"). */
export function writesName(quote: string, name: string): boolean {
  const written = new RegExp(`\\b${name.replace(/\s+/g, "\\s+")}\\b`, /\s/.test(name) ? "iu" : "u").test(quote);
  const words = name.split(/\s+/);
  return written || (words.length > 2 && new RegExp(`\\b${words.map((w) => w[0]).join("")}\\b`, "u").test(quote));
}
