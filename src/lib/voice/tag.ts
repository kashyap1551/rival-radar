import { AiError, type GroqClient } from "../ai/groq";
import { TAGGING } from "../day0/prompts";
import type { SavedText, Tag } from "../day0/types";
import { batchesOf, readTags } from "../day0/voice";
import { taggingAnswerSchema, type VoiceSource } from "../report/types";
import type { VoiceText } from "./types";

// Tagging (RR-04, part D4): `openai/gpt-oss-20b` only tags each text (topics, tone, whether it is about the product). It never counts: the
// code counts (src/lib/day0/voice.ts, countVoice). One request tags one batch of texts of one source.

/** The batches of a competitor's texts, in the order they are tagged: the reviews, then the comments. Each holds texts of one source. */
export function voiceBatches(texts: readonly VoiceText[]): VoiceText[][] {
  return (["appstore", "hn"] as const).flatMap((source) => batchesOf(texts.filter((text) => text.source === source), TAGGING.batchSize[source]));
}

/** What identifies a batch: its first text. */
export const batchKey = (batch: readonly { id: string }[]): string => batch[0].id;

export type TaggedBatch = { tags: Tag[]; /** Why the batch got no usable answer, or null. Its texts then stay untagged. */ failed: string | null };

export const TAGGING_FAILED = "The AI's answer for a group of texts could not be used, so those texts were left untagged.";

/**
 * Asks for the tags of one batch. An answer that cannot be used (after the one retry that `chat` makes) leaves the batch untagged and says so;
 * a busy or used-up allowance is passed on to the caller.
 */
export async function tagBatch(
  ai: Pick<GroqClient, "chat">,
  input: { competitor: string; source: VoiceSource; texts: readonly SavedText[]; deadlineAt?: number },
): Promise<TaggedBatch> {
  const texts = [...input.texts];
  try {
    const { data } = await ai.chat({
      job: "tagging",
      label: `tagging for ${input.competitor}`,
      system: TAGGING.system,
      user: TAGGING.user(input.competitor, input.source, texts),
      schema: taggingAnswerSchema,
      maxCompletionTokens: TAGGING.maxCompletionTokens,
      ...(input.deadlineAt === undefined ? {} : { deadlineAt: input.deadlineAt }),
    });
    return { tags: readTags(data, texts), failed: null };
  } catch (error) {
    if (error instanceof AiError && (error.kind === "invalid_answer" || error.kind === "unavailable")) return { tags: [], failed: TAGGING_FAILED };
    throw error;
  }
}
