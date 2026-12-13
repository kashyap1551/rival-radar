import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createBudget, TokenCapError } from "@/lib/ai/budget";
import { AiError, createGroqClient, estimateTokens, GROQ_URL, waitInWords } from "@/lib/ai/groq";
import { Ledger, tokensOf } from "@/lib/ai/ledger";
import { MODEL_FOR_JOB, MODEL_LIMITS, MODELS } from "@/lib/ai/models";
import { createPacer, parseDuration, RequestTooLargeError } from "@/lib/ai/pacer";
import { fakeClock, fakeFetch, jsonResponse, timeoutError } from "./helpers/fakeNet";

const KEY = "invented-key-never-real";
const schema = z.object({ colour: z.string() });

const reply = (content: string, usage = { prompt_tokens: 100, completion_tokens: 20 }, finish = "stop") =>
  jsonResponse({ choices: [{ message: { content }, finish_reason: finish }], usage });

const ask = { job: "history_changes", label: "facts", system: "Reply in JSON.", user: "What colour?", schema, maxCompletionTokens: 200 } as const;

/** A client whose answers come from a list, one for each request. */
function setUp(answers: (() => Response | Promise<Response>)[], extra: Partial<Parameters<typeof createGroqClient>[0]> = {}) {
  const time = fakeClock();
  let next = 0;
  const net = fakeFetch(() => answers[Math.min(next++, answers.length - 1)](), time.clock.now);
  const ledger = new Ledger();
  const client = createGroqClient({ apiKey: KEY, fetcher: net.fetcher, clock: time.clock, ledger, ...extra });
  const sent = () => net.calls.map((c) => JSON.parse(String(c.init?.body)));
  return { client, ledger, calls: net.calls, sent, time };
}

describe("the models", () => {
  it("do the jobs of docs/PRD.md section 7", () => {
    expect(MODEL_FOR_JOB).toEqual({
      page_facts: "qwen/qwen3.8-27b",
      lessons: "qwen/qwen3.8-27b",
      offer_features: "qwen/qwen3.8-27b",
      market_summary: "qwen/qwen3.8-27b",
      competitor_proposals: "openai/gpt-oss-120b",
      // RR-15, part C: the brief's one-line verdict.
      brief_verdict: "qwen/qwen3.8-27b",
      history_changes: "openai/gpt-oss-120b",
      open_roles: "openai/gpt-oss-120b",
      free_brief: "openai/gpt-oss-120b",
      // RR-08, part B1: the tags are written by the larger model; the small one keeps the support checks.
      tagging: "openai/gpt-oss-120b",
      fact_support: "openai/gpt-oss-20b",
      // RR-39: the two battlecard steps.
      battlecards: "qwen/qwen3.8-27b",
      white_space: "qwen/qwen3.8-27b",
    });
    for (const model of Object.values(MODEL_FOR_JOB)) {
      expect(MODEL_LIMITS[model]).toEqual({ requestsPerMinute: 30, tokensPerMinute: 8000, requestsPerDay: 1000, tokensPerDay: 200000 });
    }
  });
});

describe("one chat request", () => {
  it("sends the job's model, asks for JSON, checks the answer and writes down the tokens", async () => {
    const { client, ledger, calls, sent } = setUp([() => reply('{"colour":"blue"}')]);
    const result = await client.chat(ask);

    expect(result).toEqual({ data: { colour: "blue" }, model: MODELS.gptOss120b, attempts: 1 });
    expect(calls[0].url).toBe(GROQ_URL);
    expect(calls[0].init?.method).toBe("POST");
    expect(new Headers(calls[0].init?.headers).get("authorization")).toBe(`Bearer ${KEY}`);
    expect(sent()[0]).toMatchObject({
      model: "openai/gpt-oss-120b",
      response_format: { type: "json_object" },
      max_completion_tokens: 200,
      reasoning_effort: "low",
      include_reasoning: false,
    });
    expect(ledger.usage(MODELS.gptOss120b)).toEqual({ calls: 1, promptTokens: 100, completionTokens: 20 });
  });

  it("switches thinking off for qwen unless a little is asked for", async () => {
    const { client, sent } = setUp([() => reply('{"colour":"red"}')]);
    await client.chat({ ...ask, job: "page_facts" });
    await client.chat({ ...ask, job: "lessons", reasoningEffort: "low" });
    expect(sent()[0]).toMatchObject({ model: "qwen/qwen3.8-27b", reasoning_effort: "none", reasoning_format: "hidden" });
    expect(sent()[0]).not.toHaveProperty("include_reasoning");
    expect(sent()[1]).toMatchObject({ reasoning_effort: "low", reasoning_format: "hidden" });
  });

  it("can ask another model than the job's own", async () => {
    const { client, sent } = setUp([() => reply('{"colour":"red"}')]);
    const result = await client.chat({ ...ask, job: "lessons", model: MODELS.gptOss120b });
    expect(result.model).toBe("openai/gpt-oss-120b");
    expect(sent()[0]).toMatchObject({ model: "openai/gpt-oss-120b", reasoning_effort: "low", include_reasoning: false });
  });

  it("counts thinking that only the total shows", async () => {
    const { client, ledger } = setUp([() => jsonResponse({ choices: [{ message: { content: '{"colour":"red"}' } }], usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 420 } })]);
    await client.chat(ask);
    expect(ledger.total()).toEqual({ calls: 1, promptTokens: 100, completionTokens: 320 });
  });

  it("accepts an answer wrapped in a code fence", async () => {
    const { client } = setUp([() => reply('```json\n{"colour":"green"}\n```')]);
    expect((await client.chat(ask)).data.colour).toBe("green");
  });

  it("tries once more after an answer that is not JSON, and counts both", async () => {
    const { client, ledger, sent } = setUp([() => reply("sure! here it is"), () => reply('{"colour":"blue"}')]);
    const result = await client.chat(ask);
    expect(result.attempts).toBe(2);
    expect(sent()[1].messages[1].content).toContain("could not be used: the answer was not valid JSON");
    expect(ledger.usage(MODELS.gptOss120b)).toEqual({ calls: 2, promptTokens: 200, completionTokens: 40 });
  });

  it("treats a wrong shape and Groq's failed-JSON error the same way", async () => {
    const wrong = setUp([() => reply('{"color":"blue"}'), () => reply('{"colour":"blue"}')]);
    expect((await wrong.client.chat(ask)).attempts).toBe(2);
    expect(wrong.sent()[1].messages[1].content).toContain("colour");

    const refused = setUp([() => jsonResponse({ error: { code: "json_validate_failed", message: "Failed to generate JSON." } }, 400), () => reply('{"colour":"blue"}')]);
    expect((await refused.client.chat(ask)).attempts).toBe(2);
    // No count came with the failure, so the guess is written down.
    expect(tokensOf(refused.ledger.total())).toBeGreaterThan(120);
  });

  it("fails with a clear message after the second bad answer", async () => {
    const { client, calls } = setUp([() => reply("no", undefined, "length")]);
    await expect(client.chat({ ...ask, reasoningEffort: "medium" })).rejects.toThrow(
      'The AI step "facts" failed: the answer was cut off before its end, also on the second try.',
    );
    expect(calls).toHaveLength(2);
    expect(JSON.parse(String(calls[0].init?.body)).reasoning_effort).toBe("medium");
    // A cut-off answer is asked for again with less thinking.
    expect(JSON.parse(String(calls[1].init?.body)).reasoning_effort).toBe("low");
  });

  it("waits as long as a 429 asks and then succeeds", async () => {
    const { client, ledger, calls } = setUp([() => jsonResponse({ error: { message: "slow down" } }, 429, { "retry-after": "12" }), () => reply('{"colour":"blue"}')]);
    expect((await client.chat(ask)).attempts).toBe(1);
    expect(calls).toHaveLength(2);
    expect(calls[1].at - calls[0].at).toBeGreaterThanOrEqual(12_000);
    expect(ledger.total().calls).toBe(1);
  });

  it("stops instead of waiting for hours when the day's allowance is gone", async () => {
    const { client, calls, time } = setUp([() => jsonResponse({}, 429, { "retry-after": "7200" })]);
    const error = await client.chat(ask).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AiError);
    expect((error as AiError).kind).toBe("capacity");
    expect((error as Error).message).toContain("it asks to wait about 2 hours");
    expect(calls).toHaveLength(1);
    expect(time.sleeps).toEqual([]);
  });

  it("says a wait in words: seconds under 90 seconds, minutes under 90 minutes, then hours", () => {
    expect(waitInWords(1_000)).toBe("1 second");
    expect(waitInWords(12_300)).toBe("13 seconds");
    expect(waitInWords(89_000)).toBe("89 seconds");
    expect(waitInWords(90_000)).toBe("about 2 minutes");
    expect(waitInWords(10 * 60_000)).toBe("about 10 minutes");
    expect(waitInWords(89 * 60_000)).toBe("about 89 minutes");
    expect(waitInWords(90 * 60_000)).toBe("about 2 hours");
    expect(waitInWords(7_200_000)).toBe("about 2 hours");
    expect(waitInWords(5 * 3_600_000)).toBe("about 5 hours");
  });

  it("tells how long Groq asked us to wait, so that a caller can wait too", async () => {
    const { client } = setUp([() => jsonResponse({}, 429, { "retry-after": "40" })], { maxWaitMs: 20_000 });
    const error = (await client.chat(ask).catch((e: unknown) => e)) as AiError;
    expect(error.kind).toBe("capacity");
    expect(error.retryAfterMs).toBe(40_000);
    expect(error.message).toContain("it asks to wait 40 seconds");
  });

  it("stops when Groq has retired the model, tells the visitor nothing about it, and never tries another model", async () => {
    const retired = () => jsonResponse({ error: { message: "The model `qwen/qwen3.8-27b` has been decommissioned and is no longer supported.", code: "model_decommissioned" } }, 400);
    const missing = () => jsonResponse({ error: { message: "The model `qwen/qwen3.8-27b` does not exist or you do not have access to it.", code: "model_not_found" } }, 404);
    for (const answer of [retired, missing]) {
      const { client, calls } = setUp([answer]);
      const error = await client.chat({ ...ask, job: "page_facts" }).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(AiError);
      expect((error as AiError).kind).toBe("model_gone");
      expect((error as AiError).message).toBe("The AI service is not available right now. Try again later, or open a sample report.");
      expect(calls).toHaveLength(1);
    }
  });

  it("gives up after a server error or a timeout that repeats, counting what may have been worked on", async () => {
    const broken = setUp([() => jsonResponse({}, 503)]);
    await expect(broken.client.chat(ask)).rejects.toThrow("Groq answered 503");
    expect(broken.calls).toHaveLength(3);

    const slow = setUp([() => timeoutError()]);
    await expect(slow.client.chat(ask)).rejects.toThrow("Groq could not be reached");
    expect(slow.ledger.total().calls).toBe(3);
  });

  it("never puts the key or an account id into a message", async () => {
    const denied = setUp([() => jsonResponse({ error: { message: `bad key ${KEY}` } }, 401)]);
    const first = (await denied.client.chat(ask).catch((e: unknown) => e)) as Error;
    expect(first.message).toBe("The AI service is not available right now. Try again later, or open a sample report.");
    const other = setUp([() => jsonResponse({ error: { message: "problem for org_ABC123xyz here" } }, 413)]);
    const second = (await other.client.chat(ask).catch((e: unknown) => e)) as Error;
    expect(second.message).toContain("org_[hidden]");
    expect(second.message).not.toContain("ABC123xyz");
  });

  it("sends nothing when a request would pass the token cap", async () => {
    const ledger = new Ledger();
    const budget = createBudget([{ label: "this market", limit: 500, used: () => tokensOf(ledger.total()) }]);
    const { client, calls } = setUp([() => reply('{"colour":"blue"}', { prompt_tokens: 250, completion_tokens: 60 })], { ledger, budget });
    await client.chat(ask);
    const error = await client.chat(ask).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TokenCapError);
    expect(calls).toHaveLength(1);
  });
});

describe("a record of each raw answer (RR-04, part C1)", () => {
  const answers = () => {
    const out: import("@/lib/ai/groq").AnswerRecord[] = [];
    return { out, onAnswer: (answer: import("@/lib/ai/groq").AnswerRecord) => void out.push(answer) };
  };

  it("hands over what the model wrote, why it stopped and whether the schema took it, for every request Groq answered", async () => {
    const { out, onAnswer } = answers();
    const { client } = setUp([() => reply('{"colour":7}', undefined, "length"), () => reply('{"colour":"blue"}')], { onAnswer });
    await client.chat(ask);
    const usage = { prompt: 100, completion: 20, total: null, reasoning: null, numbers: { prompt_tokens: 100, completion_tokens: 20 } };
    expect(out).toEqual([
      { label: "facts", model: MODELS.gptOss120b, attempt: 1, finishReason: "length", usable: false, content: '{"colour":7}', whole: '{"colour":7}', usage, refusal: null },
      { label: "facts", model: MODELS.gptOss120b, attempt: 2, finishReason: "stop", usable: true, content: '{"colour":"blue"}', whole: '{"colour":"blue"}', usage, refusal: null },
    ]);
  });

  it("keeps at most 4,000 characters, and says nothing for a request that Groq did not answer", async () => {
    const { out, onAnswer } = answers();
    const { client } = setUp([() => jsonResponse({}, 429, { "retry-after": "1" }), () => reply(`{"colour":"${"b".repeat(5_000)}"}`)], { onAnswer });
    await client.chat(ask);
    expect(out).toHaveLength(1);
    expect(out[0].content).toHaveLength(4_000);
    expect(out[0].usable).toBe(true);
  });

  it("also keeps the whole answer, uncut, and the numbers Groq counted for it, thinking apart when Groq gives it (RR-09, part B1)", async () => {
    const { out, onAnswer } = answers();
    const usage = { prompt_tokens: 4_400, completion_tokens: 3_500, total_tokens: 7_900, completion_tokens_details: { reasoning_tokens: 2_100 } };
    const { client } = setUp([() => reply(`{"colour":"${"b".repeat(5_000)}"}`, usage as never, "length"), () => reply('{"colour":"blue"}')], { onAnswer });
    await client.chat(ask);
    expect(out[0].whole).toHaveLength(5_013);
    expect(out[0].content).toHaveLength(4_000);
    expect(out[0].usage).toEqual({ prompt: 4_400, completion: 3_500, total: 7_900, reasoning: 2_100, numbers: { prompt_tokens: 4_400, completion_tokens: 3_500, total_tokens: 7_900, "completion_tokens_details.reasoning_tokens": 2_100 } });
  });
});

describe("an answer that was cut off but still reads (RR-04, part C)", () => {
  const listSchema = z.object({ checks: z.array(z.object({ n: z.number(), answer: z.string() })) });
  const cut = '{"checks":[{"n":1,"answer":"partly"},{"n":2,"answer":"yes"}]}';
  const whole = '{"checks":[{"n":1,"answer":"partly"},{"n":2,"answer":"yes"},{"n":3,"answer":"no"}]}';
  const askList = { ...ask, schema: listSchema };

  it("is used as it is by default: the finish reason alone does not make a readable answer unusable", async () => {
    const { client, calls } = setUp([() => reply(cut, undefined, "length")]);
    const result = await client.chat(askList);
    expect(result.data.checks).toHaveLength(2);
    expect(calls).toHaveLength(1);
  });

  it("is asked for again when the caller needs a whole answer, and the second answer is used", async () => {
    const { out, onAnswer } = (() => {
      const out: import("@/lib/ai/groq").AnswerRecord[] = [];
      return { out, onAnswer: (a: import("@/lib/ai/groq").AnswerRecord) => void out.push(a) };
    })();
    const { client, sent } = setUp([() => reply(cut, undefined, "length"), () => reply(whole)], { onAnswer });
    const result = await client.chat({ ...askList, requireComplete: true });
    expect(result.data.checks).toHaveLength(3);
    expect(result.attempts).toBe(2);
    expect(sent()[1].messages[1].content).toContain("the answer was cut off before its end");
    // The cut-off answer is recorded as readable, with its finish reason; it was not used.
    expect(out.map((a) => [a.attempt, a.finishReason, a.usable])).toEqual([[1, "length", true], [2, "stop", true]]);
  });

  it("fails as a cut-off answer when it is cut off the second time too", async () => {
    const { client } = setUp([() => reply(cut, undefined, "length")]);
    const error = await client.chat({ ...askList, requireComplete: true }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AiError);
    expect((error as AiError).kind).toBe("invalid_answer");
    expect((error as AiError).message).toContain("cut off");
  });

  it("records what the model wrote when Groq refuses an answer it could not read as JSON", async () => {
    const out: import("@/lib/ai/groq").AnswerRecord[] = [];
    const { client } = setUp([() => jsonResponse({ error: { message: "Failed to generate JSON", code: "json_validate_failed", failed_generation: '{"checks":[{"n":1,"answer":"yes"},{"n":2,"ans' } }, 400), () => reply(whole)], { onAnswer: (a) => void out.push(a) });
    await client.chat(askList);
    expect(out[0]).toEqual({
      label: "facts",
      model: MODELS.gptOss120b,
      attempt: 1,
      finishReason: "json_validate_failed",
      usable: false,
      content: '{"checks":[{"n":1,"answer":"yes"},{"n":2,"ans',
      whole: '{"checks":[{"n":1,"answer":"yes"},{"n":2,"ans',
      usage: null,
      // Groq's own sentence is kept too (LESSONS-2 run 1 had only the code), with no account id.
      refusal: { status: 400, code: "json_validate_failed", type: null, message: "Failed to generate JSON" },
    });
    expect(out[1].usable).toBe(true);
  });
});

describe("a record of each call's time (RR-03, answer 6)", () => {
  const records = () => {
    const out: import("@/lib/ai/groq").CallRecord[] = [];
    return { out, onCall: (record: import("@/lib/ai/groq").CallRecord) => void out.push(record) };
  };

  it("tells how long Groq took to answer, apart from the time the client held the request back", async () => {
    const { out, onCall } = records();
    const time = fakeClock();
    const net = fakeFetch(() => (time.advance(2_500), reply('{"colour":"blue"}')), time.clock.now);
    const client = createGroqClient({ apiKey: KEY, fetcher: net.fetcher, clock: time.clock, onCall });
    await client.chat(ask);
    expect(out).toEqual([{ label: "facts", model: MODELS.gptOss120b, seconds: 2.5, heldSeconds: 0, answerSeconds: 2.5, requests: 1, waitsAsked: 0, askedSeconds: 0, timeouts: 0, promptTokens: 100, completionTokens: 20, stopped: null }]);
  });

  it("tells when the client's own pacing held a call back for most of a minute", async () => {
    const { out, onCall } = records();
    const { client } = setUp([() => reply('{"colour":"blue"}', { prompt_tokens: 6_000, completion_tokens: 1_500 }), () => reply('{"colour":"blue"}')], { onCall });
    // The first call uses 7,500 of a minute's 8,000 tokens: the second, which needs more than 500, waits for the first to leave the minute.
    await client.chat(ask);
    await client.chat({ ...ask, maxCompletionTokens: 1_000 });
    expect(out.map((r) => [r.seconds, r.heldSeconds, r.answerSeconds, r.waitsAsked])).toEqual([[0, 0, 0, 0], [60, 60, 0, 0]]);
  });

  it("counts the waits Groq asks for, and the seconds", async () => {
    const { out, onCall } = records();
    const { client } = setUp([() => jsonResponse({ error: { message: "slow down" } }, 429, { "retry-after": "12" }), () => reply('{"colour":"blue"}')], { onCall });
    await client.chat(ask);
    expect(out[0]).toMatchObject({ requests: 2, waitsAsked: 1, askedSeconds: 12, stopped: null });
    expect(out[0].seconds).toBeGreaterThanOrEqual(12);
  });

  it("says why a call was stopped: a wait that is too long, a timeout that repeats, an answer that cannot be used, a cap", async () => {
    const stoppedBy = async (answers: (() => Response | Promise<Response>)[], extra: Partial<Parameters<typeof createGroqClient>[0]> = {}) => {
      const { out, onCall } = records();
      const { client } = setUp(answers, { onCall, ...extra });
      await client.chat(ask).catch(() => undefined);
      return out[0];
    };
    expect(await stoppedBy([() => jsonResponse({}, 429, { "retry-after": "40" })], { maxWaitMs: 20_000 })).toMatchObject({ stopped: "capacity", waitsAsked: 1, askedSeconds: 40, requests: 1 });
    expect(await stoppedBy([() => timeoutError()])).toMatchObject({ stopped: "unavailable", timeouts: 3, requests: 3 });
    expect(await stoppedBy([() => reply("not json")])).toMatchObject({ stopped: "invalid_answer", requests: 2 });
    const capped = await stoppedBy([() => reply('{"colour":"blue"}')], { budget: createBudget([{ label: "test", limit: 10, used: () => 0 }]) });
    expect(capped).toMatchObject({ stopped: "cap", requests: 0, promptTokens: 0 });
  });
});

describe("a deadline for a call (RR-03)", () => {
  it("sends no new request when too little time is left, and stops as unavailable", async () => {
    const out: import("@/lib/ai/groq").CallRecord[] = [];
    const { client, calls, time } = setUp([() => timeoutError()], { onCall: (r) => void out.push(r) });
    const error = (await client.chat({ ...ask, deadlineAt: time.clock.now() + 5_000 }).catch((e: unknown) => e)) as AiError;
    expect(error).toBeInstanceOf(AiError);
    expect(error.kind).toBe("unavailable");
    expect(error.message).toContain("ran out of time");
    // One request, a wait of 2 seconds, a second request, a wait of 4 seconds: then 1 second is left, which is too little.
    expect(calls).toHaveLength(2);
    expect(out[0]).toMatchObject({ requests: 2, timeouts: 2, stopped: "unavailable" });
  });

  it("does not stop a call that has time", async () => {
    const { client, time } = setUp([() => reply('{"colour":"blue"}')]);
    expect((await client.chat({ ...ask, deadlineAt: time.clock.now() + 60 * 60_000 })).data.colour).toBe("blue");
  });
});

describe("a token cap for one model (RR-02, FACTS-1)", () => {
  it("counts only that model's requests, and still lets the other models go on", async () => {
    const ledger = new Ledger();
    const budget = createBudget([
      { label: "the larger model", limit: 500, used: () => tokensOf(ledger.usage(MODELS.qwen)), model: MODELS.qwen },
      { label: "the small model", limit: 100_000, used: () => tokensOf(ledger.usage(MODELS.gptOss20b)), model: MODELS.gptOss20b },
    ]);
    const { client, calls } = setUp([() => reply('{"colour":"blue"}', { prompt_tokens: 250, completion_tokens: 60 }), () => reply('{"colour":"blue"}', { prompt_tokens: 30, completion_tokens: 6 }), () => reply('{"colour":"blue"}', { prompt_tokens: 30, completion_tokens: 6 })], { ledger, budget });
    await client.chat({ ...ask, job: "page_facts" });
    const stopped = await client.chat({ ...ask, job: "page_facts" }).catch((e: unknown) => e);
    expect(stopped).toBeInstanceOf(TokenCapError);
    expect((stopped as TokenCapError).label).toBe("the larger model");
    // The small model's own cap is far away: it is asked.
    await client.chat({ ...ask, job: "fact_support" });
    await client.chat({ ...ask, job: "tagging" });
    expect(calls).toHaveLength(3);
  });

  it("sets aside what a request in flight may use, for its own model only, and gives it back", () => {
    const budget = createBudget([{ label: "the small model", limit: 1_000, used: () => 0, model: MODELS.gptOss20b }]);
    const give = budget.reserve(800, MODELS.gptOss20b);
    expect(() => budget.reserve(300, MODELS.gptOss20b)).toThrow(TokenCapError);
    // Another model is not counted against it.
    expect(() => budget.reserve(5_000, MODELS.qwen)).not.toThrow();
    give();
    give();
    expect(() => budget.reserve(300, MODELS.gptOss20b)).not.toThrow();
  });
});

describe("the ledger", () => {
  it("adds up calls and tokens per model and in total, and survives saving", () => {
    const ledger = new Ledger();
    ledger.record(MODELS.gptOss120b, 1000, 200);
    ledger.record(MODELS.gptOss120b, 500, 100);
    ledger.record(MODELS.qwen, 10, 1);
    expect(ledger.usage(MODELS.gptOss120b)).toEqual({ calls: 2, promptTokens: 1500, completionTokens: 300 });
    expect(ledger.total()).toEqual({ calls: 3, promptTokens: 1510, completionTokens: 301 });
    expect(new Ledger(JSON.parse(JSON.stringify(ledger))).total()).toEqual(ledger.total());
    expect(ledger.lines()).toContain("total: 3 calls, 1510 prompt + 301 completion = 1811 tokens");
  });

  it("counts the tokens it guessed apart, and says so wherever a total includes them (RR-10, answer to RR-09 question 2)", async () => {
    const ledger = new Ledger();
    ledger.record(MODELS.qwen, 3_798, 3_500);
    expect(ledger.usage(MODELS.qwen)).toEqual({ calls: 1, promptTokens: 3_798, completionTokens: 3_500 });
    expect(ledger.lines().join("\n")).not.toContain("guessed");
    ledger.record(MODELS.qwen, 7_900, 0, true);
    ledger.record(MODELS.gptOss120b, 100, 20);
    expect(ledger.usage(MODELS.qwen)).toEqual({ calls: 2, promptTokens: 11_698, completionTokens: 3_500, guessed: 7_900 });
    expect(ledger.total()).toEqual({ calls: 3, promptTokens: 11_798, completionTokens: 3_520, guessed: 7_900 });
    expect(ledger.lines()).toContain("total: 3 calls, 11798 prompt + 3520 completion = 15318 tokens (of which 7,900 guessed (Groq gave no count))");
    expect(ledger.lines().find((line) => line.startsWith(MODELS.gptOss120b))).not.toContain("guessed");
    // It survives saving and adding up, and a ledger saved before the field existed still reads.
    expect(new Ledger(JSON.parse(JSON.stringify(ledger))).total()).toEqual(ledger.total());
    expect(new Ledger({ [MODELS.qwen]: { calls: 1, promptTokens: 5, completionTokens: 6 } }).total()).toEqual({ calls: 1, promptTokens: 5, completionTokens: 6 });
  });

  it("writes a guess when Groq refuses an answer without a count, or sends none, and never when it counted", async () => {
    const refused = setUp([() => jsonResponse({ error: { code: "json_validate_failed", message: "Failed to generate JSON." } }, 400), () => reply('{"colour":"blue"}')]);
    await refused.client.chat(ask);
    // The refused request is a guess; the second one was counted by Groq (100 + 20).
    expect(refused.ledger.total().guessed).toBeGreaterThan(0);
    expect(refused.ledger.total().guessed).toBe(tokensOf(refused.ledger.total()) - 120);
    const counted = setUp([() => reply('{"colour":"blue"}')]);
    await counted.client.chat(ask);
    expect(counted.ledger.total()).toEqual({ calls: 1, promptTokens: 100, completionTokens: 20 });
  });

  it("collects what several requests used", async () => {
    const { client, ledger } = setUp([() => reply('{"colour":"blue"}')]);
    await client.chat(ask);
    await client.chat({ ...ask, job: "lessons" });
    // The support check is the job that the small model keeps (the tags moved to the larger one in RR-08).
    await client.chat({ ...ask, job: "fact_support" });
    expect(ledger.total()).toEqual({ calls: 3, promptTokens: 300, completionTokens: 60 });
    expect(Object.keys(ledger.toJSON()).sort()).toEqual([MODELS.gptOss120b, MODELS.gptOss20b, MODELS.qwen].sort());
  });
});

describe("pacing", () => {
  const start = () => {
    const time = fakeClock();
    return { time, pacer: createPacer({ clock: time.clock }), t0: time.clock.now() };
  };

  it("holds a request back until the minute has room for its tokens", async () => {
    const { time, pacer, t0 } = start();
    await pacer.acquire(MODELS.gptOss120b, 5000);
    await pacer.acquire(MODELS.gptOss120b, 3000);
    expect(time.clock.now()).toBe(t0);
    await pacer.acquire(MODELS.gptOss120b, 100);
    expect(time.clock.now()).toBe(t0 + 60_000);
  });

  it("keeps each model's budget apart", async () => {
    const { time, pacer, t0 } = start();
    await pacer.acquire(MODELS.gptOss120b, 8000);
    await pacer.acquire(MODELS.gptOss20b, 8000);
    await pacer.acquire(MODELS.qwen, 8000);
    expect(time.clock.now()).toBe(t0);
  });

  it("counts the real size once it is known", async () => {
    const { time, pacer, t0 } = start();
    (await pacer.acquire(MODELS.gptOss120b, 8000)).settle(1000);
    await pacer.acquire(MODELS.gptOss120b, 7000);
    expect(time.clock.now()).toBe(t0);
  });

  it("allows thirty requests a minute", async () => {
    const { time, pacer, t0 } = start();
    for (let i = 0; i < 30; i++) await pacer.acquire(MODELS.qwen, 10);
    expect(time.clock.now()).toBe(t0);
    await pacer.acquire(MODELS.qwen, 10);
    expect(time.clock.now()).toBe(t0 + 60_000);
  });

  it("queues requests made at the same moment", async () => {
    const { time, pacer, t0 } = start();
    await Promise.all([pacer.acquire(MODELS.gptOss120b, 6000), pacer.acquire(MODELS.gptOss120b, 6000), pacer.acquire(MODELS.gptOss120b, 6000)]);
    expect(time.clock.now()).toBe(t0 + 120_000);
  });

  it("listens to Groq's own count and to a block", async () => {
    const { time, pacer, t0 } = start();
    pacer.observe(MODELS.gptOss120b, new Headers({ "x-ratelimit-remaining-tokens": "100", "x-ratelimit-reset-tokens": "7.66s" }));
    await pacer.acquire(MODELS.gptOss120b, 500);
    expect(time.clock.now()).toBe(t0 + 7660);
    pacer.block(MODELS.gptOss120b, 3000);
    await pacer.acquire(MODELS.gptOss120b, 10);
    expect(time.clock.now()).toBe(t0 + 10660);
  });

  it("refuses a request that could never fit", async () => {
    await expect(start().pacer.acquire(MODELS.gptOss120b, 8001)).rejects.toBeInstanceOf(RequestTooLargeError);
  });

  it("reads Groq's durations", () => {
    expect(parseDuration("2m59.56s")).toBe(179_560);
    expect(parseDuration("7.66s")).toBe(7660);
    expect(parseDuration("120ms")).toBe(120);
    expect(parseDuration("1h2m3s")).toBe(3_723_000);
    expect(parseDuration("soon")).toBeNull();
    expect(parseDuration(null)).toBeNull();
    expect(estimateTokens("x".repeat(350))).toBe(120);
  });
});
