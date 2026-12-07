import { estimateTokens } from "../ai/groq";
import { TAGGING } from "../day0/prompts";
import type { RunRecord } from "../run/types";
import { chooseToTag, voiceBatches } from "../voice/tag";
import type { VoiceRead, VoiceTagged } from "../voice/types";

// What tagging costs in tokens, counted and not asked (RR-08, part B1; docs/evals/SAMPLES-3.md). The tags step sends one request for each group of texts; the size of each request is
// what the step would send, built by the step's own code. Nothing here calls the network or the AI, so what is counted is a floor: the words sent, and the words of the answer that the saved tags
// make (the JSON of the schema). What the model thinks before it answers is counted by Groq and cannot be counted here: it is the gap between this floor and a run's measured tokens, and it is
// measured live (VOICE-3 and VOICE-4 on the same 30 texts).

/** The tagging instructions as they stood before RR-08, part B1: without the sentence about a topic the text names. */
export const NEW_SENTENCE = "If the text names a topic, give that topic, even when the text is mostly praise.";
export const systemBefore = (): string => TAGGING.system.split("\n").filter((line) => line !== NEW_SENTENCE).join("\n");

export type TagCost = {
  competitors: number;
  /** Texts the step sends: the newest of each competitor, at most 50 reviews and 25 comments. */
  texts: number;
  /** Requests, one for each group of texts, as the step sends them (a second ask for texts the AI left out is not counted). */
  requests: number;
  /** The words sent, before and after the new sentence, counted with the client's own estimate (about four characters a token), not by Groq. */
  promptBefore: number;
  promptNow: number;
  /** The words of the answers that the saved tags make, counted the same way. A floor: it holds no thinking. */
  answer: number;
  /** Tokens that the saved run measured for the tags step (Groq's own count, thinking included), and the model that wrote them. Null when the run has no tags step result. */
  measured: number | null;
  measuredModels: string[];
};

/** The answer that tags make, in the shape the schema asks for: what the AI would write for the group, without any thinking. */
const answerOf = (texts: readonly { id: string }[], voice: Pick<VoiceTagged, "tags"> | undefined): string => {
  const items = texts.map((text, i) => {
    const tag = voice?.tags.find((t) => t.textId === text.id);
    return { n: i + 1, topics: tag?.topics ?? ["other"], sentiment: tag?.sentiment ?? "mixed", about: tag?.about ?? true };
  });
  return JSON.stringify({ items });
};

/** The cost of tagging the texts of a saved full run, counted. */
export function countTagging(run: RunRecord): TagCost {
  const reviews = run.evidence?.reviews ?? {};
  const voiceOf = run.evidence?.voice ?? {};
  const before = systemBefore();
  const cost: TagCost = { competitors: 0, texts: 0, requests: 0, promptBefore: 0, promptNow: 0, answer: 0, measured: null, measuredModels: [] };
  for (const [domain, read] of Object.entries(reviews) as [string, VoiceRead][]) {
    const chosen = chooseToTag(read.texts).chosen;
    if (chosen.length === 0) continue;
    cost.competitors++;
    cost.texts += chosen.length;
    for (const group of voiceBatches(chosen)) {
      const user = TAGGING.user(read.competitor, group[0].source, group);
      cost.requests++;
      cost.promptBefore += estimateTokens(before) + estimateTokens(user);
      cost.promptNow += estimateTokens(TAGGING.system) + estimateTokens(user);
      cost.answer += estimateTokens(answerOf(group, voiceOf[domain]));
    }
  }
  const step = run.steps.tags;
  if (step && step.status === "done") {
    cost.measured = step.tokens;
    cost.measuredModels = Object.keys(step.usage ?? {});
  }
  return cost;
}

/** A line for the results: what is counted next to what the run measured. */
export function renderTagCost(title: string, cost: TagCost): string[] {
  const n = (value: number) => value.toLocaleString("en-US");
  const counted = cost.promptNow + cost.answer;
  return [
    `### ${title}`,
    "",
    `Counted, no AI call: ${n(cost.texts)} texts of ${cost.competitors} competitors, sent in ${n(cost.requests)} requests.`,
    "",
    "| | Tokens |",
    "|---|---|",
    `| The words sent, with the instructions of RR-07 (the estimate of the client, about 4 characters a token) | ${n(cost.promptBefore)} |`,
    `| The words sent, with the new sentence of RR-08 (the same estimate) | ${n(cost.promptNow)} (${cost.promptNow >= cost.promptBefore ? "+" : ""}${n(cost.promptNow - cost.promptBefore)}) |`,
    `| The words of the answers that the saved tags make (a floor: no thinking) | ${n(cost.answer)} |`,
    `| **Counted, sent and answered, no thinking** | **${n(counted)}** |`,
    `| Measured by the saved run for the tags step${cost.measuredModels.length > 0 ? ` (${cost.measuredModels.map((m) => `\`${m}\``).join(", ")})` : ""} | ${cost.measured === null ? "not available" : n(cost.measured)} |`,
    `| The difference: thinking, and the estimate's own error | ${cost.measured === null ? "not available" : n(cost.measured - counted)} |`,
    "",
  ];
}
