import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCESS_HEADER } from "@/lib/access/header";
import { createCodeLock, LOCK_MS, TOO_MANY_WRONG_CODES, WRONG_CODES_BEFORE_LOCK } from "@/lib/access/lockout";
import { handleBattlecards } from "@/lib/battlecards/serve";
import { handlePages, handleFacts } from "@/lib/facts/serve";
import { handleHistory } from "@/lib/history/serve";
import { handleVerdict } from "@/lib/brief/serve";
import { guard, handleCheck, handleConfirm, handlePropose, TOO_MANY_CHECKS, WRONG_CODE, type ServeDeps } from "@/lib/intake/serve";
import { handleOffer } from "@/lib/offer/serve";
import { handleLessons } from "@/lib/report/serve";
import { handleSelling } from "@/lib/selling/serve";
import { handleReviews, handleTags } from "@/lib/voice/serve";

// RR-11, part C1: the access code is the first thing every route looks at, before its body, its limit and any provider. Every route is asked with no code, a wrong code, a right code and
// from a locked address. Nothing here calls the network or the AI: the providers are stubs that fail the test if they are touched.

const CODE = "invented-access-code-for-tests-0000";
const WRONG = "a-wrong-code-that-is-long-enough-00";

type Handler = (request: Request, deps: ServeDeps) => Promise<Response>;

/** Every route that reads a website, asks the AI or searches, with the file that serves it. */
const ROUTES: { route: string; file: string; handle: Handler; limiter: keyof ServeDeps | null }[] = [
  { route: "propose", file: "intake/serve.ts", handle: handlePropose, limiter: "proposeLimiter" },
  { route: "check", file: "intake/serve.ts", handle: handleCheck, limiter: "checkLimiter" },
  { route: "confirm", file: "intake/serve.ts", handle: handleConfirm, limiter: null },
  { route: "pages", file: "facts/serve.ts", handle: handlePages, limiter: "pagesLimiter" },
  { route: "facts", file: "facts/serve.ts", handle: handleFacts, limiter: "factsLimiter" },
  { route: "history", file: "history/serve.ts", handle: handleHistory, limiter: "historyLimiter" },
  { route: "reviews", file: "voice/serve.ts", handle: handleReviews, limiter: "reviewsLimiter" },
  { route: "tags", file: "voice/serve.ts", handle: handleTags, limiter: "tagsLimiter" },
  { route: "offer", file: "offer/serve.ts", handle: handleOffer, limiter: "offerLimiter" },
  { route: "selling", file: "selling/serve.ts", handle: handleSelling, limiter: "sellingLimiter" },
  { route: "lessons", file: "report/serve.ts", handle: handleLessons, limiter: "lessonsLimiter" },
  { route: "verdict", file: "brief/serve.ts", handle: handleVerdict, limiter: "verdictLimiter" },
  { route: "battlecards", file: "battlecards/serve.ts", handle: handleBattlecards, limiter: "battlecardsLimiter" },
];

const touched: string[] = [];
const refusingLimiter = { take: () => ({ ok: false as const, retryAfterMs: 90_000 }) };
const fail = (what: string) => () => {
  touched.push(what);
  throw new Error(`${what} must not be touched by the gate`);
};

const depsOf = (over: Partial<ServeDeps> = {}): ServeDeps => ({
  accessCode: CODE,
  groqKey: undefined,
  tavilyKey: undefined,
  web: { read: fail("the website reader"), robots: fail("the website reader") } as unknown as ServeDeps["web"],
  fetcher: fail("the network") as unknown as ServeDeps["fetcher"],
  ...over,
});

/** A request with an empty body, which no route can use: a route that gets as far as its body answers "invalid" (400). */
const request = (code: string | null, address = "203.0.113.7") =>
  new Request("http://localhost/api/run/x", { method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": address, ...(code ? { [ACCESS_HEADER]: code } : {}) }, body: "{}" });

const read = async (response: Response) => ({ status: response.status, answer: (await response.json()) as { ok: boolean; kind?: string; message?: string } });

describe.each(ROUTES)("the $route route", ({ handle, limiter }) => {
  it("lets a request with no code through to its own checks (the free brief), and calls nothing", async () => {
    const { status, answer } = await read(await handle(request(null), depsOf({ codeLock: createCodeLock() })));
    expect(status).toBe(400);
    expect(answer).toMatchObject({ ok: false, kind: "invalid" });
    expect(touched).toEqual([]);
  });

  it("refuses a wrong code with 401 before it reads the body or counts the visitor against its limit", async () => {
    const limited = limiter ? { [limiter]: refusingLimiter } : {};
    const { status, answer } = await read(await handle(request(WRONG), depsOf({ codeLock: createCodeLock(), ...limited })));
    expect(status).toBe(401);
    expect(answer).toEqual(expect.objectContaining({ ok: false, kind: "access", message: WRONG_CODE }));
    expect(touched).toEqual([]);
  });

  it("lets a right code through to its own checks", async () => {
    const { status, answer } = await read(await handle(request(CODE), depsOf({ codeLock: createCodeLock() })));
    expect(status).toBe(400);
    expect(answer.kind).toBe("invalid");
  });

  it("locks an address after ten wrong codes, refuses a right code from it, and leaves other addresses alone", async () => {
    let now = 1_000_000;
    const deps = depsOf({ codeLock: createCodeLock({ now: () => now }) });
    for (let i = 1; i < WRONG_CODES_BEFORE_LOCK; i++) expect((await handle(request(`${WRONG}${i}`), deps)).status).toBe(401);
    const tenth = await handle(request(WRONG), deps);
    expect(tenth.status).toBe(429);
    expect(await tenth.json()).toMatchObject({ ok: false, kind: "locked", message: TOO_MANY_WRONG_CODES });
    expect(Number(tenth.headers.get("retry-after"))).toBe(LOCK_MS / 1000);

    // Locked: a right code does not open it, and the answer says how long to wait (without the code having been looked at).
    now += 60_000;
    const right = await handle(request(CODE), deps);
    expect(right.status).toBe(429);
    expect(await right.json()).toMatchObject({ kind: "locked", message: "Too many wrong codes. Try again in 15 minutes." });
    expect(Number(right.headers.get("retry-after"))).toBe(LOCK_MS / 1000 - 60);
    // A request with no code is not a guess, so it goes on as the free brief; another address is not locked.
    expect((await handle(request(null), deps)).status).toBe(400);
    expect((await handle(request(CODE, "198.51.100.9"), deps)).status).toBe(400);
    expect((await handle(request(WRONG, "198.51.100.9"), deps)).status).toBe(401);

    // After 15 minutes the address may try again.
    now += LOCK_MS;
    expect((await handle(request(CODE), deps)).status).toBe(400);
    expect(touched).toEqual([]);
  });
});

describe("the gate", () => {
  it("is the first line of every route's handler, before the limit and before the body", () => {
    const sources = new Map<string, string>();
    for (const { file } of ROUTES) if (!sources.has(file)) sources.set(file, readFileSync(`src/lib/${file}`, "utf8"));
    for (const { route, file, handle } of ROUTES) {
      const name = handle.name;
      const text = sources.get(file)!;
      const at = text.indexOf(`export async function ${name}(`);
      expect(at, `${name} is in ${file}`).toBeGreaterThan(-1);
      const body = text.slice(text.indexOf("{", at) + 1);
      const code = body.split("\n").filter((line) => line.trim() && !line.trim().startsWith("//"));
      expect(code[0].trim(), `${route}: the first line`).toBe("const gate = guard(request, deps);");
      expect(code[1].trim()).toBe('if ("response" in gate) return gate.response;');
    }
  });

  it("covers every route there is: a new route must be added to this list", () => {
    const routes = readdirSync("src/app/api/run", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    expect(routes).toEqual(ROUTES.map((r) => r.route).sort());
    // Each route file hands the request to a handler of the list and to nothing else.
    for (const { route, handle } of ROUTES) {
      const file = readFileSync(`src/app/api/run/${route}/route.ts`, "utf8");
      expect(file, route).toContain(`${handle.name}(request, realServeDeps())`);
    }
  });

  it("counts a wrong code only when a code is configured, and a right code clears the count", () => {
    const lock = createCodeLock();
    const wrong = () => guard(request(WRONG), { accessCode: CODE, codeLock: lock });
    for (let i = 0; i < WRONG_CODES_BEFORE_LOCK - 1; i++) wrong();
    expect(guard(request(CODE), { accessCode: CODE, codeLock: lock })).toEqual({ mode: "full" });
    // The nine wrong codes were forgotten: nine more do not lock.
    for (let i = 0; i < WRONG_CODES_BEFORE_LOCK - 1; i++) expect(wrong()).toMatchObject({ response: expect.anything() });
    expect(lock.lockedFor("203.0.113.7")).toBeNull();
    // A server with no code set has nothing to guess: a code that is sent counts for nothing.
    for (let i = 0; i < 30; i++) expect(guard(request(WRONG), { accessCode: undefined, codeLock: lock })).toEqual({ mode: "brief" });
    expect(lock.lockedFor("203.0.113.7")).toBeNull();
  });

  it("keeps the words of the limit of requests apart from the words of the lock", () => {
    expect(TOO_MANY_CHECKS).not.toBe(TOO_MANY_WRONG_CODES);
    expect(TOO_MANY_WRONG_CODES).toBe("Too many wrong codes. Try again in 15 minutes.");
  });
});

describe("the lock", () => {
  it("counts wrong codes within 15 minutes only", () => {
    let now = 0;
    const lock = createCodeLock({ now: () => now });
    for (let i = 0; i < 9; i++) expect(lock.wrong("a")).toBeNull();
    now += LOCK_MS + 1;
    // The nine are older than the window: they are not counted, so nine more do not lock.
    for (let i = 0; i < 9; i++) expect(lock.wrong("a")).toBeNull();
    expect(lock.wrong("a")).toBe(LOCK_MS);
    expect(lock.lockedFor("a")).toBe(LOCK_MS);
    expect(lock.lockedFor("b")).toBeNull();
    now += LOCK_MS;
    expect(lock.lockedFor("a")).toBeNull();
  });

  it("forgets the oldest visitor rather than growing without end", () => {
    const lock = createCodeLock({ maxVisitors: 3 });
    for (const visitor of ["a", "b", "c", "d"]) lock.wrong(visitor);
    for (let i = 0; i < WRONG_CODES_BEFORE_LOCK; i++) lock.wrong("a");
    expect(lock.lockedFor("a")).not.toBeNull();
  });
});
