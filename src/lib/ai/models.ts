// Which model does which job (docs/PRD.md section 7). The ids and the limits were read on 2026-12-06 at
// https://console.groq.com/docs/models and https://console.groq.com/docs/rate-limits. The account's own Limits page is the truth;
// the pacer also follows the limit headers Groq sends with every answer.

export const MODELS = {
  large: "openai/gpt-oss-120b",
  small: "openai/gpt-oss-20b",
  qwen: "qwen/qwen3.8-27b",
} as const;

export type ModelId = (typeof MODELS)[keyof typeof MODELS];

export const MODEL_FOR_JOB = {
  competitor_proposals: MODELS.large,
  lessons: MODELS.large,
  market_summary: MODELS.large,
  page_facts: MODELS.small,
  history_changes: MODELS.small,
  tagging: MODELS.qwen,
  free_brief: MODELS.qwen,
} as const satisfies Record<string, ModelId>;

export type Job = keyof typeof MODEL_FOR_JOB;

export type ModelLimits = { requestsPerMinute: number; tokensPerMinute: number; requestsPerDay: number; tokensPerDay: number };

const FREE: ModelLimits = { requestsPerMinute: 30, tokensPerMinute: 8_000, requestsPerDay: 1_000, tokensPerDay: 200_000 };

export const MODEL_LIMITS: Record<ModelId, ModelLimits> = {
  [MODELS.large]: FREE,
  [MODELS.small]: FREE,
  [MODELS.qwen]: FREE,
};

export type ReasoningEffort = "low" | "medium";

/**
 * How much thinking is asked for. Thinking counts against the token limits, so as little as each model allows:
 * gpt-oss takes low, medium or high; qwen can switch it off (https://console.groq.com/docs/reasoning).
 */
export function reasoningSettings(model: ModelId, effort: ReasoningEffort = "low"): Record<string, string | boolean> {
  return model === MODELS.qwen ? { reasoning_effort: "none", reasoning_format: "hidden" } : { reasoning_effort: effort, include_reasoning: false };
}
