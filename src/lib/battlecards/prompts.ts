import type { TopicTotal } from "./lines";
import type { Line } from "./types";

// What the AI is told for the two battlecard steps (RR-39). Raise the step's prompt version in src/lib/ai/models.ts when a word here changes.

const QUOTE_CHARS = 280;
const short = (text: string) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= QUOTE_CHARS ? flat : `${flat.slice(0, QUOTE_CHARS)}...`;
};

const WHAT: Record<Exclude<Line["kind"], "complaint">, string> = { promise: "What they promise", audience: "Who they say it is for", price: "Their price", free: "Free way in", feature: "A feature they list" };

/** One piece of evidence under its number: e1, e2, ... in the order given. */
export function evidenceLine(line: Line, i: number): string {
  const what = line.kind === "complaint" ? `Complaint about ${line.topic} (${line.count} of ${line.of} tagged App Store reviews gave 1 or 2 stars and mention it). One of them says` : `${WHAT[line.kind]}: ${short(line.text)} The page says`;
  return `[e${i + 1}] ${what}: "${short(line.quote)}"`;
}

export const CARD_PROMPT = {
  maxCompletionTokens: 900,
  system: `You help a founder get ready to compete with one company. You are given the founder's idea and numbered pieces of evidence about that company.
Reply with only one JSON object: {"win":[{"text":"...","evidence":"e1"}],"objections":[{"objection":"...","answer":"...","evidence":"e2"}]}
win: up to 3 places where the founder's idea can win against this company. Each is one plain sentence of at most 30 words and rests on the one piece of evidence you name.
objections: up to 3 things a buyer who knows this company is likely to say against the founder's product, each with an answer of at most 35 words that the founder could give. Each rests on the one piece of evidence you name.
Rules: use only what the evidence and the idea say. Never invent a feature, a number or a price, for either side. Do not claim that the founder's product does something the idea does not say it does. Write numbers only when the named evidence holds them. Name no other company. Calm, plain English: no hype. If the evidence supports fewer, give fewer.`,
  user: (idea: string, competitor: string, lines: readonly Line[]) => `Founder's idea: ${idea}\nCompany: ${competitor}\nEvidence:\n${lines.map(evidenceLine).join("\n")}`,
};

export type CompanySays = { name: string; says: string[] };

export const OPENINGS_PROMPT = {
  maxCompletionTokens: 900,
  system: `You are given complaint topics, counted from app reviews that gave 1 or 2 stars, and what each company promises on its own pages.
For each topic, say which companies promise to solve that complaint. A promise answers a complaint only when its words say the company solves that problem: being a good product in general does not answer it.
Reply with only one JSON object: {"topics":[{"topic":"bugs","answeredBy":["Company name"],"opportunity":"..."}]}
Give every topic once, with its name exactly as written. answeredBy: the names of the companies whose words answer it, or an empty list.
opportunity: when answeredBy is empty, one plain sentence of at most 30 words saying what a new product could offer the people who make this complaint, based on what the reviews say. No numbers, no company names. Otherwise an empty string.`,
  user: (idea: string, totals: readonly TopicTotal[], companies: readonly CompanySays[]) =>
    [
      `Founder's idea: ${idea}`,
      "Complaint topics:",
      ...totals.map((t) => `- ${t.topic}. Reviews say: ${t.by.slice(0, 3).map((entry) => `"${short(entry.quote)}"`).join(" / ")}`),
      "What each company promises:",
      ...companies.map((c) => `- ${c.name}: ${c.says.length > 0 ? c.says.map(short).join(" / ") : "nothing found"}`),
    ].join("\n"),
};
