import { describe, expect, it } from "vitest";
import type { Confirmed, Proposal } from "@/lib/intake/types";
import { ACCESS_HEADER } from "@/lib/access/header";
import { ACCESS_HELP, COULD_NOT_REACH, createApi, type Api } from "@/lib/run/api";
import { CODE_MISSING, createExecutors } from "@/lib/run/executors";
import { createRunner, newRun, StepError, type Executors, type StepTools } from "@/lib/run/runner";
import { createMemoryStore } from "@/lib/run/store";
import { NOT_BUILT, NOT_IN_BRIEF, secondsLeft, STEPS, timeLeftText } from "@/lib/run/steps";
import { STEP_IDS, tokensOf, type RunRecord, type StepId } from "@/lib/run/types";

// RR-01, part E: the runner with fake steps, a fake clock and a memory store. No browser, no network.

const proposal = (n: number, over: Partial<Proposal> = {}): Proposal => ({
  company: `Company ${n}`,
  product: `Product ${n}`,
  domain: `p${n}.example.com`,
  productPage: `https://p${n}.example.com/product`,
  reason: "Competes.",
  origin: "ai",
  check: { ok: true, sources: [{ url: `https://p${n}.example.com/`, what: "home page" }] },
  ticked: true,
  ...over,
});

const unused = async (): Promise<never> => {
  throw new Error("unused");
};
/** An api whose calls fail unless a test gives them an answer. */
const apiWith = (over: Partial<Api>): Api => ({ propose: unused, check: unused, pages: unused, facts: unused, history: unused, historyPair: unused, reviews: unused, tags: unused, offer: unused, selling: unused, confirm: unused, lessons: unused, verdict: unused, ...over });
/** For a step that does not save anything while it runs. */
const noTools: StepTools = { current: () => { throw new Error("unused"); }, commit: async () => undefined };

function setUp(over: Partial<Parameters<typeof newRun>[0]> = {}, build?: (calls: StepId[]) => Executors) {
  let time = 1_000_000;
  const store = createMemoryStore();
  const calls: StepId[] = [];
  const seen: RunRecord[] = [];
  const executors: Executors = build?.(calls) ?? {
    async propose() {
      calls.push("propose");
      return { patch: { proposals: [1, 2, 3, 4, 5].map((n) => proposal(n)) }, sources: [{ url: "https://p1.example.com/", what: "home page" }], tokens: 1200, message: "" };
    },
    async confirm() {
      calls.push("confirm");
      return { pause: true };
    },
  };
  const make = () => createRunner({ store, executors, now: () => (time += 1000), onChange: (run) => void seen.push(run) });
  const run = newRun({ id: "run-1", idea: "  An idea of more than twenty characters.  ", countries: ["US"], mode: "full", now: 1_000_000, ...over });
  return { store, calls, seen, runner: make(), make, run, tick: (ms: number) => (time += ms) };
}

const statuses = (run: RunRecord) => Object.fromEntries(STEP_IDS.map((id) => [id, run.steps[id].status]));

describe("a new report", () => {
  it("starts with every step waiting, and keeps the idea tidy", () => {
    const { run } = setUp();
    expect(run.idea).toBe("An idea of more than twenty characters.");
    expect(STEP_IDS.map((id) => run.steps[id].status)).toEqual(Array(12).fill("waiting"));
    expect(STEPS.map((s) => s.id)).toEqual([...STEP_IDS]);
    expect(run.confirmed).toBeNull();
  });
});

describe("the runner", () => {
  it("runs the steps in order, saves after each one and stops where the user must answer", async () => {
    const { runner, run, store, calls, seen } = setUp();
    const end = await runner.advance(run);

    expect(calls).toEqual(["propose", "confirm"]);
    expect(statuses(end)).toMatchObject({ propose: "done", confirm: "needs_you", pages: "waiting", assemble: "waiting" });
    expect(end.proposals).toHaveLength(5);
    expect(end.steps.propose).toMatchObject({ tokens: 1200, sources: [{ url: "https://p1.example.com/", what: "home page" }] });
    expect(await store.get("run-1")).toEqual(end);
    // Every change was saved and reported: waiting → running → done, then confirm running → waits.
    expect(seen.map((r) => r.steps.propose.status)).toEqual(["running", "done", "done", "done"]);
    expect(seen.map((r) => r.steps.confirm.status)).toEqual(["waiting", "waiting", "running", "needs_you"]);
  });

  it("after the user confirms, the other steps say 'not built yet' and pass nothing on", async () => {
    const { runner, run, store, calls } = setUp();
    const waiting = await runner.advance(run);
    const confirmed: Confirmed[] = [1, 2, 3, 4, 5].map((n) => ({ company: `Company ${n}`, product: `Product ${n}`, domain: `p${n}.example.com`, productPage: `https://p${n}.example.com/product`, reason: "Competes." }));
    const end = await runner.complete(waiting, "confirm", { patch: { confirmed } });

    expect(end.confirmed).toEqual(confirmed);
    expect(statuses(end)).toEqual({ propose: "done", confirm: "done", pages: "not_built", history: "not_built", facts: "not_built", reviews: "not_built", tags: "not_built", offer: "not_built", selling: "not_built", verify: "not_built", lessons: "not_built", assemble: "not_built" });
    for (const id of STEP_IDS.slice(2)) expect(end.steps[id]).toMatchObject({ message: NOT_BUILT, tokens: 0, sources: [] });
    expect(NOT_BUILT).toBe("Not built yet.");
    expect(calls).toEqual(["propose", "confirm"]); // nothing else ran
    expect(await store.get("run-1")).toEqual(end);
  });

  it("does nothing when a step that is not waiting for the user is completed", async () => {
    const { runner, run } = setUp();
    expect(await runner.complete(run, "confirm", { patch: { confirmed: [] } })).toBe(run);
  });

  it("skips reviews and tags in the free brief", async () => {
    const { runner, run } = setUp({ mode: "brief" });
    const waiting = await runner.advance(run);
    const end = await runner.complete(waiting, "confirm", {});
    expect(end.steps.reviews).toMatchObject({ status: "skipped", message: NOT_IN_BRIEF });
    expect(end.steps.tags.status).toBe("skipped");
    expect(end.steps.pages.status).toBe("not_built");
  });

  it("resumes after a reload from the last finished step, without asking again", async () => {
    const { runner, run, store, calls, make } = setUp();
    await runner.advance(run);
    expect(calls).toEqual(["propose", "confirm"]);

    // A reload: a new runner, and the report read back from the store.
    const saved = (await store.get("run-1"))!;
    const reloaded = await make().advance(saved);
    expect(calls).toEqual(["propose", "confirm"]); // nothing is asked again: propose is done, and confirm already waits for the user
    expect(statuses(reloaded)).toMatchObject({ propose: "done", confirm: "needs_you" });
    expect(reloaded.proposals).toHaveLength(5);
    expect(tokensOf(reloaded)).toBe(1200);
  });

  it("starts again a step that a reload cut off, and counts its tokens once", async () => {
    const { runner, run, store, calls } = setUp();
    // What was saved when the tab closed in the middle of "propose".
    const cut: RunRecord = { ...run, steps: { ...run.steps, propose: { ...run.steps.propose, status: "running", startedAt: 5 } } };
    await store.put(cut);
    const end = await runner.advance((await store.get("run-1"))!);
    expect(calls).toEqual(["propose", "confirm"]);
    expect(end.steps.propose).toMatchObject({ status: "done", tokens: 1200 });
  });

  it("stops at a failed step, keeps the steps after it waiting, and tries again on request", async () => {
    let attempt = 0;
    const { runner, run, store } = setUp({}, (calls) => ({
      async propose() {
        calls.push("propose");
        if (++attempt === 1) throw new StepError("The AI step \"competitor proposals\" failed: Groq answered 500.", { refused: false, tokens: 300 });
        return { patch: { proposals: [proposal(1)] }, tokens: 700 };
      },
      async confirm() {
        return { pause: true };
      },
    }));
    const failed = await runner.advance(run);
    expect(failed.steps.propose).toMatchObject({ status: "failed", message: 'The AI step "competitor proposals" failed: Groq answered 500.', tokens: 300 });
    expect(statuses(failed).confirm).toBe("waiting");
    expect((await store.get("run-1"))!.steps.propose.status).toBe("failed");

    // A reload does not hide the failure, and does not retry by itself.
    const still = await runner.advance((await store.get("run-1"))!);
    expect(still.steps.propose.status).toBe("failed");
    expect(attempt).toBe(1);

    const again = await runner.retry(still, "propose");
    expect(attempt).toBe(2);
    expect(statuses(again)).toMatchObject({ propose: "done", confirm: "needs_you" });
    expect(again.steps.propose.tokens).toBe(1000); // what the failed try used, and the second
  });

  it("marks a step refused when a cap is reached, and offers to try again later", async () => {
    let open = false;
    const { runner, run } = setUp({}, () => ({
      async propose() {
        if (!open) throw new StepError("The token cap for this report would be passed: 149000 of 150000 tokens are used or set aside. Nothing more was sent.", { refused: true, tokens: 0 });
        return { patch: { proposals: [proposal(1)] }, tokens: 500 };
      },
      async confirm() {
        return { pause: true };
      },
    }));
    const refused = await runner.advance(run);
    expect(refused.steps.propose.status).toBe("refused");
    expect(refused.steps.propose.message).toContain("Nothing more was sent");
    expect(statuses(refused).confirm).toBe("waiting");

    open = true;
    const later = await runner.retry(refused, "propose");
    expect(statuses(later)).toMatchObject({ propose: "done", confirm: "needs_you" });
  });

  it("retries only a step that failed or was refused", async () => {
    const { runner, run } = setUp();
    expect(await runner.retry(run, "propose")).toBe(run);
  });

  it("never starts a step twice when it is asked to go on twice at once", async () => {
    const { runner, run, calls } = setUp();
    const [a, b] = await Promise.all([runner.advance(run), runner.advance(run)]);
    expect(calls.filter((c) => c === "propose")).toHaveLength(1);
    expect(a.steps.propose.status === "done" || b.steps.propose.status === "done").toBe(true);
  });

  it("saves the user's own changes, so that a reload keeps them", async () => {
    const { runner, run, store, seen } = setUp();
    const waiting = await runner.advance(run);
    const edited = { ...waiting, proposals: waiting.proposals.map((p, i) => ({ ...p, ticked: i < 2 })) };
    const heard = seen.length;
    await runner.edit(edited);
    const back = (await store.get("run-1"))!;
    expect(back.proposals.map((p) => p.ticked)).toEqual([true, true, false, false, false]);
    expect(back).toEqual(edited);
    expect(seen).toHaveLength(heard); // saved without being reported again: the caller already shows it
    // And the step still waits for them.
    expect(back.steps.confirm.status).toBe("needs_you");
  });

  it("turns anything a step throws into a failed step with a plain message", async () => {
    const { runner, run } = setUp({}, () => ({
      async propose() {
        throw new TypeError("boom");
      },
    }));
    expect((await runner.advance(run)).steps.propose).toMatchObject({ status: "failed", message: "boom" });
  });
});

describe("the time left", () => {
  const of = (mode: "full" | "brief") => newRun({ id: "a", idea: "x".repeat(30), countries: ["US"], mode, now: 0 });
  const chosen = (count: number) => Array.from({ length: count }, (_, i) => ({ company: `P${i}`, product: `P${i}`, domain: `p${i}.example.com`, productPage: `https://p${i}.example.com/`, reason: "" }));

  it("adds up to about 24 minutes for a full report of 6 and about 5 for a free brief (the times of the live run on Vercel, RR-14)", () => {
    expect(secondsLeft(of("full"), 0)).toBe(1457);
    expect(secondsLeft(of("brief"), 0)).toBe(310);
    expect(timeLeftText(1457)).toBe("About 24 minutes left");
    expect(timeLeftText(310)).toBe("About 5 minutes left");
    // 8 competitors take longer than 6: 207 seconds for each.
    expect(secondsLeft({ ...of("full"), confirmed: chosen(8) }, 0)).toBe(1457 + 2 * 207);
  });

  it("counts down as steps finish, and shows what is left of a running step", () => {
    const run = of("full");
    const running: RunRecord = { ...run, steps: { ...run.steps, propose: { ...run.steps.propose, status: "running", startedAt: 10_000 } } };
    expect(secondsLeft(running, 20_000)).toBe(1457 - 10);
    expect(secondsLeft(running, 10_000 + 500_000)).toBe(1457 - 40 + 5); // never less than 5 seconds for a running step
    const done: RunRecord = { ...run, steps: { ...run.steps, propose: { ...run.steps.propose, status: "done" }, confirm: { ...run.steps.confirm, status: "done" } } };
    expect(secondsLeft(done, 0)).toBe(1457 - 85);
    const all: RunRecord = { ...run, steps: Object.fromEntries(STEP_IDS.map((id) => [id, { ...run.steps[id], status: "not_built" }])) as RunRecord["steps"] };
    expect(secondsLeft(all, 0)).toBe(0);
  });

  it("falls with each competitor done in a long step, so it does not stay still for the whole step (RR-14)", () => {
    const run = of("full");
    const history = (read: number): RunRecord => ({
      ...run,
      confirmed: chosen(6),
      steps: { ...run.steps, history: { ...run.steps.history, status: "running", startedAt: 0 } },
      evidence: { pages: {}, facts: {}, history: Object.fromEntries(chosen(read).map((c) => [c.domain, {} as never])) },
    });
    const rest = 1457 - 900;
    expect(secondsLeft(history(0), 0)).toBe(rest + 900);
    expect(secondsLeft(history(0), 60_000)).toBe(rest + 840);
    // Slower than usual: the first competitor's time is up, and the figure moves again as soon as it is done.
    expect(secondsLeft(history(0), 400_000)).toBe(rest + 750);
    expect(secondsLeft(history(1), 400_000)).toBe(rest + 600);
    expect(secondsLeft(history(2), 400_000)).toBe(rest + 500);
    expect(secondsLeft(history(5), 2_000_000)).toBe(rest + 5);
  });

  it("says 'less than a minute' and uses the singular", () => {
    expect(timeLeftText(30)).toBe("Less than a minute left");
    expect(timeLeftText(60)).toBe("About 1 minute left");
  });
});

describe("the requests of the browser", () => {
  const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const apiWith = (reply: () => Response | Promise<Response>, code = "the-code") => {
    const seen: { url: string; headers: Headers; body: unknown }[] = [];
    const fetcher: typeof fetch = async (input, init) => {
      seen.push({ url: String(input), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) });
      return reply();
    };
    return { api: createApi({ code: () => code, fetcher }), seen };
  };

  it("sends the access code in its header, only when there is one", async () => {
    const withCode = apiWith(() => answer({ ok: true, mode: "full", proposals: [], sources: [], notes: [], tokens: 0 }));
    await withCode.api.propose({ idea: "x".repeat(30), countries: ["US"], usedTokens: 12 });
    expect(withCode.seen[0].url).toBe("/api/run/propose");
    expect(withCode.seen[0].headers.get(ACCESS_HEADER)).toBe("the-code");
    expect(withCode.seen[0].body).toEqual({ idea: "x".repeat(30), countries: ["US"], usedTokens: 12 });

    const without = apiWith(() => answer({ ok: true, mode: "brief", proposals: [], sources: [], notes: [], tokens: 0 }), "");
    await without.api.propose({ idea: "x".repeat(30), countries: ["US"], usedTokens: 0 });
    expect(without.seen[0].headers.has(ACCESS_HEADER)).toBe(false);
  });

  it("turns a cap or a used-up allowance into a refusal that remembers the tokens used", async () => {
    for (const kind of ["cap", "capacity"]) {
      const { api } = apiWith(() => answer({ ok: false, kind, message: "Stopped.", tokens: 340 }, 429));
      const error = await api.propose({ idea: "x", countries: ["US"], usedTokens: 0 }).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(StepError);
      expect((error as StepError).options).toEqual({ refused: true, tokens: 340 });
      expect((error as StepError).message).toBe("Stopped.");
    }
  });

  it("explains a wrong access code, and calls any other failure a failure", async () => {
    const wrong = apiWith(() => answer({ ok: false, kind: "access", message: "That access code is not right.", tokens: 0 }, 401));
    const e1 = (await wrong.api.confirm({ confirmed: [] }).catch((e: unknown) => e)) as StepError;
    expect(e1.message).toBe(`That access code is not right. ${ACCESS_HELP}`);
    expect(e1.options.refused).toBe(false);

    const down = apiWith(() => answer({ ok: false, kind: "failed", message: "The step failed. Try again." }, 502));
    expect(((await down.api.check({ domain: "a.example.com" }).catch((e: unknown) => e)) as StepError).options).toEqual({ refused: false, tokens: 0 });

    const html = apiWith(() => new Response("<html>Bad gateway</html>", { status: 502 }));
    expect(((await html.api.check({ domain: "a.example.com" }).catch((e: unknown) => e)) as StepError).message).toBe("The server answered 502.");
  });

  it("says the server could not be reached when the request itself fails", async () => {
    const api = createApi({ code: () => "", fetcher: () => Promise.reject(new TypeError("Failed to fetch")) });
    expect(((await api.propose({ idea: "x", countries: ["US"], usedTokens: 0 }).catch((e: unknown) => e)) as StepError).message).toBe(COULD_NOT_REACH);
  });
});

describe("the steps that are built", () => {
  it("propose passes on the server's proposals, sources and tokens, and counts what earlier steps used", async () => {
    const asked: unknown[] = [];
    const answer = { ok: true as const, mode: "full" as const, proposals: [proposal(1)], sources: [{ url: "https://p1.example.com/", what: "home page" }], notes: ["The AI named 1 competitors, not 8."], tokens: 900 };
    const executors = createExecutors(apiWith({ propose: async (body) => (asked.push(body), answer) }));
    const run = newRun({ id: "r", idea: "x".repeat(30), countries: ["IN", "US"], mode: "full", now: 0 });
    const result = await executors.propose!({ ...run, steps: { ...run.steps, confirm: { ...run.steps.confirm, tokens: 70 } } }, noTools);
    expect(asked).toEqual([{ idea: "x".repeat(30), countries: ["IN", "US"], usedTokens: 70 }]);
    expect(result).toEqual({ patch: { proposals: [proposal(1)] }, sources: answer.sources, tokens: 900, message: "The AI named 1 competitors, not 8." });
  });

  it("propose refuses to turn a full report into a free brief when the code is missing, and still counts the tokens", async () => {
    const executors = createExecutors(apiWith({ propose: async () => ({ ok: true, mode: "brief", proposals: [], sources: [], notes: [], tokens: 450 }) }));
    const run = newRun({ id: "r", idea: "x".repeat(30), countries: ["US"], mode: "full", now: 0 });
    const error = (await executors.propose!(run, noTools).catch((e: unknown) => e)) as StepError;
    expect(error.message).toBe(CODE_MISSING);
    expect(error.options).toEqual({ refused: false, tokens: 450 });
  });

  it("confirm waits for the user", async () => {
    const executors = createExecutors(apiWith({}));
    expect(await executors.confirm!(newRun({ id: "r", idea: "x".repeat(30), countries: ["US"], mode: "full", now: 0 }), noTools)).toEqual({ pause: true });
  });
});

describe("the store", () => {
  it("gives back a copy, newest report first", async () => {
    const store = createMemoryStore();
    const a = newRun({ id: "a", idea: "x".repeat(30), countries: ["US"], mode: "full", now: 1 });
    const b = newRun({ id: "b", idea: "y".repeat(30), countries: ["IN"], mode: "brief", now: 2 });
    await store.put(a);
    await store.put(b);
    const got = (await store.get("a"))!;
    expect(got).toEqual(a);
    expect(got).not.toBe(a);
    expect((await store.list()).map((r) => r.id)).toEqual(["b", "a"]);
    expect(await store.get("missing")).toBeUndefined();
  });
});
