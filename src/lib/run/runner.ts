import type { Confirmed, Mode, Proposal, SourceNote } from "../intake/types";
import type { Country, Report } from "../report/types";
import { mergeUsage, type LedgerData } from "../ai/ledger";
import type { RunStore } from "./store";
import { emptySteps, isSettled, NOT_BUILT, NOT_IN_BRIEF, STEPS, withAllSteps } from "./steps";
import type { Evidence, RunRecord, StepId, StepState } from "./types";

// The pipeline runner (RR-01, part E). It goes through the steps in order, saves the report after every change, and stops at a step
// that failed, was refused, or waits for the user. Opening a saved report goes on from the last finished step. It runs in the browser;
// each real step is one request to the server (executors.ts). Nothing here knows about React or about IndexedDB.

/** A step that stopped. `refused`: a cap or a used-up allowance, so nothing more can be sent for now. `tokens`: what it used before it stopped. */
export class StepError extends Error {
  constructor(
    message: string,
    /** `retryAfterMs`: a short wait that the server asked for (the free AI allowance is per minute); the step may wait and ask again. */
    /** `access`: the server asked for the access code, or refused the one it was given. */
    readonly options: { refused: boolean; tokens: number; retryAfterMs?: number; access?: true },
  ) {
    super(message);
    this.name = "StepError";
  }
}

export type StepResult = {
  sources?: SourceNote[];
  tokens?: number;
  usage?: LedgerData;
  /** A line shown under the step. */
  message?: string;
  /** The step waits for the user: nothing is run after it until `complete` is called. */
  pause?: boolean;
  patch?: { proposals?: Proposal[]; confirmed?: Confirmed[]; evidence?: Partial<Evidence>; report?: Report };
};

/** What a running step may do before it ends: see the report as it is now, and save what it has found so far. */
export type StepTools = {
  current(): RunRecord;
  /** Saves part of the work at once: a line shown under the step, tokens used, sources read, and what was found for some competitors. */
  commit(change: { message?: string; tokens?: number; usage?: LedgerData; sources?: SourceNote[]; evidence?: Partial<Evidence> }): Promise<void>;
};

export type Executor = (run: RunRecord, tools: StepTools) => Promise<StepResult>;
export type Executors = Partial<Record<StepId, Executor>>;

/** A fresh id for a report. `crypto.randomUUID` exists only on secure pages (https and localhost); the fallback keeps other pages working. */
export function newRunId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function newRun(input: { id: string; idea: string; countries: Country[]; mode: Mode; now: number }): RunRecord {
  return { version: 1, id: input.id, createdAt: input.now, idea: input.idea.trim(), countries: input.countries, mode: input.mode, steps: emptySteps(), proposals: [], confirmed: null };
}

/** What a step found is added to what is there: by competitor, the newer replacing the older. */
const withEvidence = (run: RunRecord, found: Partial<Evidence> | undefined): RunRecord =>
  found
    ? {
        ...run,
        evidence: {
          pages: { ...run.evidence?.pages, ...found.pages },
          facts: { ...run.evidence?.facts, ...found.facts },
          history: { ...run.evidence?.history, ...found.history },
          historyWork: { ...run.evidence?.historyWork, ...found.historyWork },
          reviews: { ...run.evidence?.reviews, ...found.reviews },
          voice: { ...run.evidence?.voice, ...found.voice },
          offer: { ...run.evidence?.offer, ...found.offer },
          selling: { ...run.evidence?.selling, ...found.selling },
          lessons: found.lessons ?? run.evidence?.lessons,
        },
      }
    : run;

const withSources = (known: SourceNote[], more: SourceNote[] | undefined): SourceNote[] => [...known, ...(more ?? []).filter((m) => !known.some((k) => k.url === m.url))];

const with_ = (run: RunRecord, id: StepId, change: Partial<StepState>): RunRecord => {
  const next = { ...run.steps[id], ...change };
  // No wait is the same as none known: the key is left out, not kept as undefined.
  if (next.retryAt === undefined) delete next.retryAt;
  return { ...run, steps: { ...run.steps, [id]: next } };
};

/** The longest wait the page will hold a button for: a day. A model's allowance comes back within a day, and a longer answer is not believed. */
export const LONGEST_WAIT_MS = 24 * 60 * 60 * 1000;

/** One advance at a time for each report in this tab, so that a second call (a re-render) cannot start a step twice. */
const going = new Set<string>();

/** Runs `work` while no other tab runs work of the same name; `waited` is true when another tab held it first. The browser's Web Locks (RunView.tsx). */
export type Lock = <T>(name: string, work: (waited: boolean) => Promise<T>) => Promise<T>;

export function createRunner(options: { store: RunStore; executors: Executors; now?: () => number; onChange?: (run: RunRecord) => void; lock?: Lock }) {
  const now = options.now ?? (() => Date.now());

  async function save(run: RunRecord): Promise<RunRecord> {
    await options.store.put(run);
    options.onChange?.(run);
    return run;
  }

  /** Does the steps that are waiting, in order, until one stops. Returns the report as it ended. */
  async function advance(start: RunRecord): Promise<RunRecord> {
    if (going.has(start.id)) return start;
    going.add(start.id);
    try {
      if (!options.lock) return await work(start);
      return await options.lock(`rival-radar-run-${start.id}`, async (waited) => {
        if (!waited) return work(start);
        // Another tab did some or all of it in the meantime: go on from what it saved, so that nothing is asked twice (RR-71).
        const saved = (await options.store.get(start.id)) ?? start;
        options.onChange?.(saved);
        return work(saved);
      });
    } finally {
      going.delete(start.id);
    }
  }

  async function work(start: RunRecord): Promise<RunRecord> {
    let run = withAllSteps(start);
    // A step still "running" in a saved report was cut off by a reload or a closed tab: its answer is lost, so it starts again.
    for (const def of STEPS) if (run.steps[def.id].status === "running") run = with_(run, def.id, { status: "waiting" });

    for (const def of STEPS) {
      const state = run.steps[def.id];
      if (isSettled(state.status)) continue;
      if (state.status !== "waiting") break; // needs_you, failed or refused: it is the user's turn

      if (run.mode === "brief" && def.skippedInBrief) {
        run = await save(with_(run, def.id, { status: "skipped", message: NOT_IN_BRIEF, finishedAt: now() }));
        continue;
      }
      const executor = options.executors[def.id];
      if (!def.built || !executor) {
        // Not built yet: it says so and passes nothing on.
        run = await save(with_(run, def.id, { status: "not_built", message: NOT_BUILT, finishedAt: now() }));
        continue;
      }

      run = await save(with_(run, def.id, { status: "running", startedAt: now(), finishedAt: null, message: "", retryAt: undefined }));
      try {
        const tools: StepTools = {
          current: () => run,
          commit: async (change) => {
            const state = run.steps[def.id];
            run = withEvidence(
              with_(run, def.id, { message: change.message ?? state.message, tokens: state.tokens + (change.tokens ?? 0), ...(change.usage ? { usage: mergeUsage(state.usage, change.usage) } : {}), sources: withSources(state.sources, change.sources) }),
              change.evidence,
            );
            await save(run);
          },
        };
        const result = await executor(run, tools);
        run = settle(run, def.id, result);
      } catch (error) {
        const stopped: StepError["options"] = error instanceof StepError ? error.options : { refused: false, tokens: 0 };
        const stoppedAt = now();
        // A step stopped for now, with the wait the server named (Groq's), is not to be tried again before the wait is over (RR-12, part C). No wait named: no time kept, and the button works at once.
        const wait = stopped.refused && typeof stopped.retryAfterMs === "number" && stopped.retryAfterMs > 0 ? Math.min(stopped.retryAfterMs, LONGEST_WAIT_MS) : 0;
        run = with_(run, def.id, {
          status: stopped.refused ? "refused" : "failed",
          message: error instanceof Error ? error.message : "The step failed. Try again.",
          tokens: run.steps[def.id].tokens + stopped.tokens,
          finishedAt: stoppedAt,
          retryAt: wait > 0 ? stoppedAt + wait : undefined,
        });
      }
      run = await save(run);
      if (run.steps[def.id].status !== "done") break;
    }
    return run;
  }

  function settle(run: RunRecord, id: StepId, result: StepResult): RunRecord {
    const state = run.steps[id];
    const next = with_(run, id, {
      status: result.pause ? "needs_you" : "done",
      message: result.message ?? "",
      sources: result.sources ?? state.sources,
      tokens: state.tokens + (result.tokens ?? 0),
      ...(result.usage ? { usage: mergeUsage(state.usage, result.usage) } : {}),
      finishedAt: result.pause ? null : now(),
    });
    return withEvidence({ ...next, ...(result.patch?.proposals ? { proposals: result.patch.proposals } : {}), ...(result.patch?.confirmed ? { confirmed: result.patch.confirmed } : {}), ...(result.patch?.report ? { report: result.patch.report } : {}) }, result.patch?.evidence);
  }

  return {
    advance,

    /** A failed or refused step is tried again, and the steps after it follow. */
    async retry(run: RunRecord, id: StepId): Promise<RunRecord> {
      const status = run.steps[id].status;
      if (status !== "failed" && status !== "refused") return run;
      return advance(await save(with_(run, id, { status: "waiting", message: "", retryAt: undefined })));
    },

    /**
     * The user's own change, such as ticking a competitor: the caller has already shown it, so this only saves, and a reload keeps it.
     * Not reported through `onChange`, which would show an older state again if two changes came quickly.
     */
    async edit(run: RunRecord): Promise<void> {
      await options.store.put(run);
    },

    /** The user has answered the step that waited for them: it is done, and the steps after it go on. */
    async complete(run: RunRecord, id: StepId, result: StepResult): Promise<RunRecord> {
      if (run.steps[id].status !== "needs_you") return run;
      return advance(await save(settle(run, id, result)));
    },
  };
}

export type Runner = ReturnType<typeof createRunner>;
