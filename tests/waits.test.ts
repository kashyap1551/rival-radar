import { describe, expect, it } from "vitest";
import { RUN } from "@/app/wording";
import { createApi } from "@/lib/run/api";
import { createExecutors } from "@/lib/run/executors";
import { createRunner, LONGEST_WAIT_MS, newRun, StepError } from "@/lib/run/runner";
import { createMemoryStore } from "@/lib/run/store";
import { emptyStep, waitLeftMs } from "@/lib/run/steps";

// RR-12, part C: a step that the free allowance stopped keeps the time when it may be tried again, when the server named the wait (Groq's), so that the page can grey the button until then and
// say when. No wait named: nothing is kept and the button works at once, as before. No network, no AI: the answers of the server are invented.

const IDEA = "A tool that turns sales calls into notes for small teams.";
const start = () => newRun({ id: "waits-run", idea: IDEA, countries: ["US"], mode: "full", now: 1 });

/** A runner whose first step throws what `error` says, on a clock that moves 1 second at each reading. */
function stopped(error: StepError) {
  let time = 10_000_000;
  const store = createMemoryStore();
  const runner = createRunner({
    store,
    executors: {
      propose: async () => {
        throw error;
      },
    },
    now: () => (time += 1000),
  });
  return { runner, store };
}

describe("the time a stopped step may be tried again", () => {
  it("is kept from the wait the server named: when the step stopped, plus the wait, and it is saved with the step", async () => {
    const { runner, store } = stopped(new StepError("Groq's limit is used up for now.", { refused: true, tokens: 50, retryAfterMs: 1_800_000 }));
    const ended = await runner.advance(start());
    const step = ended.steps.propose;
    expect(step.status).toBe("refused");
    expect(step.retryAt).toBe(step.finishedAt! + 1_800_000);
    expect((await store.get(ended.id))?.steps.propose.retryAt).toBe(step.retryAt);
  });

  it("is left out when no wait was named, so the button works at once, and for a step that failed", async () => {
    const noWait = await stopped(new StepError("The day's number is reached.", { refused: true, tokens: 0 })).runner.advance(start());
    expect(noWait.steps.propose.status).toBe("refused");
    expect("retryAt" in noWait.steps.propose).toBe(false);
    // A wait of 0 or a wait that is not a number names nothing.
    for (const retryAfterMs of [0, -5, Number.NaN]) {
      const ended = await stopped(new StepError("Stopped.", { refused: true, tokens: 0, retryAfterMs })).runner.advance(start());
      expect("retryAt" in ended.steps.propose, String(retryAfterMs)).toBe(false);
    }
    // A step that failed (not stopped for now) keeps no time, even when the answer named a wait.
    const failed = await stopped(new StepError("Something broke.", { refused: false, tokens: 0, retryAfterMs: 60_000 })).runner.advance(start());
    expect(failed.steps.propose.status).toBe("failed");
    expect("retryAt" in failed.steps.propose).toBe(false);
  });

  it("is never more than a day away", async () => {
    const ended = await stopped(new StepError("Groq's limit is used up for now.", { refused: true, tokens: 0, retryAfterMs: 90 * 24 * 60 * 60 * 1000 })).runner.advance(start());
    expect(ended.steps.propose.retryAt).toBe(ended.steps.propose.finishedAt! + LONGEST_WAIT_MS);
  });

  it("is dropped when the step is tried again, and kept again if it is stopped again", async () => {
    let attempts = 0;
    let time = 5_000_000;
    const runner = createRunner({
      store: createMemoryStore(),
      executors: {
        propose: async () => {
          if (++attempts === 1) throw new StepError("Groq's limit is used up for now.", { refused: true, tokens: 0, retryAfterMs: 600_000 });
          throw new StepError("Used up again.", { refused: true, tokens: 0, retryAfterMs: 3_600_000 });
        },
      },
      now: () => (time += 1000),
    });
    const first = await runner.advance(start());
    expect(first.steps.propose.retryAt).toBe(first.steps.propose.finishedAt! + 600_000);
    const second = await runner.retry(first, "propose");
    expect(second.steps.propose.message).toBe("Used up again.");
    expect(second.steps.propose.retryAt).toBe(second.steps.propose.finishedAt! + 3_600_000);
  });

  it("comes from Groq's wait through the real routes' answer, the api and the steps: a step stopped for 2 hours may be tried again in 2 hours, and nothing is slept out", async () => {
    const slept: number[] = [];
    let time = 20_000_000;
    const fetcher: typeof fetch = async () => new Response(JSON.stringify({ ok: false, kind: "capacity", message: "Groq's limit is used up for now (it asks to wait about 2 hours).", tokens: 120, retryAfterMs: 7_200_000 }), { status: 429, headers: { "content-type": "application/json" } });
    const runner = createRunner({ store: createMemoryStore(), executors: createExecutors(createApi({ code: () => "the-code", fetcher }), { sleep: async (ms) => void slept.push(ms), now: () => time }), now: () => (time += 1000) });
    const ended = await runner.advance(start());
    expect(ended.steps.propose).toMatchObject({ status: "refused", tokens: 120 });
    expect(ended.steps.propose.retryAt).toBe(ended.steps.propose.finishedAt! + 7_200_000);
    expect(slept).toEqual([]);
  });

  it("is not kept for a lock, a limit or the day's number, whose answers name no wait of Groq's", async () => {
    for (const kind of ["locked", "too_many", "daily_cap"]) {
      const fetcher: typeof fetch = async () => new Response(JSON.stringify({ ok: false, kind, message: "Wait.", tokens: 0 }), { status: 429, headers: { "content-type": "application/json", "retry-after": "900" } });
      const runner = createRunner({ store: createMemoryStore(), executors: createExecutors(createApi({ code: () => "the-code", fetcher }), { sleep: async () => undefined }) });
      const ended = await runner.advance(start());
      expect(ended.steps.propose.status, kind).toBe("refused");
      expect("retryAt" in ended.steps.propose, kind).toBe(false);
    }
  });
});

describe("the words of the greyed button", () => {
  it("name the wait in seconds, minutes or hours, rounded up so that it never says too soon", () => {
    expect(RUN.retryIn(500)).toBe("Try again in 1 second");
    expect(RUN.retryIn(1_000)).toBe("Try again in 1 second");
    expect(RUN.retryIn(45_200)).toBe("Try again in 46 seconds");
    expect(RUN.retryIn(59_000)).toBe("Try again in 59 seconds");
    expect(RUN.retryIn(60_000)).toBe("Try again in 1 minute");
    expect(RUN.retryIn(60_500)).toBe("Try again in 2 minutes");
    expect(RUN.retryIn(150_000)).toBe("Try again in 3 minutes");
    expect(RUN.retryIn(28 * 60_000)).toBe("Try again in 28 minutes");
    expect(RUN.retryIn(90 * 60_000)).toBe("Try again in 90 minutes");
    expect(RUN.retryIn(90 * 60_000 + 1_000)).toBe("Try again in 2 hours");
    expect(RUN.retryIn(3 * 3_600_000)).toBe("Try again in 3 hours");
    expect(RUN.retryIn(LONGEST_WAIT_MS)).toBe("Try again in 24 hours");
    // Plain English, sentence case, no emoji, and no stack.
    for (const ms of [500, 45_200, 150_000, 3 * 3_600_000]) expect(RUN.retryIn(ms)).toMatch(/^Try again in \d+ (second|minute|hour)s?$/);
  });
});

describe("how much of the wait is left", () => {
  const refused = (retryAt?: number) => ({ ...emptyStep(), status: "refused" as const, ...(retryAt === undefined ? {} : { retryAt }) });

  it("counts down to 0 for a step that was stopped for now with a wait, and never goes below 0", () => {
    expect(waitLeftMs(refused(10_000), 4_000)).toBe(6_000);
    expect(waitLeftMs(refused(10_000), 10_000)).toBe(0);
    expect(waitLeftMs(refused(10_000), 99_000)).toBe(0);
  });

  it("is 0 when no wait was named, and for a step that is not stopped for now", () => {
    expect(waitLeftMs(refused(), 4_000)).toBe(0);
    for (const status of ["failed", "running", "done", "waiting"] as const) expect(waitLeftMs({ ...emptyStep(), status, retryAt: 10_000 }, 4_000), status).toBe(0);
  });
});
