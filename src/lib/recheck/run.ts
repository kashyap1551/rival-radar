import type { Recheck, RecheckPage } from "../report/types";
import type { RecheckApi } from "../run/api";
import { StepError } from "../run/runner";
import type { RunRecord } from "../run/types";
import { comparePages } from "./compare";
import { RECHECK_PROBLEM } from "./words";

// RR-20: one re-check of a report, from the browser. Each competitor's pages are read again through the pages route, as the report's first reading did, and compared with the saved
// text here. No AI. Nothing of the new text is kept but the changed lines.

/** As many competitors at a time as the pages step reads. */
export const RECHECK_AT_ONCE = 3;

const savedPages = (run: RunRecord, domain: string) => run.evidence?.pages[domain]?.pages ?? [];

/** A report that was finished in this browser holds the text of its pages. A saved file does not, so it cannot be checked again. */
export const canRecheck = (run: RunRecord): boolean => Boolean(run.report) && !run.openedFromFile && (run.confirmed ?? []).some((c) => savedPages(run, c.domain).length > 0);

export type RecheckOptions = { /** Names this re-check to the server, which counts it once. */ id: string; now: () => number; onProgress?: (done: number, total: number) => void };

/** Throws the server's `StepError` when the re-check is refused (the code, the day's number, too many requests) or when no competitor could be asked about at all. */
export async function recheckReport(run: RunRecord, api: RecheckApi, options: RecheckOptions): Promise<Recheck> {
  const confirmed = run.confirmed ?? [];
  const todo = confirmed.filter((c) => savedPages(run, c.domain).length > 0);
  const found = new Map<string, RecheckPage[]>();
  const failures: StepError[] = [];
  let stopped: StepError | null = null;
  let done = 0;
  options.onProgress?.(done, todo.length);

  const check = async (c: (typeof todo)[number]) => {
    const kept = run.evidence!.pages[c.domain];
    try {
      const answer = await api.recheckPages({ reportId: run.id, domain: c.domain, productPage: c.productPage, country: run.countries[0], product: c.product, company: c.company, recheck: { id: options.id, mode: run.mode } });
      found.set(c.domain, comparePages({ saved: kept.pages, savedNotes: kept.notes, read: answer.pages, notes: answer.notes }));
    } catch (error) {
      if (!(error instanceof StepError)) throw error;
      if (error.options.refused || error.options.access) stopped ??= error;
      else {
        failures.push(error);
        found.set(c.domain, comparePages({ saved: kept.pages, savedNotes: kept.notes, read: [], notes: [] }).map((page) => ({ ...page, problem: RECHECK_PROBLEM.unread(error.message.replace(/\.$/, "")) })));
      }
    }
    options.onProgress?.(++done, todo.length);
  };

  // The first one goes alone: a refusal is then heard before the others are asked.
  let next = 0;
  if (todo.length > 0) await check(todo[next++]);
  await Promise.all(
    Array.from({ length: RECHECK_AT_ONCE }, async () => {
      while (!stopped && next < todo.length) await check(todo[next++]);
    }),
  );
  if (stopped) throw stopped as StepError;
  if (todo.length > 0 && failures.length === todo.length) throw failures[0];
  return { checkedAt: new Date(options.now()).toISOString(), competitors: confirmed.map((c) => ({ competitor: c.product, pages: found.get(c.domain) ?? [] })) };
}
