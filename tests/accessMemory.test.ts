import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApi, ACCESS_HELP } from "@/lib/run/api";
import { storeAccessCode, storedAccessCode } from "@/lib/run/access";
import { ACCESS_HEADER } from "@/lib/access/header";
import { handlePropose } from "@/lib/intake/serve";
import type { ServeDeps } from "@/lib/intake/serve";
import { WRONG_CODE } from "@/lib/intake/serve";
import { StepError } from "@/lib/run/runner";

// RR-06, part D1: the access code lives in the open page only. It is sent with each request, never stored, and a wrong one is refused with a sentence.

const CODE = "invented-access-code-for-tests-0000";

/** A storage that remembers every call, so that a test can say that nothing was written. */
function fakeStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  const calls: string[] = [];
  return {
    calls,
    items,
    storage: {
      getItem: (key: string) => (calls.push(`get ${key}`), items.get(key) ?? null),
      setItem: (key: string, value: string) => (calls.push(`set ${key}`), void items.set(key, value)),
      removeItem: (key: string) => (calls.push(`remove ${key}`), void items.delete(key)),
    },
  };
}

describe("the access code in the open page", () => {
  const local = fakeStorage();
  const session = fakeStorage();
  beforeEach(() => {
    vi.stubGlobal("localStorage", local.storage);
    vi.stubGlobal("sessionStorage", session.storage);
    storeAccessCode("");
    local.calls.length = 0;
    session.calls.length = 0;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is held for the page, without its spaces, and forgotten when it is set to nothing", () => {
    expect(storedAccessCode()).toBe("");
    storeAccessCode(`  ${CODE}  `);
    expect(storedAccessCode()).toBe(CODE);
    storeAccessCode("");
    expect(storedAccessCode()).toBe("");
  });

  it("is never written to localStorage or sessionStorage", () => {
    storeAccessCode(CODE);
    storedAccessCode();
    expect([...local.calls, ...session.calls].filter((call) => call.startsWith("set "))).toEqual([]);
    expect(local.items.size + session.items.size).toBe(0);
  });

  it("removes a code that an older version left in the browser", () => {
    local.items.set("rival-radar-access-code", "left-by-round-one");
    session.items.set("rival-radar-access-code", "left-by-round-two");
    expect(storedAccessCode()).toBe("");
    expect(local.items.has("rival-radar-access-code")).toBe(false);
    expect(session.items.has("rival-radar-access-code")).toBe(false);
  });

  it("goes on when the browser refuses storage", () => {
    const refusing = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); }, removeItem: () => { throw new Error("no"); } };
    vi.stubGlobal("localStorage", refusing);
    vi.stubGlobal("sessionStorage", refusing);
    storeAccessCode(CODE);
    expect(storedAccessCode()).toBe(CODE);
  });
});

describe("the code on each request", () => {
  it("is sent in the header of every request, and nothing is sent for an empty field", async () => {
    const seen: (string | null)[] = [];
    const fetcher = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      seen.push(new Headers(init?.headers).get(ACCESS_HEADER));
      return new Response(JSON.stringify({ ok: true, mode: "full", proposal: {} }), { status: 200 });
    }) as typeof fetch;
    let code = CODE;
    const api = createApi({ code: () => code, fetcher });
    await api.check({ domain: "acme.example.com" });
    code = "";
    await api.check({ domain: "acme.example.com" });
    expect(seen).toEqual([CODE, null]);
  });

  it("is refused with a clear sentence when it is wrong, the page is told to forget it, and the step says what to do", async () => {
    const deps = { accessCode: CODE, groqKey: "invented", tavilyKey: undefined, web: {} } as unknown as ServeDeps;
    const fetcher = (async (_input: RequestInfo | URL, init?: RequestInit) =>
      handlePropose(new Request("http://localhost/api/run/propose", { method: "POST", headers: new Headers(init?.headers), body: init?.body as string }), deps)) as typeof fetch;
    let refused = 0;
    const api = createApi({ code: () => "a-wrong-code-that-is-24-chars", fetcher, onAccessRefused: () => void refused++ });
    const error = await api.propose({ idea: "An invoicing app for small shops.", countries: ["US"], usedTokens: 0 }).catch((e) => e);
    expect(error).toBeInstanceOf(StepError);
    expect((error as StepError).message).toBe(`${WRONG_CODE} ${ACCESS_HELP}`);
    expect(WRONG_CODE).toBe("That access code is not right.");
    expect((error as StepError).options.refused).toBe(false);
    expect(refused).toBe(1);
  });
});
