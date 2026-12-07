import type { Confirmed, Mode, Proposal, SourceNote } from "../intake/types";
import type { CompetitorPages, FactsOutcome } from "../facts/types";
import type { HistoryPlan, PairResult } from "../history/find";
import type { HistoryOutcome } from "../history/types";
import type { Country, Report } from "../report/types";
import type { VoiceRead, VoiceTagged } from "../voice/types";
import type { LedgerData } from "../ai/ledger";
import type { LessonsResult } from "../report/lessons";
import type { OfferOutcome } from "../offer/types";
import type { SellingOutcome } from "../selling/types";

// A report in progress, as the browser keeps it (IndexedDB). Plain data, so that it can be saved, reloaded and continued.

/** The steps, in the order of docs/PRD.md section 8. */
export const STEP_IDS = ["propose", "confirm", "pages", "history", "facts", "reviews", "tags", "offer", "selling", "verify", "lessons", "assemble"] as const;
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
  /** Tokens used, by model, from what the routes answered. Left out in a report started before it was kept (RR-05). */
  usage?: LedgerData;
  /**
   * For a step that was refused ("stopped for now") when the server said how long to wait (Groq's own wait): the time, in milliseconds since 1970, when it may be tried again (RR-12, part C).
   * The page keeps the button greyed until then. Left out when no wait was known, and in a report saved before it was kept: the button then works at once, as before.
   */
  retryAt?: number;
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
  /** The features each competitor's pages list, by domain (RR-06). Left out in a report started before that step was built. */
  offer?: Record<string, OfferOutcome>;
  /** The careers page and the open roles of each competitor, by domain (RR-06). Left out in a report started before that step was built. */
  selling?: Record<string, SellingOutcome>;
  /** What the lessons step wrote: the lessons the checks kept, the ones they dropped, the players and what is changing (RR-05). */
  lessons?: LessonsResult;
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
  /** The finished report, put together by the last step, or opened from a saved file (RR-05). */
  report?: Report;
  /** Set when the report was opened from a saved file: nothing in it was read or asked in this browser (RR-05). */
  openedFromFile?: boolean;
};

export const tokensOf = (run: RunRecord) => STEP_IDS.reduce((sum, id) => sum + run.steps[id].tokens, 0);
