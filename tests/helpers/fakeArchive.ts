import { EventEmitter } from "node:events";
import type { ClientRequest, IncomingMessage } from "node:http";
import { Readable } from "node:stream";
import type { Transport } from "@/lib/sources/safeFetch";

// A web archive that exists only inside a test, and that behaves the way archive.org did on 17 December 2026 (RR-65): the list of copies is given to anybody, and a request for a
// copy that carries a `Sec-Fetch-Mode` header gets "429 Too Many Requests", while one that does not gets the copy. Node's built-in `fetch` always sends that header and `node:https` never does, so a client
// that is built on `fetch` finds every copy of every competitor unreadable here, as it did in the real run.

/** The 10th of every month from December 2024 to November 2026, as the archive's list gives them. */
export const CAPTURES = Array.from({ length: 24 }, (_, i) => {
  const month = 11 + i; // December 2024 is month 11 of year 2024 counted from 0
  const year = 2024 + Math.floor(month / 12);
  return `${year}${String((month % 12) + 1).padStart(2, "0")}10100000`;
});

export const pageAt = (timestamp: string, original: string) => `<html><head><title>Pricing</title></head><body><h1>Plans</h1><p>Pro plan, $${Number(timestamp.slice(4, 6)) + 20} per month. Copy ${timestamp} of ${original}</p></body></html>`;

export type ArchiveLog = { asked: { url: string; secFetchMode: string | undefined }[]; refused: number; served: number };

/** `blocksBrowserFetch`: left on, the archive refuses the header that Node's `fetch` sends. Off, it serves everyone. */
export function fakeArchive(options: { blocksBrowserFetch?: boolean; capturesOf?: (original: string) => string[] } = {}) {
  const log: ArchiveLog = { asked: [], refused: 0, served: 0 };
  const open: Transport["https"] = (url, request, onResponse) => {
    const emitter = new EventEmitter() as unknown as ClientRequest;
    emitter.end = (() => {
      const headers = request.headers as Record<string, string>;
      const secFetchMode = headers["sec-fetch-mode"];
      log.asked.push({ url: url.toString(), secFetchMode });
      const answer = (status: number, type: string, body: string) =>
        onResponse(Object.assign(Readable.from([Buffer.from(body)]), { statusCode: status, headers: { "content-type": type } }) as unknown as IncomingMessage);
      if (url.hostname !== "web.archive.org") return emitter;
      const isList = url.pathname.startsWith("/cdx/search/cdx");
      if (!isList && secFetchMode !== undefined && options.blocksBrowserFetch !== false) {
        log.refused++;
        answer(429, "text/html", "<!doctype html><title>429 Too Many Requests</title>");
        return emitter;
      }
      if (isList) {
        const original = url.searchParams.get("url") ?? "";
        const stamps = (options.capturesOf ?? (() => CAPTURES))(original);
        log.served++;
        answer(200, "application/json", JSON.stringify([["timestamp", "original"], ...stamps.map((stamp) => [stamp, original])]));
        return emitter;
      }
      const copy = /^\/web\/(\d{14})id_\/(.+)$/.exec(url.pathname + url.search);
      if (!copy) answer(404, "text/html", "not here");
      else {
        log.served++;
        answer(200, "text/html", pageAt(copy[1], copy[2]));
      }
      return emitter;
    }) as ClientRequest["end"];
    return emitter;
  };
  return { transport: { http: open, https: open } satisfies Transport, log };
}
