import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ACCESS_HEADER } from "@/lib/access/header";
import { createBudget, TokenCapError } from "@/lib/ai/budget";
import { AI_NOT_SET_UP, createGroqClient, CREDITS_USED_UP, GROQ_URL } from "@/lib/ai/groq";
import { Ledger } from "@/lib/ai/ledger";
import { MODEL_FOR_JOB, modelFor, MODELS, PROVIDER_OF_MODEL, THINKING_JOBS, type Job } from "@/lib/ai/models";
import type { Pacer } from "@/lib/ai/pacer";
import { dollarsOf, OPENROUTER_BODY_KEYS, OPENROUTER_THINKING_ROOM, OPENROUTER_URL } from "@/lib/ai/providers";
import { thinkingProvider } from "@/lib/ai/setting";
import { realServeDeps } from "@/lib/intake/deps";
import { handlePropose, PROPOSE_ROUTE_SECONDS, type ServeDeps } from "@/lib/intake/serve";
import { LESSONS_PAID_LIMITS, LESSONS_ROUTE_SECONDS, lessonsTimes } from "@/lib/report/serve";
import { createApi } from "@/lib/run/api";
import { createWebsiteReader } from "@/lib/sources/website";
import { fakeClock, fakeFetch, jsonResponse, networkError, timeoutError } from "./helpers/fakeNet";

// The second provider (RR-15, part B), on an invented network: no call is made and no key is real.

const GROQ_KEY = "invented-groq-key-never-real";
const PAID_KEY = "invented-openrouter-key-never-real";
const JOBS = Object.keys(MODEL_FOR_JOB) as Job[];
const PAID_JOBS: Job[] = ["competitor_proposals", "lessons", "market_summary", "brief_verdict"];
const schema = z.object({ colour: z.string() });
const ask = { job: "lessons", label: "lessons", system: "Reply in JSON.", user: "What colour?", schema, maxCompletionTokens: 200 } as const;

const reply = (content = '{"colour":"blue"}', usage: object | undefined = { prompt_tokens: 100, completion_tokens: 20 }) => jsonResponse({ choices: [{ message: { content }, finish_reason: "stop" }], usage });

function setUp(answers: (() => Response | Promise<Response>)[], extra: Partial<Parameters<typeof createGroqClient>[0]> = {}) {
  const time = fakeClock();
  let next = 0;
  const net = fakeFetch(() => answers[Math.min(next++, answers.length - 1)](), time.clock.now);
  const ledger = new Ledger();
  const client = createGroqClient({ apiKey: GROQ_KEY, openrouterKey: PAID_KEY, thinking: "openrouter", fetcher: net.fetcher, clock: time.clock, ledger, ...extra });
  const sent = () => net.calls.map((c) => JSON.parse(String(c.init?.body)) as Record<string, unknown>);
  const keys = () => net.calls.map((c) => new Headers(c.init?.headers).get("authorization"));
  return { client, ledger, calls: net.calls, sent, keys, time };
}

describe("the switch (RR-15, parts B1 and B2)", () => {
  it("moves the four thinking jobs of a full report, and no other job", () => {
    expect([...THINKING_JOBS].sort()).toEqual([...PAID_JOBS].sort());
    for (const job of JOBS) {
      expect(modelFor(job), job).toBe(MODEL_FOR_JOB[job]);
      expect(modelFor(job, "groq"), job).toBe(MODEL_FOR_JOB[job]);
      expect(modelFor(job, "openrouter"), job).toBe(PAID_JOBS.includes(job) ? "anthropic/claude-sonnet-5.5" : MODEL_FOR_JOB[job]);
    }
    expect(PROVIDER_OF_MODEL[MODELS.sonnet]).toBe("openrouter");
  });

  it("is THINKING_PROVIDER: groq unless it says openrouter", () => {
    for (const value of [undefined, "", "groq", "OpenRouter", "open router", "anthropic", "true"]) expect(thinkingProvider({ THINKING_PROVIDER: value }), String(value)).toBe("groq");
    expect(thinkingProvider({ THINKING_PROVIDER: "openrouter" })).toBe("openrouter");
    expect(thinkingProvider({ THINKING_PROVIDER: " openrouter\n" })).toBe("openrouter");
    expect(realServeDeps({}).thinking).toBe("groq");
    expect(realServeDeps({ THINKING_PROVIDER: "openrouter", OPENROUTER_API_KEY: PAID_KEY }).thinking).toBe("openrouter");
  });

  it("sends a thinking job to OpenRouter with its key, and every other job to Groq with Groq's", async () => {
    for (const job of JOBS) {
      const w = setUp([() => reply()]);
      const result = await w.client.chat({ ...ask, job });
      const paid = PAID_JOBS.includes(job);
      expect(w.calls[0].url, job).toBe(paid ? OPENROUTER_URL : GROQ_URL);
      expect(w.keys()[0], job).toBe(`Bearer ${paid ? PAID_KEY : GROQ_KEY}`);
      expect(result.model, job).toBe(paid ? MODELS.sonnet : MODEL_FOR_JOB[job]);
    }
    expect(OPENROUTER_URL).toBe("https://openrouter.ai/api/v1/chat/completions");
  });

  it("never lets a free brief's job reach OpenRouter, whatever the setting says", async () => {
    const w = setUp([() => reply()]);
    await w.client.chat({ ...ask, job: "free_brief" });
    expect(w.calls.map((c) => c.url)).toEqual([GROQ_URL]);
    expect(w.keys()).toEqual([`Bearer ${GROQ_KEY}`]);
  });

  it("stops with a clear message when OpenRouter is chosen and has no key, and asks nobody else", async () => {
    const w = setUp([() => reply()], { openrouterKey: undefined });
    await expect(w.client.chat(ask)).rejects.toMatchObject({ kind: "not_set_up", message: AI_NOT_SET_UP });
    expect(AI_NOT_SET_UP).toBe("The AI for this step is not set up.");
    expect(w.calls).toHaveLength(0);
    // A job that stays on Groq is not touched by the missing key.
    await w.client.chat({ ...ask, job: "page_facts" });
    expect(w.calls.map((c) => c.url)).toEqual([GROQ_URL]);
  });
});

describe("what is sent to OpenRouter (RR-15, parts B4 and B5)", () => {
  it("asks for Zero Data Retention, no data collection and only providers that support every parameter, in every request", async () => {
    const w = setUp([() => reply("not json"), () => reply()]);
    await w.client.chat(ask);
    expect(w.sent()).toHaveLength(2);
    for (const body of w.sent()) {
      expect(body.provider).toEqual({ data_collection: "deny", zdr: true, require_parameters: true });
      expect(Object.keys(body).sort()).toEqual([...OPENROUTER_BODY_KEYS].sort());
    }
  });

  it("sends no setting of Groq's, and nothing the model's endpoints with Zero Data Retention do not list", async () => {
    const w = setUp([() => reply()]);
    await w.client.chat({ ...ask, reasoningEffort: "none" });
    const body = w.sent()[0];
    for (const key of ["reasoning_format", "include_reasoning", "reasoning_effort", "temperature", "max_completion_tokens"]) expect(body, key).not.toHaveProperty(key);
    expect(body).toMatchObject({
      model: "anthropic/claude-sonnet-5.5",
      max_tokens: 200 + OPENROUTER_THINKING_ROOM,
      response_format: { type: "json_object" },
      // The model cannot be asked not to think: as little as it allows, and none of it sent back.
      reasoning: { effort: "low", exclude: true },
      messages: [
        { role: "system", content: "Reply in JSON." },
        { role: "user", content: "What colour?" },
      ],
    });
    expect([...new Headers(w.calls[0].init?.headers).keys()].sort()).toEqual(["authorization", "content-type", "user-agent"]);
  });

  it("checks the answer against the step's own shape, and asks once more when it will not do", async () => {
    const w = setUp([() => reply('{"color":"blue"}'), () => reply()]);
    expect(await w.client.chat(ask)).toEqual({ data: { colour: "blue" }, model: MODELS.sonnet, attempts: 2 });
    expect(w.ledger.usage(MODELS.sonnet)).toEqual({ calls: 2, promptTokens: 200, completionTokens: 40 });
  });
});

describe("money (RR-15, part B6)", () => {
  for (const status of [402, 403]) {
    it(`stops cleanly on ${status} and asks nothing again`, async () => {
      const w = setUp([() => jsonResponse({ error: { code: status, message: "Insufficient credits" } }, status), () => reply()]);
      await expect(w.client.chat(ask)).rejects.toMatchObject({ kind: "no_credit", message: CREDITS_USED_UP });
      expect(CREDITS_USED_UP).toBe("The AI credits for this site are used up for now. Try again later.");
      expect(w.calls).toHaveLength(1);
      expect(w.ledger.total()).toEqual({ calls: 0, promptTokens: 0, completionTokens: 0 });
    });
  }

  it("reads the same from an error that comes with a 200", async () => {
    const w = setUp([() => jsonResponse({ error: { code: 402, message: "Insufficient credits" } }), () => reply()]);
    await expect(w.client.chat(ask)).rejects.toMatchObject({ kind: "no_credit" });
    expect(w.calls).toHaveLength(1);
  });

  const lost: [string, () => Response | Promise<Response>][] = [
    ["runs out of time", timeoutError],
    ["meets a broken connection", networkError],
    ["gets half an answer", () => new Response('{"choices":[{"mess', { status: 200 })],
    ["is answered 408", () => jsonResponse({ error: { code: 408 } }, 408)],
    ["is answered 502", () => jsonResponse({ error: { code: 502 } }, 502)],
    ["is answered with an error under a 200", () => jsonResponse({ error: { code: 502, message: "upstream" } })],
  ];
  for (const [what, first] of lost) {
    it(`does not send a request again when it ${what}, and counts it as used`, async () => {
      const w = setUp([first, () => reply()]);
      await expect(w.client.chat(ask)).rejects.toMatchObject({ kind: "unavailable" });
      expect(w.calls).toHaveLength(1);
      const total = w.ledger.total();
      expect(total.promptTokens).toBeGreaterThan(0);
      expect(total.completionTokens).toBe(200 + OPENROUTER_THINKING_ROOM);
      expect(total.guessed).toBe(total.promptTokens + total.completionTokens);
    });
  }

  it("does not send again after 503, where nothing ran, and counts nothing", async () => {
    const w = setUp([() => jsonResponse({ error: { code: 503, message: "No available provider" } }, 503), () => reply()]);
    await expect(w.client.chat(ask)).rejects.toMatchObject({ kind: "unavailable", message: 'The AI step "lessons" failed: OpenRouter answered 503.' });
    expect(w.calls).toHaveLength(1);
    expect(w.ledger.total()).toEqual({ calls: 0, promptTokens: 0, completionTokens: 0 });
  });

  it("waits out a 429 and asks again", async () => {
    const w = setUp([() => jsonResponse({ error: { code: 429 } }, 429, { "retry-after": "3" }), () => reply()]);
    expect((await w.client.chat(ask)).data.colour).toBe("blue");
    expect(w.calls).toHaveLength(2);
    expect(w.time.sleeps).toEqual([3000]);
    expect(w.ledger.total()).toEqual({ calls: 1, promptTokens: 100, completionTokens: 20 });
  });

  it("stops when the wait a 429 asks for is longer than a step may wait", async () => {
    const w = setUp([() => jsonResponse({ error: { code: 429 } }, 429, { "retry-after": "40" })], { maxWaitMs: 20_000 });
    await expect(w.client.chat(ask)).rejects.toMatchObject({ kind: "capacity", retryAfterMs: 40_000, message: expect.stringContaining("OpenRouter is busy") });
    expect(w.calls).toHaveLength(1);
  });

  it("keeps Groq's per-minute limits to Groq's models", async () => {
    const asked: string[] = [];
    const pacer: Pacer = { acquire: async (model) => (asked.push(model), { settle: () => {} }), block: (model) => void asked.push(model), observe: (model) => void asked.push(model) };
    const w = setUp([() => jsonResponse({ error: { code: 429 } }, 429, { "retry-after": "3" }), () => reply()], { pacer });
    await w.client.chat(ask);
    expect(asked).toEqual([]);
  });

  it("says the key is not set up when OpenRouter does not accept it", async () => {
    const w = setUp([() => jsonResponse({ error: { code: 401, message: "No auth credentials found" } }, 401)]);
    await expect(w.client.chat(ask)).rejects.toMatchObject({ kind: "not_set_up", message: AI_NOT_SET_UP });
    expect(w.calls).toHaveLength(1);
  });

  it("counts both providers under the report's one token cap", async () => {
    const w = setUp([() => reply('{"colour":"blue"}', { prompt_tokens: 400, completion_tokens: 100 })]);
    const budget = createBudget([{ label: "this report", limit: 3000, used: () => w.ledger.total().promptTokens + w.ledger.total().completionTokens }]);
    const capped = createGroqClient({ apiKey: GROQ_KEY, openrouterKey: PAID_KEY, thinking: "openrouter", fetcher: (async () => reply('{"colour":"blue"}', { prompt_tokens: 400, completion_tokens: 100 })) as typeof fetch, clock: w.time.clock, ledger: w.ledger, budget });
    await capped.chat({ ...ask, job: "page_facts" });
    await capped.chat(ask);
    await expect(capped.chat(ask)).rejects.toBeInstanceOf(TokenCapError);
    expect(w.ledger.total()).toMatchObject({ promptTokens: 800, completionTokens: 200 });
  });

  it("prices the paid model at $2 and $10 a million tokens, and Groq's free plan at nothing", () => {
    expect(dollarsOf(MODELS.sonnet, 1_000_000, 0)).toBe(2);
    expect(dollarsOf(MODELS.sonnet, 0, 1_000_000)).toBe(10);
    expect(dollarsOf(MODELS.qwen, 1_000_000, 1_000_000)).toBe(0);
  });
});

describe("the routes (RR-15, part B)", () => {
  const CODE = "invented-access-code-for-tests-0000";
  const proposals = { competitors: ["Acme", "Bolt", "Core", "Dune", "Echo", "Fern"].map((name) => ({ company: `${name} Inc`, product: name, domain: `${name.toLowerCase()}.example.com`, productPage: `https://${name.toLowerCase()}.example.com/`, reason: `${name} also writes invoices.` })) };
  const post = (code: string | null) => new Request("http://localhost/api/run/propose", { method: "POST", headers: { "Content-Type": "application/json", ...(code ? { [ACCESS_HEADER]: code } : {}) }, body: JSON.stringify({ idea: "An invoicing app for small shops.", countries: ["IN"], usedTokens: 0 }) });

  function world(over: Partial<ServeDeps> = {}, paid: () => Response = () => reply(JSON.stringify(proposals))) {
    const time = fakeClock();
    const net = fakeFetch((url) => {
      if (url === OPENROUTER_URL) return paid();
      if (url === GROQ_URL) return reply(JSON.stringify(proposals));
      return undefined;
    }, time.clock.now);
    const deps = { accessCode: CODE, groqKey: GROQ_KEY, openrouterKey: PAID_KEY, thinking: "openrouter", tavilyKey: undefined, web: createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: async () => ["93.184.216.34"], minIntervalMs: 0 }), clock: time.clock, fetcher: net.fetcher, ...over } as unknown as ServeDeps;
    const ai = () => net.calls.filter((c) => c.url === OPENROUTER_URL || c.url === GROQ_URL);
    return { deps, ai };
  }

  it("asks OpenRouter for a full report's proposals, and Groq when the setting is groq", async () => {
    const paid = world();
    expect((await handlePropose(post(CODE), paid.deps)).status).toBe(200);
    expect(paid.ai().map((c) => c.url)).toContain(OPENROUTER_URL);

    const free = world({ thinking: "groq" });
    await handlePropose(post(CODE), free.deps);
    expect(new Set(free.ai().map((c) => c.url))).toEqual(new Set([GROQ_URL]));
  });

  it("never asks OpenRouter for a free brief", async () => {
    const w = world();
    const response = await handlePropose(post(null), w.deps);
    expect(response.status).toBe(200);
    expect(w.ai().length).toBeGreaterThan(0);
    expect(new Set(w.ai().map((c) => c.url))).toEqual(new Set([GROQ_URL]));
  });

  it("says that the AI for the step is not set up when there is no key, and asks nobody", async () => {
    const w = world({ openrouterKey: undefined });
    const response = await handlePropose(post(CODE), w.deps);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, kind: "not_set_up", message: AI_NOT_SET_UP });
    expect(w.ai()).toHaveLength(0);
  });

  it("says that the credits are used up, and the browser stops the step for now", async () => {
    const w = world({}, () => jsonResponse({ error: { code: 402 } }, 402));
    const response = await handlePropose(post(CODE), w.deps);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, kind: "credits", message: CREDITS_USED_UP });
    expect(w.ai()).toHaveLength(1);

    const api = createApi({ code: () => CODE, fetcher: async () => jsonResponse({ ok: false, kind: "credits", message: CREDITS_USED_UP, tokens: 0 }, 503) });
    await expect(api.propose({ idea: "x", countries: ["IN"], usedTokens: 0 })).rejects.toMatchObject({ message: CREDITS_USED_UP, options: { refused: true } });
  });

  it("gives the paid model longer, inside the time each route lives", () => {
    const route = (name: string) => readFileSync(`src/app/api/run/${name}/route.ts`, "utf8");
    expect(route("lessons")).toContain(`export const maxDuration = ${LESSONS_ROUTE_SECONDS};`);
    expect(route("propose")).toContain(`export const maxDuration = ${PROPOSE_ROUTE_SECONDS};`);
    const paid = lessonsTimes("openrouter", 0);
    expect(paid.timeoutMs).toBe(LESSONS_PAID_LIMITS.timeoutMs);
    expect(Math.max(paid.firstDeadlineAt!, paid.rewriteDeadlineAt!, paid.checkDeadlineAt!)).toBeLessThan(LESSONS_ROUTE_SECONDS * 1000);
    // On Groq nothing changed.
    expect(lessonsTimes("groq", 0)).toEqual({ timeoutMs: 60_000, firstDeadlineAt: 70_000, rewriteDeadlineAt: 105_000 });
  });
});
