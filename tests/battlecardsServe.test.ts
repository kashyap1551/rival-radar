import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { accessHeaders } from "@/lib/access/header";
import type { ClaudeSender } from "@/lib/ai/anthropic";
import { AI_NOT_SET_UP } from "@/lib/ai/groq";
import { cardLines, savedSources } from "@/lib/battlecards/lines";
import { canMakeBattlecards, LONGEST_WAIT_MS, writeBattlecards } from "@/lib/battlecards/run";
import { BATTLECARDS_NEED_CODE, BATTLECARDS_ROUTE_SECONDS, handleBattlecards } from "@/lib/battlecards/serve";
import { BATTLECARDS_REQUESTS_A_RUN, BATTLECARDS_USED_UP, battlecardsDailyCap, createBattlecardsCap } from "@/lib/intake/dailyCap";
import type { ServeDeps } from "@/lib/intake/serve";
import { parseReportFile, exportReportJson } from "@/lib/report/file";
import type { BattlecardsApi } from "@/lib/run/api";
import { StepError } from "@/lib/run/runner";
import type { RunRecord } from "@/lib/run/types";
import { REPORT, SOURCES } from "./helpers/battleData";
import { fakeClock, fakeFetch, jsonResponse } from "./helpers/fakeNet";

// RR-39: the route that writes battlecards, its limit for the day, and the browser's side of it. The AI is a network that exists only here.

const CODE = "invented-access-code-for-tests-0000";
const lines = cardLines(REPORT, SOURCES).cards[0].lines;
const card = { runId: "run-1", idea: REPORT.idea, kind: "card", competitor: "Acme", lines };
const said = { win: [{ text: "Keep working when the connection drops.", evidence: "e3" }], objections: [] };

/** Claude, which alone writes battlecards (RR-40): it answers what `answer` holds, and every request is noted. */
function setUp(extra: Partial<ServeDeps> = {}, text: string = JSON.stringify(said), tokens: readonly [number, number] = [500, 60]) {
  const time = fakeClock();
  const net = fakeFetch(() => jsonResponse({}), time.clock.now);
  const calls: Parameters<ClaudeSender>[0][] = [];
  const claude: ClaudeSender = async (params) => {
    calls.push(params);
    return { ok: true, text, stopReason: "end_turn", tokensIn: tokens[0], tokensOut: tokens[1] };
  };
  const deps = { accessCode: CODE, groqKey: "invented-groq-key", tavilyKey: undefined, web: {} as ServeDeps["web"], clock: time.clock, fetcher: net.fetcher, aiProvider: "anthropic", claude, ...extra } satisfies ServeDeps;
  const ask = async (body: unknown, code: string | null = CODE) => {
    const response = await handleBattlecards(new Request("http://site.example/api/run/battlecards", { method: "POST", headers: { "Content-Type": "application/json", ...(code ? accessHeaders(code) : {}) }, body: JSON.stringify(body) }), deps);
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  };
  /** `net`: requests to anyone but Claude. */
  return { ask, calls, net: net.calls };
}

describe("the battlecards route", () => {
  it("gives the suggestions for one competitor, checked, with the tokens it used", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const w = setUp();
    const out = await w.ask(card);
    expect(out.status).toBe(200);
    expect(out.body).toMatchObject({ ok: true, result: { win: [{ text: "Keep working when the connection drops.", lineId: "complaint:bugs" }], objections: [], dropped: 0 }, tokens: 560 });
    expect(w.calls).toHaveLength(1);
  });

  it("asks no one when its step does not run on Claude or Claude has no key: Groq writes no battlecards", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    for (const off of [{ aiProvider: "groq" }, { aiProvider: undefined }, { claude: undefined }] as const) {
      const w = setUp(off);
      expect(await w.ask(card), JSON.stringify(off)).toMatchObject({ status: 503, body: { kind: "not_set_up", message: AI_NOT_SET_UP } });
      expect([w.calls.length, w.net.length]).toEqual([0, 0]);
    }
  });

  it("asks nothing without the access code", async () => {
    const w = setUp();
    expect(await w.ask(card, null)).toMatchObject({ status: 401, body: { kind: "access", message: BATTLECARDS_NEED_CODE } });
    expect((await w.ask(card, "wrong")).status).toBe(401);
    expect(w.calls).toHaveLength(0);
  });

  it("asks nothing about a card with too little to rest a suggestion on", async () => {
    const w = setUp();
    expect(await w.ask({ ...card, lines: lines.slice(0, 1) })).toMatchObject({ status: 200, body: { result: { win: [], objections: [] }, tokens: 0 } });
    expect(w.calls).toHaveLength(0);
  });

  it("refuses a request that is not the described one", async () => {
    const w = setUp();
    expect((await w.ask({ ...card, lines: [{ ...lines[0], quote: "" }] })).status).toBe(400);
    expect((await w.ask({ runId: "run-1", idea: "x", kind: "openings", totals: [], companies: [] })).status).toBe(400);
    expect(w.calls).toHaveLength(0);
  });

  it("keeps the other cards when one answer cannot be used", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const w = setUp({}, "not json", [5, 1]);
    expect(await w.ask(card)).toMatchObject({ status: 200, body: { result: { win: [], objections: [] } } });
  });

  it("stops when the day's number is reached", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const w = setUp({ battlecardsCap: createBattlecardsCap(), battlecardsDailyCap: 1 });
    expect((await w.ask(card)).status).toBe(200);
    expect((await w.ask({ ...card, competitor: "Borel" })).status).toBe(200);
    expect(await w.ask({ ...card, runId: "run-2" })).toMatchObject({ status: 429, body: { kind: "daily_cap", message: BATTLECARDS_USED_UP } });
    expect(w.calls).toHaveLength(2);
  });

  it("says how long it may run, in the same number as the file Next.js reads", () => {
    expect(readFileSync("src/app/api/run/battlecards/route.ts", "utf8")).toContain(`export const maxDuration = ${BATTLECARDS_ROUTE_SECONDS};`);
  });
});

describe("the day's number of battlecard runs", () => {
  it("counts a run once, however many questions it asks, and a run that asks too many again", () => {
    const cap = createBattlecardsCap();
    for (let i = 0; i < BATTLECARDS_REQUESTS_A_RUN; i++) expect(cap.take("a", 1), `request ${i + 1}`).toBe(true);
    expect(cap.take("a", 1)).toBe(false);
  });

  it("starts again the next day", () => {
    let now = Date.parse("2026-12-11T23:59:00Z");
    const cap = createBattlecardsCap(() => now);
    expect(cap.take("a", 1)).toBe(true);
    expect(cap.take("b", 1)).toBe(false);
    now += 120_000;
    expect(cap.take("b", 1)).toBe(true);
  });

  it("is 4 unless the setting says another whole number, and 0 stops battlecards", () => {
    expect(battlecardsDailyCap({})).toBe(4);
    expect(battlecardsDailyCap({ BATTLECARDS_DAILY_CAP: "2" })).toBe(2);
    expect(battlecardsDailyCap({ BATTLECARDS_DAILY_CAP: "many" })).toBe(4);
    expect(createBattlecardsCap().take("a", 0)).toBe(false);
  });
});

/** A run as the browser holds it: the report, and the saved texts under the names the steps give them. */
const run = (extra: Partial<RunRecord> = {}) =>
  ({
    id: "run-1",
    mode: "full",
    report: REPORT,
    evidence: {
      pages: { "acme.example.com": { pages: [...SOURCES].filter(([url]) => url.includes(".example.com/") && !url.includes("apps.")).map(([url, [text]]) => ({ url, text })) } },
      reviews: { "acme.example.com": { texts: [...SOURCES].filter(([url]) => url.includes("apps.")).map(([url, [text]]) => ({ url, text })) } },
    },
    ...extra,
  }) as unknown as RunRecord;

describe("battlecards in the browser", () => {
  it("are offered for a full report made here, and not for a free brief or a report from a file", () => {
    expect(savedSources(run()).size).toBe(SOURCES.size);
    expect(canMakeBattlecards(run())).toBe(true);
    expect(canMakeBattlecards(run({ mode: "brief" }))).toBe(false);
    expect(canMakeBattlecards(run({ openedFromFile: true }))).toBe(false);
    expect(canMakeBattlecards(run({ evidence: undefined }))).toBe(false);
  });

  it("sit out a short wait the server asks for, and give up on a long one", async () => {
    const waits: number[] = [];
    let busy = 1;
    const api: BattlecardsApi = {
      battlecard: async () => {
        if (busy-- > 0) throw new StepError("busy", { refused: true, tokens: 0, retryAfterMs: 20_000 });
        return { ok: true, result: { win: [], objections: [], dropped: 0 }, tokens: 1 };
      },
      openings: async () => ({ ok: true, result: { found: [], dropped: 0 }, tokens: 1 }),
    };
    const ready = run() as Parameters<typeof writeBattlecards>[0];
    const set = await writeBattlecards(ready, api, { id: "x", now: () => 0, sleep: async (ms) => void waits.push(ms) });
    expect(waits).toEqual([20_000]);
    expect(set.cards.map((c) => c.competitor)).toEqual(["Acme", "Borel"]);

    const long: BattlecardsApi = { ...api, battlecard: async () => Promise.reject(new StepError("busy", { refused: true, tokens: 0, retryAfterMs: LONGEST_WAIT_MS + 1 })) };
    await expect(writeBattlecards(ready, long, { id: "x", now: () => 0, sleep: async () => undefined })).rejects.toThrow("busy");
  });

  it("are saved in the report's file and read back", async () => {
    const set = await writeBattlecards(
      run() as Parameters<typeof writeBattlecards>[0],
      { battlecard: async () => ({ ok: true, result: { win: [{ text: "Work offline.", lineId: "c001" }], objections: [], dropped: 0 }, tokens: 1 }), openings: async () => ({ ok: true, result: { found: [], dropped: 0 }, tokens: 1 }) },
      { id: "x", now: () => 0 },
    );
    const read = parseReportFile(exportReportJson({ ...REPORT, battlecards: set }, new Date(0)));
    expect(read.ok, JSON.stringify(read)).toBe(true);
    expect(read.ok && read.report.battlecards).toEqual(set);
  });
});
