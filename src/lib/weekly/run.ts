import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { readCompetitorPages, type PagesOutput } from "../facts/pages";
import { PAGES_BUDGET_MS } from "../facts/serve";
import { CUT_NOTE, PAGE_KINDS, PAGE_NAME, type PageKind, type PageRecord } from "../facts/types";
import { within } from "../intake/within";
import { comparePages } from "../recheck/compare";
import { RECHECK_PROBLEM } from "../recheck/words";
import type { Country, RecheckPage } from "../report/types";
import { realClock, type Clock } from "../sources/http";
import type { WebsiteReader } from "../sources/website";
import { CHANGES_VERSION, parseChanges, WEEKLY_PROBLEM, type Changes, type CompetitorChanges, type Watched } from "./types";
import { asWatched, shownLines, watchedLines } from "./watch";

// RR-21, part B1: the weekly check of the samples' competitors. Their pages are read with the same reader and the same rules as for a report (robots.txt, public addresses only, one
// request a second to a site), from the live site only, and compared by code with what the last run kept. No AI.

export type WeeklyCompetitor = { name: string; domain: string; productPage: string };
export type WeeklySample = { id: string; countries: Country[]; competitors: WeeklyCompetitor[] };

export type WeeklyInput = {
  samples: readonly WeeklySample[];
  /** What the last run wrote, or null. */
  previous: Changes | null;
  web: WebsiteReader;
  clock?: Clock;
  budgetMs?: number;
};

/** The notes of the reader that are not a failure to read a page that is there. */
const NOT_A_FAILURE = [/: not found\.$/, /so it is not read twice\.$/];

async function readPages(competitor: WeeklyCompetitor, country: Country, { web, clock = realClock, budgetMs = PAGES_BUDGET_MS }: WeeklyInput) {
  const into: PagesOutput = { pages: [], notes: [], sources: [] };
  const { domain, productPage } = competitor;
  try {
    // One site that hangs or fails does not stop the run: what has been read of it by then is kept.
    await within(budgetMs, readCompetitorPages({ domain, productPage, now: new Date(clock.now()), country }, { web, wayback: null }, into), into);
  } catch {
    into.notes.push("home page: it could not be read.");
  }
  return { pages: [...into.pages], notes: [...into.notes] };
}

/** The pages of one competitor beside what the last run kept of them, and what to keep for the next. */
function compareWeek(competitor: WeeklyCompetitor, kept: readonly Watched[], read: readonly PageRecord[], notes: readonly string[]): CompetitorChanges {
  const saved = kept.map((w): PageRecord => ({ kind: w.page, url: w.url, capturedAt: w.readAt, text: w.lines.join("\n"), fromArchive: false, lang: "" }));
  const now = read.map((p) => ({ ...p, text: asWatched(p.text, kept.find((w) => w.page === p.kind)?.lines ?? []) }));
  const savedNotes = kept.filter((w) => w.cut).map((w) => CUT_NOTE(PAGE_NAME[w.page]));
  const compared = comparePages({ saved, savedNotes, read: now, notes });

  const pages = PAGE_KINDS.flatMap((kind): RecheckPage[] => {
    const page = compared.find((p) => p.page === kind);
    if (page) {
      if (page.savedAt === null) return [{ ...page, problem: WEEKLY_PROBLEM.first }];
      if (page.problem !== null) return [page];
      const before = kept.find((w) => w.page === kind)!.lines;
      return [{ ...page, ...shownLines(before, now.find((p) => p.kind === kind)!.text) }];
    }
    return neverRead(competitor, kind, notes);
  });

  // A page that was not read keeps what was kept before, so that it is compared with its last reading that worked.
  const watched = PAGE_KINDS.flatMap((kind): Watched[] => {
    const page = read.find((p) => p.kind === kind);
    const old = kept.find((w) => w.page === kind);
    if (!page) return old ? [old] : [];
    const cut = notes.includes(CUT_NOTE(PAGE_NAME[kind]));
    return [{ page: kind, url: page.url, readAt: page.capturedAt, lines: watchedLines(page.text), ...(cut ? { cut: true as const } : {}) }];
  });
  return { competitor: competitor.name, domain: competitor.domain, pages, watched };
}

/** A page that has never been read: the home page is always spoken for, another page when the reader was turned away from it. */
function neverRead({ domain }: WeeklyCompetitor, kind: PageKind, notes: readonly string[]): RecheckPage[] {
  const start = `${PAGE_NAME[kind]}: `;
  const note = notes.find((n) => n.startsWith(start) && (kind === "home" || !NOT_A_FAILURE.some((r) => r.test(n))));
  if (!note && kind !== "home") return [];
  const problem = note ? RECHECK_PROBLEM.unread(note.slice(start.length).replace(/\.$/, "")) : RECHECK_PROBLEM.unreadNoReason;
  return [{ page: kind, url: `https://${domain}/`, savedUrl: null, savedAt: null, readAt: null, lines: [], otherLines: 0, problem }];
}

/** One run. `read` is the number of pages that were read: a run that read none is not a run, and throws. */
export async function runWeekly(input: WeeklyInput): Promise<{ changes: Changes; read: number }> {
  const { samples, previous, clock = realClock } = input;
  const ranAt = new Date(clock.now()).toISOString();
  let read = 0;
  const out: Changes["samples"] = [];
  for (const sample of samples) {
    const before = previous?.samples.find((s) => s.id === sample.id);
    const competitors: CompetitorChanges[] = [];
    for (const competitor of sample.competitors) {
      const { pages, notes } = await readPages(competitor, sample.countries[0], input);
      read += pages.length;
      competitors.push(compareWeek(competitor, before?.competitors.find((c) => c.domain === competitor.domain)?.watched ?? [], pages, notes));
    }
    out.push({ id: sample.id, competitors });
  }
  if (read === 0) throw new Error("No page could be read, so nothing was written.");
  return { changes: { version: CHANGES_VERSION, ranAt, samples: out }, read };
}

/** Reads the last run's file, runs, and writes the new one in its place. A file that is missing or broken is started again. */
export async function writeWeekly({ file, ...input }: Omit<WeeklyInput, "previous"> & { file: string }) {
  const last = existsSync(file) ? parseChanges(readFileSync(file, "utf8")) : { ok: false as const };
  const result = await runWeekly({ ...input, previous: last.ok ? last.changes : null });
  writeFileSync(file, `${JSON.stringify(result.changes, null, 1)}\n`);
  return result;
}
