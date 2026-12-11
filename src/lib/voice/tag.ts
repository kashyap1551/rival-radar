import { SHAPES } from "../ai/shapes";
import { TokenCapError } from "../ai/budget";
import { AiError, type GroqClient } from "../ai/groq";
import { TAGGING } from "../day0/prompts";
import type { SavedText, Tag } from "../day0/types";
import { batchesOf, readTags } from "../day0/voice";
import { taggingAnswerSchema, type VoiceSource } from "../report/types";
import type { VoiceText } from "./types";

// Tagging (RR-04, part D4): one model (src/lib/ai/models.ts, job "tagging": `openai/gpt-oss-120b` since RR-08) only tags each text (topics, tone, whether it is about the product). It never counts: the
// code counts (src/lib/day0/voice.ts, countVoice). One request tags one batch of texts of one source.

/**
 * The most texts of a competitor that are tagged (RR-05, answer 3): the newest reviews and the newest comments. Every text is still read
 * and counted as read; the others are never sent to the AI, and the view says how many were tagged.
 */
export const TAG_AT_MOST: Record<VoiceSource, number> = { appstore: 50, hn: 25 };

const newest = (a: { date: string }, b: { date: string }) => {
  const [x, y] = [Date.parse(a.date), Date.parse(b.date)];
  return (Number.isNaN(y) ? 0 : y) - (Number.isNaN(x) ? 0 : x) || b.date.localeCompare(a.date);
};

/**
 * Which of a competitor's texts are tagged: for each source the newest `TAG_AT_MOST`, by their dates. `chosen` keeps the order the texts were
 * given in; `left` holds the others, in that order too. `offTopic`: comments that code found are not about the product (RR-14): never tagged.
 */
export function chooseToTag<T extends { id: string; date: string; source: VoiceSource; offTopic?: boolean }>(texts: readonly T[]): { chosen: T[]; left: T[]; offTopic: T[] } {
  const picked = new Set<string>();
  for (const source of ["appstore", "hn"] as const) {
    texts
      .map((text, index) => ({ text, index }))
      .filter(({ text }) => text.source === source && !text.offTopic)
      .sort((a, b) => newest(a.text, b.text) || a.index - b.index)
      .slice(0, TAG_AT_MOST[source])
      .forEach(({ text }) => picked.add(text.id));
  }
  return { chosen: texts.filter((text) => picked.has(text.id)), left: texts.filter((text) => !picked.has(text.id) && !text.offTopic), offTopic: texts.filter((text) => text.offTopic) };
}

/** The batches of a competitor's texts, in the order they are tagged: the reviews, then the comments. Each holds texts of one source. */
export function voiceBatches(texts: readonly VoiceText[]): VoiceText[][] {
  return (["appstore", "hn"] as const).flatMap((source) => batchesOf(texts.filter((text) => text.source === source), TAGGING.batchSize[source]));
}

/** What identifies a batch: its first text. */
export const batchKey = (batch: readonly { id: string }[]): string => batch[0].id;

export type TaggedBatch = { tags: Tag[]; /** Why some of the batch's texts got no usable tag, or null. Those texts then stay untagged. */ failed: string | null };

export const TAGGING_FAILED = "The AI's answer for a group of texts could not be used, so those texts were left untagged.";
/** Approved by the owner, 2026-12-09 (RR-05, answer 7, approved in RR-23): the AI answered, but left some texts of a group out, also when asked again for those. */
export const TAGGING_SHORT = "The AI left some texts of a group out of its answer, also when asked again, so those texts were left untagged.";

/**
 * Asks for the tags of one batch. A text that the answer left out, or a whole answer that cannot be used (after the one retry that `chat` makes),
 * is asked for once more, for the missing texts only (RR-05, answer 7). Whatever is still missing stays untagged, and `failed` says so. A busy or
 * used-up allowance in the first call is passed on to the caller; in the second call it only ends the asking, so that the tags found are not lost.
 */
export async function tagBatch(
  ai: Pick<GroqClient, "chat">,
  input: { competitor: string; source: VoiceSource; texts: readonly SavedText[]; deadlineAt?: number },
): Promise<TaggedBatch> {
  const texts = [...input.texts];
  const found = new Map<string, Tag>();
  let missing = texts;
  for (let round = 1; round <= 2 && missing.length > 0; round++) {
    try {
      const { data } = await ai.chat({
        job: "tagging",
        label: `tagging for ${input.competitor}${round === 2 ? " (the texts left out)" : ""}`,
        system: TAGGING.system,
        user: TAGGING.user(input.competitor, input.source, missing),
        schema: taggingAnswerSchema,
        shape: SHAPES.tagging,
        maxCompletionTokens: TAGGING.maxCompletionTokens,
        requireComplete: true,
        ...(input.deadlineAt === undefined ? {} : { deadlineAt: input.deadlineAt }),
      });
      for (const tag of readTags(data, missing)) found.set(tag.textId, tag);
    } catch (error) {
      if (error instanceof AiError && (error.kind === "invalid_answer" || error.kind === "unavailable")) {
        // Nothing usable came back; the texts stay missing and are asked for once more if this was the first try.
      } else if (round === 2 && (error instanceof AiError || error instanceof TokenCapError)) {
        break;
      } else {
        throw error;
      }
    }
    missing = texts.filter((text) => !found.has(text.id));
  }
  const failed = missing.length === 0 ? null : found.size === 0 ? TAGGING_FAILED : TAGGING_SHORT;
  return { tags: texts.flatMap((text) => found.get(text.id) ?? []), failed };
}
