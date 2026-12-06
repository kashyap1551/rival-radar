import { describe, expect, it } from "vitest";
import { createApi } from "@/lib/run/api";
import { asBrief, needsCode } from "@/lib/run/mode";
import { newRun } from "@/lib/run/runner";
import { emptyStep } from "@/lib/run/steps";
import { STEP_IDS, tokensOf, type RunRecord, type StepId, type StepStatus } from "@/lib/run/types";
import type { Proposal } from "@/lib/intake/types";

// RR-02, part A2: a full report opened without the access code asks again. Where the code is held (the page's memory only, RR-06) is tested in accessMemory.test.ts.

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
