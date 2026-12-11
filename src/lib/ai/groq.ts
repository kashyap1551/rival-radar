import type { z } from "zod";
import { AI_SERVICE_UNAVAILABLE } from "../intake/types";
import { realClock, USER_AGENT, type Clock, type Fetcher } from "../sources/http";
import { backoffMs, CLAUDE_MAX_BUSY, claudeMaxTokens, claudeParams, claudeSlot, type ClaudeParams, type ClaudeSender, type JsonShape } from "./anthropic";
import { TokenCapError, type Budget } from "./budget";
import { Ledger } from "./ledger";
import { logAiCall, logFault, promptHash } from "./log";
import { claudeChoice, modelFor, PROVIDER_OF_MODEL, STEPS, type AiProvider, type ClaudeModelId, type GroqModelId, type Job, type ModelId, type Provider, type ReasoningEffort } from "./models";
import { createPacer, type Pacer } from "./pacer";
import { dollarsOf, GROQ_URL, outputLimit, PROVIDER_NAME, PROVIDER_URL, requestBody, type Message } from "./providers";

// One way to talk to the AI: ask for JSON, check it against a schema, try once more if it will not do, wait out a "too many requests", and write down every token. Server code and
// scripts only. The keys are handed in; no message here ever holds one. It was written for Groq (https://console.groq.com/docs/api-reference#chat-create) and keeps its name; since
// RR-15 the thinking jobs may go to OpenRouter, which takes the same chat request (providers.ts), and since RR-39 every step of a full report may go to Claude (anthropic.ts).
// Both are paid, so they are treated more carefully: a request that may have been worked on is never sent again by itself, and a spent credit ends the step.

export { GROQ_URL };

export type AiErrorKind = "invalid_answer" | "capacity" | "refused" | "unavailable" | "model_gone" | "no_credit" | "not_set_up";

/** Approved by the owner, 2026-12-09 (RR-15, part B2, approved in RR-23): a thinking step is set to OpenRouter and there is no key for it, or the key is not accepted. Nothing falls back to Groq. */
export const AI_NOT_SET_UP = "The AI for this step is not set up.";
/** Approved by the owner, 2026-12-09 (RR-15, part B6, approved in RR-23): OpenRouter answered 402 or 403. */
export const CREDITS_USED_UP = "The AI credits for this site are used up for now. Try again later.";

/** No prompt of this many tokens or more is sent to any provider (RR-39). The count is the client's own generous guess. */
export const MAX_PROMPT_TOKENS = 100_000;

export class AiError extends Error {
  constructor(
    readonly kind: AiErrorKind,
    message: string,
    /** For "capacity": how long Groq asked us to wait, in milliseconds. A short wait is a per-minute limit; a long one is the day's. */
    readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = "AiError";
  }
}

export type ChatRequest<T> = {
  job: Job;
  /** Another model than the job's own, to compare the two (the Day 0 lessons). */
  model?: ModelId;
  /** Names the step in messages. */
  label: string;
  /** Must ask for JSON and describe its shape. */
  system: string;
  user: string;
  schema: z.ZodType<T>;
  /** The same shape as a JSON Schema (shapes.ts). Claude is held to it; the other providers are asked for JSON by the instructions. The answer is checked by `schema` either way. */
  shape?: JsonShape;
  maxCompletionTokens: number;
  /** Left out: as little thinking as the model allows. */
  reasoningEffort?: ReasoningEffort;
  /**
   * An answer that was cut off at the token limit is refused even when it can be read, so that it is asked for again (RR-04, part C). A list
   * whose end was cut off still reads as a list: in FACTS-2 the support check answered 2 of 8 claims that way. Left out: a readable answer is used.
   */
  requireComplete?: boolean;
  /** Left out: the client's own limit. A caller that is short of time gives this call less. */
  timeoutMs?: number;
  /**
   * The time, on the client's clock, after which nothing more is sent for this call (RR-03): a request that would end later is given
   * only what is left, and a call that has too little left stops as "unavailable". Left out: no deadline.
   */
  deadlineAt?: number;
};

export type ChatResult<T> = { data: T; model: ModelId; attempts: number };

/**
 * What the model sent back for one request that Groq answered (RR-04, part C1), for the check scripts: the answer's own words, why it
 * stopped, and whether the schema accepted it. `content` is cut at 4,000 characters. It holds what the model wrote about invented or
 * public texts, never a key.
 */
export type AnswerRecord = {
  label: string;
  model: ModelId;
  attempt: number;
  finishReason: string | null;
  usable: boolean;
  content: string;
  /** The whole answer, not cut (RR-09, part B1). It is kept only in a run's local folder, which git ignores, and is never published. */
  whole: string;
  /** What Groq counted for this request, or null when the answer came without a count (RR-09, part B1). */
  usage: AnswerUsage | null;
  /** When Groq refused the request's answer itself (HTTP 400, "json_validate_failed"): its status, its error code and type, and its own sentence (shortened, no account id). Null otherwise. Added after LESSONS-2 run 1, which kept only the code. */
  refusal: { status: number; code: string | null; type: string | null; message: string } | null;
};

/**
 * The numbers Groq gave for one request (RR-09, part B1), each null when it was not given. `reasoning` is the thinking, when Groq reports it apart
 * (`completion_tokens_details.reasoning_tokens` or `reasoning_tokens`). `numbers` lists every number the usage object holds, by its path, so that a
 * check can show what Groq gives without guessing. Numbers only: no text from the answer.
 */
export type AnswerUsage = { prompt: number | null; completion: number | null; total: number | null; reasoning: number | null; numbers: Record<string, number> };

/**
 * What one call to `chat` cost in time (RR-03, answer 6), for the check scripts: how long it took in all, how long the client held the
 * request back to keep inside the model's allowance for a minute, how long Groq took to answer the requests that were sent, and what
 * Groq asked us to wait. `stopped` is null when the call ended with an answer, else why it ended.
 */
export type CallRecord = {
  label: string;
  model: ModelId;
  /** From the start of the call to its end, in seconds. */
  seconds: number;
  /** Seconds the client itself held the request back before sending (its pacing, which also serves a wait that Groq asked for). */
  heldSeconds: number;
  /** Seconds Groq took to answer, summed over the requests that were sent. */
  answerSeconds: number;
  /** Requests sent to Groq: more than one for a retry after a "busy" answer, a broken connection or an answer that could not be used. */
  requests: number;
  /** How many times Groq said "too many requests", and the seconds it asked us to wait, summed. */
  waitsAsked: number;
  askedSeconds: number;
  /** Requests that Groq did not answer in time. */
  timeouts: number;
  promptTokens: number;
  completionTokens: number;
  stopped: AiErrorKind | "cap" | null;
};

type CallStats = { requests: number; heldMs: number; answerMs: number; waitsAsked: number; askedMs: number; timeouts: number; promptTokens: number; completionTokens: number };

/**
 * A generous guess at the size of a prompt, used for pacing and caps before Groq tells us the real number.
 * Plain Latin text runs at about four characters a token; other scripts and symbols far fewer.
 */
export function estimateTokens(text: string): number {
  const other = text.replace(/[\x00-\x7f]/g, "").length;
  return Math.ceil((text.length - other) / 3.5 + other / 1.5) + 20;
}

/** A wait said in words: under 90 seconds as seconds, under 90 minutes as minutes, longer as hours (RR-02, answer 5). Approved by the owner, 2026-12-09 (RR-23). */
export function waitInWords(ms: number): string {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  if (seconds < 90) return `${seconds} ${seconds === 1 ? "second" : "seconds"}`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 90) return `about ${minutes} minutes`;
  return `about ${Math.round(minutes / 60)} hours`;
}

/** What a request is guessed to take: what goes in, and the most that may come out. */
type Estimate = { input: number; output: number };

/** A request is not started with less time than this before the deadline. */
const MIN_REQUEST_MS = 3_000;
const MAX_BUSY = 8;
const MAX_FAILURES = 2;
const DEFAULT_RETRY_AFTER_S = 10;

type Body = {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; reasoning_tokens?: number; completion_tokens_details?: { reasoning_tokens?: number } };
  error?: { message?: string; code?: string; type?: string; failed_generation?: string };
};

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  const bare = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return { ok: true, value: JSON.parse(bare) };
  } catch {
    return { ok: false };
  }
}

/** Every number in Groq's usage object, by its path ("completion_tokens_details.reasoning_tokens"), and the four that matter, or null when there is no usage. */
export function usageOf(usage: unknown): AnswerUsage | null {
  if (typeof usage !== "object" || usage === null) return null;
  const numbers: Record<string, number> = {};
  const walk = (value: unknown, path: string) => {
    if (typeof value === "number" && Number.isFinite(value)) numbers[path] = value;
    else if (typeof value === "object" && value !== null) for (const [key, inner] of Object.entries(value)) walk(inner, path ? `${path}.${key}` : key);
  };
  walk(usage, "");
  const pick = (...paths: string[]) => paths.map((p) => numbers[p]).find((v) => v !== undefined) ?? null;
  return { prompt: pick("prompt_tokens"), completion: pick("completion_tokens"), total: pick("total_tokens"), reasoning: pick("completion_tokens_details.reasoning_tokens", "reasoning_tokens"), numbers };
}

const isFailedJson = (status: number, body: Body) =>
  status === 400 && (body.error?.code === "json_validate_failed" || /(generate|valid)[^.]*json|json[^.]*(generate|schema|valid)/i.test(body.error?.message ?? ""));

/** Groq answers 400 "model_decommissioned" or 404 "model_not_found" for a model it has retired or no longer lists. */
const isModelGone = (status: number, body: Body) =>
  (status === 400 || status === 404) &&
  (body.error?.code === "model_decommissioned" || body.error?.code === "model_not_found" || /decommission|does not exist|no longer (supported|available)/i.test(body.error?.message ?? ""));

/** Groq's own words, shortened, without account ids. */
const why = (body: Body) => (body.error?.message ?? "").replace(/org_[A-Za-z0-9]+/g, "org_[hidden]").slice(0, 200);

export function createGroqClient(options: {
  /** Groq's key. */
  apiKey: string;
  /** OpenRouter's key. Needed only when `thinking` is "openrouter". */
  openrouterKey?: string;
  /** Where the thinking jobs run (THINKING_PROVIDER). Left out: Groq, like every other job. */
  thinking?: Provider;
  /** Which company runs the steps (AI_PROVIDER). Left out: Groq. "anthropic" comes before `thinking`. */
  provider?: AiProvider;
  /** How a request reaches Claude (anthropicSdk.ts), made with ANTHROPIC_API_KEY. Left out: no step can go to Claude, and one that should says that it is not set up. */
  claude?: ClaudeSender;
  /** The queue a request to Claude waits in. Only a script that sends batches gives its own: the site's is two at once. */
  claudeSlot?: () => Promise<() => void>;
  fetcher?: Fetcher;
  clock?: Clock;
  pacer?: Pacer;
  ledger?: Ledger;
  budget?: Budget;
  /** Called after every answer that reports tokens, so that they can be saved at once. */
  onUsage?: (model: ModelId, promptTokens: number, completionTokens: number) => void;
  /** Called when a wait of more than a few seconds starts. */
  onWait?: (message: string) => void;
  /** Called at the end of every call to `chat`, answered or stopped, with what it cost in time. */
  onCall?: (record: CallRecord) => void;
  /** Called with the raw answer of every request that Groq answered, usable or not (RR-04, part C1). */
  onAnswer?: (answer: AnswerRecord) => void;
  timeoutMs?: number;
  /** Where the line of each request goes (log.ts). Left out: the console. */
  log?: (fields: Record<string, unknown>) => void;
  /** A longer "retry-after" than this means the day's allowance is used up: we stop instead of waiting. */
  maxWaitMs?: number;
}) {
  const fetcher: Fetcher = options.fetcher ?? ((input, init) => fetch(input, init));
  const clock = options.clock ?? realClock;
  const pacer = options.pacer ?? createPacer({ clock });
  const ledger = options.ledger ?? new Ledger();
  const timeoutMs = options.timeoutMs ?? 90_000;
  const maxWaitMs = options.maxWaitMs ?? 10 * 60_000;
  const log = options.log ?? logAiCall;

  /** The line of one request that was sent: which step, which wording, which model, what it was answered, what it used and what that cost. */
  const writeLine = (model: ModelId, about: { job: Job; promptHash: string | null }, status: number | null, used: readonly [number, number], ok: boolean, ms: number, attempt: number) => {
    const dollars = dollarsOf(model, used[0], used[1]);
    log({ job: about.job, provider: PROVIDER_OF_MODEL[model], model, promptHash: about.promptHash, promptVersion: STEPS[about.job].promptVersion, ok, status, ms: Math.max(0, Math.round(ms)), tokensIn: used[0], tokensOut: used[1], costUsd: Math.round(dollars * 1_000_000) / 1_000_000, costEstimateCents: Math.round(dollars * 1_000_000) / 10_000, attempt });
  };

  /** One answered request: waits for room, retries what may be retried, records tokens, and logs one line for each request sent. `done` logs the line of the answer that is given back. */
  async function send(model: ModelId, label: string, request: object, estimate: Estimate, requestLimitMs: number, stats: CallStats, about: { job: Job; promptHash: string | null }, deadlineAt?: number): Promise<{ status: number; body: Body; done: (ok: boolean) => void }> {
    const provider = PROVIDER_OF_MODEL[model] as Exclude<Provider, "anthropic">;
    const name = PROVIDER_NAME[provider];
    const paid = provider === "openrouter";
    const key = paid ? options.openrouterKey : options.apiKey;
    const total = estimate.input + estimate.output;
    /** Count the guess for a request that may have been worked on but gave no count, so that caps stay on the safe side. */
    const countGuess = () => {
      // On the paid model the guess is kept apart, input and output, because they have different prices.
      const [prompt, completion] = paid ? [estimate.input, estimate.output] : [total, 0];
      ledger.record(model, prompt, completion, true);
      options.onUsage?.(model, prompt, completion);
      return [prompt, completion] as const;
    };
    const failed = (why: string) => new AiError("unavailable", `The AI step "${label}" failed: ${why}.`);

    let busy = 0;
    let failures = 0;
    for (;;) {
      // What is left before the deadline, so that a retry never runs past it.
      let limitMs = requestLimitMs;
      if (deadlineAt !== undefined) {
        const left = deadlineAt - clock.now();
        if (left < MIN_REQUEST_MS) throw new AiError("unavailable", `The AI step "${label}" ran out of time before ${name} answered.`);
        limitMs = Math.min(limitMs, left);
      }
      const release = options.budget?.reserve(total, model, estimate);
      try {
        const heldFrom = clock.now();
        // Groq's per-minute limits are Groq's: the paid model is not paced (RR-15, part B6).
        const reservation = paid ? null : await pacer.acquire(model as GroqModelId, total);
        const sentAt = clock.now();
        stats.heldMs += sentAt - heldFrom;
        stats.requests++;
        const attempt = stats.requests;
        /** The log line of this request: what it was answered and what it is counted as having used. */
        const line = (status: number | null, used: readonly [number, number], ok: boolean) => writeLine(model, about, status, used, ok, clock.now() - sentAt, attempt);
        const nothing = [0, 0] as const;
        let response: Response;
        let body: Body;
        let unread: unknown = null;
        try {
          response = await fetcher(PROVIDER_URL[provider], {
            method: "POST",
            headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "User-Agent": USER_AGENT },
            body: JSON.stringify(request),
            signal: AbortSignal.timeout(limitMs),
          });
          body = (await response.json().catch((error: unknown) => {
            unread = error ?? new Error("unreadable");
            return {};
          })) as Body;
          // A paid answer that broke off on its way is a broken connection, not an empty answer to ask for again.
          if (paid && unread && response.ok) throw unread;
          stats.answerMs += clock.now() - sentAt;
        } catch (error) {
          stats.answerMs += clock.now() - sentAt;
          const timedOut = error instanceof Error && error.name === "TimeoutError";
          if (timedOut) stats.timeouts++;
          // The paid request may have been worked on and billed: it is counted as used and never sent again by itself (RR-15, part B6).
          if (paid) {
            line(null, countGuess(), false);
            throw failed(`${name} could not be reached`);
          }
          // The request reached Groq and may have been worked on: count the guess.
          line(null, timedOut ? countGuess() : nothing, false);
          if (++failures > MAX_FAILURES) throw failed(`${name} could not be reached`);
          await clock.sleep(2_000 * failures);
          continue;
        }
        if (!paid) pacer.observe(model as GroqModelId, response.headers);

        if (response.status === 429) {
          // Not billed: it may wait and be sent again.
          line(429, nothing, false);
          reservation?.settle(0);
          const header = Number(response.headers.get("retry-after"));
          const waitMs = Math.ceil((Number.isFinite(header) && header > 0 ? header : DEFAULT_RETRY_AFTER_S) * 1000);
          stats.waitsAsked++;
          stats.askedMs += waitMs;
          if (waitMs > maxWaitMs || ++busy > MAX_BUSY) {
            const what = paid ? `${name} is busy for ${model}` : `Groq's limit for ${model} is used up for now`;
            throw new AiError("capacity", `${what} (it asks to wait ${waitInWords(waitMs)}). Stopped at "${label}". Try again later.`, waitMs);
          }
          if (waitMs > 5_000) options.onWait?.(`${name} is busy for ${model}: waiting ${waitInWords(waitMs)}.`);
          if (paid) await clock.sleep(waitMs);
          else pacer.block(model as GroqModelId, waitMs);
          continue;
        }

        const prompt = body.usage?.prompt_tokens;
        const completion = body.usage?.completion_tokens;
        const counted = typeof prompt === "number" && typeof completion === "number";
        // An error that arrives with a 200: the provider began and then failed. OpenRouter says to look for it (https://openrouter.ai/docs/api-reference/errors).
        const broke = paid && response.status === 200 && (body.error !== undefined || body.choices?.[0]?.finish_reason === "error");
        const code = broke ? Number(body.error?.code) : response.status;

        // No credit left, or the key's own limit is spent (https://openrouter.ai/docs/api-reference/errors): nothing more is asked.
        if (paid && (code === 402 || code === 403)) {
          line(response.status, nothing, false);
          throw new AiError("no_credit", CREDITS_USED_UP);
        }
        if (response.status >= 500 || (paid && response.status === 408)) {
          if (paid) {
            // 503 is "no available model provider that meets your routing requirements": nothing ran. Anything else may have.
            line(response.status, response.status !== 503 ? countGuess() : nothing, false);
            throw failed(`${name} answered ${response.status}`);
          }
          line(response.status, nothing, false);
          if (++failures > MAX_FAILURES) throw failed(`${name} answered ${response.status}`);
          await clock.sleep(2_000 * failures);
          continue;
        }

        let used: readonly [number, number] = nothing;
        if (counted) {
          // Whatever the total holds beyond the prompt was generated, thinking included.
          const generated = Math.max(completion, (body.usage?.total_tokens ?? 0) - prompt);
          stats.promptTokens += prompt;
          stats.completionTokens += generated;
          ledger.record(model, prompt, generated);
          reservation?.settle(prompt + generated);
          options.onUsage?.(model, prompt, generated);
          used = [prompt, generated];
        } else if (response.status === 200 || isFailedJson(response.status, body)) {
          // Something was generated but not counted for us: count the guess.
          used = countGuess();
        } else {
          reservation?.settle(0);
        }
        if (broke) {
          line(response.status, used, false);
          throw failed(`${name} answered with an error`);
        }
        const status = response.status;
        return { status, body, done: (ok) => line(status, used, ok) };
      } finally {
        release?.();
      }
    }
  }

  /**
   * One answered request to Claude, given back in the shape of the others. At most two are out at once. A "too busy" answer (429 or 529) is waited out and sent again, because
   * nothing was billed; anything else that may have been worked on is counted as used and not sent again.
   */
  async function sendClaude(model: ModelId, label: string, params: ClaudeParams, estimate: Estimate, requestLimitMs: number, stats: CallStats, about: { job: Job; promptHash: string | null }, deadlineAt?: number): Promise<{ status: number; body: Body; done: (ok: boolean) => void }> {
    const send = options.claude!;
    const nothing = [0, 0] as const;
    for (let busy = 0; ; ) {
      let waitMs: number;
      const release = options.budget?.reserve(estimate.input + estimate.output, model, estimate);
      try {
        const heldFrom = clock.now();
        const free = await (options.claudeSlot ?? claudeSlot)();
        try {
          const sentAt = clock.now();
          stats.heldMs += sentAt - heldFrom;
          let limitMs = requestLimitMs;
          if (deadlineAt !== undefined) {
            const left = deadlineAt - sentAt;
            if (left < MIN_REQUEST_MS) throw new AiError("unavailable", `The AI step "${label}" ran out of time before Claude answered.`);
            limitMs = Math.min(limitMs, left);
          }
          stats.requests++;
          const attempt = stats.requests;
          const reply = await send(params, limitMs);
          const ms = clock.now() - sentAt;
          stats.answerMs += ms;
          const line = (status: number | null, used: readonly [number, number], ok: boolean) => writeLine(model, about, status, used, ok, ms, attempt);

          if (reply.ok) {
            const used = [reply.tokensIn, reply.tokensOut] as const;
            stats.promptTokens += used[0];
            stats.completionTokens += used[1];
            ledger.record(model, used[0], used[1]);
            options.onUsage?.(model, used[0], used[1]);
            if (reply.stopReason === "refusal") {
              // Never a quiet switch to another model: the step says so and stops.
              line(200, used, false);
              throw new AiError("refused", `The AI step "${label}" failed: Claude declined to answer.`);
            }
            const body: Body = { choices: [{ message: { content: reply.text }, finish_reason: reply.stopReason === "max_tokens" ? "length" : (reply.stopReason ?? undefined) }], usage: { prompt_tokens: used[0], completion_tokens: used[1], total_tokens: used[0] + used[1] } };
            return { status: 200, body, done: (ok) => line(200, used, ok) };
          }

          const { status } = reply;
          if (status === 429 || status === 529) {
            line(status, nothing, false);
            busy++;
            waitMs = reply.retryAfterMs ?? backoffMs(busy);
            stats.waitsAsked++;
            stats.askedMs += waitMs;
            if (waitMs > maxWaitMs || busy > CLAUDE_MAX_BUSY) throw new AiError("capacity", `Claude is busy for ${model} (it asks to wait ${waitInWords(waitMs)}). Stopped at "${label}". Try again later.`, waitMs);
          } else if (reply.billing) {
            line(status, nothing, false);
            throw new AiError("no_credit", CREDITS_USED_UP);
          } else if (status === 401 || status === 403) {
            line(status, nothing, false);
            logFault("claude_key_refused", { model, status });
            throw new AiError("not_set_up", AI_NOT_SET_UP);
          } else if (status === 404) {
            line(status, nothing, false);
            logFault("claude_model_gone", { model, status });
            throw new AiError("model_gone", AI_SERVICE_UNAVAILABLE);
          } else if (status !== null && status < 500) {
            line(status, nothing, false);
            throw new AiError("refused", `The AI step "${label}" failed: Claude answered ${status}.`);
          } else {
            // The request may have been worked on and billed: its guess is counted, and it is not sent again.
            ledger.record(model, estimate.input, estimate.output, true);
            options.onUsage?.(model, estimate.input, estimate.output);
            line(status, [estimate.input, estimate.output], false);
            throw new AiError("unavailable", `The AI step "${label}" failed: ${status === null ? "Claude could not be reached" : `Claude answered ${status}`}.`);
          }
        } finally {
          free();
        }
      } finally {
        release?.();
      }
      // The place is free while this one waits.
      if (waitMs > 5_000) options.onWait?.(`Claude is busy for ${model}: waiting ${waitInWords(waitMs)}.`);
      await clock.sleep(waitMs);
    }
  }

  async function chat<T>(request: ChatRequest<T>): Promise<ChatResult<T>> {
    const model = request.model ?? modelFor(request.job, options.thinking, options.provider);
    const started = clock.now();
    const stats: CallStats = { requests: 0, heldMs: 0, answerMs: 0, waitsAsked: 0, askedMs: 0, timeouts: 0, promptTokens: 0, completionTokens: 0 };
    let stopped: CallRecord["stopped"] = null;
    try {
      // Never a quiet switch to Groq when the paid model has no key (RR-15, part B2).
      if (PROVIDER_OF_MODEL[model] === "openrouter" && !options.openrouterKey) throw new AiError("not_set_up", AI_NOT_SET_UP);
      // Nor when Claude has no key (RR-39).
      if (PROVIDER_OF_MODEL[model] === "anthropic" && !options.claude) {
        logFault("claude_not_set_up", { model });
        throw new AiError("not_set_up", AI_NOT_SET_UP);
      }
      if (estimateTokens(request.system) + estimateTokens(request.user) >= MAX_PROMPT_TOKENS) throw new AiError("refused", `The AI step "${request.label}" has too much text to send, so nothing was sent.`);
      return await converse(request, model, stats);
    } catch (error) {
      stopped = error instanceof AiError ? error.kind : error instanceof TokenCapError ? "cap" : "unavailable";
      throw error;
    } finally {
      const seconds = (ms: number) => Math.round(ms) / 1000;
      options.onCall?.({
        label: request.label,
        model,
        seconds: seconds(clock.now() - started),
        heldSeconds: seconds(stats.heldMs),
        answerSeconds: seconds(stats.answerMs),
        requests: stats.requests,
        waitsAsked: stats.waitsAsked,
        askedSeconds: seconds(stats.askedMs),
        timeouts: stats.timeouts,
        promptTokens: stats.promptTokens,
        completionTokens: stats.completionTokens,
        stopped,
      });
    }
  }

  async function converse<T>(request: ChatRequest<T>, model: ModelId, stats: CallStats): Promise<ChatResult<T>> {
    let user = request.user;
    let effort = request.reasoningEffort;
    const about = { job: request.job, promptHash: promptHash(request.system) };

    for (let attempt = 1; ; attempt++) {
      const messages: Message[] = [
        { role: "system", content: request.system },
        { role: "user", content: user },
      ];
      const claude = PROVIDER_OF_MODEL[model] === "anthropic" ? claudeChoice(request.job, model as ClaudeModelId) : null;
      const input = estimateTokens(request.system) + estimateTokens(user);
      const estimate = { input, output: claude ? claudeMaxTokens(request.maxCompletionTokens, claude) : outputLimit(model, request.maxCompletionTokens) };
      const provider = PROVIDER_NAME[PROVIDER_OF_MODEL[model]];
      const limitMs = request.timeoutMs ?? timeoutMs;
      const { status, body, done } = claude
        ? await sendClaude(model, request.label, claudeParams({ choice: claude, system: request.system, user, maxCompletionTokens: request.maxCompletionTokens, shape: request.shape }), estimate, limitMs, stats, about, request.deadlineAt)
        : await send(model, request.label, requestBody(model, messages, request.maxCompletionTokens, effort), estimate, limitMs, stats, about, request.deadlineAt);

      // An answer that is not a 200 is never used.
      if (status !== 200) done(false);
      let problem: string;
      if (status === 200) {
        const choice = body.choices?.[0];
        const read = parseJson(choice?.message?.content ?? "");
        const checked = read.ok ? request.schema.safeParse(read.value) : null;
        const whole = choice?.message?.content ?? "";
        options.onAnswer?.({ label: request.label, model, attempt, finishReason: choice?.finish_reason ?? null, usable: checked?.success === true, content: whole.slice(0, 4_000), whole, usage: usageOf(body.usage), refusal: null });
        const cutOff = choice?.finish_reason === "length";
        const used = checked?.success === true && !(cutOff && request.requireComplete);
        done(used);
        if (used) return { data: checked.data, model, attempts: attempt };
        if (cutOff) {
          problem = "the answer was cut off before its end";
          effort = undefined;
        } else if (!read.ok) {
          problem = "the answer was not valid JSON";
        } else {
          const where = checked!.error!.issues.slice(0, 5).map((i) => `${i.path.join(".") || "(top)"}: ${i.message}`);
          problem = `the JSON had the wrong shape (${where.join("; ")})`;
        }
      } else if (isFailedJson(status, body)) {
        // Groq refuses an answer it cannot read as JSON, and sends what the model wrote in `failed_generation`.
        const failed = body.error?.failed_generation ?? "";
        options.onAnswer?.({ label: request.label, model, attempt, finishReason: body.error?.code ?? "json_validate_failed", usable: false, content: failed.slice(0, 4_000), whole: failed, usage: usageOf(body.usage), refusal: { status, code: body.error?.code ?? null, type: body.error?.type ?? null, message: why(body) } });
        problem = "the answer was not valid JSON";
      } else if (provider === "Groq" && isModelGone(status, body)) {
        // Never a quiet switch to another model: the owner decides (docs/DECISIONS.md, RR-01 question 5).
        logFault("model_gone", { model, status });
        throw new AiError("model_gone", AI_SERVICE_UNAVAILABLE);
      } else if (provider !== "Groq" && status === 401) {
        throw new AiError("not_set_up", AI_NOT_SET_UP);
      } else if (status === 401 || status === 403) {
        logFault("key_refused", { model, status });
        throw new AiError("refused", AI_SERVICE_UNAVAILABLE);
      } else {
        throw new AiError("refused", `The AI step "${request.label}" failed: ${provider} answered ${status}. ${why(body)}`.trim());
      }

      if (attempt >= 2) throw new AiError("invalid_answer", `The AI step "${request.label}" failed: ${problem}, also on the second try.`);
      user = `${request.user}\n\nYour previous answer could not be used: ${problem}. Reply again with only one JSON object in the described shape. Keep it short.`;
    }
  }

  return { chat, ledger };
}

export type GroqClient = ReturnType<typeof createGroqClient>;
