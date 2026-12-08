import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createFileCache, createMemoryCache } from "@/lib/sources/cache";
import { capturedAtOf, cdxQueryUrl, createWaybackClient, parseCdxRows, pickSnapshots, pickYearPair, rawSnapshotUrl } from "@/lib/sources/wayback";
import { fakeClock, fakeFetch, fixture, htmlResponse, jsonResponse, NOW, redirectTo, timeoutError } from "./helpers/fakeNet";

const PAGE = "https://notewell.example.com/pricing";
const CDX = fixture("wayback/cdx.json");
const OLD = fixture("wayback/pricing-old.html");
const snapshots = parseCdxRows(JSON.parse(CDX));
const now = new Date(NOW);

function setUp(answer: (url: string) => Response | Promise<Response> | undefined, cache = createMemoryCache()) {
  const time = fakeClock();
  const net = fakeFetch(answer, time.clock.now);
  return { client: createWaybackClient({ fetcher: net.fetcher, clock: time.clock, cache }), calls: net.calls, time };
}

const usual = (url: string) => (url.includes("/cdx/search/cdx?") ? jsonResponse(CDX) : url.includes("id_/") ? htmlResponse(OLD) : undefined);

describe("the list of copies", () => {
  it("asks for successful HTML copies of the page in a date range, one a month", () => {
    const url = new URL(cdxQueryUrl(PAGE, new Date("2024-09-06T00:00:00Z"), now));
    expect(url.origin + url.pathname).toBe("https://web.archive.org/cdx/search/cdx");
    expect(url.searchParams.get("url")).toBe(PAGE);
    expect(url.searchParams.get("output")).toBe("json");
    expect(url.searchParams.get("from")).toBe("20240906");
    expect(url.searchParams.get("to")).toBe("20261206");
    expect(url.searchParams.getAll("filter")).toEqual(["statuscode:200", "mimetype:text/html"]);
    expect(url.searchParams.get("collapse")).toBe("timestamp:6");
  });

  it("reads the header row and the rows, and an empty answer", () => {
    expect(snapshots).toHaveLength(9);
    expect(snapshots[0]).toEqual({ timestamp: "20241214101500", original: PAGE, capturedAt: "2024-12-14T10:15:00Z" });
    expect(parseCdxRows([])).toEqual([]);
    expect(() => parseCdxRows([["a", "b"], ["1", "2"]])).toThrow();
    expect(capturedAtOf("20260101235959")).toBe("2026-01-01T23:59:59Z");
  });
});

describe("choosing copies", () => {
  it("takes one every six months over two years: four, the live page standing for today", () => {
    const picked = pickSnapshots(snapshots, { now, intervalMonths: 6 });
    expect(picked.map((s) => s.timestamp.slice(0, 6))).toEqual(["202412", "202506", "202512", "202606"]);
  });

  it("takes one a quarter when asked", () => {
    const picked = pickSnapshots(snapshots, { now, intervalMonths: 3 });
    expect(picked.map((s) => s.timestamp.slice(0, 6))).toEqual(["202412", "202503", "202506", "202509", "202512", "202603", "202606", "202609"]);
  });

  it("takes fewer when the archive has gaps, and never the same copy twice", () => {
    const sparse = snapshots.filter((s) => s.timestamp.startsWith("202506"));
    expect(pickSnapshots(sparse, { now, intervalMonths: 6 })).toHaveLength(1);
    expect(pickSnapshots([], { now, intervalMonths: 6 })).toEqual([]);
  });
});

describe("the two copies of a free brief (RR-14, part E6)", () => {
  const months = (list: { timestamp: string }[]) => list.map((s) => s.timestamp.slice(0, 6));

  it("takes the newest copy before today and the one about a year earlier", () => {
    expect(months(pickYearPair(snapshots, now))).toEqual(["202512", "202611"]);
  });

  it("does not take a copy of today, nor one far from a year earlier", () => {
    const at = (day: string) => ({ timestamp: `${day.replace(/-/g, "")}000000`, original: PAGE, capturedAt: `${day}T00:00:00Z` });
    const today = now.toISOString().slice(0, 10);
    expect(pickYearPair([at("2026-05-01"), at(today)], now).map((s) => s.capturedAt.slice(0, 10))).toEqual(["2026-05-01"]);
    expect(months(pickYearPair([at("2024-01-01"), at("2026-05-01")], now))).toEqual(["202605"]);
    expect(pickYearPair([], now)).toEqual([]);
  });
});

describe("the archive client", () => {
  it("fetches the original page, a second apart, and reads it", async () => {
    const { client, calls } = setUp(usual);
    const history = await client.history(PAGE, { now, intervalMonths: 6 });
    if (!history.ok) throw new Error("expected pages");
    expect(history.pages).toHaveLength(4);
    expect(history.failed).toEqual([]);
    expect(history.pages[0].text).toContain("$15 per user a month");
    expect(history.pages[0].snapshotUrl).toBe(`https://web.archive.org/web/20241214101500/${PAGE}`);
    expect(calls[1].url).toBe(rawSnapshotUrl("20241214101500", PAGE));
    expect(calls[1].url).toContain("20241214101500id_/");
    for (let i = 1; i < calls.length; i++) expect(calls[i].at - calls[i - 1].at).toBeGreaterThanOrEqual(1000);
  });

  it("asks for nothing twice", async () => {
    const cache = createMemoryCache();
    const first = setUp(usual, cache);
    await first.client.history(PAGE, { now, intervalMonths: 6 });
    const second = setUp(usual, cache);
    const again = await second.client.history(PAGE, { now, intervalMonths: 6 });
    expect(second.calls).toEqual([]);
    expect(again.ok && again.pages.length).toBe(4);
  });

  it("keeps answers in files, so a later run has them", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "rr-cache-"));
    try {
      const cache = createFileCache(directory);
      expect(await cache.get("k")).toBeNull();
      await cache.set("k", "kept");
      expect(await createFileCache(directory).get("k")).toBe("kept");
      expect((await readdir(directory)).length).toBe(1);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("waits and tries again when the archive is busy or slow, then gives up", async () => {
    let tries = 0;
    const patient = setUp(() => (++tries === 1 ? jsonResponse("busy", 429, { "retry-after": "7" }) : tries === 2 ? timeoutError() : jsonResponse(CDX)));
    expect((await patient.client.list(PAGE, { from: new Date(0), to: now })).ok).toBe(true);
    expect(patient.time.sleeps).toContain(7000);
    expect(patient.time.sleeps).toContain(15000);

    const never = setUp(() => jsonResponse("down", 503));
    expect(await never.client.list(PAGE, { from: new Date(0), to: now })).toEqual({ ok: false, reason: "busy" });
    expect(never.calls).toHaveLength(3);
  });

  it("does not repeat a request for a copy that is not there, and keeps no failure", async () => {
    const cache = createMemoryCache();
    const missing = setUp(() => undefined, cache);
    expect(await missing.client.read(snapshots[0])).toEqual({ ok: false, reason: "not_found" });
    expect(missing.calls).toHaveLength(1);
    expect((await setUp(usual, cache).client.read(snapshots[0])).ok).toBe(true);
  });

  it("follows the archive to a neighbouring copy and takes that copy's date", async () => {
    const { client } = setUp((url) =>
      url.includes("20241214101500id_/") ? redirectTo(`https://web.archive.org/web/20241220000000id_/${PAGE}`, 302) : htmlResponse(OLD),
    );
    const read = await client.read(snapshots[0]);
    expect(read.ok && read.page.capturedAt).toBe("2024-12-20T00:00:00Z");
  });

  it("never follows a redirect away from the archive", async () => {
    const { client, calls } = setUp(() => redirectTo("https://elsewhere.example.net/", 302));
    expect(await client.read(snapshots[0])).toEqual({ ok: false, reason: "http_error" });
    expect(calls).toHaveLength(1);
  });

  it("finds the newest copy of the last year, for a site that turns us away", async () => {
    const { client } = setUp(usual);
    const latest = await client.latest(PAGE, now);
    expect(latest.ok && latest.page.timestamp).toBe("20261125030000");
    const none = setUp(() => jsonResponse("[]"));
    expect(await none.client.latest(PAGE, now)).toEqual({ ok: false, reason: "not_found" });
  });

  it("says so when the list is unreadable", async () => {
    const { client } = setUp(() => htmlResponse("<html>maintenance</html>"));
    expect(await client.list(PAGE, { from: new Date(0), to: now })).toEqual({ ok: false, reason: "bad_answer" });
  });
});
