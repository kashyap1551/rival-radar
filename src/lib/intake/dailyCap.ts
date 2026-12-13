// How many full reports this server starts in a day (RR-11, part C4). The free Groq allowance is about 200,000 tokens a day for each model and a full report uses 78,000 to 140,000, so a public
// site must stop starting reports before the allowance does. **The count is held in this server's memory** and is for the UTC day: it starts again when the server restarts, and where several
// servers run at once (Vercel) each counts for itself, so the cap is not exact (docs/DEPLOY.md). A report is counted when its first step has worked, not when it is asked for, so a step that fails
// does not use the day's number. Only full reports are counted by `REPORTS_DAILY_CAP`; the free brief has its own number, `BRIEFS_DAILY_CAP` (RR-12, part B), counted the same way by a second counter, so
// that free briefs cannot use up the day's allowance that full reports need. No imports.

export const DEFAULT_REPORTS_DAILY_CAP = 4;
export const DEFAULT_BRIEFS_DAILY_CAP = 10;

/** Approved by the owner, 2026-12-09 (RR-11, part C4, approved in RR-23): what the page says when the day's number is reached. */
export const REPORTS_USED_UP = "Today's free reports are used up. Try again tomorrow, or open a sample report.";

/** Approved by the owner, 2026-12-09 (RR-12, part B, approved in RR-23): what the page says when the day's number of free briefs is reached. */
export const BRIEFS_USED_UP = "Today's free briefs are used up. Try again tomorrow, or open a sample report.";

/** A whole number, 0 or more. Anything else (not set, empty, text, a fraction, a negative number) is the default. */
const wholeNumber = (raw: string | undefined, fallback: number): number => {
  const text = raw?.trim();
  return text && /^\d{1,6}$/.test(text) ? Number(text) : fallback;
};

/** The cap from the setting REPORTS_DAILY_CAP: a whole number, 0 or more. Anything else (not set, empty, text, a fraction, a negative number) is the default of 4. 0 stops full reports altogether. */
export function reportsDailyCap(env: Record<string, string | undefined> = process.env): number {
  return wholeNumber(env.REPORTS_DAILY_CAP, DEFAULT_REPORTS_DAILY_CAP);
}

/** The cap from the setting BRIEFS_DAILY_CAP, read the same way: a whole number, 0 or more, anything else is the default of 10. 0 stops free briefs altogether. */
export function briefsDailyCap(env: Record<string, string | undefined> = process.env): number {
  return wholeNumber(env.BRIEFS_DAILY_CAP, DEFAULT_BRIEFS_DAILY_CAP);
}

export type DailyCap = {
  /** Has the day's number of full reports been started? */
  isFull(limit: number): boolean;
  /** One more full report was started. */
  count(): void;
  /** How many were started today (UTC). */
  started(): number;
};

export function createDailyCap(now: () => number = () => Date.now()): DailyCap {
  let day = "";
  let started = 0;
  const today = () => {
    const key = new Date(now()).toISOString().slice(0, 10);
    if (key !== day) [day, started] = [key, 0];
    return started;
  };
  return {
    isFull: (limit) => today() >= limit,
    count() {
      today();
      started++;
    },
    started: () => today(),
  };
}

// ── "Re-check now" (RR-20) ──────────────────────────────────────────────────────────────────────────────────────────

export const DEFAULT_RECHECKS_DAILY_CAP = 20;
/** The most competitors one re-check asks about: the most a report has. */
export const RECHECK_COMPETITORS = 8;

/** Approved by the owner, 2026-12-09 (RR-20, approved in RR-23): what the page says when the day's number of re-checks is reached. */
export const RECHECKS_USED_UP = "Today's re-checks are used up. Try again tomorrow, or open a sample report.";

/** The cap from the setting RECHECKS_DAILY_CAP, read the same way as the other two: the default is 20, and 0 stops re-checks altogether. */
export function rechecksDailyCap(env: Record<string, string | undefined> = process.env): number {
  return wholeNumber(env.RECHECKS_DAILY_CAP, DEFAULT_RECHECKS_DAILY_CAP);
}

export type RecheckCap = {
  /** May this competitor's pages be read for this re-check? A re-check is counted once, at its first competitor; the same competitor asked again is another re-check. */
  take(id: string, domain: string, limit: number): boolean;
};

export function createRecheckCap(now: () => number = () => Date.now()): RecheckCap {
  const started = createDailyCap(now);
  let day = "";
  const running = new Map<string, Set<string>>();
  return {
    take(id, domain, limit) {
      const key = new Date(now()).toISOString().slice(0, 10);
      if (key !== day) {
        day = key;
        running.clear();
      }
      const asked = running.get(id);
      if (asked && !asked.has(domain) && asked.size < RECHECK_COMPETITORS) {
        asked.add(domain);
        return true;
      }
      if (started.isFull(limit)) return false;
      started.count();
      running.set(id, new Set([domain]));
      return true;
    },
  };
}

// ── Battlecards (RR-39) ─────────────────────────────────────────────────────────────────────────────────────────────

export const DEFAULT_BATTLECARDS_DAILY_CAP = 4;
/** The most requests that count as one run: a question for each of 8 competitors and one for the openings, and as many again for waits that are sat out. */
export const BATTLECARDS_REQUESTS_A_RUN = (RECHECK_COMPETITORS + 1) * 2;

/** Approved by the reviewer for the owner, at the owner's request, 2026-12-13 (RR-39, approved in RR-40): what the page says when the day's number of battlecard runs is reached. */
export const BATTLECARDS_USED_UP = "Today's battlecards are used up. Try again tomorrow, or open a sample report.";

/** The cap from the setting BATTLECARDS_DAILY_CAP, read the same way as the others: the default is 4, and 0 stops battlecards altogether. */
export function battlecardsDailyCap(env: Record<string, string | undefined> = process.env): number {
  return wholeNumber(env.BATTLECARDS_DAILY_CAP, DEFAULT_BATTLECARDS_DAILY_CAP);
}

export type BattlecardsCap = {
  /** May this run ask one more question? A run is counted once, at its first request; one that asks more than a run needs is counted again. */
  take(id: string, limit: number): boolean;
};

export function createBattlecardsCap(now: () => number = () => Date.now()): BattlecardsCap {
  const started = createDailyCap(now);
  let day = "";
  const asked = new Map<string, number>();
  return {
    take(id, limit) {
      const key = new Date(now()).toISOString().slice(0, 10);
      if (key !== day) {
        day = key;
        asked.clear();
      }
      const requests = asked.get(id);
      if (requests !== undefined && requests < BATTLECARDS_REQUESTS_A_RUN) {
        asked.set(id, requests + 1);
        return true;
      }
      if (started.isFull(limit)) return false;
      started.count();
      asked.set(id, 1);
      return true;
    },
  };
}
