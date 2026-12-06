// What the source adapters share: who we say we are, the pause between requests to one site, and a fetch with a time and a size limit.
// The fetch and the clock are handed in, so that tests use neither the network nor real time.

export const USER_AGENT = "RivalRadar/0.1 (+https://github.com/kashyap1551/rival-radar)";

export type Fetcher = typeof fetch;

export type Clock = { now: () => number; sleep: (ms: number) => Promise<void> };

export const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/**
 * One queue per site: requests with the same key run one after another, and each starts at least `minIntervalMs`
 * after the one before it ENDED.
 */
export function createThrottle(clock: Clock = realClock) {
  const tails = new Map<string, Promise<void>>();
  const lastEnd = new Map<string, number>();

  return function run<T>(key: string, minIntervalMs: number, task: () => Promise<T>): Promise<T> {
    const turn = (tails.get(key) ?? Promise.resolve()).then(async () => {
      const last = lastEnd.get(key);
      if (last !== undefined) {
        const wait = last + minIntervalMs - clock.now();
        if (wait > 0) await clock.sleep(wait);
      }
      try {
        return await task();
      } finally {
        lastEnd.set(key, clock.now());
      }
    });
    // A failed request must not block the ones queued behind it.
    tails.set(
      key,
      turn.then(
        () => undefined,
        () => undefined,
      ),
    );
    return turn;
  };
}

export type Throttle = ReturnType<typeof createThrottle>;

export type RawResponse = { status: number; headers: Headers; body: string; truncated: boolean };

export type FetchFailure = "timeout" | "network";

/** `unsafe` is set when the connection refused the address because it is not a public one (only the safe fetcher does that). */
export type RawResult = ({ ok: true } & RawResponse) | { ok: false; failure: FetchFailure; unsafe?: true };

const DEFAULT_MAX_BYTES = 3 * 1024 * 1024;

async function readCapped(response: Response, maxBytes: number): Promise<{ body: string; truncated: boolean }> {
  if (!response.body) return { body: "", truncated: false };
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.byteLength > maxBytes) {
      chunks.push(value.subarray(0, maxBytes - size));
      truncated = true;
      await reader.cancel();
      break;
    }
    chunks.push(value);
    size += value.byteLength;
  }
  const charset = /charset=["']?([\w-]+)/i.exec(response.headers.get("content-type") ?? "")?.[1] ?? "utf-8";
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(charset);
  } catch {
    decoder = new TextDecoder("utf-8");
  }
  return { body: decoder.decode(Buffer.concat(chunks)), truncated };
}

/** One request. Redirects are NOT followed: the caller decides about every next address. */
export async function fetchRaw(
  fetcher: Fetcher,
  url: string,
  options: { timeoutMs: number; accept?: string; acceptLanguage?: string; maxBytes?: number },
): Promise<RawResult> {
  try {
    const response = await fetcher(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(options.timeoutMs),
      headers: { "User-Agent": USER_AGENT, Accept: options.accept ?? "*/*", ...(options.acceptLanguage ? { "Accept-Language": options.acceptLanguage } : {}) },
    });
    const read = await readCapped(response, options.maxBytes ?? DEFAULT_MAX_BYTES);
    return { ok: true, status: response.status, headers: response.headers, ...read };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    // The safe fetcher refuses a non-public address while connecting (src/lib/sources/safeFetch.ts).
    if (name === "UnsafeAddressError") return { ok: false, failure: "network", unsafe: true };
    return { ok: false, failure: name === "TimeoutError" || name === "AbortError" ? "timeout" : "network" };
  }
}

export const isRedirect = (status: number) => status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
