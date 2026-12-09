// Wrong access codes, counted for each visitor (RR-11, part C1). Ten wrong codes within 15 minutes lock that visitor's address for 15 minutes: while it is locked, a request that carries a code
// (right or wrong) is refused without looking at the code. The count is held in this server's memory, like the limits of src/lib/intake/rateLimit.ts: it starts again when the server restarts,
// and where several servers run at once (Vercel) each counts for itself, so the lock is not exact. The code is long (at least 24 characters, src/lib/access/codeRule.ts), so the lock is a
// second guard and not the protection. No imports: nothing here can reach a key.

/** Approved by the owner, 2026-12-09 (RR-11, part C1, approved in RR-23): what a locked address is told. */
export const TOO_MANY_WRONG_CODES = "Too many wrong codes. Try again in 15 minutes.";

export const WRONG_CODES_BEFORE_LOCK = 10;
export const LOCK_MS = 15 * 60_000;

export type CodeLock = {
  /** How many milliseconds this visitor is still locked for, or null when it is not locked. */
  lockedFor(visitor: string): number | null;
  /** Counts one wrong code. Returns the milliseconds the visitor is now locked for when this one was the last it was allowed, otherwise null. */
  wrong(visitor: string): number | null;
  /** A right code: the visitor's wrong codes are forgotten. */
  right(visitor: string): void;
};

export function createCodeLock(options: { limit?: number; windowMs?: number; lockMs?: number; now?: () => number; maxVisitors?: number } = {}): CodeLock {
  const limit = options.limit ?? WRONG_CODES_BEFORE_LOCK;
  const lockMs = options.lockMs ?? LOCK_MS;
  const windowMs = options.windowMs ?? LOCK_MS;
  const now = options.now ?? (() => Date.now());
  const maxVisitors = options.maxVisitors ?? 5_000;
  const seen = new Map<string, { wrong: number[]; lockedUntil: number }>();

  /** Forgets visitors that are neither locked nor have a recent wrong code, so that the map cannot grow without end. */
  function sweep(at: number) {
    for (const [visitor, entry] of seen) if (entry.lockedUntil <= at && (entry.wrong[entry.wrong.length - 1] ?? 0) <= at - windowMs) seen.delete(visitor);
  }

  function entryOf(visitor: string, at: number) {
    if (seen.size >= maxVisitors && !seen.has(visitor)) {
      sweep(at);
      // Still full of visitors that matter: the oldest record is let go rather than refusing everyone.
      if (seen.size >= maxVisitors) seen.delete(seen.keys().next().value as string);
    }
    const entry = seen.get(visitor) ?? { wrong: [], lockedUntil: 0 };
    seen.set(visitor, entry);
    return entry;
  }

  return {
    lockedFor(visitor) {
      const at = now();
      const until = seen.get(visitor)?.lockedUntil ?? 0;
      return until > at ? until - at : null;
    },
    wrong(visitor) {
      const at = now();
      const entry = entryOf(visitor, at);
      entry.wrong = [...entry.wrong.filter((time) => time > at - windowMs), at];
      if (entry.wrong.length < limit) return null;
      entry.lockedUntil = at + lockMs;
      entry.wrong = [];
      return lockMs;
    },
    right(visitor) {
      seen.delete(visitor);
    },
  };
}
