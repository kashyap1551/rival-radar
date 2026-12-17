import { describe, expect, it } from "vitest";
import { archiveClients } from "@/lib/intake/deps";
import { readCopies, COPIES_FAILED_NOTE } from "@/lib/history/copies";
import type { PageRecord } from "@/lib/facts/types";
import { createWaybackClient } from "@/lib/sources/wayback";
import { fakeClock } from "./helpers/fakeNet";
import { fakeArchive } from "./helpers/fakeArchive";
import { takeBlockedAttempts } from "./setup/networkGuard";

// RR-65, part 3: in the first real run of the restaurant-scheduling idea every competitor ended with "8 archived copies could not be read". The cause: the archive client was built
// on Node's own `fetch`, which sends `Sec-Fetch-Mode: cors`, and archive.org answers a read of a copy that carries it with 429 (curl and node:https got 200 for the same address).
// These tests build the archive clients the way the server does (`archiveClients`), against a fake archive that refuses that header, so that a client that goes back to `fetch`
// loses every copy of every competitor here, and the tests fail. No network.

const NOW = new Date("2026-12-06T12:00:00Z");
const COMPETITORS = ["7shifts.com", "joinhomebase.com", "getsling.com", "zoomshift.com", "wheniwork.com", "deputy.com", "connecteam.com"];

const record = (domain: string, kind: "home" | "pricing"): PageRecord => ({
  kind,
  url: `https://${domain}/${kind === "home" ? "" : "pricing"}`,
  capturedAt: NOW.toISOString(),
  text: `${kind} page of ${domain}`,
  fromArchive: false,
  lang: "en",
});

function clientsAgainst(archive: ReturnType<typeof fakeArchive>) {
  const { clock } = fakeClock();
  return archiveClients({ transport: archive.transport, clock });
}

describe("the web archive is read the way it allows (RR-65)", () => {
  it("reads the copies of every competitor, and says nothing could not be read", async () => {
    const archive = fakeArchive();
    const { historyWayback } = clientsAgainst(archive);
    const web = { allowed: async () => true };

    const results = [];
    for (const domain of COMPETITORS) {
      results.push({ domain, out: await readCopies({ domain, pages: [record(domain, "home"), record(domain, "pricing")], now: NOW }, { web, wayback: historyWayback }) });
    }

    // The guard of the whole run: if the archive gave no history to anybody, this is the line that fails.
    const withHistory = results.filter((r) => r.out.copies.some((c) => c.fromArchive));
    expect(withHistory.length, "no competitor got any archived copy").toBeGreaterThan(0);
    for (const { domain, out } of results) {
      const archived = out.copies.filter((c) => c.fromArchive && c.kind === "pricing");
      expect(archived.length, `${domain}: pricing copies`).toBe(8);
      expect(out.notes.filter((n) => /could not be read|did not answer|gave no list/.test(n)), `${domain}: notes`).toEqual([]);
    }
    expect(archive.log.refused).toBe(0);
    expect(takeBlockedAttempts()).toEqual([]);
  });

  it("sends no Sec-Fetch header to the archive", async () => {
    const archive = fakeArchive();
    const { wayback, historyWayback } = clientsAgainst(archive);
    // Another address than the other tests read: the history route's cache lives as long as the process, and a kept answer is not asked for again.
    await historyWayback.history("https://header-check.example.com/pricing", { now: NOW, intervalMonths: 3, years: 2 });
    await wayback.latest("https://header-check.example.com/pricing", NOW);
    expect(archive.log.asked.length).toBeGreaterThan(8);
    expect(archive.log.asked.filter((a) => a.secFetchMode !== undefined)).toEqual([]);
  });

  it("would lose every copy through Node's own fetch: the real run's \"8 archived copies could not be read\"", async () => {
    // A client given a fetch that sends the header Node's adds meets the same refusal in this fake archive as in the real one.
    const archive = fakeArchive();
    const viaFetch: typeof fetch = (input, init) =>
      new Promise<Response>((resolve) => {
        const headers = { ...Object.fromEntries(new Headers(init?.headers)), "sec-fetch-mode": "cors" };
        archive.transport.https(new URL(String(input)), { headers }, (incoming) => {
          const chunks: Buffer[] = [];
          incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
          incoming.on("end", () => resolve(new Response(Buffer.concat(chunks).toString("utf8"), { status: incoming.statusCode ?? 0 })));
        }).end();
      });
    const { clock } = fakeClock();
    const wayback = createWaybackClient({ fetcher: viaFetch, clock, retryDelaysMs: [3_000] });
    const out = await readCopies({ domain: "7shifts.com", pages: [record("7shifts.com", "pricing")], now: NOW }, { web: { allowed: async () => true }, wayback });
    expect(out.notes).toContain(COPIES_FAILED_NOTE("pricing page", 8));
    expect(out.copies.filter((c) => c.fromArchive)).toEqual([]);
    expect(archive.log.refused).toBeGreaterThanOrEqual(8);
  });
});
