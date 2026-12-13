import type { Report } from "../report/types";
import type { BattlecardsApi } from "../run/api";
import { StepError } from "../run/runner";
import type { RunRecord } from "../run/types";
import { cardLines, savedSources } from "./lines";
import { makeBattlecards, type Asker } from "./make";
import type { BattlecardSet } from "./types";

// "Write battlecards" in the browser (RR-39): the saved texts are in the run, so the lines are built and their quotes found here, and the server is only asked for the
// suggestions.

/** A full report that was made in this browser, with saved texts that at least one quote is found in. */
export const canMakeBattlecards = (run: RunRecord): run is RunRecord & { report: Report } =>
  run.mode === "full" && !run.openedFromFile && run.report !== undefined && cardLines(run.report, savedSources(run)).cards.some((card) => card.lines.length > 0);

/** A wait the server asks for is sat out when it is at most this long, and at most this often for one question. */
export const LONGEST_WAIT_MS = 90_000;
export const MOST_WAITS = 3;

export async function writeBattlecards(
  run: RunRecord & { report: Report },
  api: BattlecardsApi,
  options: { id: string; now: () => number; sleep?: (ms: number) => Promise<void>; onProgress?: (done: number, total: number) => void },
): Promise<BattlecardSet> {
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  const patiently = async <T>(ask: () => Promise<T>): Promise<T> => {
    for (let waits = 0; ; waits++) {
      try {
        return await ask();
      } catch (error) {
        const wait = error instanceof StepError ? error.options.retryAfterMs : undefined;
        if (wait === undefined || wait > LONGEST_WAIT_MS || waits >= MOST_WAITS) throw error;
        await sleep(wait);
      }
    }
  };
  const common = { runId: options.id, idea: run.report.idea };
  const asker: Asker = {
    card: ({ competitor, lines }) => patiently(async () => (await api.battlecard({ ...common, kind: "card", competitor, lines })).result),
    openings: ({ totals, companies }) => patiently(async () => (await api.openings({ ...common, kind: "openings", totals, companies })).result),
  };
  return makeBattlecards(run.report, savedSources(run), asker, options);
}
