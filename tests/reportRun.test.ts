import { describe, expect, it } from "vitest";
import type { Api } from "@/lib/run/api";
import { createExecutors, lessonsSummary, MAX_WAIT_MS, SUMMARY } from "@/lib/run/executors";
import { createRunner, StepError } from "@/lib/run/runner";
import { createMemoryStore } from "@/lib/run/store";
import { tokensOf, type RunRecord } from "@/lib/run/types";
import { LESSONS, readRun } from "./helpers/reportRun";

// RR-05, parts C and D: the three last steps of a report ("Check the evidence", "Write the lessons", "Put the report together"), run by the runner on an invented server.

const unused = async (): Promise<never> => {
  throw new Error("unused");
};

function apiWith(lessons: Api["lessons"]): Api {
  return { propose: unused, check: unused, pages: unused, facts: unused, history: unused, historyPair: unused, reviews: unused, tags: unused, offer: unused, selling: unused, confirm: unused, lessons };
}

function runnerFor(api: Api) {
  const store = createMemoryStore();
  const saved: RunRecord[] = [];
  let time = 1_000_000;
  const sleeps: number[] = [];
  const runner = createRunner({ store, executors: createExecutors(api, { sleep: async (ms) => void sleeps.push(ms), now: () => time }), now: () => (time += 1000), onChange: (run) => void saved.push(run) });
  return { runner, store, saved, sleeps };
}

const answer = { ok: true as const, mode: "full" as const, result: LESSONS, tokens: 4_200, usage: { "qwen/qwen3.8-27b": { calls: 2, promptTokens: 3_000, completionTokens: 1_200 } } };

describe("the last three steps", () => {
  it("check the evidence, write the lessons on the server, and put the report together", async () => {
    const asked: Parameters<Api["lessons"]>[0][] = [];
    const { runner } = runnerFor(apiWith(async (body) => (asked.push(body), answer)));
    const ended = await runner.advance(readRun());
    expect(ended.steps.verify).toMatchObject({ status: "done", message: "Checked 6 claims against the saved pages and copies, and counted 5 numbers." });
    expect(ended.steps.lessons).toMatchObject({ status: "done", tokens: 4_200, message: "2 lessons kept. 1 lesson dropped by the checks. Fewer than 5 passed the checks, so only those are shown." });
    expect(ended.steps.lessons.usage).toEqual(answer.usage);
    expect(ended.steps.assemble).toMatchObject({ status: "done", message: "The report is put together." });
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ idea: "An invoicing app for small shops that sell on credit.", countryNames: "United States", names: ["Acme", "Bolt"], usedTokens: tokensOf(readRun()) });
    expect(asked[0].items.map((i) => i.id)).toEqual(["c001", "c002", "c003", "c004", "c005", "c006", "n001", "n002", "n003", "n004", "n005"]);
    expect(ended.evidence?.lessons).toEqual(LESSONS);
    expect(ended.report?.lessons).toEqual(LESSONS.lessons);
    expect(ended.report?.sources.tokens["qwen/qwen3.8-27b"]).toEqual({ calls: 4, promptTokens: 5_000, completionTokens: 1_700 });
  });

  it("goes on from the lessons that were kept, and does not ask again after a reload", async () => {
    let asks = 0;
    const { runner } = runnerFor(apiWith(async () => (asks++, answer)));
    const first = await runner.advance(readRun());
    // The report was saved with its lessons; opening it again changes nothing and asks nothing.
    const again = await runner.advance({ ...first, steps: { ...first.steps, lessons: { ...first.steps.lessons, status: "waiting" } } });
    expect(asks).toBe(1);
    expect(again.steps.lessons.status).toBe("done");
    expect(again.report).toBeDefined();
  });

  it("stops at the lessons with the server's sentence when the model is gone, offers to try again, and goes on when it works", async () => {
    let fail = true;
    const gone = "The model qwen/qwen3.8-27b is no longer available on Groq. Nothing was switched to another model. Change its name in src/lib/ai/models.ts.";
    const { runner } = runnerFor(
      apiWith(async () => {
        if (fail) throw new StepError(gone, { refused: false, tokens: 0 });
        return answer;
      }),
    );
    const stopped = await runner.advance(readRun());
    expect(stopped.steps.lessons).toMatchObject({ status: "failed", message: gone });
    expect(stopped.steps.assemble.status).toBe("waiting");
    expect(stopped.report).toBeUndefined();
    fail = false;
    const retried = await runner.retry(stopped, "lessons");
    expect(retried.steps.lessons.status).toBe("done");
    expect(retried.report?.lessons).toHaveLength(2);
  });

  it("waits out a short wait from the free allowance and asks again", async () => {
    let asks = 0;
    const { runner, sleeps } = runnerFor(
      apiWith(async () => {
        if (asks++ === 0) throw new StepError("busy", { refused: true, tokens: 0, retryAfterMs: 30_000 });
        return answer;
      }),
    );
    const ended = await runner.advance(readRun());
    expect(ended.steps.lessons.status).toBe("done");
    expect(sleeps).toEqual([31_000]);
    expect(30_000).toBeLessThanOrEqual(MAX_WAIT_MS);
  });

  it("writes the report without lessons, and says why, when there is not enough evidence to ask", async () => {
    const empty = { ...readRun(), evidence: { pages: {}, facts: {}, history: {}, reviews: {}, voice: {} } };
    const { runner } = runnerFor(apiWith(unused));
    const ended = await runner.advance(empty);
    expect(ended.steps.lessons).toMatchObject({ status: "done", message: SUMMARY.noEvidence });
    expect(ended.report?.lessons).toEqual([]);
    expect(ended.report?.claims).toEqual([]);
  });

  it("runs for a free brief too, and keeps the mode in the report", async () => {
    const { runner } = runnerFor(apiWith(async () => ({ ...answer, mode: "brief" as const })));
    const brief = readRun("brief");
    const ended = await runner.advance({ ...brief, steps: { ...brief.steps, reviews: { ...brief.steps.reviews, status: "skipped" }, tags: { ...brief.steps.tags, status: "skipped" } } });
    expect(ended.report?.mode).toBe("brief");
  });

  it("refuses an answer from a server that is no longer in the same mode, rather than mixing them", async () => {
    const { runner } = runnerFor(apiWith(async () => ({ ...answer, mode: "brief" as const })));
    const ended = await runner.advance(readRun("full"));
    expect(ended.steps.lessons.status).toBe("failed");
    expect(ended.steps.lessons.message).toContain("access code");
  });

  it("says in a line what the lessons step did", () => {
    expect(lessonsSummary({ ...LESSONS, lessons: Array.from({ length: 7 }, (_, i) => ({ ...LESSONS.lessons[0], id: `l${i}` })), rejected: [] })).toBe("7 lessons kept.");
    expect(lessonsSummary({ ...LESSONS, lessons: [], rejected: [], rewriteNote: "A second ask was not made." })).toBe("0 lessons kept. Fewer than 5 passed the checks, so only those are shown. A second ask was not made.");
  });
});
