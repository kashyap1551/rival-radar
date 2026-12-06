import type { HistoryPlan } from "@/lib/history/find";
import type { HistoryOutcome } from "@/lib/history/types";

/** The answer of the history route's first request when nothing is to be asked: the plan already holds the final outcome. */
export const finalPlan = (outcome: HistoryOutcome): HistoryPlan => ({
  competitor: outcome.competitor,
  domain: outcome.domain,
  asOf: "2026-12-06T10:00:00.000Z",
  copies: outcome.copies,
  notes: outcome.notes,
  counts: outcome.counts,
  between: "",
  range: "",
  asks: [],
  final: outcome,
});
