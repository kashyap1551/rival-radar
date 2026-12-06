import type { Api } from "./api";
import { StepError, type Executors } from "./runner";
import { tokensOf } from "./types";

// The steps that are built. A step that is not in this list says "not built yet" (runner.ts).

export const CODE_MISSING = "The access code is missing on this device. Go back to the start page and enter it again, or leave it empty for the free brief.";

export function createExecutors(api: Api): Executors {
  return {
    async propose(run) {
      const answer = await api.propose({ idea: run.idea, countries: run.countries, usedTokens: tokensOf(run) });
      // The server decides who gets a full report. A report that was started with a code but is now asked without one must not turn into a brief unnoticed.
      if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: answer.tokens });
      return { patch: { proposals: answer.proposals }, sources: answer.sources, tokens: answer.tokens, message: answer.notes.join(" ") };
    },
    // The user answers this one: the page calls `complete` with the competitors they confirmed.
    async confirm() {
      return { pause: true };
    },
  };
}
