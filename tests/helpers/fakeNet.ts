import { readFileSync } from "node:fs";
import type { Clock, Fetcher } from "@/lib/sources/http";

// A network and a clock that exist only inside a test.

export const NOW = Date.parse("2026-12-06T12:00:00Z");

export const fixture = (name: string) => readFileSync(`tests/fixtures/${name}`, "utf8");

export function fakeClock(start = NOW) {
  let time = start;
  const sleeps: number[] = [];
  const clock: Clock = {
    now: () => time,
    sleep: async (ms) => {
      sleeps.push(ms);
      time += ms;
    },
  };
  return { clock, sleeps, advance: (ms: number) => void (time += ms) };
}

export type Call = { url: string; init: RequestInit | undefined; at: number };

/** `answer` returns a new Response for an address, or undefined for "no such address" (404). */
export function fakeFetch(answer: (url: string, init?: RequestInit) => Response | Promise<Response> | undefined, now: () => number = () => 0) {
  const calls: Call[] = [];
  const fetcher: Fetcher = async (input, init) => {
    const url = String(input);
    calls.push({ url, init, at: now() });
    return (await answer(url, init)) ?? new Response("not here", { status: 404, headers: { "content-type": "text/html" } });
  };
  return { fetcher, calls };
}

export const htmlResponse = (body: string, status = 200) => new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
export const textResponse = (body: string, status = 200) => new Response(body, { status, headers: { "content-type": "text/plain" } });
export const jsonResponse = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
export const redirectTo = (location: string, status = 301) => new Response(null, { status, headers: { location } });

export const timeoutError = () => Promise.reject(new DOMException("took too long", "TimeoutError"));
export const networkError = () => Promise.reject(new TypeError("fetch failed"));

/** Where names point, for a test: a table of host → addresses. A host that is not in it does not resolve. */
export function fakeResolver(table: Record<string, string[]>) {
  const asked: string[] = [];
  const resolver = async (hostname: string): Promise<string[]> => {
    asked.push(hostname);
    const answer = table[hostname];
    if (!answer) throw Object.assign(new Error(`no such name: ${hostname}`), { code: "ENOTFOUND" });
    return answer;
  };
  return { resolver, asked };
}
