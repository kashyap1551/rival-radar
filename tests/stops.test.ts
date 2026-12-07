import { describe, expect, it } from "vitest";
import type { VoiceText } from "@/lib/voice/types";
import { createApi } from "@/lib/run/api";
import { createExecutors } from "@/lib/run/executors";
import { createRunner, newRun } from "@/lib/run/runner";
import { createMemoryStore } from "@/lib/run/store";
import { emptyStep } from "@/lib/run/steps";
import { STEP_IDS, type RunRecord, type StepId } from "@/lib/run/types";
import { finalPlan } from "./helpers/historyPlan";
import { LESSONS, readRunWithOfferAndSelling } from "./helpers/reportRun";

// RR-11, part C3: when the free allowance (or any limit) stops a report, the step that stopped says so, what was done is kept, and trying again goes on from there. A 429 at each step, on a
// stubbed server: no network, no AI. The real api, the real steps and the real runner run; only the answers of the server are invented.

const SAID = "Groq's limit for openai/gpt-oss-120b is used up for now (it asks to wait about 2 hours). Stopped at \"the step\". Try again later.";
const acme = "acme.example.com";

const textOf = (n: number): VoiceText => ({ id: `t${n}`, url: `https://apps.apple.com/us/app/id1?see-all=reviews#review-t${n}`, text: `The price is high, review ${n}.`, body: `The price is high, review ${n}.`, rating: 2, date: "2026-11-20T10:00:00-07:00", source: "appstore", country: "US", signature: "sig" } as VoiceText);

/** The invented world: every step done, the reviews of Acme with 3 texts to tag. */
function world(): RunRecord {
  const base = readRunWithOfferAndSelling();
  return { ...base, evidence: { ...base.evidence!, reviews: { ...base.evidence!.reviews, [acme]: { ...base.evidence!.reviews![acme], texts: [1, 2, 3].map(textOf) } }, voice: undefined } };
}

type Case = { id: StepId; path: string; clears: (keyof NonNullable<RunRecord["evidence"]>)[]; ok: (run: RunRecord, domain: string) => object; perCompetitor: boolean };

const CASES: Case[] = [
  { id: "propose", path: "propose", clears: [], ok: (run) => ({ mode: "full", proposals: run.proposals, sources: [], notes: [], tokens: 100 }), perCompetitor: false },
  { id: "pages", path: "pages", clears: ["pages"], ok: (run, d) => ({ mode: "full", domain: d, pages: run.evidence!.pages[d].pages, notes: [], sources: [] }), perCompetitor: true },
  { id: "history", path: "history", clears: ["history", "historyWork"], ok: (run, d) => ({ mode: "full", plan: finalPlan(run.evidence!.history![d]), sources: [], tokens: 10 }), perCompetitor: true },
  { id: "facts", path: "facts", clears: ["facts"], ok: (run, d) => ({ mode: "full", outcome: run.evidence!.facts[d], tokens: 10 }), perCompetitor: true },
  { id: "reviews", path: "reviews", clears: ["reviews", "voice"], ok: (run, d) => ({ mode: "full", voice: run.evidence!.reviews![d], sources: [], tokens: 0 }), perCompetitor: true },
  { id: "tags", path: "tags", clears: ["voice"], ok: () => ({ mode: "full", tags: [], failed: null, tokens: 10 }), perCompetitor: false },
  { id: "offer", path: "offer", clears: ["offer"], ok: (run, d) => ({ mode: "full", outcome: run.evidence!.offer![d], tokens: 10 }), perCompetitor: true },
  { id: "selling", path: "selling", clears: ["selling"], ok: (run, d) => ({ mode: "full", outcome: run.evidence!.selling![d], sources: [], tokens: 5 }), perCompetitor: true },
  { id: "lessons", path: "lessons", clears: ["lessons"], ok: () => ({ mode: "full", result: LESSONS, tokens: 100 }), perCompetitor: false },
];

/** The world with `id` and every step after it still to do, and the evidence of `id` not yet found. */
function rewound(run: RunRecord, c: Case): RunRecord {
  if (c.id === "propose") return newRun({ id: "stops-run", idea: run.idea, countries: run.countries, mode: "full", now: 1 });
  const from = STEP_IDS.indexOf(c.id);
  const steps = { ...run.steps };
  for (const id of STEP_IDS.slice(from)) steps[id] = emptyStep();
  const evidence = { ...run.evidence! };
  // The pages and the facts always exist in a real report (empty at the start); the other evidence is left out until its step has run.
  for (const key of c.clears) if (key === "pages" || key === "facts") evidence[key] = {};
  else delete evidence[key];
  return { ...run, steps, evidence, report: undefined };
}

type Stop = { kind: "capacity" | "too_many" | "locked" | "daily_cap" | "cap" | "host" };

/** A server that answers `path` as the case says, except that its request number `stopAt` (from 1) and every one after it meets the stop, until `recovered`. Other paths always work. */
function server(c: Case, run: RunRecord, stop: Stop, stopAt: number) {
  const seen: { path: string; domain?: string }[] = [];
  let recovered = false;
  const fetcher: typeof fetch = async (input, init) => {
    const path = String(input).replace("/api/run/", "");
    const body = JSON.parse(String(init?.body)) as { domain?: string };
    seen.push({ path, domain: body.domain });
    const n = seen.filter((s) => s.path === path).length;
    const answers = (object: object) => new Response(JSON.stringify({ ok: true, ...object }), { status: 200, headers: { "content-type": "application/json" } });
    if (path === c.path && !recovered && n >= stopAt) {
      if (stop.kind === "host") return new Response("<html><body>Too Many Requests</body></html>", { status: 429 });
      return new Response(JSON.stringify({ ok: false, kind: stop.kind, message: SAID, tokens: 120, ...(stop.kind === "capacity" ? { retryAfterMs: 7_200_000 } : {}) }), { status: 429, headers: { "content-type": "application/json" } });
    }
    return answers(c.ok(run, body.domain ?? acme));
  };
  return { fetcher, seen, recover: () => (recovered = true) };
}

function runnerFor(fetcher: typeof fetch) {
  const store = createMemoryStore();
  const slept: number[] = [];
  let time = 1_000_000;
  const runner = createRunner({ store, executors: createExecutors(createApi({ code: () => "the-code", fetcher }), { sleep: async (ms) => void slept.push(ms), now: () => time }), now: () => (time += 1000) });
  return { runner, store, slept };
}

describe.each(CASES)("a 429 at the step $id", (c) => {
  const done = (run: RunRecord, ids: readonly StepId[]) => ids.filter((id) => run.steps[id].status === "done");

  it("stops the step for now with the server's sentence, keeps what was done, leaves the later steps waiting, and goes on when tried again", async () => {
    const world_ = world();
    const start = rewound(world_, c);
    // A step that handles one competitor at a time is stopped at its second request: the first competitor's work must stay.
    const stopAt = c.perCompetitor ? 2 : 1;
    const srv = server(c, world_, { kind: "capacity" }, stopAt);
    const { runner, store, slept } = runnerFor(srv.fetcher);
    // The steps that wait for the user are done in this world.
    const ended = await runner.advance(start.steps.confirm.status === "done" || c.id === "propose" ? start : { ...start });
    const index = STEP_IDS.indexOf(c.id);

    if (c.id === "propose") {
      expect(ended.steps.propose).toMatchObject({ status: "refused", message: SAID, tokens: 120 });
    } else {
      expect(ended.steps[c.id]).toMatchObject({ status: "refused", message: SAID });
      // Everything before the step is as it was.
      expect(done(ended, STEP_IDS.slice(0, index)), "the steps before").toEqual(STEP_IDS.slice(0, index));
      // The step's own work so far is kept, and what its second request would have added is not there.
      if (c.perCompetitor && c.id !== "history") {
        const key = c.clears[0];
        expect(Object.keys((ended.evidence as Record<string, object>)[key] ?? {}), "the first competitor is kept").toEqual([acme]);
      }
    }
    // The steps after the stopped one wait, and nothing waited for the allowance: a wait that long is not slept out.
    for (const id of STEP_IDS.slice(index + 1)) expect(["waiting", "not_built", "skipped"], id).toContain(ended.steps[id].status);
    expect(ended.report).toBeUndefined();
    expect(slept).toEqual([]);
    // The report is saved as it stopped.
    expect((await store.get(ended.id))?.steps[c.id].status).toBe("refused");
    // No stack trace and no blank: the message is the server's sentence only.
    expect(ended.steps[c.id].message).not.toMatch(/\bat \S+:\d+|Error:|undefined/);

    // Later the allowance is back: the same step is tried again and carries on from where it stopped.
    const before = srv.seen.filter((s) => s.path === c.path).length;
    srv.recover();
    const again = await runner.retry(ended, c.id);
    expect(again.steps[c.id].status).toBe("done");
    const asked = srv.seen.filter((s) => s.path === c.path).slice(before);
    if (c.perCompetitor && c.id !== "pages") expect(asked.map((s) => s.domain), "only the competitor that was not done").not.toContain(acme);
  });

  it("shows a 429 from the host itself, with no sentence of ours, as a step stopped for now", async () => {
    const world_ = world();
    const srv = server(c, world_, { kind: "host" }, 1);
    const { runner } = runnerFor(srv.fetcher);
    const ended = await runner.advance(rewound(world_, c));
    expect(ended.steps[c.id]).toMatchObject({ status: "refused", message: "The server answered 429." });
  });
});

describe("every kind of stop that is a wait", () => {
  it.each(["capacity", "too_many", "locked", "daily_cap", "cap"] as const)("the answer %s stops the step for now", async (kind) => {
    const c = CASES.find((x) => x.id === "facts")!;
    const world_ = world();
    const srv = server(c, world_, { kind }, 1);
    const { runner } = runnerFor(srv.fetcher);
    const ended = await runner.advance(rewound(world_, c));
    expect(ended.steps.facts).toMatchObject({ status: "refused", message: SAID });
    expect(ended.steps.facts.tokens).toBe(120);
  });

  it("does not turn a wrong access code into a wait", async () => {
    const c = CASES.find((x) => x.id === "facts")!;
    const world_ = world();
    const fetcher: typeof fetch = async () => new Response(JSON.stringify({ ok: false, kind: "access", message: "That access code is not right.", tokens: 0 }), { status: 401 });
    const { runner } = runnerFor(fetcher);
    const ended = await runner.advance(rewound(world_, c));
    expect(ended.steps.facts.status).toBe("failed");
  });
});
