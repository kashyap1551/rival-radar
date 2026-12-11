import { createHash } from "node:crypto";
import type { ClaudeBatches, ClaudeParams, ClaudeReply, ClaudeSender } from "../ai/anthropic";
import { estimateTokens } from "../ai/groq";
import type { ClaudeModelId } from "../ai/models";
import { dollarsOf } from "../ai/providers";

// Claude asked in batches, at half price, behind the same sender the site uses (RR-39). The steps ask as they always do; their questions are gathered until none has arrived for a
// moment, and sent as one batch. Every answer is kept on disk, so a second run pays for nothing it already has. A batch that was sent and not yet read is read first.
// No question is sent unless the most it could cost, added to what is spent and what is out, stays within the cap.

export const BATCH_PRICE = 0.5;

export type BatchState = {
  answers: Record<string, ClaudeReply>;
  /** Batches sent and not yet read: the model of each question in them. */
  pending: Record<string, Record<string, ClaudeModelId>>;
  spentDollars: number;
  tokens: Partial<Record<ClaudeModelId, { input: number; output: number; calls: number }>>;
};

export const emptyBatchState = (): BatchState => ({ answers: {}, pending: {}, spentDollars: 0, tokens: {} });

export const requestKey = (params: ClaudeParams): string => `r${createHash("sha256").update(JSON.stringify(params)).digest("hex").slice(0, 60)}`;

/** The most one question could cost: its text, with a fifth added because the count is a guess, and an answer as long as it is allowed to be. */
export function worstDollars(params: ClaudeParams): number {
  const input = Math.ceil((estimateTokens(params.system) + estimateTokens(params.messages.map((m) => m.content).join("\n"))) * 1.2);
  return dollarsOf(params.model, input, params.max_tokens) * BATCH_PRICE;
}

const NO_ANSWER: ClaudeReply = { ok: false, status: null, retryAfterMs: null, billing: false };
/** Reads to a caller as "the credit is used up", so that nothing is tried again. */
const OVER_CAP: ClaudeReply = { ok: false, status: 402, retryAfterMs: null, billing: true };

export type BatchOptions = {
  api: ClaudeBatches;
  state: BatchState;
  save: (state: BatchState) => void;
  capDollars: number;
  /** A batch is sent when no new question has arrived for this long. */
  quietMs: number;
  pollMs: number;
  sleep: (ms: number) => Promise<void>;
  log: (line: string) => void;
};

type Waiting = { params: ClaudeParams; answer: ((reply: ClaudeReply) => void)[] };

export function createBatchSender(options: BatchOptions): { send: ClaudeSender; resume: () => Promise<void>; stopped: () => string | null } {
  const { api, state, save, log } = options;
  const queue = new Map<string, Waiting>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** The most that the batches now out could cost. */
  let out = 0;
  let stopped: string | null = null;

  /** Waits for a batch and keeps its answers. False when it could not be read: it stays on disk for the next run. */
  async function read(id: string): Promise<boolean> {
    const models = state.pending[id];
    for (let failures = 0; ; ) {
      try {
        if (await api.ended(id)) {
          const problems = new Map<string, number>();
          for (const { key, reply, problem } of await api.results(id)) {
            const model = models[key];
            if (problem) problems.set(problem, (problems.get(problem) ?? 0) + 1);
            if (!reply.ok || !model) continue;
            state.answers[key] = reply;
            state.spentDollars += dollarsOf(model, reply.tokensIn, reply.tokensOut) * BATCH_PRICE;
            const used = (state.tokens[model] ??= { input: 0, output: 0, calls: 0 });
            used.input += reply.tokensIn;
            used.output += reply.tokensOut;
            used.calls++;
          }
          delete state.pending[id];
          save(state);
          for (const [problem, n] of problems) log(`Batch ${id}: ${n} with no answer (${problem})`);
          log(`Batch ${id} read. Spent so far: $${state.spentDollars.toFixed(4)}`);
          return true;
        }
        failures = 0;
      } catch (error) {
        failures++;
        if (failures >= 10) {
          stopped = `A batch could not be read (${error instanceof Error ? error.message : "unknown"}). It is kept: run the command again to read it.`;
          log(stopped);
          return false;
        }
      }
      await options.sleep(options.pollMs);
    }
  }

  async function flush(): Promise<void> {
    timer = null;
    const sending: [string, Waiting][] = [];
    let worst = 0;
    for (const [key, waiting] of queue) {
      const most = worstDollars(waiting.params);
      if (state.spentDollars + out + worst + most > options.capDollars) continue;
      worst += most;
      sending.push([key, waiting]);
    }
    for (const [key] of sending) queue.delete(key);
    // What does not fit while other batches are out is tried again when they are in. With nothing out, it will never fit.
    if (sending.length === 0) {
      if (out > 0) return;
      stopped = `The cap of $${options.capDollars.toFixed(2)} would be passed, so ${queue.size} questions were not sent.`;
      log(stopped);
      for (const waiting of queue.values()) waiting.answer.forEach((answer) => answer(OVER_CAP));
      queue.clear();
      return;
    }
    out += worst;
    try {
      const id = await api.create(sending.map(([key, { params }]) => ({ custom_id: key, params })));
      state.pending[id] = Object.fromEntries(sending.map(([key, { params }]) => [key, params.model]));
      save(state);
      log(`Batch ${id} sent: ${sending.length} questions, at most $${worst.toFixed(4)}.`);
      await read(id);
    } catch (error) {
      stopped = `A batch could not be sent: ${error instanceof Error ? error.message : "unknown"}`;
      log(stopped);
    }
    out -= worst;
    for (const [key, waiting] of sending) waiting.answer.forEach((answer) => answer(state.answers[key] ?? NO_ANSWER));
    if (queue.size > 0) arm();
  }

  function arm() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void flush(), options.quietMs);
  }

  const send: ClaudeSender = (params) => {
    const key = requestKey(params);
    const kept = state.answers[key];
    if (kept) return Promise.resolve(kept);
    return new Promise((answer) => {
      const waiting = queue.get(key);
      if (waiting) waiting.answer.push(answer);
      else queue.set(key, { params, answer: [answer] });
      arm();
    });
  };

  return {
    send,
    resume: async () => {
      for (const id of Object.keys(state.pending)) {
        log(`Reading batch ${id}, which an earlier run sent.`);
        await read(id);
      }
    },
    stopped: () => stopped,
  };
}
