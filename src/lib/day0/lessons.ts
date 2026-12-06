import { MODELS } from "../ai/models";
import { checkLesson } from "../generic-phrases";
import { LESSON_KINDS, type LessonsAnswer } from "../report/types";
import type { Blind, DraftLesson } from "./types";

// Judging the lessons, and keeping the two sets alike on the page, so that the owner cannot tell the writers apart by anything
// but what they say.

const ID = String.raw`(?:us|in)-c\d{3}`;

/** The text as it will be shown: without claim ids, and with one kind of space, hyphen and quote mark. */
export function tidy(text: string): string {
  return text
    .replace(new RegExp(String.raw`\s*[([【]\s*(?:ids?:?\s*)?${ID}(?:\s*[,;&]\s*${ID})*\s*[)\]】]`, "gi"), "")
    .replace(new RegExp(String.raw`\s*\b${ID}\b`, "gi"), "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐‑‒]/g, "-")
    .replace(/\*\*|__/g, "")
    .replace(/\s+/g, " ")
    .replace(/ ([.,;:])/g, "$1")
    .trim();
}

export function judge(
  lessons: LessonsAnswer["lessons"],
  known: ReadonlySet<string>,
  competitors: readonly string[],
  already: readonly DraftLesson[] = [],
): { accepted: DraftLesson[]; rejected: { text: string; reasons: string[] }[] } {
  const accepted: DraftLesson[] = [];
  const rejected: { text: string; reasons: string[] }[] = [];
  const seen = new Set(already.map((l) => l.text.toLowerCase()));
  for (const lesson of lessons) {
    const text = tidy(lesson.text);
    const claimIds = [...new Set(lesson.claim_ids.map((id) => id.replace(/[[\]\s]/g, "").toLowerCase()))].filter((id) => known.has(id));
    const reasons: string[] = [];
    if (claimIds.length < 2) reasons.push("it cites fewer than 2 claim ids from the list");
    const check = checkLesson(text, competitors);
    if (!check.passes) reasons.push(`it holds the generic phrase "${check.phrases[0]}" without naming a competitor or a number`);
    if (!text || seen.has(text.toLowerCase())) reasons.push("it repeats another lesson");
    if (reasons.length > 0) rejected.push({ text, reasons });
    else {
      seen.add(text.toLowerCase());
      accepted.push({ kind: lesson.kind, text, claimIds });
    }
  }
  return { accepted, rejected };
}

export const inKindOrder = (lessons: readonly DraftLesson[]) => [...lessons].sort((a, b) => LESSON_KINDS.indexOf(a.kind) - LESSON_KINDS.indexOf(b.kind));

/** Which model writes Set A, by chance. */
export function shuffleSets(random: () => number): Blind {
  const [first, second] = [MODELS.qwen, MODELS.gptOss120b];
  return random() < 0.5 ? { A: first, B: second } : { A: second, B: first };
}

/** For messages shown while lessons are written: a model's name would give a set away. */
export const withoutModelNames = (message: string) => message.replace(/\b(?:openai|qwen)\/[\w.-]+/gi, "a model");
