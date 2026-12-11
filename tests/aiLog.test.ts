import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createGroqClient } from "@/lib/ai/groq";
import { AI_CALL_FIELDS, aiCallLine, promptHash } from "@/lib/ai/log";
import { fakeClock, fakeFetch, jsonResponse, timeoutError } from "./helpers/fakeNet";

// RR-15, part E: one allowlisted log line for each request to a provider. No call is made.

const FIELDS = ["job", "provider", "model", "promptHash", "promptVersion", "ok", "status", "ms", "tokensIn", "tokensOut", "costUsd", "costEstimateCents", "attempt"];
const SYSTEM = "Reply in JSON about the market.";
const HASH = createHash("sha256").update(SYSTEM).digest("hex").slice(0, 10);

const good = { job: "lessons", provider: "groq", model: "qwen/qwen3.8-27b", promptHash: HASH, promptVersion: "1", ok: true, status: 200, ms: 1200, tokensIn: 100, tokensOut: 20, costUsd: 0, costEstimateCents: 0, attempt: 1 };

describe("the line", () => {
  it("holds the listed fields and nothing else", () => {
    expect([...AI_CALL_FIELDS]).toEqual(FIELDS);
    const line = aiCallLine({ ...good, url: "https://acme.example.com/pricing", domain: "acme.example.com", company: "Acme", idea: "An invoicing app.", quote: "Pro $19", accessCode: "secret-code", ip: "203.0.113.7", label: "facts" });
    expect(JSON.parse(line)).toEqual({ event: "ai-call", ...good });
    expect(Object.keys(JSON.parse(line))).toEqual(["event", ...FIELDS]);
    for (const hidden of ["acme", "Acme", "invoicing", "Pro $19", "secret-code", "203.0.113.7"]) expect(line).not.toContain(hidden);
  });

  it("writes null for a value of the wrong kind", () => {
    const wrong = { job: "https://acme.example.com", provider: "Acme", model: "acme-model", promptHash: "An invoicing app.", promptVersion: "Acme", ok: "yes", status: "200 https://acme.example.com", ms: -1, tokensIn: 1.5, tokensOut: "20", costUsd: -1, costEstimateCents: Number.NaN, attempt: 0 };
    const line = aiCallLine(wrong);
    expect(JSON.parse(line)).toEqual({ event: "ai-call", ...Object.fromEntries(FIELDS.map((name) => [name, null])) });
    expect(line).not.toMatch(/acme|invoicing/i);
    expect(JSON.parse(aiCallLine({}))).toMatchObject({ event: "ai-call", job: null });
  });

  it("hashes the system instruction with SHA-256 and keeps 10 hex digits", () => {
    expect(promptHash(SYSTEM)).toBe(HASH);
  });
});

const schema = z.object({ colour: z.string() });
const ask = { job: "lessons", label: "facts about Acme", system: SYSTEM, user: "What colour is acme.example.com? An invoicing app.", schema, maxCompletionTokens: 200 } as const;
const reply = (content = '{"colour":"blue"}') => jsonResponse({ choices: [{ message: { content }, finish_reason: "stop" }], usage: { prompt_tokens: 100, completion_tokens: 20 } });

function setUp(answers: (() => Response | Promise<Response>)[], extra: Partial<Parameters<typeof createGroqClient>[0]> = {}) {
  const time = fakeClock();
  let next = 0;
  const net = fakeFetch(() => answers[Math.min(next++, answers.length - 1)](), time.clock.now);
  const lines: string[] = [];
  const client = createGroqClient({ apiKey: "invented-secret-key", openrouterKey: "invented-secret-paid-key", fetcher: net.fetcher, clock: time.clock, log: (fields) => void lines.push(aiCallLine(fields)), ...extra });
  return { client, calls: net.calls, lines, read: () => lines.map((l) => JSON.parse(l) as Record<string, unknown>) };
}

describe("one line for each request sent", () => {
  it("says what ran and what it used, and costs nothing on Groq's free plan", async () => {
    const w = setUp([() => reply()]);
    await w.client.chat(ask);
    expect(w.read()).toEqual([{ event: "ai-call", job: "lessons", provider: "groq", model: "qwen/qwen3.8-27b", promptHash: HASH, promptVersion: "1", ok: true, status: 200, ms: 0, tokensIn: 100, tokensOut: 20, costUsd: 0, costEstimateCents: 0, attempt: 1 }]);
    for (const hidden of ["acme", "invoicing", "secret", "https", "blue"]) expect(w.lines.join()).not.toContain(hidden);
  });

  it("prices the paid model in cents", async () => {
    const w = setUp([() => reply()], { thinking: "openrouter" });
    await w.client.chat(ask);
    expect(w.read()).toEqual([expect.objectContaining({ provider: "openrouter", model: "anthropic/claude-sonnet-5.5", costEstimateCents: 0.04, ok: true })]);
  });

  it("writes a line for each try: a wait, a timeout, an answer that will not do, and the one that is used", async () => {
    const w = setUp([() => jsonResponse({ error: {} }, 429, { "retry-after": "2" }), timeoutError, () => reply("not json"), () => reply()]);
    await w.client.chat(ask);
    expect(w.calls).toHaveLength(4);
    expect(w.read().map((l) => [l.attempt, l.status, l.ok])).toEqual([
      [1, 429, false],
      [2, null, false],
      [3, 200, false],
      [4, 200, true],
    ]);
    expect(w.read()[1].tokensIn).toBeGreaterThan(0);
  });

  it("writes a line when the step stops, and counts what a lost paid request is counted as", async () => {
    const broke = setUp([() => jsonResponse({ error: { code: 402 } }, 402)], { thinking: "openrouter" });
    await expect(broke.client.chat(ask)).rejects.toThrow();
    expect(broke.read()).toEqual([expect.objectContaining({ status: 402, ok: false, tokensIn: 0, tokensOut: 0, costEstimateCents: 0 })]);
    const lost = setUp([timeoutError], { thinking: "openrouter" });
    await expect(lost.client.chat(ask)).rejects.toThrow();
    expect(lost.read()).toEqual([expect.objectContaining({ status: null, ok: false })]);
    expect(lost.read()[0].costEstimateCents).toBeGreaterThan(0);
    const refused = setUp([() => jsonResponse({ error: { message: "no" } }, 400)]);
    await expect(refused.client.chat(ask)).rejects.toThrow();
    expect(refused.read()).toEqual([expect.objectContaining({ status: 400, ok: false })]);
  });

  it("goes to the console when no other place is given", async () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const time = fakeClock();
    const client = createGroqClient({ apiKey: "invented-secret-key", fetcher: (async () => reply()) as typeof fetch, clock: time.clock });
    await client.chat(ask);
    expect(spy.mock.calls).toHaveLength(1);
    expect(Object.keys(JSON.parse(String(spy.mock.calls[0][0])))).toEqual(["event", ...FIELDS]);
    spy.mockRestore();
  });
});
