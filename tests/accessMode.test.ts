import { afterEach, describe, expect, it, vi } from "vitest";
import { createApi } from "@/lib/run/api";
import { storeAccessCode, storedAccessCode } from "@/lib/run/access";
import { asBrief, needsCode } from "@/lib/run/mode";
import { newRun } from "@/lib/run/runner";
import { emptyStep } from "@/lib/run/steps";
import { STEP_IDS, tokensOf, type RunRecord, type StepId, type StepStatus } from "@/lib/run/types";
import type { Proposal } from "@/lib/intake/types";

// RR-02, part A2: the access code lives in the tab, and a full report opened without it asks again. No browser: storage is invented.

function fakeStorage(start: Record<string, string> = {}) {
  const kept = new Map(Object.entries(start));
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
    kept,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("where the access code is kept", () => {
  it("in the tab (sessionStorage), never in localStorage", () => {
    const session = fakeStorage();
    const local = fakeStorage();
    vi.stubGlobal("sessionStorage", session);
    vi.stubGlobal("localStorage", local);
    storeAccessCode("  the-code  ");
    expect(storedAccessCode()).toBe("the-code");
    expect(session.kept.get("rival-radar-access-code")).toBe("the-code");
    expect(local.kept.size).toBe(0);
    storeAccessCode("");
    expect(storedAccessCode()).toBe("");
  });

  it("removes a code that RR-01 left in localStorage, and does not use it", () => {
    const session = fakeStorage();
    const local = fakeStorage({ "rival-radar-access-code": "left-by-rr-01" });
    vi.stubGlobal("sessionStorage", session);
    vi.stubGlobal("localStorage", local);
    expect(storedAccessCode()).toBe("");
    expect(local.kept.size).toBe(0);
  });

  it("works when the browser refuses storage: no code is kept and nothing breaks", () => {
    const refusing = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    vi.stubGlobal("sessionStorage", refusing);
    vi.stubGlobal("localStorage", refusing);
    expect(() => storeAccessCode("x")).not.toThrow();
    expect(storedAccessCode()).toBe("");
  });
});

const proposal = (n: number, ticked = true): Proposal => ({
  company: `Company ${n}`,
  product: `Product ${n}`,
  domain: `p${n}.example.com`,
  productPage: `https://p${n}.example.com/product`,
  reason: "Competes.",
  origin: "ai",
  check: { ok: true, sources: [] },
  ticked,
});

function report(mode: "full" | "brief", over: Partial<Record<StepId, StepStatus>> = {}): RunRecord {
  const run = newRun({ id: "r", idea: "An idea of more than twenty characters.", countries: ["US"], mode, now: 0 });
  const steps = { ...run.steps };
  for (const id of STEP_IDS) steps[id] = { ...emptyStep(), status: over[id] ?? "waiting", tokens: id === "propose" ? 1500 : id === "pages" ? 300 : 0 };
  return { ...run, steps, proposals: [1, 2, 3, 4, 5, 6, 7].map((n) => proposal(n, n <= 6)) };
}

describe("when a report has to ask for the code", () => {
  it("only a full report with work still to do, and no code in this tab", () => {
    const working = report("full", { propose: "done", confirm: "needs_you" });
    expect(needsCode(working, "")).toBe(true);
    expect(needsCode(working, "   ")).toBe(true);
    expect(needsCode(working, "a-code")).toBe(false);
    expect(needsCode(report("brief", { propose: "done", confirm: "needs_you" }), "")).toBe(false);
    const finished = Object.fromEntries(STEP_IDS.map((id) => [id, "done"])) as Record<StepId, StepStatus>;
    expect(needsCode(report("full", finished), "")).toBe(false);
    // A step that stopped is still work to do.
    expect(needsCode(report("full", { propose: "failed" }), "")).toBe(true);
  });
});

describe("continuing as the free brief", () => {
  it("before the competitors are confirmed: the mode changes and at most 3 stay ticked", () => {
    const run = report("full", { propose: "done", confirm: "needs_you" });
    const brief = asBrief(run);
    expect(brief.mode).toBe("brief");
    expect(brief.proposals.filter((p) => p.ticked).map((p) => p.product)).toEqual(["Product 1", "Product 2", "Product 3"]);
    expect(brief.proposals).toHaveLength(7);
    expect(brief.steps).toEqual(run.steps);
    expect(brief.confirmed).toBeNull();
  });

  it("after they are confirmed: the choice of exactly 3 is asked for again, and the tokens used stay counted", () => {
    const run = {
      ...report("full", { propose: "done", confirm: "done", pages: "done", history: "running" }),
      confirmed: [1, 2, 3, 4, 5, 6].map((n) => ({ company: `Company ${n}`, product: `Product ${n}`, domain: `p${n}.example.com`, productPage: `https://p${n}.example.com/product`, reason: "Competes." })),
    };
    const brief = asBrief(run);
    expect(brief.mode).toBe("brief");
    expect(brief.confirmed).toBeNull();
    expect(brief.steps.propose.status).toBe("done");
    expect(brief.steps.confirm.status).toBe("needs_you");
    for (const id of ["pages", "history", "facts", "reviews", "tags", "verify", "lessons", "assemble"] as const) expect(brief.steps[id].status).toBe("waiting");
    expect(brief.steps.pages.tokens).toBe(300);
    expect(tokensOf(brief)).toBe(tokensOf(run));
    expect(brief.proposals.filter((p) => p.ticked)).toHaveLength(3);
  });

  it("leaves a brief as it is", () => {
    const run = report("brief", { propose: "done", confirm: "needs_you" });
    expect(asBrief(run)).toBe(run);
  });
});

describe("a code the server does not accept", () => {
  it("is reported to the page, so that it can ask again", async () => {
    let refused = 0;
    const fetcher: typeof fetch = async () => new Response(JSON.stringify({ ok: false, kind: "access", message: "That access code is not right.", tokens: 0 }), { status: 401, headers: { "content-type": "application/json" } });
    const api = createApi({ code: () => "wrong", fetcher, onAccessRefused: () => void refused++ });
    await expect(api.confirm({ confirmed: [] })).rejects.toThrow("That access code is not right. Enter it again above, or leave it empty to continue as a free brief.");
    expect(refused).toBe(1);
  });
});
