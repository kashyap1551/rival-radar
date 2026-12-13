import { describe, expect, it, vi } from "vitest";
import { claudeParams, type ClaudeBatches, type ClaudeParams } from "@/lib/ai/anthropic";
import { claudeChoice, MODELS } from "@/lib/ai/models";
import { ARMS, cardBars, droppedOf, estimate, ratingSheets, recorder, renderResults, runArm, type Inputs, type Results } from "@/lib/eval/claude1";
import { createBatchSender, emptyBatchState, requestKey, worstDollars, type BatchState } from "@/lib/eval/claudeBatch";
import type { VoiceText } from "@/lib/voice/types";
import { LESSONS, readRunWithOfferAndSelling } from "./helpers/reportRun";

// RR-39: the Phase B run. No network and no AI: the batches and the answers are stand-ins, and the data is invented.

const ask = (text: string): ClaudeParams => claudeParams({ choice: claudeChoice("battlecards", MODELS.claudeSonnet), system: "Answer.", user: text, maxCompletionTokens: 500 });

/** Anthropic's batches, stood in for: every question is answered with its own words. */
function fakeBatches(): ClaudeBatches & { sent: number[] } {
  const batches = new Map<string, { custom_id: string; params: ClaudeParams }[]>();
  const sent: number[] = [];
  return {
    sent,
    create: async (requests) => {
      const id = `batch-${batches.size + 1}`;
      batches.set(id, requests);
      sent.push(requests.length);
      return id;
    },
    ended: async () => true,
    results: async (id) => (batches.get(id) ?? []).map((r) => ({ key: r.custom_id, reply: { ok: true as const, text: r.params.messages[0].content, stopReason: "end_turn", tokensIn: 1_000, tokensOut: 100 } })),
  };
}

const sender = (api: ClaudeBatches, state: BatchState, capDollars = 4) => createBatchSender({ api, state, save: () => {}, capDollars, quietMs: 0, pollMs: 0, sleep: async () => {}, log: () => {} });

describe("Claude asked in batches", () => {
  it("gathers the questions into one batch, asks a repeated one once, and charges half price", async () => {
    const api = fakeBatches();
    const state = emptyBatchState();
    const { send } = sender(api, state);
    const replies = await Promise.all([send(ask("one"), 1), send(ask("two"), 1), send(ask("one"), 1)]);
    expect(replies.map((r) => r.ok && r.text)).toEqual(["one", "two", "one"]);
    expect(api.sent).toEqual([2]);
    // 2 answers of 1,000 tokens in and 100 out on Sonnet ($2 and $10 a million), halved.
    expect(state.spentDollars).toBeCloseTo(0.003);
    expect(state.pending).toEqual({});
  });

  it("answers from what it kept, without paying again", async () => {
    const state = emptyBatchState();
    await sender(fakeBatches(), state).send(ask("one"), 1);
    const api = fakeBatches();
    const reply = await sender(api, state).send(ask("one"), 1);
    expect(reply.ok && reply.text).toBe("one");
    expect(api.sent).toEqual([]);
  });

  it("reads a batch that an earlier run sent and did not read", async () => {
    const api = fakeBatches();
    const params = ask("kept");
    const id = await api.create([{ custom_id: requestKey(params), params }]);
    const state: BatchState = { ...emptyBatchState(), pending: { [id]: { [requestKey(params)]: params.model } } };
    const batches = sender(api, state);
    await batches.resume();
    expect(state.answers[requestKey(params)]).toMatchObject({ ok: true, text: "kept" });
    expect(state.spentDollars).toBeGreaterThan(0);
  });

  it("sends nothing that could pass the cap, and says so", async () => {
    const api = fakeBatches();
    const batches = sender(api, emptyBatchState(), worstDollars(ask("one")) / 2);
    expect(await batches.send(ask("one"), 1)).toMatchObject({ ok: false, billing: true });
    expect(api.sent).toEqual([]);
    expect(batches.stopped()).toContain("cap");
  });

  it("sends what fits first and the rest after, when only one fits at a time", async () => {
    const api = fakeBatches();
    const state = emptyBatchState();
    const { send } = sender(api, state, worstDollars(ask("one")) * 1.5);
    const replies = await Promise.all([send(ask("one"), 1), send(ask("two"), 1)]);
    expect(replies.every((r) => r.ok)).toBe(true);
    expect(api.sent).toEqual([1, 1]);
  });
});

function inputs(): Inputs {
  const base = readRunWithOfferAndSelling();
  const run = { ...base, evidence: { ...base.evidence!, lessons: LESSONS } };
  const text = { id: "t1", url: "https://apps.example.com/reviews#t1", text: "It keeps crashing.", body: "It keeps crashing.", rating: 1, date: "2026-11-01T10:00:00Z", source: "appstore", country: "US", signature: "t1" } as VoiceText;
  return { samples: [{ id: "us", run }], texts: [{ n: 1, competitor: "Acme", text }] };
}

describe("the run", () => {
  it("goes through every step without an AI, and says what it would ask and about what it would cost", async () => {
    const { ai, calls } = recorder();
    await runArm(ai, inputs(), { together: true, now: () => 0, log: vi.fn() });
    expect(new Set(calls.map((c) => c.job))).toEqual(new Set(["tagging", "page_facts", "fact_support", "lessons", "battlecards"]));
    const haiku = estimate(calls, MODELS.claudeHaiku);
    const sonnet = estimate(calls, MODELS.claudeSonnet);
    expect(sonnet.likely).toBeGreaterThan(haiku.likely);
    expect(sonnet.most).toBeGreaterThanOrEqual(sonnet.likely);
  });

  it("writes rating sheets that name no model, with a key that says which letter is which", async () => {
    const given = inputs();
    const arm = await runArm(recorder().ai, given, { together: true, now: () => 0, log: () => {} });
    const results: Results = { groq: arm, haiku: arm, sonnet: arm };
    const { sheets, key } = ratingSheets(results, given, () => 0.3);
    expect(Object.keys(sheets).sort()).toEqual(["cards", "lessons", "quote-checks", "tags"]);
    for (const sheet of Object.values(sheets)) expect(sheet).not.toMatch(/Groq|Claude|Haiku|Sonnet/);
    expect(Object.keys(key).length).toBeGreaterThan(0);
    for (const letters of Object.values(key)) expect(Object.values(letters).sort()).toEqual([...ARMS].sort());
  });

  it("counts the lines without a verified quote and the dropped claims in code", async () => {
    const given = inputs();
    const arm = await runArm(recorder().ai, given, { together: false, now: () => 0, log: () => {} });
    const bars = cardBars(arm.cards, given.samples);
    expect(bars.lines).toBeGreaterThan(0);
    expect(bars.unverified).toBe(0);
    // A line whose quote is changed after the fact is found out.
    const set = arm.cards[0].set!;
    const forged = [{ ...arm.cards[0], set: { ...set, cards: set.cards.map((c) => ({ ...c, lines: c.lines.map((l) => ({ ...l, quote: "Words that are on no page." })) })) } }];
    expect(cardBars(forged, given.samples).unverified).toBe(bars.lines);
    expect(droppedOf([{ market: "us", competitor: "Acme", outcome: null, problem: "it failed" }])).toEqual({ dropped: 0, checked: 0, failed: 1 });
    const text = renderResults({ groq: arm, haiku: arm, sonnet: arm }, given.samples, { claudeDollars: 0.5, tokenLines: [], stopped: null, at: "2026-12-11" });
    expect(text).toContain("Battlecard lines without a verified quote");
    expect(text).toContain("$0.5000 of the $4.00 cap");
  });
});
