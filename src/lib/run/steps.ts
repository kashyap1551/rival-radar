import type { Mode } from "../intake/types";
import { STEP_IDS, type RunRecord, type StepId, type StepState } from "./types";

// The steps of a report: what each is called, whether it is built yet, and about how long it takes. In RR-05 every step is real. Wording is DRAFT (RR-01 report).

export type StepDef = {
  id: StepId;
  label: string;
  built: boolean;
  /** Not part of the free brief (no reviews, docs/PRD.md section 4). */
  skippedInBrief: boolean;
  /** About how long it takes, in seconds. Set in RR-07 from the times the sample runs measured (docs/evals/SAMPLES-1-results.md and SAMPLES-2-results.md): 614 to 802 seconds for a full report, 239 and 326 for the free brief, plus the confirm step, which a person does and the script does not time. The sum is 800 seconds for a full report and 290 for a free brief. */
  seconds: Record<Mode, number>;
};

export const STEPS: readonly StepDef[] = [
  { id: "propose", label: "Propose competitors", built: true, skippedInBrief: false, seconds: { full: 40, brief: 20 } },
  { id: "confirm", label: "Confirm competitors", built: true, skippedInBrief: false, seconds: { full: 45, brief: 30 } },
  { id: "pages", label: "Read their pages", built: true, skippedInBrief: false, seconds: { full: 30, brief: 20 } },
  { id: "history", label: "Read their history", built: true, skippedInBrief: false, seconds: { full: 250, brief: 100 } },
  { id: "facts", label: "Find the facts", built: true, skippedInBrief: false, seconds: { full: 90, brief: 100 } },
  { id: "reviews", label: "Read reviews and comments", built: true, skippedInBrief: true, seconds: { full: 35, brief: 0 } },
  { id: "tags", label: "Tag reviews and comments", built: true, skippedInBrief: true, seconds: { full: 70, brief: 0 } },
  { id: "offer", label: "Find their offer", built: true, skippedInBrief: true, seconds: { full: 65, brief: 0 } },
  { id: "selling", label: "Find how they sell", built: true, skippedInBrief: true, seconds: { full: 45, brief: 0 } },
  { id: "verify", label: "Check the evidence", built: true, skippedInBrief: false, seconds: { full: 5, brief: 5 } },
  { id: "lessons", label: "Write the lessons", built: true, skippedInBrief: false, seconds: { full: 120, brief: 10 } },
  { id: "assemble", label: "Put the report together", built: true, skippedInBrief: false, seconds: { full: 5, brief: 5 } },
];

export const stepDef = (id: StepId): StepDef => STEPS.find((s) => s.id === id)!;

export const emptyStep = (): StepState => ({ status: "waiting", startedAt: null, finishedAt: null, message: "", sources: [], tokens: 0 });

export const emptySteps = (): RunRecord["steps"] => Object.fromEntries(STEP_IDS.map((id) => [id, emptyStep()])) as RunRecord["steps"];

/**
 * A report saved by an earlier round lacks the steps built since (RR-06: the offer and how they sell). A missing step is "waiting" when every step after it is still waiting (a
 * report that is part way through goes on and runs it), and "not built" otherwise, which counts as settled: a finished report is not changed by a step that did not exist
 * when it was made. Pure; the same report comes back when nothing is missing.
 */
export function withAllSteps(run: RunRecord): RunRecord {
  if (STEP_IDS.every((id) => run.steps[id])) return run;
  const steps = { ...run.steps };
  const order = STEPS.map((def) => def.id);
  for (const id of STEP_IDS) {
    if (steps[id]) continue;
    const later = order.slice(order.indexOf(id) + 1);
    steps[id] = later.every((next) => !run.steps[next] || run.steps[next].status === "waiting") ? emptyStep() : { ...emptyStep(), status: "not_built", message: NOT_BUILT };
  }
  return { ...run, steps };
}

export const NOT_BUILT = "Not built yet.";
export const NOT_IN_BRIEF = "Not part of the free brief.";

/** A step that will not run any more: it is finished, skipped, or has no code yet. */
export const isSettled = (status: StepState["status"]) => status === "done" || status === "skipped" || status === "not_built";

/** About how many seconds the steps that are not settled still need. A running step counts what is left of its time, at least 5 seconds. */
export function secondsLeft(run: RunRecord, now: number): number {
  let total = 0;
  for (const def of STEPS) {
    const state = run.steps[def.id];
    if (isSettled(state.status)) continue;
    const expected = def.seconds[run.mode];
    total += state.status === "running" && state.startedAt !== null ? Math.max(expected - (now - state.startedAt) / 1000, 5) : expected;
  }
  return Math.round(total);
}

export function timeLeftText(seconds: number): string {
  if (seconds < 60) return "Less than a minute left";
  const minutes = Math.round(seconds / 60);
  return `About ${minutes} minute${minutes === 1 ? "" : "s"} left`;
}

/**
 * How many milliseconds are left of the wait that the server named for a step it stopped for now (RR-12, part C), or 0: no wait was named, the wait is over, or the step is not one that
 * was stopped for now. The page keeps the button of the step greyed while this is more than 0.
 */
export const waitLeftMs = (state: Pick<StepState, "status" | "retryAt">, now: number): number =>
  state.status === "refused" && typeof state.retryAt === "number" ? Math.max(0, state.retryAt - now) : 0;
