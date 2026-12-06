import type { Mode, SourceNote } from "../intake/types";
import { cutPageText } from "../facts/pages";
import { PAGE_NAME, type PageRecord } from "../facts/types";
import { FAILURE_REASON } from "../sources/reasons";
import type { WaybackClient } from "../sources/wayback";
import type { WebsiteReader } from "../sources/website";
import { HISTORY_PAGES } from "./types";

// Reading the archived copies of a competitor's home page and pricing page (RR-03, part D1): one copy for each quarter over the last two years (a free brief: one for each half-year, RR-07, part B4),
// from the Wayback Machine only (the client keeps every answer in its cache and asks at most once a second). robots.txt rule (RR-01, answer 3):
// a page that the site's robots.txt asks us not to read is not read from the archive either. No AI here.

export const COPY_INTERVAL_MONTHS = 3;
/** A free brief reads one copy for each half-year, so about half the archive requests, which are what take its time (RR-07, part B4). */
export const BRIEF_COPY_INTERVAL_MONTHS = 6;
export const COPY_YEARS = 2;

/** How many months apart the archived copies are: a quarter for a full report, a half-year for a free brief. */
export const copyIntervalMonths = (mode: Mode): number => (mode === "brief" ? BRIEF_COPY_INTERVAL_MONTHS : COPY_INTERVAL_MONTHS);

export type CopiesInput = { domain: string; pages: readonly PageRecord[]; now: Date; /** Left out: a full report. */ mode?: Mode };
export type CopiesDeps = { web: Pick<WebsiteReader, "allowed">; wayback: Pick<WaybackClient, "history"> | null };
export type CopiesOutput = { copies: PageRecord[]; notes: string[]; sources: SourceNote[] };

/** The address a page had before the archive served it: the part of a snapshot address after its time stamp. */
export function originalOf(url: string): string | null {
  return /^https:\/\/web\.archive\.org\/web\/\d{14}[a-z]{0,3}_?\/(https?:\/\/.+)$/.exec(url)?.[1] ?? null;
}

export const NO_PAGE_NOTE = (what: string) => `${what}: no page was read, so there is no history of it.`;
export const ROBOTS_NOTE = (what: string) => `${what}: ${FAILURE_REASON.robots}.`;
export const ARCHIVE_DOWN_NOTE = (what: string) => `${what}: the web archive did not answer, so its history could not be read.`;
export const ARCHIVE_NO_LIST_NOTE = (what: string) => `${what}: the web archive gave no list of copies.`;
export const NO_COPIES_NOTE = (what: string) => `${what}: the web archive has no copy of it in the last two years.`;
export const COPIES_FAILED_NOTE = (what: string, count: number) => `${what}: ${count} archived ${count === 1 ? "copy" : "copies"} could not be read.`;
export const NO_ARCHIVE_NOTE = "The web archive is not available here, so no history was read.";

/** Adds to `into` as each page is done, so that what was read in time is kept when the time is up. */
export async function readCopies(input: CopiesInput, deps: CopiesDeps, into: CopiesOutput = { copies: [], notes: [], sources: [] }): Promise<CopiesOutput> {
  const { wayback, web } = deps;
  if (!wayback) {
    into.notes.push(NO_ARCHIVE_NOTE);
    return into;
  }
  // The pricing page first: it holds the prices, which matter most when time runs short.
  for (const kind of [...HISTORY_PAGES].reverse()) {
    const what = PAGE_NAME[kind];
    const record = input.pages.find((page) => page.kind === kind && page.text.trim());
    if (!record) {
      into.notes.push(NO_PAGE_NOTE(what));
      continue;
    }
    const address = record.fromArchive ? originalOf(record.url) : record.url;
    if (!address) {
      into.notes.push(NO_PAGE_NOTE(what));
      continue;
    }
    if (!(await web.allowed(address))) {
      into.notes.push(ROBOTS_NOTE(what));
      continue;
    }
    const got = await wayback.history(address, { now: input.now, intervalMonths: copyIntervalMonths(input.mode ?? "full"), years: COPY_YEARS });
    if (!got.ok) {
      into.notes.push(got.reason === "busy" || got.reason === "timeout" || got.reason === "network" ? ARCHIVE_DOWN_NOTE(what) : ARCHIVE_NO_LIST_NOTE(what));
      continue;
    }
    if (got.failed.length > 0) into.notes.push(COPIES_FAILED_NOTE(what, got.failed.length));
    const archived = got.pages.filter((page) => page.text.trim());
    if (archived.length === 0) into.notes.push(NO_COPIES_NOTE(what));
    for (const page of archived) {
      into.copies.push({ kind, url: page.snapshotUrl, capturedAt: page.capturedAt, text: cutPageText(page.text).text, fromArchive: true, lang: page.lang });
      into.sources.push({ url: page.snapshotUrl, what: `${what} (web archive copy)` });
    }
    // The page as it is today is the last copy. A page that was itself read from the archive is already one of the copies, or older than them.
    if (!record.fromArchive) into.copies.push({ kind, url: record.url, capturedAt: record.capturedAt, text: record.text, fromArchive: false, lang: record.lang });
  }
  into.copies.sort((a, b) => HISTORY_PAGES.indexOf(a.kind as (typeof HISTORY_PAGES)[number]) - HISTORY_PAGES.indexOf(b.kind as (typeof HISTORY_PAGES)[number]) || a.capturedAt.localeCompare(b.capturedAt));
  return into;
}
