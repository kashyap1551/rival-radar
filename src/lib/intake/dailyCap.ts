// How many full reports this server starts in a day (RR-11, part C4). The free Groq allowance is about 200,000 tokens a day for each model and a full report uses 78,000 to 140,000, so a public
// site must stop starting reports before the allowance does. **The count is held in this server's memory** and is for the UTC day: it starts again when the server restarts, and where several
// servers run at once (Vercel) each counts for itself, so the cap is not exact (docs/DEPLOY.md). A report is counted when its first step has worked, not when it is asked for, so a step that fails
// does not use the day's number. Only full reports are counted by `REPORTS_DAILY_CAP`; the free brief has its own number, `BRIEFS_DAILY_CAP` (RR-12, part B), counted the same way by a second counter, so
// that free briefs cannot use up the day's allowance that full reports need. No imports.

export const DEFAULT_REPORTS_DAILY_CAP = 4;
export const DEFAULT_BRIEFS_DAILY_CAP = 10;

/** DRAFT (RR-11, part C4): what the page says when the day's number is reached. */
export const REPORTS_USED_UP = "Today's free reports are used up. Try again tomorrow, or open a sample report.";

/** DRAFT (RR-12, part B): what the page says when the day's number of free briefs is reached. */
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
