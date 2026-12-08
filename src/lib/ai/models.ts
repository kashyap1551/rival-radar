// Which model does which job, and which provider serves it (docs/PRD.md section 7, roles as changed by the reviewer on 2026-12-06; RR-15 added the second provider). This file is the one
// place that names a model, so that a swap is a one-line change. Groq's ids and limits were read on 2026-12-06 at https://console.groq.com/docs/models and
// https://console.groq.com/docs/rate-limits; the account's own Limits page is the truth, and the pacer also follows the limit headers Groq sends with every answer. The
// OpenRouter id was read on 2026-12-08 at https://openrouter.ai/api/v1/models.

export const MODELS = {
  qwen: "qwen/qwen3.8-27b",
  gptOss120b: "openai/gpt-oss-120b",
  gptOss20b: "openai/gpt-oss-20b",
  /** On OpenRouter, paid (RR-15): only the thinking jobs of a full report, and only when THINKING_PROVIDER says so. */
  sonnet: "anthropic/claude-sonnet-5.5",
} as const;

export type ModelId = (typeof MODELS)[keyof typeof MODELS];

export type Provider = "groq" | "openrouter";

export const PROVIDER_OF_MODEL: Record<ModelId, Provider> = {
  [MODELS.qwen]: "groq",
  [MODELS.gptOss120b]: "groq",
  [MODELS.gptOss20b]: "groq",
  [MODELS.sonnet]: "openrouter",
};

/** A model of Groq's: it has per-minute limits that the pacer keeps to. */
export type GroqModelId = Exclude<ModelId, typeof MODELS.sonnet>;

/** The Groq model of every job. */
export const MODEL_FOR_JOB = {
  page_facts: MODELS.qwen,
  lessons: MODELS.qwen,
  market_summary: MODELS.qwen,
  competitor_proposals: MODELS.gptOss120b,
  /** The brief's one-line verdict in a full report, while the thinking jobs are on Groq (RR-15, part C). A free brief's verdict is the job `free_brief`. */
  brief_verdict: MODELS.qwen,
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
} as const satisfies Record<string, GroqModelId>;

export type Job = keyof typeof MODEL_FOR_JOB;

/**
 * The jobs that think (RR-15, part B1): these, and only these, may go to the paid model. A free brief asks all its questions under the job `free_brief`, which is not here, so a free
 * brief stays on Groq whatever the setting says. Anyone can start one without the access code, so it must cost nothing.
 */
export const THINKING_JOBS: readonly Job[] = ["competitor_proposals", "lessons", "market_summary", "brief_verdict"];

/** The model of a job, given where the thinking jobs run. */
export function modelFor(job: Job, thinking: Provider = "groq"): ModelId {
  return thinking === "openrouter" && THINKING_JOBS.includes(job) ? MODELS.sonnet : MODEL_FOR_JOB[job];
}

export type ModelLimits = { requestsPerMinute: number; tokensPerMinute: number; requestsPerDay: number; tokensPerDay: number };

const FREE: ModelLimits = { requestsPerMinute: 30, tokensPerMinute: 8_000, requestsPerDay: 1_000, tokensPerDay: 200_000 };

/** Groq's free plan. The OpenRouter model has no entry: these limits are not its limits (RR-15, part B6). */
export const MODEL_LIMITS: Record<GroqModelId, ModelLimits> = {
  [MODELS.qwen]: FREE,
  [MODELS.gptOss120b]: FREE,
  [MODELS.gptOss20b]: FREE,
};

export type ReasoningEffort = "none" | "low" | "medium";

/**
 * How much thinking Groq is asked for, and that none of it is sent back (https://console.groq.com/docs/reasoning). Thinking is counted
 * in the tokens of the answer, so it is kept as short as each model allows: qwen can switch it off, gpt-oss starts at "low". These settings are Groq's: none of them is sent to OpenRouter.
 */
export function reasoningSettings(model: GroqModelId, effort?: ReasoningEffort): Record<string, string | boolean> {
  if (model === MODELS.qwen) return { reasoning_effort: effort ?? "none", reasoning_format: "hidden" };
  return { reasoning_effort: !effort || effort === "none" ? "low" : effort, include_reasoning: false };
}
