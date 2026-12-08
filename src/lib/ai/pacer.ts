import { realClock, type Clock } from "../sources/http";
import { MODEL_LIMITS, type GroqModelId, type ModelLimits } from "./models";

// Keeps each model under its requests and tokens per minute, with a sliding window of one minute. It also listens to Groq:
// the limit headers of each answer (https://console.groq.com/docs/rate-limits: "tokens" headers are per minute) and the
// "retry-after" of a 429.

export type Reservation = { settle: (actualTokens: number) => void };

export class RequestTooLargeError extends Error {
  constructor(model: string, tokens: number, limit: number) {
    super(`One request to ${model} could take ${tokens} tokens, more than its ${limit} a minute. It was not sent.`);
    this.name = "RequestTooLargeError";
  }
}

/** "2m59.56s", "7.66s", "120ms" → milliseconds. Null when it cannot be read. */
export function parseDuration(text: string | null): number | null {
  if (!text) return null;
  const parts = [...text.trim().matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)];
  if (parts.length === 0 || parts.map((p) => p[0]).join("") !== text.trim()) return null;
  const size = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 } as const;
  return Math.ceil(parts.reduce((sum, [, number, unit]) => sum + Number(number) * size[unit as keyof typeof size], 0));
}

type State = {
  events: { at: number; tokens: number }[];
  blockedUntil: number;
  server: { remainingTokens: number; resetAt: number } | null;
  queue: Promise<unknown>;
};

export function createPacer(options: { limits?: Record<GroqModelId, ModelLimits>; clock?: Clock; windowMs?: number } = {}) {
  const limits = options.limits ?? MODEL_LIMITS;
  const clock = options.clock ?? realClock;
  const windowMs = options.windowMs ?? 60_000;
  const states = new Map<GroqModelId, State>();

  function stateOf(model: GroqModelId): State {
    let state = states.get(model);
    if (!state) states.set(model, (state = { events: [], blockedUntil: 0, server: null, queue: Promise.resolve() }));
    return state;
  }

  /** The time before which a request of this size must not go out; 0 when it may go now. */
  function earliest(model: GroqModelId, tokens: number): number {
    const state = stateOf(model);
    const { requestsPerMinute, tokensPerMinute } = limits[model];
    const now = clock.now();
    state.events = state.events.filter((e) => e.at + windowMs > now);
    if (state.blockedUntil > now) return state.blockedUntil;
    if (state.events.length >= requestsPerMinute) return state.events[state.events.length - requestsPerMinute].at + windowMs;
    let used = state.events.reduce((sum, e) => sum + e.tokens, 0);
    if (used + tokens > tokensPerMinute) {
      for (const event of state.events) {
        used -= event.tokens;
        if (used + tokens <= tokensPerMinute) return event.at + windowMs;
      }
    }
    if (state.server && state.server.resetAt > now && tokens > state.server.remainingTokens) return state.server.resetAt;
    return 0;
  }

  function acquire(model: GroqModelId, tokens: number): Promise<Reservation> {
    const { tokensPerMinute } = limits[model];
    if (tokens > tokensPerMinute) return Promise.reject(new RequestTooLargeError(model, tokens, tokensPerMinute));
    const state = stateOf(model);
    const turn = state.queue.then(async () => {
      for (let until = earliest(model, tokens); until > 0; until = earliest(model, tokens)) {
        await clock.sleep(Math.max(until - clock.now(), 1));
      }
      const event = { at: clock.now(), tokens };
      state.events.push(event);
      return { settle: (actual: number) => void (event.tokens = Math.max(0, actual)) };
    });
    state.queue = turn.catch(() => undefined);
    return turn;
  }

  function block(model: GroqModelId, ms: number): void {
    const state = stateOf(model);
    state.blockedUntil = Math.max(state.blockedUntil, clock.now() + ms);
  }

  function observe(model: GroqModelId, headers: Headers): void {
    const remaining = headers.get("x-ratelimit-remaining-tokens");
    const reset = parseDuration(headers.get("x-ratelimit-reset-tokens"));
    if (remaining === null || reset === null || !Number.isFinite(Number(remaining))) return;
    stateOf(model).server = { remainingTokens: Number(remaining), resetAt: clock.now() + reset };
  }

  return { acquire, block, observe };
}

export type Pacer = ReturnType<typeof createPacer>;
