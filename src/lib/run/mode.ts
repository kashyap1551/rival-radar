import { CONFIRM_RANGE } from "../intake/types";
import { emptyStep, isSettled, STEPS } from "./steps";
import { STEP_IDS, type RunRecord } from "./types";

// A report is a "full" report only while the owner's access code is at hand (RR-02, answer 2). Reopened in a tab that does not have the
// code, it asks for it again, or goes on as the free brief. Pure.

/** Does this report have to ask for the code before it can go on? Only a full report with work still to do does. */
export function needsCode(run: RunRecord, code: string): boolean {
  return run.mode === "full" && code.trim() === "" && !STEPS.every((def) => isSettled(run.steps[def.id].status));
}

/**
 * The same report, continued as the free brief. A brief holds exactly 3 competitors, so the choice is asked for again when more were
 * confirmed; what was already read stays, and the tokens used stay counted.
 */
export function asBrief(run: RunRecord): RunRecord {
  if (run.mode === "brief") return run;
  const max = CONFIRM_RANGE.brief.max;
  let ticks = 0;
  const proposals = run.proposals.map((p) => {
    const ticked = p.ticked && ticks < max;
    if (ticked) ticks++;
    return { ...p, ticked };
  });
  if (run.steps.confirm.status !== "done") return { ...run, mode: "brief", proposals };

  const steps = { ...run.steps };
  for (const id of STEP_IDS.slice(STEP_IDS.indexOf("confirm"))) steps[id] = { ...emptyStep(), tokens: run.steps[id].tokens, status: id === "confirm" ? "needs_you" : "waiting" };
  return { ...run, mode: "brief", proposals, confirmed: null, steps };
}
