// Which model does which AI step, and which provider serves it (docs/PRD.md section 7, roles as changed by the reviewer on 2026-12-06; RR-15 added a second provider, RR-39 a third).
// This file is the one place that names a model or says how it is asked: one entry in STEPS for each AI step. Groq's ids and limits were read on 2026-12-06 at
// https://console.groq.com/docs/models and https://console.groq.com/docs/rate-limits; the account's own Limits page is the truth, and the pacer also follows the limit headers Groq
// sends with every answer. The OpenRouter id was read on 2026-12-08 at https://openrouter.ai/api/v1/models. Claude's ids and settings were read on 2026-12-11 at
// https://platform.claude.com/docs/en/about-claude/models/overview.

export const MODELS = {
  qwen: "qwen/qwen3.8-27b",
  gptOss120b: "openai/gpt-oss-120b",
  gptOss20b: "openai/gpt-oss-20b",
  /** On OpenRouter, paid (RR-15): only the thinking jobs of a full report, and only when THINKING_PROVIDER says so. */
  sonnet: "anthropic/claude-sonnet-5.5",
  /** On Anthropic's own API, paid (RR-39): only a full report, and only when AI_PROVIDER says so. */
  claudeHaiku: "claude-haiku-5-5",
  claudeSonnet: "claude-sonnet-5-5",
} as const;

export type ModelId = (typeof MODELS)[keyof typeof MODELS];

export type Provider = "groq" | "openrouter" | "anthropic";

/** What AI_PROVIDER may say: which company runs the steps of a full report. */
export type AiProvider = "groq" | "anthropic";

export const PROVIDER_OF_MODEL: Record<ModelId, Provider> = {
  [MODELS.qwen]: "groq",
  [MODELS.gptOss120b]: "groq",
  [MODELS.gptOss20b]: "groq",
  [MODELS.sonnet]: "openrouter",
  [MODELS.claudeHaiku]: "anthropic",
  [MODELS.claudeSonnet]: "anthropic",
};

export type ClaudeModelId = typeof MODELS.claudeHaiku | typeof MODELS.claudeSonnet;

/** A model of Groq's: it has per-minute limits that the pacer keeps to. */
export type GroqModelId = Exclude<ModelId, typeof MODELS.sonnet | ClaudeModelId>;

/** The three roles a model can have (docs/PRD.md section 7). */
export type Role = "facts_lessons" | "proposals_tagging" | "quote_checks";

export type ClaudeEffort = "low" | "medium" | "high";

/** How a step is asked of Claude. `thinks`: the model may think before it answers; thinking is billed as output. */
export type ClaudeChoice = { model: ClaudeModelId; effort: ClaudeEffort; thinks: boolean };

type Step = {
  role: Role;
  /** Goes into the log line. Raise it when the step's instructions change. */
  promptVersion: string;
  groq: GroqModelId;
  /** Null: the step never goes to Claude. */
  claude: ClaudeChoice | null;
};

/** Reading, tagging and checking: the small model, without thinking. */
const HAIKU: ClaudeChoice = { model: MODELS.claudeHaiku, effort: "low", thinks: false };
/** Reasoning and drafting: the larger model. */
const SONNET: ClaudeChoice = { model: MODELS.claudeSonnet, effort: "medium", thinks: true };
/** Short drafting. */
const SONNET_SHORT: ClaudeChoice = { model: MODELS.claudeSonnet, effort: "low", thinks: true };

export const STEPS = {
  page_facts: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: HAIKU },
  lessons: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: SONNET },
  market_summary: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: SONNET_SHORT },
  competitor_proposals: { role: "proposals_tagging", promptVersion: "1", groq: MODELS.gptOss120b, claude: SONNET },
  /** The brief's one-line verdict in a full report, while the thinking jobs are on Groq (RR-15, part C). A free brief's verdict is the job `free_brief`. */
  brief_verdict: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: SONNET_SHORT },
  history_changes: { role: "facts_lessons", promptVersion: "1", groq: MODELS.gptOss120b, claude: HAIKU },
  /** Every question of a free brief. Anyone can start one without the access code, so it must cost nothing: it never goes to a paid model. */
  free_brief: { role: "proposals_tagging", promptVersion: "1", groq: MODELS.gptOss120b, claude: null },
  /** Review and comment tagging: `openai/gpt-oss-120b` since RR-08, part B1 (it was `openai/gpt-oss-20b`, whose VOICE-3 re-tag missed the bar: 19 right, 9 weak, 2 wrong of 30). Whether it fits the 150,000-token cap is measured in docs/evals/SAMPLES-3.md; one line here puts the small model back. */
  tagging: { role: "proposals_tagging", promptVersion: "1", groq: MODELS.gptOss120b, claude: HAIKU },
  /** "Does this quote state this claim?" (RR-02, part C4): a small, cheap check. */
  fact_support: { role: "quote_checks", promptVersion: "1", groq: MODELS.gptOss20b, claude: HAIKU },
  /** The features a competitor's pages list (RR-06, part C1). */
  offer_features: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: HAIKU },
  /** The open roles on a competitor's careers page, grouped by team (RR-06, part C2). */
  open_roles: { role: "proposals_tagging", promptVersion: "1", groq: MODELS.gptOss120b, claude: HAIKU },
  /** Where the founder can win against one competitor, and answers to likely objections (RR-39). */
  battlecards: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: SONNET },
  /** Which counted complaints no competitor's promise answers (RR-39). */
  white_space: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: SONNET },
} as const satisfies Record<string, Step>;

export type Job = keyof typeof STEPS;

/** The Groq model of every job. */
export const MODEL_FOR_JOB = Object.fromEntries(Object.entries(STEPS).map(([job, step]) => [job, step.groq])) as Record<Job, GroqModelId>;

/**
 * The jobs that think (RR-15, part B1): these, and only these, may go to the paid model on OpenRouter. A free brief asks all its questions under the job `free_brief`, which is not
 * here, so a free brief stays on Groq whatever the setting says.
 */
export const THINKING_JOBS: readonly Job[] = ["competitor_proposals", "lessons", "market_summary", "brief_verdict"];

/** The model of a job, given where the thinking jobs run and which company runs the rest. AI_PROVIDER=anthropic comes first: it takes every step that has a Claude entry. */
export function modelFor(job: Job, thinking: Provider = "groq", ai: AiProvider = "groq"): ModelId {
  const claude = STEPS[job].claude;
  if (ai === "anthropic" && claude) return claude.model;
  return thinking === "openrouter" && THINKING_JOBS.includes(job) ? MODELS.sonnet : STEPS[job].groq;
}

/** How a step is asked of a Claude model. A step with no Claude entry, asked of one all the same (a comparison run), is asked the plain way. */
export function claudeChoice(job: Job, model: ClaudeModelId): ClaudeChoice {
  const own = STEPS[job].claude;
  return own?.model === model ? own : { ...(model === MODELS.claudeHaiku ? HAIKU : SONNET), model };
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
