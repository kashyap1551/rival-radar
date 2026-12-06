import type { Confirmed, Mode, Proposal, SourceNote } from "../intake/types";
import type { CompetitorPages, FactsOutcome } from "../facts/types";
import type { HistoryPlan, PairResult } from "../history/find";
import type { HistoryOutcome } from "../history/types";
import type { Country } from "../report/types";
import type { VoiceRead, VoiceTagged } from "../voice/types";

// A report in progress, as the browser keeps it (IndexedDB). Plain data, so that it can be saved, reloaded and continued.

/** The steps, in the order of docs/PRD.md section 8. */
export const STEP_IDS = ["propose", "confirm", "pages", "history", "facts", "reviews", "tags", "verify", "lessons", "assemble"] as const;
export type StepId = (typeof STEP_IDS)[number];

export type StepStatus =
  | "waiting"
  | "running"
  | "done"
  /** The step waits for the user (confirming competitors). */
  | "needs_you"
  | "failed"
  /** A cap or a used-up allowance: nothing more can be sent for now. */
  | "refused"
  | "not_built"
  | "skipped";

export type StepState = {
  status: StepStatus;
  startedAt: number | null;
  finishedAt: number | null;
  message: string;
  sources: SourceNote[];
  tokens: number;
};

/** What the pages step and the facts step found, for each competitor by its domain. Left out in a report started before these steps were built. */
export type HistoryWork = { plan: HistoryPlan; results: PairResult[] };

export type Evidence = {
  pages: Record<string, CompetitorPages>;
  facts: Record<string, FactsOutcome>;
  /** Left out in a report started before the history step was built. */
  history?: Record<string, HistoryOutcome>;
  /** The history of a competitor that is being read, one pair of copies at a time: the plan, and the answers so far (RR-05). The outcome goes into `history` when all pairs are done. */
  historyWork?: Record<string, HistoryWork>;
  /** The reviews and comments each competitor's step read, signed. Left out in a report started before that step was built (RR-04). */
  reviews?: Record<string, VoiceRead>;
  /** What the tags step did for each competitor, and the counts. Left out in a report started before that step was built (RR-04). */
  voice?: Record<string, VoiceTagged>;
};

export type RunRecord = {
  version: 1;
  id: string;
  createdAt: number;
  idea: string;
  countries: Country[];
  mode: Mode;
  steps: Record<StepId, StepState>;
  /** The proposals as the user is editing them: ticked, removed or added. */
  proposals: Proposal[];
  confirmed: Confirmed[] | null;
  evidence?: Evidence;
};

export const tokensOf = (run: RunRecord) => STEP_IDS.reduce((sum, id) => sum + run.steps[id].tokens, 0);
