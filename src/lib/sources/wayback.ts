import { z } from "zod";
import { createFileCache, type Cache } from "./cache";
import { readHtml, type PageContent } from "./html";
import { createThrottle, fetchRaw, isRedirect, realClock, type Clock, type Fetcher, type Throttle } from "./http";
import { createSafeFetcher, type Transport } from "./safeFetch";

// The Wayback Machine: which copies of a page exist (CDX server,
// https://github.com/internetarchive/wayback/blob/master/wayback-cdx-server/README.md), and the page as it was captured
// (the "id_" address, which returns the original page without the archive's own additions). At most one request a second,
// and every answer is kept under .cache/.

export type Snapshot = { timestamp: string; original: string; capturedAt: string };

export type ArchivedPage = PageContent & { timestamp: string; original: string; capturedAt: string; snapshotUrl: string };

export type WaybackFailure = "timeout" | "network" | "busy" | "not_found" | "http_error" | "bad_answer";

const HOST = "web.archive.org";
const DAY = 24 * 60 * 60 * 1000;

export const toTimestamp = (date: Date) => date.toISOString().replace(/\D/g, "").slice(0, 14);

export function capturedAtOf(timestamp: string): string {
  const [, y, mo, d, h, mi, s] = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(timestamp)!;
  return `${y}-${mo}-${d}T${h}:${mi}:${s}Z`;
}

export function monthsBefore(date: Date, months: number): Date {
  const earlier = new Date(date);
  earlier.setUTCMonth(earlier.getUTCMonth() - months);
  return earlier;
}

export function cdxQueryUrl(pageUrl: string, from: Date, to: Date): string {
  const query = new URLSearchParams({
    url: pageUrl,
    output: "json",
    from: toTimestamp(from).slice(0, 8),
    to: toTimestamp(to).slice(0, 8),
    fl: "timestamp,original",
    // One capture a month is plenty to choose from.
    collapse: "timestamp:6",
  });
  query.append("filter", "statuscode:200");
  query.append("filter", "mimetype:text/html");
  return `https://${HOST}/cdx/search/cdx?${query}`;
}

const rowsSchema = z.array(z.array(z.string()));

/** The CDX answer is a list of lists: first the column names, then one row per capture. Nothing found is an empty list. */
export function parseCdxRows(json: unknown): Snapshot[] {
  const rows = rowsSchema.parse(json);
  if (rows.length === 0) return [];
  const [header, ...captures] = rows;
  const time = header.indexOf("timestamp");
  const original = header.indexOf("original");
  if (time === -1 || original === -1) throw new Error("The archive's list of copies has no timestamp or original column.");
  return captures
    .filter((row) => /^\d{14}$/.test(row[time] ?? "") && row[original])
    .map((row) => ({ timestamp: row[time], original: row[original], capturedAt: capturedAtOf(row[time]) }))
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

/**
 * One copy for every `intervalMonths` over the last `years` years: for each wanted date the copy closest to it, if one lies
 * within half an interval. The present is not included: the live page stands for it. Oldest first.
 */
export function pickSnapshots(snapshots: Snapshot[], options: { now: Date; intervalMonths: number; years?: number }): Snapshot[] {
  const { now, intervalMonths, years = 2 } = options;
  const tolerance = (intervalMonths / 2) * 30.44 * DAY;
  const picked = new Map<string, Snapshot>();
  for (let step = Math.floor((years * 12) / intervalMonths); step >= 1; step--) {
    const wanted = monthsBefore(now, step * intervalMonths).getTime();
    const distance = (s: Snapshot) => Math.abs(Date.parse(s.capturedAt) - wanted);
    const best = snapshots.filter((s) => !picked.has(s.timestamp) && distance(s) <= tolerance).sort((a, b) => distance(a) - distance(b))[0];
    if (best) picked.set(best.timestamp, best);
  }
  return [...picked.values()].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

/**
 * Two copies only (RR-14, part E6): the newest one taken before today, and the one nearest to a year before it (at least six months and at most eighteen before). Oldest first.
 */
export function pickYearPair(snapshots: Snapshot[], now: Date): Snapshot[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const before = snapshots.filter((s) => Date.parse(s.capturedAt) < today).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const newest = before.at(-1);
  if (!newest) return [];
  const wanted = monthsBefore(new Date(newest.capturedAt), 12).getTime();
  const distance = (s: Snapshot) => Math.abs(Date.parse(s.capturedAt) - wanted);
  const earlier = before.filter((s) => s !== newest && distance(s) <= 6 * 30.44 * DAY).sort((a, b) => distance(a) - distance(b))[0];
  return earlier ? [earlier, newest] : [newest];
}

export const snapshotUrl = (timestamp: string, original: string) => `https://${HOST}/web/${timestamp}/${original}`;
export const rawSnapshotUrl = (timestamp: string, original: string) => `https://${HOST}/web/${timestamp}id_/${original}`;

type Got = { ok: true; body: string; finalUrl: string } | { ok: false; reason: WaybackFailure };

/**
 * The fetch the archive is asked with (RR-65). It is NOT Node's built-in `fetch`: that adds `Sec-Fetch-Mode: cors` to every request, and archive.org answers every read of a
 * copy that carries it with "429 Too Many Requests" (found on 17 Dec 2026: curl and `node:https` got 200 for the same address; `fetch` got 429, whatever the pause or the other
 * headers, and Node does not let a program change that header). Every copy of every competitor was lost that way. The safe fetcher speaks through `node:https`, which sends none.
 */
export const createArchiveFetcher = (transport?: Transport): Fetcher => createSafeFetcher(transport ? { transport } : {});

export function createWaybackClient(
  options: { fetcher?: Fetcher; transport?: Transport; clock?: Clock; throttle?: Throttle; cache?: Cache; timeoutMs?: number; minIntervalMs?: number; retryDelaysMs?: number[] } = {},
) {
  const fetcher: Fetcher = options.fetcher ?? createArchiveFetcher(options.transport);
  const clock = options.clock ?? realClock;
  const throttle = options.throttle ?? createThrottle(clock);
  const cache = options.cache ?? createFileCache(".cache/wayback");
  const timeoutMs = options.timeoutMs ?? 30_000;
  const minIntervalMs = options.minIntervalMs ?? 1_000;
  const retryDelaysMs = options.retryDelaysMs ?? [5_000, 15_000];

  async function once(address: string): Promise<Got & { retryAfterMs?: number }> {
    let url = address;
    for (let hop = 0; hop <= 5; hop++) {
      const response = await throttle(HOST, minIntervalMs, () => fetchRaw(fetcher, url, { timeoutMs }));
      if (!response.ok) return { ok: false, reason: response.failure };
      const { status } = response;
      if (isRedirect(status)) {
        const next = new URL(response.headers.get("location") ?? "", url);
        // Only ever to the archive itself.
        if (next.hostname !== HOST) return { ok: false, reason: "http_error" };
        next.protocol = "https:";
        url = next.toString();
        continue;
      }
      if (status === 429 || status >= 500) {
        const seconds = Number(response.headers.get("retry-after"));
        return { ok: false, reason: "busy", retryAfterMs: Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 60) * 1000 : undefined };
      }
      if (status === 404) return { ok: false, reason: "not_found" };
      if (status < 200 || status >= 300) return { ok: false, reason: "http_error" };
      return { ok: true, body: response.body, finalUrl: url };
    }
    return { ok: false, reason: "http_error" };
  }

  async function get(address: string): Promise<Got> {
    const kept = await cache.get(address);
    if (kept !== null) {
      const { body, finalUrl } = JSON.parse(kept) as { body: string; finalUrl: string };
      return { ok: true, body, finalUrl };
    }
    for (let attempt = 0; ; attempt++) {
      const got = await once(address);
      if (got.ok) {
        await cache.set(address, JSON.stringify({ body: got.body, finalUrl: got.finalUrl }));
        return got;
      }
      const worthAnotherTry = got.reason === "busy" || got.reason === "timeout" || got.reason === "network";
      if (!worthAnotherTry || attempt >= retryDelaysMs.length) return { ok: false, reason: got.reason };
      await clock.sleep(got.retryAfterMs ?? retryDelaysMs[attempt]);
    }
  }

  async function list(pageUrl: string, range: { from: Date; to: Date }): Promise<{ ok: true; snapshots: Snapshot[] } | { ok: false; reason: WaybackFailure }> {
    const got = await get(cdxQueryUrl(pageUrl, range.from, range.to));
    if (!got.ok) return got;
    try {
      // An answer with nothing at all in it also means "no copies".
      return { ok: true, snapshots: parseCdxRows(got.body.trim() ? JSON.parse(got.body) : []) };
    } catch {
      return { ok: false, reason: "bad_answer" };
    }
  }

  async function read(snapshot: Snapshot): Promise<{ ok: true; page: ArchivedPage } | { ok: false; reason: WaybackFailure }> {
    const got = await get(rawSnapshotUrl(snapshot.timestamp, snapshot.original));
    if (!got.ok) return got;
    // The archive may send us on to a neighbouring capture; its date is the one that counts.
    const timestamp = /\/web\/(\d{14})id_\//.exec(got.finalUrl)?.[1] ?? snapshot.timestamp;
    return {
      ok: true,
      page: {
        ...readHtml(got.body, snapshot.original),
        timestamp,
        original: snapshot.original,
        capturedAt: capturedAtOf(timestamp),
        snapshotUrl: snapshotUrl(timestamp, snapshot.original),
      },
    };
  }

  /** The copies of a page spread over the last years: the ones to compare. */
  async function history(pageUrl: string, choice: { now: Date; intervalMonths: number; years?: number; yearPair?: boolean }) {
    const years = choice.years ?? 2;
    const listed = await list(pageUrl, { from: monthsBefore(choice.now, years * 12 + Math.ceil(choice.intervalMonths / 2)), to: choice.now });
    if (!listed.ok) return { ok: false as const, reason: listed.reason };
    const pages: ArchivedPage[] = [];
    const failed: { timestamp: string; reason: WaybackFailure }[] = [];
    for (const snapshot of choice.yearPair ? pickYearPair(listed.snapshots, choice.now) : pickSnapshots(listed.snapshots, choice)) {
      const result = await read(snapshot);
      if (!result.ok) failed.push({ timestamp: snapshot.timestamp, reason: result.reason });
      else if (!pages.some((page) => page.timestamp === result.page.timestamp)) pages.push(result.page);
    }
    return { ok: true as const, pages, failed };
  }

  /** The newest copy of the last year: used when a site will not let us read it. */
  async function latest(pageUrl: string, now: Date): Promise<{ ok: true; page: ArchivedPage } | { ok: false; reason: WaybackFailure }> {
    const listed = await list(pageUrl, { from: monthsBefore(now, 12), to: now });
    if (!listed.ok) return listed;
    const newest = listed.snapshots.at(-1);
    return newest ? read(newest) : { ok: false, reason: "not_found" };
  }

  return { list, read, history, latest };
}

export type WaybackClient = ReturnType<typeof createWaybackClient>;
