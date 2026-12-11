import { MODELS, STEPS, type ModelId } from "./models";

// One log line for every request sent to a provider (RR-15, part E). It holds only what is listed here, so that no address, domain, company name, idea, quote, access code or IP address can
// reach a log: a field that is not listed is dropped, and a value of the wrong kind is written as null.

const whole = (value: unknown) => Number.isInteger(value) && (value as number) >= 0;

const ALLOWED = {
  job: (value: unknown) => typeof value === "string" && Object.hasOwn(STEPS, value),
  provider: (value: unknown) => value === "groq" || value === "openrouter" || value === "anthropic",
  model: (value: unknown) => Object.values(MODELS).includes(value as ModelId),
  /** The first 10 hex digits of the SHA-256 of the system instruction: says which wording ran, never what was asked about. */
  promptHash: (value: unknown) => typeof value === "string" && /^[0-9a-f]{10}$/.test(value),
  /** The version of the step's instructions, from models.ts (RR-39). */
  promptVersion: (value: unknown) => typeof value === "string" && /^[0-9]{1,4}$/.test(value),
  ok: (value: unknown) => typeof value === "boolean",
  status: (value: unknown) => whole(value),
  ms: whole,
  tokensIn: whole,
  tokensOut: whole,
  /** An estimate from the price table in providers.ts, in US dollars (RR-39) and in US cents: 0 on Groq's free plan. */
  costUsd: (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0,
  costEstimateCents: (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0,
  attempt: (value: unknown) => whole(value) && value !== 0,
} as const;

export const AI_CALL_FIELDS = Object.keys(ALLOWED) as (keyof typeof ALLOWED)[];

export function aiCallLine(fields: Record<string, unknown>): string {
  return JSON.stringify({ event: "ai-call", ...Object.fromEntries(AI_CALL_FIELDS.map((name) => [name, ALLOWED[name](fields[name]) ? fields[name] : null])) });
}

/** The one place that writes the line. */
export function logAiCall(fields: Record<string, unknown>): void {
  console.log(aiCallLine(fields));
}

// What whoever runs the site has to do about a fault that a visitor is told nothing about (RR-23). Fixed sentences, so that no word of a request or of an answer can reach a log.
const FAULTS = {
  model_gone: "The model is no longer available on Groq. Nothing was switched to another model. Change its name in src/lib/ai/models.ts.",
  key_refused: "Groq refused the key. Check GROQ_API_KEY.",
  claude_not_set_up: "AI_PROVIDER says anthropic and there is no key for it, so the step stopped. Set ANTHROPIC_API_KEY, or set AI_PROVIDER back to groq.",
  claude_key_refused: "Anthropic refused the key. Check ANTHROPIC_API_KEY.",
  claude_model_gone: "The model is no longer available from Anthropic. Nothing was switched to another model. Change its name in src/lib/ai/models.ts.",
  search_key_refused: "The search service refused the key. Check TAVILY_API_KEY.",
  step_crashed: "A step stopped on an error the code did not expect, and the visitor was told to try again. Its kind is in this line: look for it in the code of the step.",
} as const;

export type Fault = keyof typeof FAULTS;

type FaultAbout = { model?: unknown; status?: unknown; /** The kind of an error ("TypeError"): letters only, never its message. */ error?: unknown };

export function faultLine(fault: Fault, about: FaultAbout = {}): string {
  const kind = typeof about.error === "string" && /^[A-Za-z]{1,40}$/.test(about.error) ? about.error : null;
  return JSON.stringify({ event: "fault", fault, model: ALLOWED.model(about.model) ? about.model : null, status: ALLOWED.status(about.status) ? about.status : null, ...(kind ? { error: kind } : {}), todo: FAULTS[fault] });
}

export function logFault(fault: Fault, about?: FaultAbout): void {
  console.error(faultLine(fault, about));
}

/**
 * Without waiting, so that logging changes nothing about when a request goes out. Node's crypto is asked for when it is needed and is not imported, because the browser's code reaches this file
 * too (through the client's other exports); only the server sends requests.
 */
export function promptHash(system: string): string | null {
  const crypto = globalThis.process?.getBuiltinModule?.("node:crypto");
  return crypto ? crypto.createHash("sha256").update(system).digest("hex").slice(0, 10) : null;
}
