// Which model does which job (docs/PRD.md section 7, roles as changed by the reviewer on 2026-12-06). This file is the one place
// that names a model, so that a swap is a one-line change. The ids and the limits were read on 2026-12-06 at
// https://console.groq.com/docs/models and https://console.groq.com/docs/rate-limits. The account's own Limits page is the truth;
// the pacer also follows the limit headers Groq sends with every answer.

export const MODELS = {
  qwen: "qwen/qwen3.8-27b",
  gptOss120b: "openai/gpt-oss-120b",
  gptOss20b: "openai/gpt-oss-20b",
} as const;

export type ModelId = (typeof MODELS)[keyof typeof MODELS];

export const MODEL_FOR_JOB = {
  page_facts: MODELS.qwen,
  lessons: MODELS.qwen,
  market_summary: MODELS.qwen,
  competitor_proposals: MODELS.gptOss120b,
  history_changes: MODELS.gptOss120b,
  free_brief: MODELS.gptOss120b,
  /** Review and comment tagging: `openai/gpt-oss-120b` since RR-08, part B1 (it was `openai/gpt-oss-20b`, whose VOICE-3 re-tag missed the bar: 19 right, 9 weak, 2 wrong of 30). Whether it fits the 150,000-token cap is measured in docs/evals/SAMPLES-3.md; one line here puts the small model back. */
  tagging: MODELS.gptOss120b,
  /** "Does this quote state this claim?" (RR-02, part C4): a small, cheap check. */
  fact_support: MODELS.gptOss20b,
  /** The features a competitor's pages list (RR-06, part C1). */
  offer_features: MODELS.qwen,
  /** The open roles on a competitor's careers page, grouped by team (RR-06, part C2). */
  open_roles: MODELS.gptOss120b,
} as const satisfies Record<string, ModelId>;

export type Job = keyof typeof MODEL_FOR_JOB;

export type ModelLimits = { requestsPerMinute: number; tokensPerMinute: number; requestsPerDay: number; tokensPerDay: number };

const FREE: ModelLimits = { requestsPerMinute: 30, tokensPerMinute: 8_000, requestsPerDay: 1_000, tokensPerDay: 200_000 };

export const MODEL_LIMITS: Record<ModelId, ModelLimits> = {
  [MODELS.qwen]: FREE,
  [MODELS.gptOss120b]: FREE,
  [MODELS.gptOss20b]: FREE,
};

export type ReasoningEffort = "none" | "low" | "medium";

/**
 * How much thinking is asked for, and that none of it is sent back (https://console.groq.com/docs/reasoning). Thinking is counted
 * in the tokens of the answer, so it is kept as short as each model allows: qwen can switch it off, gpt-oss starts at "low".
 */
export function reasoningSettings(model: ModelId, effort?: ReasoningEffort): Record<string, string | boolean> {
  if (model === MODELS.qwen) return { reasoning_effort: effort ?? "none", reasoning_format: "hidden" };
  return { reasoning_effort: !effort || effort === "none" ? "low" : effort, include_reasoning: false };
}
