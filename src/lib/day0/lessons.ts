import { MODELS } from "../ai/models";
import { checkLesson } from "../generic-phrases";
import { LESSON_KINDS, type LessonsAnswer } from "../report/types";
import type { Blind, DraftLesson } from "./types";

// Judging the lessons, and keeping the two sets alike on the page, so that the owner cannot tell the writers apart by anything
// but what they say.

// "in-c021", and the same without the market, "c021", as some writers cite it.
const ID = String.raw`(?:(?:[Uu][Ss]|[Ii][Nn])-[Cc]|c)\d{3}`;
const LABEL = String.raw`(?:(?:[Cc]laims?|[Ii][Dd][Ss]?):?\s*)?`;

/** The text as it will be shown: without claim ids, and with one kind of space, hyphen and quote mark. */
export function tidy(text: string): string {
  return text
    .replace(new RegExp(String.raw`\s*[([【]\s*${LABEL}${ID}(?:\s*(?:[,;&]|and)\s*${ID})*\s*[)\]】]`, "g"), "")
    .replace(new RegExp(String.raw`\s*\b${ID}\b`, "g"), "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐‑‒]/g, "-")
    .replace(/\*\*|__/g, "")
    .replace(/\s+/g, " ")
    .replace(/ ([.,;:])/g, "$1")
    .trim();
}

/** The claim an id means. Without its market ("c021") it counts only when exactly one claim ends that way. */
function knownId(given: string, known: ReadonlySet<string>): string | null {
  const id = given.replace(/[[\]()\s]/g, "").toLowerCase();
  if (known.has(id)) return id;
  if (!/^c\d{3}$/.test(id)) return null;
  const matches = [...known].filter((k) => k.endsWith(`-${id}`));
  return matches.length === 1 ? matches[0] : null;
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
    const claimIds = [...new Set(lesson.claim_ids.flatMap((id) => knownId(id, known) ?? []))];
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
