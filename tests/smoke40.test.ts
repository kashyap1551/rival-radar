import { describe, expect, it, vi } from "vitest";
import type { ClaudeParams, ClaudeSender } from "@/lib/ai/anthropic";
import { MODELS } from "@/lib/ai/models";
import { GROQ_URL } from "@/lib/ai/providers";
import { createGuard, runSmoke, SMOKE40, smokeCompetitors } from "@/lib/eval/smoke40";
import type { ServeDeps } from "@/lib/intake/serve";
import type { RunRecord } from "@/lib/run/types";
import { fakeClock, jsonResponse } from "./helpers/fakeNet";
import { readRunWithOfferAndSelling } from "./helpers/reportRun";

// RR-40, Phase B's run, on stand-ins: no network and no AI.

const params = (model: string = MODELS.claudeHaiku, max = 100): ClaudeParams => ({ model: model as ClaudeParams["model"], max_tokens: max, system: "s", messages: [{ role: "user", content: "u" }], thinking: { type: "disabled" }, output_config: { effort: "low" } });
const answered: ClaudeSender = async () => ({ ok: true, text: "{}", stopReason: "end_turn", tokensIn: 100, tokensOut: 10 });
const noFetch = async () => jsonResponse({});

describe("the smoke run's limits", () => {
  it("sends no sixteenth request, to Claude or to Groq", async () => {
    let sent = 0;
    const guard = createGuard(async (...args) => (sent++, answered(...args)), async () => (sent++, jsonResponse({})));
    for (let i = 0; i < SMOKE40.maxCalls; i++) await guard.claude(params(), 1);
    expect(await guard.claude(params(), 1)).toMatchObject({ ok: false, billing: true });
    await expect(guard.fetcher(GROQ_URL, { body: JSON.stringify({ model: "m" }) })).rejects.toThrow("limit");
    expect(sent).toBe(SMOKE40.maxCalls);
    expect(guard.stopped()).toContain("15");
  });

  it("sends nothing that could pass $0.25, and counts an unanswered request at its worst", async () => {
    let sent = 0;
    const guard = createGuard(async () => (sent++, { ok: false, status: null, retryAfterMs: null, billing: false }), noFetch);
    // $0.10 at worst each: 10,000 tokens of Sonnet's answer.
    for (let i = 0; i < 2; i++) await guard.claude(params(MODELS.claudeSonnet, 10_000), 1);
    expect(await guard.claude(params(MODELS.claudeSonnet, 10_000), 1)).toMatchObject({ ok: false, billing: true });
    expect(sent).toBe(2);
    expect(guard.spent()).toBeLessThanOrEqual(SMOKE40.capDollars);
    expect(guard.spent()).toBeGreaterThan(0.19);
  });

  it("asks no one else", async () => {
    const guard = createGuard(answered, noFetch);
    await expect(guard.fetcher("https://example.com/", {})).rejects.toThrow("only Claude and Groq");
  });
});

describe("the smoke run, on stand-ins", () => {
  const long = "A page of an invented company that sells an invented thing to invented people.\n".repeat(40);
  const base = readRunWithOfferAndSelling();
  const domain = base.confirmed![0].domain;
  const saved = {
    ...base,
    evidence: { ...base.evidence!, pages: { ...base.evidence!.pages, [domain]: { ...base.evidence!.pages[domain], pages: [{ kind: "home", url: `https://${domain}/`, text: long, capturedAt: "2026-12-01T00:00:00Z", fromArchive: false, lang: "en" }] } } },
  } as unknown as RunRecord;

  it("takes only competitors with saved pages to read", () => {
    expect(smokeCompetitors(saved).map((c) => c.domain)).toEqual([domain]);
  });

  it("goes through the site's own routes, to the models of the table", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const claude: ClaudeSender = async (p) => {
      const keys = Object.keys((p.output_config.format!.schema as { properties: object }).properties);
      const text = keys.includes("claims") ? { claims: [], notFound: [] } : keys.includes("lessons") ? { lessons: [], players: [], summary: [] } : keys.includes("win") ? { win: [], objections: [] } : keys.includes("checks") ? { checks: [] } : { topics: [] };
      return { ok: true, text: JSON.stringify(text), stopReason: "end_turn", tokensIn: 100, tokensOut: 10 };
    };
    const groq = async () => jsonResponse({ choices: [{ message: { content: JSON.stringify({ items: [] }) }, finish_reason: "stop" }], usage: { prompt_tokens: 50, completion_tokens: 5 } });
    const deps = { accessCode: undefined, groqKey: "invented-groq-key", tavilyKey: undefined, web: {} as ServeDeps["web"], clock: fakeClock().clock, aiProvider: "anthropic" as const, claude } satisfies ServeDeps;
    const result = await runSmoke(deps, saved, { now: () => 0, fetcher: groq });
    expect(result.calls.filter((c) => c.phase === "facts").map((c) => c.model)).toEqual([MODELS.claudeSonnet]);
    expect(result.calls.filter((c) => c.phase === "tags").every((c) => c.company === "Groq")).toBe(true);
    expect(result.calls.length).toBeLessThanOrEqual(SMOKE40.maxCalls);
    expect(result.dollars).toBeLessThan(SMOKE40.capDollars);
  });
});
