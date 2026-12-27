// How many requests one visitor may make in a stretch of time (RR-02, answer 4). The count is held in this server's memory: it starts
// again when the server restarts, and where several servers run at once (Vercel) each counts for itself, so the limit is not exact.

export type RateLimiter = {
  /** Counts one request. `ok: false` says how long until the visitor may ask again. */
  take(visitor: string): { ok: true } | { ok: false; retryAfterMs: number };
};

export function createRateLimiter(options: { limit: number; windowMs: number; now?: () => number; maxVisitors?: number }): RateLimiter {
  const now = options.now ?? (() => Date.now());
  const maxVisitors = options.maxVisitors ?? 5_000;
  const seen = new Map<string, number[]>();

  /** Forgets visitors whose requests are all older than the window, so that the map cannot grow without end. */
  function sweep(at: number) {
    for (const [visitor, times] of seen) if (times[times.length - 1] <= at - options.windowMs) seen.delete(visitor);
  }

  return {
    take(visitor) {
      const at = now();
      if (seen.size >= maxVisitors && !seen.has(visitor)) {
        sweep(at);
        // Still full of visitors who are active: the oldest one's record is let go rather than refusing everyone.
        if (seen.size >= maxVisitors) seen.delete(seen.keys().next().value as string);
      }
      const times = (seen.get(visitor) ?? []).filter((time) => time > at - options.windowMs);
      if (times.length >= options.limit) {
        seen.set(visitor, times);
        return { ok: false, retryAfterMs: times[0] + options.windowMs - at };
      }
      times.push(at);
      seen.set(visitor, times);
      return { ok: true };
    },
  };
}

/** Who is asking: the address the host says the request came from. Visitors the host does not name share one record. */
export function visitorOf(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Proposing competitors asks the AI and searches: one a report, and a few more for a second try (RR-73; before, only the day's total limited it). Not set by the reviewer. */
export const PROPOSE_LIMIT = { limit: 20, windowMs: 10 * 60_000 } as const;
/** At most 30 checks for each visitor in 10 minutes (RR-02, answer 4). */
export const CHECK_LIMIT = { limit: 30, windowMs: 10 * 60_000 } as const;
/** Reading the pages of a report's competitors: up to 8 a report, so 60 leaves room for several reports. Not set by the reviewer; see the RR-02 report. */
export const PAGES_LIMIT = { limit: 60, windowMs: 10 * 60_000 } as const;
/** Finding the facts of one competitor spends the free AI allowance: up to 8 a report. Not set by the reviewer; see the RR-02 report. */
export const FACTS_LIMIT = { limit: 30, windowMs: 10 * 60_000 } as const;
/**
 * Reading the history of one competitor reads the web archive and spends the free AI allowance. From RR-05 a competitor takes one request to plan and one for each
 * pair asked about (at most 4), so 8 competitors take at most 40. Not set by the reviewer (it was 30 for a request a competitor); see the RR-05 report.
 */
export const HISTORY_LIMIT = { limit: 120, windowMs: 10 * 60_000 } as const;
/** Reading the reviews and comments of one competitor reads the App Store and Hacker News: up to 8 a report. Not set by the reviewer; see the RR-04 report. */
export const REVIEWS_LIMIT = { limit: 30, windowMs: 10 * 60_000 } as const;
/** Tagging one group of reviews or comments spends the free AI allowance: up to 10 groups for each of 8 competitors in a report, so the limit is higher. Not set by the reviewer; see the RR-04 report. */
export const TAGS_LIMIT = { limit: 120, windowMs: 10 * 60_000 } as const;
/** Writing a report's lessons spends the free AI allowance: one request a report, and a few more for a tried-again step. Not set by the reviewer; see the RR-05 report. */
export const LESSONS_LIMIT = { limit: 20, windowMs: 10 * 60_000 } as const;
/** Finding the features of one competitor spends the free AI allowance: up to 8 a report. Not set by the reviewer; see the RR-06 report. */
export const OFFER_LIMIT = { limit: 30, windowMs: 10 * 60_000 } as const;
/** Reading the careers page of one competitor reads a website and may use the free AI allowance: up to 8 a report. Not set by the reviewer; see the RR-06 report. */
export const SELLING_LIMIT = { limit: 30, windowMs: 10 * 60_000 } as const;
/** Writing the brief's one-line verdict: one request a report, and a few more for a tried-again step, like the lessons. Not set by the reviewer; see the RR-15 report. */
export const VERDICT_LIMIT = { limit: 20, windowMs: 10 * 60_000 } as const;
/** Writing battlecards (RR-39): up to 9 requests a run, and a few more for waits that are sat out. */
export const BATTLECARDS_LIMIT = { limit: 30, windowMs: 10 * 60_000 } as const;
