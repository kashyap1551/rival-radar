import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { CLAUDE_THINKING_ROOM, claudeParams, createSlots, type ClaudeSender } from "@/lib/ai/anthropic";
import { claudeSender } from "@/lib/ai/anthropicSdk";
import { AI_NOT_SET_UP, AiError, createGroqClient, CREDITS_USED_UP } from "@/lib/ai/groq";
import { Ledger } from "@/lib/ai/ledger";
import { aiCallLine } from "@/lib/ai/log";
import { claudeChoice, modelFor, MODELS, STEPS, type Job } from "@/lib/ai/models";
import { dollarsOf } from "@/lib/ai/providers";
import { aiProvider, thinkingProvider } from "@/lib/ai/setting";
import { realServeDeps } from "@/lib/intake/deps";
import { claudeFor } from "@/lib/intake/serve";
import { fakeClock, fakeFetch, jsonResponse, timeoutError } from "./helpers/fakeNet";

// RR-39, part A: Claude beside Groq. The requests go through Anthropic's own SDK into a network that exists only here.

const JOBS = Object.keys(STEPS) as Job[];
const schema = z.object({ colour: z.string() });
const SHAPE = { type: "object", properties: { colour: { type: "string" } }, required: ["colour"], additionalProperties: false };
const ask = { job: "battlecards", label: "tags", system: "Reply in JSON.", user: "What colour?", schema, shape: SHAPE, maxCompletionTokens: 200 } as const;

const message = (text = '{"colour":"blue"}', stop = "end_turn") =>
  jsonResponse({ id: "msg_1", type: "message", role: "assistant", model: "claude-haiku-5-5", content: [{ type: "text", text }], stop_reason: stop, stop_sequence: null, usage: { input_tokens: 1_000, output_tokens: 100 } });
const failure = (status: number, text = "no", headers: Record<string, string> = {}) => jsonResponse({ type: "error", error: { type: "some_error", message: text } }, status, headers);

function setUp(answers: (() => Response | Promise<Response>)[]) {
  const time = fakeClock();
  let next = 0;
  const net = fakeFetch(() => answers[Math.min(next++, answers.length - 1)](), time.clock.now);
  const ledger = new Ledger();
  const lines: Record<string, unknown>[] = [];
  const client = createGroqClient({
    apiKey: "invented-groq-key",
    provider: "anthropic",
    claude: claudeSender("invented-claude-key", net.fetcher),
    fetcher: net.fetcher,
    clock: time.clock,
    ledger,
    log: (fields) => void lines.push(JSON.parse(aiCallLine(fields)) as Record<string, unknown>),
  });
  const sent = () => net.calls.map((c) => JSON.parse(String(c.init?.body)) as Record<string, unknown>);
  return { client, calls: net.calls, sent, ledger, lines, sleeps: time.sleeps };
}

afterEach(() => vi.restoreAllMocks());

/** The table of RR-40: these go to Claude, and every other step stays on Groq. */
const ON_CLAUDE: Partial<Record<Job, string>> = {
  page_facts: "claude-sonnet-5-5",
  fact_support: "claude-sonnet-5-5",
  lessons: "claude-haiku-5-5",
  battlecards: "claude-haiku-5-5",
  white_space: "claude-haiku-5-5",
};

describe("which model does which step", () => {
  it("runs each step where CLAUDE-1 says, with the settings it was measured with", () => {
    for (const job of JOBS) expect(modelFor(job, "groq", "anthropic"), job).toBe(ON_CLAUDE[job] ?? STEPS[job].groq);
    expect(claudeChoice("page_facts", MODELS.claudeSonnet)).toEqual({ model: MODELS.claudeSonnet, effort: "medium", thinks: true });
    expect(claudeChoice("fact_support", MODELS.claudeSonnet)).toEqual({ model: MODELS.claudeSonnet, effort: "medium", thinks: true });
    for (const job of ["lessons", "battlecards", "white_space"] as const) expect(claudeChoice(job, MODELS.claudeHaiku), job).toEqual({ model: MODELS.claudeHaiku, effort: "low", thinks: false });
  });

  it("keeps tagging on Groq", () => {
    expect(modelFor("tagging", "groq", "anthropic")).toBe(MODELS.gptOss120b);
    expect(modelFor("tagging", "openrouter", "anthropic")).toBe(MODELS.gptOss120b);
  });

  it("puts every step on Groq, the thinking jobs too, when AI_PROVIDER is anything but anthropic", () => {
    for (const value of ["groq", " Groq ", "off", "Claude"]) {
      const env = { AI_PROVIDER: value, THINKING_PROVIDER: "openrouter" };
      expect(aiProvider(env), value).toBe("groq");
      for (const job of JOBS) expect(modelFor(job, thinkingProvider(env), aiProvider(env)), `${value} ${job}`).toBe(STEPS[job].groq);
    }
    for (const env of [{}, { AI_PROVIDER: "" }, { AI_PROVIDER: " anthropic " }]) expect(aiProvider(env)).toBe("anthropic");
    expect(thinkingProvider({ THINKING_PROVIDER: "openrouter" })).toBe("openrouter");
  });

  it("never sends a free brief to Claude, and a client that is told nothing asks Groq", () => {
    expect(modelFor("free_brief", "groq", "anthropic")).toBe(STEPS.free_brief.groq);
    for (const job of JOBS) expect(modelFor(job), job).toBe(STEPS[job].groq);
  });

  it("comes before THINKING_PROVIDER", () => {
    expect(modelFor("lessons", "openrouter", "anthropic")).toBe(MODELS.claudeHaiku);
  });

  it("is asked by a full report only", () => {
    const claude: ClaudeSender = async () => ({ ok: false, status: null, retryAfterMs: null, billing: false });
    expect(claudeFor("full", { aiProvider: "anthropic", claude })).toEqual({ provider: "anthropic", claude });
    expect(claudeFor("brief", { aiProvider: "anthropic", claude })).toEqual({});
    expect(claudeFor("full", { aiProvider: "groq", claude })).toEqual({});
  });

  it("reads the two settings on the server, and has no sender without a key", () => {
    expect(realServeDeps({}).aiProvider).toBe("anthropic");
    expect(realServeDeps({ AI_PROVIDER: "groq" }).aiProvider).toBe("groq");
    expect(realServeDeps({ AI_PROVIDER: "anthropic" }).claude).toBeUndefined();
    expect(realServeDeps({ AI_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "invented" }).claude).toBeTypeOf("function");
  });
});

describe("what is asked of Claude", () => {
  it("switches Haiku's thinking off, and never sends a temperature", () => {
    const params = claudeParams({ choice: claudeChoice("tagging", MODELS.claudeHaiku), system: "s", user: "u", maxCompletionTokens: 300, shape: SHAPE });
    expect(params).toEqual({ model: "claude-haiku-5-5", max_tokens: 300, system: "s", messages: [{ role: "user", content: "u" }], thinking: { type: "disabled" }, output_config: { effort: "low", format: { type: "json_schema", schema: SHAPE } } });
  });

  it("lets Sonnet think and gives the thinking room", () => {
    const params = claudeParams({ choice: claudeChoice("lessons", MODELS.claudeSonnet), system: "s", user: "u", maxCompletionTokens: 300 });
    expect(params.thinking).toEqual({ type: "adaptive" });
    expect(params.max_tokens).toBe(300 + CLAUDE_THINKING_ROOM);
    expect(params.output_config).toEqual({ effort: "medium" });
  });

  it("asks a step of another Claude model in that model's own way, for a comparison", () => {
    expect(claudeChoice("tagging", MODELS.claudeSonnet)).toMatchObject({ model: MODELS.claudeSonnet, thinks: true });
    expect(claudeChoice("lessons", MODELS.claudeHaiku)).toMatchObject({ model: MODELS.claudeHaiku, thinks: false });
  });
});

describe("a step on Claude", () => {
  it("goes to Anthropic with the key in its header, and its answer is checked like any other", async () => {
    const w = setUp([() => message()]);
    expect(await w.client.chat(ask)).toEqual({ data: { colour: "blue" }, model: "claude-haiku-5-5", attempts: 1 });
    expect(w.calls.map((c) => c.url)).toEqual(["https://api.anthropic.com/v1/messages"]);
    expect(new Headers(w.calls[0].init?.headers).get("authorization")).toBe("Bearer invented-claude-key");
    expect(w.sent()[0]).toMatchObject({ model: "claude-haiku-5-5", max_tokens: 200 });
    expect(w.sent()[0]).not.toHaveProperty("temperature");
    expect(String(w.calls[0].init?.body)).not.toContain("invented-groq-key");
    expect(w.ledger.usage(MODELS.claudeHaiku)).toEqual({ calls: 1, promptTokens: 1_000, completionTokens: 100 });
  });

  it("writes one log line with the step, the prompt version, the model, the tokens, the dollars and the time", async () => {
    const w = setUp([() => message()]);
    await w.client.chat(ask);
    expect(w.lines).toEqual([expect.objectContaining({ job: "battlecards", promptVersion: "1", provider: "anthropic", model: "claude-haiku-5-5", tokensIn: 1_000, tokensOut: 100, costUsd: 0.00015, ms: 0, ok: true })]);
  });

  it("prices Haiku at $0.10 and $0.50 and Sonnet at $2 and $10 a million tokens", () => {
    expect([dollarsOf(MODELS.claudeHaiku, 1_000_000, 0), dollarsOf(MODELS.claudeHaiku, 0, 1_000_000)]).toEqual([0.1, 0.5]);
    expect([dollarsOf(MODELS.claudeSonnet, 1_000_000, 0), dollarsOf(MODELS.claudeSonnet, 0, 1_000_000)]).toEqual([2, 10]);
  });

  it("stops with a clear message and sends nothing when there is no key", async () => {
    const fault = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const net = fakeFetch(() => message());
    const client = createGroqClient({ apiKey: "invented-groq-key", provider: "anthropic", fetcher: net.fetcher });
    await expect(client.chat(ask)).rejects.toMatchObject({ kind: "not_set_up", message: AI_NOT_SET_UP });
    expect(net.calls).toHaveLength(0);
    expect(String(fault.mock.calls[0][0])).toContain("ANTHROPIC_API_KEY");
  });

  it("waits out a 429 and a 529, longer each time when Claude names no wait", async () => {
    const w = setUp([() => failure(429, "slow down", { "retry-after": "3" }), () => failure(529), () => message()]);
    await expect(w.client.chat(ask)).resolves.toMatchObject({ data: { colour: "blue" } });
    expect(w.sleeps).toEqual([3_000, 4_000]);
    expect(w.calls).toHaveLength(3);
  });

  it("gives up as 'busy' after four waits", async () => {
    const w = setUp([() => failure(529)]);
    await expect(w.client.chat(ask)).rejects.toMatchObject({ kind: "capacity" });
    expect(w.sleeps).toEqual([2_000, 4_000, 8_000, 16_000]);
    expect(w.calls).toHaveLength(5);
  });

  it("never sends again a request that may have been worked on, and counts it as used", async () => {
    for (const answer of [() => failure(500), timeoutError]) {
      const w = setUp([answer]);
      await expect(w.client.chat(ask)).rejects.toMatchObject({ kind: "unavailable" });
      expect(w.calls).toHaveLength(1);
      expect(w.ledger.total().guessed).toBeGreaterThan(0);
    }
  });

  it.each([
    [401, "no", "not_set_up", AI_NOT_SET_UP],
    [403, "no", "not_set_up", AI_NOT_SET_UP],
    [402, "no", "no_credit", CREDITS_USED_UP],
    [400, "Your credit balance is too low to access the Anthropic API.", "no_credit", CREDITS_USED_UP],
    [400, "max_tokens: too large", "refused", 'The AI step "tags" failed: Claude answered 400.'],
  ])("ends the step on %i (%s) after one request", async (status, text, kind, said) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const w = setUp([() => failure(status, text)]);
    await expect(w.client.chat(ask)).rejects.toMatchObject({ kind, message: said });
    expect(w.calls).toHaveLength(1);
  });

  it("says a retired model is gone and asks no other", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const w = setUp([() => failure(404)]);
    await expect(w.client.chat(ask)).rejects.toMatchObject({ kind: "model_gone" });
    expect(w.calls).toHaveLength(1);
  });

  it("stops when Claude declines, without asking another model", async () => {
    const w = setUp([() => message("", "refusal")]);
    await expect(w.client.chat(ask)).rejects.toBeInstanceOf(AiError);
    expect(w.calls).toHaveLength(1);
  });

  it("asks once more when the answer was cut off or does not fit", async () => {
    const w = setUp([() => message('{"colour":', "max_tokens"), () => message()]);
    await expect(w.client.chat({ ...ask, requireComplete: true })).resolves.toMatchObject({ attempts: 2 });
    expect(JSON.stringify(w.sent()[1])).toContain("cut off");
  });

  it("sends no prompt of 100,000 tokens or more, to Claude or to anyone", async () => {
    const w = setUp([() => message()]);
    await expect(w.client.chat({ ...ask, user: "a".repeat(360_000) })).rejects.toMatchObject({ kind: "refused" });
    await expect(w.client.chat({ ...ask, model: MODELS.qwen, user: "a".repeat(360_000) })).rejects.toMatchObject({ kind: "refused" });
    expect(w.calls).toHaveLength(0);
  });

  it("has at most two requests out at once", async () => {
    let out = 0;
    let most = 0;
    const claude: ClaudeSender = async () => {
      most = Math.max(most, ++out);
      await new Promise((done) => setTimeout(done, 5));
      out--;
      return { ok: true, text: '{"colour":"blue"}', stopReason: "end_turn", tokensIn: 1, tokensOut: 1 };
    };
    // Two clients, because the limit is the server's, not one client's.
    const clients = [1, 2].map(() => createGroqClient({ apiKey: "k", provider: "anthropic", claude, log: () => undefined }));
    await Promise.all(Array.from({ length: 6 }, (_, i) => clients[i % 2].chat(ask)));
    expect(most).toBe(2);
  });

  it("frees a place once, however often it is asked to", async () => {
    const take = createSlots(1);
    const free = await take();
    free();
    free();
    await take();
    let third = false;
    void take().then(() => (third = true));
    await new Promise((done) => setTimeout(done, 1));
    expect(third).toBe(false);
  });
});
