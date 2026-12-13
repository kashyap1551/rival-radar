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
  /** On Anthropic's own API, paid (RR-39): only a full report, only the steps below that have a Claude entry (RR-40). */
  claudeHaiku: "claude-haiku-5-5",
  claudeSonnet: "claude-sonnet-5-5",
} as const;

export type ModelId = (typeof MODELS)[keyof typeof MODELS];

export type Provider = "groq" | "openrouter" | "anthropic";

/** "anthropic": each step runs where STEPS says (RR-40). "groq": every step runs on Groq, which is what AI_PROVIDER does when it is set to switch Claude off. */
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
  /** Which company runs this step of a full report (RR-40): an entry here means Claude, asked this way; null means Groq. */
  claude: ClaudeChoice | null;
};

/** The small model, without thinking. */
const HAIKU: ClaudeChoice = { model: MODELS.claudeHaiku, effort: "low", thinks: false };
/** The larger model, which thinks before it answers. */
const SONNET: ClaudeChoice = { model: MODELS.claudeSonnet, effort: "medium", thinks: true };

// The provider of each step (RR-40) applies the results of CLAUDE-1 (docs/evals/CLAUDE-1-results.md). A step that was measured there and did better on Claude has a Claude
// entry, with the settings it was measured with. Tagging was measured and stays on Groq; a step that was not measured stays on Groq.
export const STEPS = {
  page_facts: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: SONNET },
  lessons: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: HAIKU },
  market_summary: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: null },
  competitor_proposals: { role: "proposals_tagging", promptVersion: "1", groq: MODELS.gptOss120b, claude: null },
  /** The brief's one-line verdict in a full report, while the thinking jobs are on Groq (RR-15, part C). A free brief's verdict is the job `free_brief`. */
  brief_verdict: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: null },
  history_changes: { role: "facts_lessons", promptVersion: "1", groq: MODELS.gptOss120b, claude: null },
  /** Every question of a free brief. Anyone can start one without the access code, so it must cost nothing: it never goes to a paid model. */
  free_brief: { role: "proposals_tagging", promptVersion: "1", groq: MODELS.gptOss120b, claude: null },
  /** Review and comment tagging: `openai/gpt-oss-120b` since RR-08, part B1 (it was `openai/gpt-oss-20b`, whose VOICE-3 re-tag missed the bar: 19 right, 9 weak, 2 wrong of 30). Whether it fits the 150,000-token cap is measured in docs/evals/SAMPLES-3.md; one line here puts the small model back. */
  tagging: { role: "proposals_tagging", promptVersion: "1", groq: MODELS.gptOss120b, claude: null },
  /** "Does this quote state this claim?" (RR-02, part C4): the check of the facts, of the offer's features and of the lessons. */
  fact_support: { role: "quote_checks", promptVersion: "1", groq: MODELS.gptOss20b, claude: SONNET },
  /** The features a competitor's pages list (RR-06, part C1). */
  offer_features: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: null },
  /** The open roles on a competitor's careers page, grouped by team (RR-06, part C2). */
  open_roles: { role: "proposals_tagging", promptVersion: "1", groq: MODELS.gptOss120b, claude: null },
  /** Where the founder can win against one competitor, and answers to likely objections (RR-39). */
  battlecards: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: HAIKU },
  /** Which counted complaints no competitor's promise answers (RR-39). */
  white_space: { role: "facts_lessons", promptVersion: "1", groq: MODELS.qwen, claude: HAIKU },
} as const satisfies Record<string, Step>;

export type Job = keyof typeof STEPS;

/** The Groq model of every job. */
export const MODEL_FOR_JOB = Object.fromEntries(Object.entries(STEPS).map(([job, step]) => [job, step.groq])) as Record<Job, GroqModelId>;

/**
 * The jobs that think (RR-15, part B1): these, and only these, may go to the paid model on OpenRouter. A free brief asks all its questions under the job `free_brief`, which is not
 * here, so a free brief stays on Groq whatever the setting says.
 */
export const THINKING_JOBS: readonly Job[] = ["competitor_proposals", "lessons", "market_summary", "brief_verdict"];

/** The model of a job, given where the thinking jobs run and whether Claude is switched on. A step with a Claude entry goes there first. Left out: Groq, which is what a free brief and the scripts get. */
export function modelFor(job: Job, thinking: Provider = "groq", ai: AiProvider = "groq"): ModelId {
  const claude = STEPS[job].claude;
  if (ai === "anthropic" && claude) return claude.model;
  return thinking === "openrouter" && THINKING_JOBS.includes(job) ? MODELS.sonnet : STEPS[job].groq;
}

/** Which company a job goes to: what a route looks at to decide how long to give it. */
export const providerFor = (job: Job, thinking: Provider = "groq", ai: AiProvider = "groq"): Provider => PROVIDER_OF_MODEL[modelFor(job, thinking, ai)];

/** How a step is asked of a Claude model. A step asked of a model that is not its own (a comparison run) is asked the plain way. */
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
