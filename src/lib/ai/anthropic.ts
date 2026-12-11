import { MODELS, type ClaudeChoice, type ClaudeModelId, type ClaudeEffort } from "./models";

// How a step is asked of Claude (RR-39). Pure: no SDK, no network, no key. The one file that talks to Anthropic is anthropicSdk.ts, which only server code and scripts import,
// because the browser's code reaches the client that imports this file.
//
// Checked on 2026-12-11 at platform.claude.com: Haiku 5.5 takes `thinking: {type: "disabled"}` at effort "high" or below; Sonnet 5.5 refuses it and takes "between_tools" instead.
// Neither takes `temperature`. Thinking is counted in `max_tokens` and billed as output. Structured outputs: `output_config.format`, in which every object closes its list of keys.

/** A JSON Schema for the answer, in the part of the language that structured outputs takes (shapes.ts). */
export type JsonShape = Record<string, unknown>;

export type ClaudeParams = {
  model: ClaudeModelId;
  max_tokens: number;
  system: string;
  messages: { role: "user"; content: string }[];
  thinking: { type: "adaptive" } | { type: "disabled" } | { type: "between_tools" };
  output_config: { effort: ClaudeEffort; format?: { type: "json_schema"; schema: JsonShape } };
};

/** What one request came back with. `status` null: no answer arrived. */
export type ClaudeReply =
  | { ok: true; text: string; stopReason: string | null; tokensIn: number; tokensOut: number }
  | { ok: false; status: number | null; retryAfterMs: number | null; billing: boolean };

/** Sends one request, once: the client does its own waiting and trying again. It never throws. */
export type ClaudeSender = (params: ClaudeParams, timeoutMs: number) => Promise<ClaudeReply>;

/** Many requests handed over at once and answered later, at half price (Message Batches). Used by scripts only. Each of these throws when Anthropic cannot be reached or refuses. */
export type ClaudeBatches = {
  create: (requests: { custom_id: string; params: ClaudeParams }[]) => Promise<string>;
  ended: (id: string) => Promise<boolean>;
  /** The answers of an ended batch, in any order. */
  results: (id: string) => Promise<{ key: string; reply: ClaudeReply; /** Why there is no answer, in Anthropic's words. */ problem?: string }[]>;
};

/** Room for the model's thinking, added to the answer's own limit. A ceiling: what is not used is not billed. */
export const CLAUDE_THINKING_ROOM = 4_000;
/** The most requests to Claude that are out at the same time, in one server. */
export const CLAUDE_AT_ONCE = 2;
/** How often a "too busy" answer (429 or 529) is waited out before the step stops. */
export const CLAUDE_MAX_BUSY = 4;
export const CLAUDE_FIRST_BACKOFF_MS = 2_000;

/** The wait after the nth "too busy" answer when Claude names none: 2, 4, 8, 16 seconds. */
export const backoffMs = (busy: number): number => CLAUDE_FIRST_BACKOFF_MS * 2 ** Math.max(0, busy - 1);

export const claudeMaxTokens = (maxCompletionTokens: number, choice: ClaudeChoice): number => maxCompletionTokens + (choice.thinks ? CLAUDE_THINKING_ROOM : 0);

export function claudeParams(input: { choice: ClaudeChoice; system: string; user: string; maxCompletionTokens: number; shape?: JsonShape }): ClaudeParams {
  const { choice, shape } = input;
  return {
    model: choice.model,
    max_tokens: claudeMaxTokens(input.maxCompletionTokens, choice),
    system: input.system,
    messages: [{ role: "user", content: input.user }],
    thinking: choice.thinks ? { type: "adaptive" } : choice.model === MODELS.claudeHaiku ? { type: "disabled" } : { type: "between_tools" },
    output_config: { effort: choice.effort, ...(shape ? { format: { type: "json_schema" as const, schema: shape } } : {}) },
  };
}

/** A queue with `max` places. Asking gives back the function that frees the place again. */
export function createSlots(max: number): () => Promise<() => void> {
  let busy = 0;
  const waiting: (() => void)[] = [];
  return async () => {
    if (busy >= max) await new Promise<void>((go) => waiting.push(go));
    else busy++;
    let freed = false;
    return () => {
      if (freed) return;
      freed = true;
      // The place goes straight to whoever has waited longest.
      const next = waiting.shift();
      if (next) next();
      else busy--;
    };
  };
}

export const claudeSlot = createSlots(CLAUDE_AT_ONCE);
