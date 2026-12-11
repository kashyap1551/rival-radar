import { z } from "zod";
import type { GroqClient } from "../ai/groq";
import { SHAPES } from "../ai/shapes";
import { listOf, type Topic } from "../report/types";
import type { TopicTotal } from "./lines";
import { CARD_PROMPT, OPENINGS_PROMPT, type CompanySays } from "./prompts";
import type { Line, Objection, Win } from "./types";

// The two questions asked of the AI (RR-39), and what code does with the answers. Code keeps a suggestion only when it names a piece of evidence it was shown, writes no number
// that the evidence and the idea do not hold, holds no address, and is short. Counts are never taken from the AI.

const words = z.string().trim().min(1);

export const cardAnswerSchema = z.object({
  win: listOf(z.object({ text: words, evidence: words })).catch([]),
  objections: listOf(z.object({ objection: words, answer: words, evidence: words })).catch([]),
});

export const openingsAnswerSchema = z.object({
  topics: listOf(z.object({ topic: words, answeredBy: z.array(z.string()), opportunity: z.string().catch("") })),
});

export const MOST_SUGGESTIONS = 3;
export const SENTENCE_CHARS = 280;

const numbers = (text: string): string[] => (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/,/g, ""));

/** May this sentence of the AI's be shown, resting on these words? */
export function isShowable(sentence: string, restsOn: string): boolean {
  if (sentence.length > SENTENCE_CHARS || /https?:|www\.|\S@\S/i.test(sentence)) return false;
  const known = new Set(numbers(restsOn));
  return numbers(sentence).every((n) => known.has(n));
}

export type Suggestions = { win: Win[]; objections: Objection[]; dropped: number };

export function judgeCard(answer: z.infer<typeof cardAnswerSchema>, lines: readonly Line[], idea: string): Suggestions {
  let dropped = 0;
  const seen = new Set<string>();
  /** The line an entry names ("e2"), when it was shown. */
  const named = (id: string) => lines[Number(/^\[?e(\d+)\]?$/i.exec(id.trim())?.[1] ?? 0) - 1];
  const kept = <T extends { evidence: string }>(entries: readonly T[], sentences: (entry: T) => string[]) =>
    entries.flatMap((entry) => {
      const line = named(entry.evidence);
      const said = sentences(entry);
      const restsOn = line ? `${line.text} ${line.quote} ${line.count ?? ""} ${line.of ?? ""} ${idea}` : "";
      const key = said[0].toLowerCase();
      if (!line || seen.has(key) || !said.every((s) => isShowable(s, restsOn))) {
        dropped++;
        return [];
      }
      seen.add(key);
      return [{ entry, line }];
    });
  return {
    win: kept(answer.win, (e) => [e.text]).slice(0, MOST_SUGGESTIONS).map(({ entry, line }) => ({ text: entry.text, lineId: line.id })),
    objections: kept(answer.objections, (e) => [e.objection, e.answer]).slice(0, MOST_SUGGESTIONS).map(({ entry, line }) => ({ objection: entry.objection, answer: entry.answer, lineId: line.id })),
    dropped,
  };
}

export type FoundOpening = { topic: Topic; text: string };
export type Openings = { found: FoundOpening[]; dropped: number };

/** An opening is a topic that was asked about, that no company asked about was said to answer, with a sentence that may be shown. A topic the AI left out is not an opening. */
export function judgeOpenings(answer: z.infer<typeof openingsAnswerSchema>, totals: readonly TopicTotal[], names: readonly string[]): Openings {
  let dropped = 0;
  const known = new Set(names.map((n) => n.toLowerCase()));
  const found: FoundOpening[] = [];
  const seen = new Set<Topic>();
  for (const entry of answer.topics) {
    const total = totals.find((t) => t.topic === entry.topic.toLowerCase());
    if (!total || seen.has(total.topic)) continue;
    seen.add(total.topic);
    if (entry.answeredBy.some((name) => known.has(name.trim().toLowerCase()))) continue;
    const text = entry.opportunity.trim();
    // No numbers at all: the counts beside an opening are code's.
    if (!text || !isShowable(text, "") || names.some((name) => text.toLowerCase().includes(name.toLowerCase()))) {
      dropped++;
      continue;
    }
    found.push({ topic: total.topic, text });
  }
  return { found, dropped };
}

export async function askCard(ai: Pick<GroqClient, "chat">, input: { idea: string; competitor: string; lines: readonly Line[]; deadlineAt?: number; timeoutMs?: number }): Promise<Suggestions> {
  const { data } = await ai.chat({
    job: "battlecards",
    label: `battlecard for ${input.competitor}`,
    system: CARD_PROMPT.system,
    user: CARD_PROMPT.user(input.idea, input.competitor, input.lines),
    schema: cardAnswerSchema,
    shape: SHAPES.card,
    maxCompletionTokens: CARD_PROMPT.maxCompletionTokens,
    requireComplete: true,
    timeoutMs: input.timeoutMs,
    deadlineAt: input.deadlineAt,
  });
  return judgeCard(data, input.lines, input.idea);
}

export async function askOpenings(ai: Pick<GroqClient, "chat">, input: { idea: string; totals: readonly TopicTotal[]; companies: readonly CompanySays[]; deadlineAt?: number; timeoutMs?: number }): Promise<Openings> {
  const { data } = await ai.chat({
    job: "white_space",
    label: "open ground",
    system: OPENINGS_PROMPT.system,
    user: OPENINGS_PROMPT.user(input.idea, input.totals, input.companies),
    schema: openingsAnswerSchema,
    shape: SHAPES.openings,
    maxCompletionTokens: OPENINGS_PROMPT.maxCompletionTokens,
    requireComplete: true,
    timeoutMs: input.timeoutMs,
    deadlineAt: input.deadlineAt,
  });
  return judgeOpenings(data, input.totals, input.companies.map((c) => c.name));
}
