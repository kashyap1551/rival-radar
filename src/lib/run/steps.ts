import type { Mode } from "../intake/types";
import { STEP_IDS, type RunRecord, type StepId, type StepState } from "./types";

// The steps of a report: what each is called, whether it is built yet, and about how long it takes. In RR-05 every step is real. The wording was approved by the owner, 2026-12-09 (RR-23).

export type StepDef = {
  id: StepId;
  label: string;
  built: boolean;
  /** Not part of the free brief (no reviews, docs/PRD.md section 4). */
  skippedInBrief: boolean;
  /** About how long it takes, in seconds. For a step that goes through the competitors one by one this is 0, and `each` says how long one takes. */
  seconds: Record<Mode, number>;
  each?: { seconds: Record<Mode, number>; done: (run: RunRecord, domain: string) => boolean };
};

/** How many competitors the estimate assumes before any are confirmed: the full report of the live run had 6, and a free brief has 3. */
export const USUAL_COMPETITORS: Record<Mode, number> = { full: 6, brief: 3 };

// The times are set from the first live run on Vercel (RR-14, part E8; docs/DECISIONS.md, 2026-12-07): about 25 minutes for a full report with 6 competitors, of which the history took about 150
// seconds for each. The other steps keep the times the sample runs measured (RR-07). A free brief reads far less history than a full report since RR-14; its 40 seconds a competitor are not yet measured.
const once = (full: number, brief: number) => ({ seconds: { full, brief } });
const perCompetitor = (full: number, brief: number, done: (run: RunRecord, domain: string) => boolean) => ({ seconds: { full: 0, brief: 0 }, each: { seconds: { full, brief }, done } });

export const STEPS: readonly StepDef[] = [
  { id: "propose", label: "Propose competitors", built: true, skippedInBrief: false, ...once(40, 20) },
  { id: "confirm", label: "Confirm competitors", built: true, skippedInBrief: false, ...once(45, 30) },
  { id: "pages", label: "Read their pages", built: true, skippedInBrief: false, ...perCompetitor(5, 7, (run, d) => Boolean(run.evidence?.pages[d])) },
  { id: "history", label: "Read their history", built: true, skippedInBrief: false, ...perCompetitor(150, 40, (run, d) => Boolean(run.evidence?.history?.[d])) },
  { id: "facts", label: "Find the facts", built: true, skippedInBrief: false, ...perCompetitor(15, 33, (run, d) => Boolean(run.evidence?.facts[d])) },
  { id: "reviews", label: "Read reviews and comments", built: true, skippedInBrief: true, ...perCompetitor(6, 0, (run, d) => Boolean(run.evidence?.reviews?.[d])) },
  { id: "tags", label: "Tag reviews and comments", built: true, skippedInBrief: true, ...perCompetitor(12, 0, (run, d) => Boolean(run.evidence?.voice?.[d]?.done)) },
  { id: "offer", label: "Find their offer", built: true, skippedInBrief: true, ...perCompetitor(11, 0, (run, d) => Boolean(run.evidence?.offer?.[d])) },
  { id: "selling", label: "Find how they sell", built: true, skippedInBrief: true, ...perCompetitor(8, 0, (run, d) => Boolean(run.evidence?.selling?.[d])) },
  { id: "verify", label: "Check the evidence", built: true, skippedInBrief: false, ...once(5, 5) },
  { id: "lessons", label: "Write the lessons", built: true, skippedInBrief: false, ...once(120, 10) },
  { id: "assemble", label: "Put the report together", built: true, skippedInBrief: false, ...once(5, 5) },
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

/**
 * About how many seconds the steps that are not settled still need. A step that goes through the competitors counts only those not done yet, so the time falls each time one is done; the
 * clock counts down within the one being worked on. A running step always has at least 5 seconds left.
 */
export function secondsLeft(run: RunRecord, now: number): number {
  const domains = run.confirmed?.map((c) => c.domain) ?? [];
  const competitors = domains.length || USUAL_COMPETITORS[run.mode];
  let total = 0;
  for (const def of STEPS) {
    const state = run.steps[def.id];
    if (isSettled(state.status)) continue;
    const elapsed = state.status === "running" && state.startedAt !== null ? (now - state.startedAt) / 1000 : null;
    const each = def.each?.seconds[run.mode];
    if (!def.each || !each) {
      const expected = def.seconds[run.mode];
      total += elapsed === null ? expected : Math.max(expected - elapsed, 5);
      continue;
    }
    const done = domains.filter((domain) => def.each!.done(run, domain)).length;
    const left = each * (competitors - done);
    // The competitor being worked on has had what is over and above the usual time of those done.
    if (elapsed === null) total += left;
    else total += Math.max(left - Math.min(Math.max(elapsed - each * done, 0), each), 5);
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
