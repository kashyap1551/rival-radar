import { request as httpRequest, type IncomingMessage, type RequestOptions } from "node:http";
import { request as httpsRequest } from "node:https";
import { PassThrough, Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createBrotliDecompress, createGunzip } from "node:zlib";
import type { Fetcher } from "./http";
import { guardedLookup, realResolver, UnsafeAddressError, type Resolver } from "./resolve";

// A `fetch` for addresses that came from an AI or a user. It never follows a redirect (the caller checks every next address), speaks
// only http and https on ports 80 and 443, and connects only to public addresses: the check is made inside the connection's own
// address lookup, so the address that was checked is the address that is used. Node's built-in fetch gives no such hook.

type Open = (url: URL, options: RequestOptions, onResponse: (response: IncomingMessage) => void) => ReturnType<typeof httpRequest>;

export type Transport = { http: Open; https: Open };

const realTransport: Transport = {
  http: (url, options, onResponse) => httpRequest(url, options, onResponse),
  https: (url, options, onResponse) => httpsRequest(url, options, onResponse),
};

const NO_BODY = new Set([204, 205, 304]);

const addressOf = (input: Parameters<Fetcher>[0]) => new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);

export function createSafeFetcher(options: { resolver?: Resolver; transport?: Transport } = {}): Fetcher {
  const lookup = guardedLookup(options.resolver ?? realResolver);
  const transport = options.transport ?? realTransport;

  return (input, init) =>
    new Promise<Response>((resolve, reject) => {
      const url = addressOf(input);
      const portOk = url.port === "" || url.port === "80" || url.port === "443";
      if ((url.protocol !== "http:" && url.protocol !== "https:") || !portOk || url.username || url.password) return reject(new UnsafeAddressError(url.hostname));

      const headers = Object.fromEntries(new Headers(init?.headers));
      headers["accept-encoding"] = "gzip, br";
      const open = url.protocol === "https:" ? transport.https : transport.http;
      const request = open(url, { method: init?.method ?? "GET", headers, lookup, signal: init?.signal ?? undefined }, (incoming) => {
        const status = incoming.statusCode ?? 0;
        const encoding = String(incoming.headers["content-encoding"] ?? "").toLowerCase();
        const decoder = encoding === "gzip" || encoding === "x-gzip" ? createGunzip() : encoding === "br" ? createBrotliDecompress() : null;

        const answer = new Headers();
        for (const [name, value] of Object.entries(incoming.headers)) {
          // The body is decoded below, so these two no longer describe it.
          if (value === undefined || (decoder && (name === "content-encoding" || name === "content-length"))) continue;
          for (const one of Array.isArray(value) ? value : [value]) answer.append(name, one);
        }

        try {
          if (NO_BODY.has(status)) {
            incoming.resume();
            return resolve(new Response(null, { status, headers: answer }));
          }
          let body: Readable = incoming;
          if (decoder) {
            const out = new PassThrough();
            // A broken or cut-off stream ends the body with an error; whoever reads it sees that.
            void pipeline(incoming, decoder, out).catch((error: unknown) => out.destroy(error instanceof Error ? error : new Error("decoding failed")));
            body = out;
          }
          resolve(new Response(Readable.toWeb(body) as ReadableStream<Uint8Array>, { status, headers: answer }));
        } catch (error) {
          incoming.destroy();
          reject(error);
        }
      });
      request.on("error", reject);
      request.end();
    });
}
