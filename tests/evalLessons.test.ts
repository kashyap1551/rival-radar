import { describe, expect, it } from "vitest";
import { TokenCapError } from "@/lib/ai/budget";
import { AiError } from "@/lib/ai/groq";
import { Ledger } from "@/lib/ai/ledger";
import { MODELS } from "@/lib/ai/models";
import { lessonsBarsOf, LESSONS_CHECK, numbersRead, recheckLesson, renderLessonsResults, runLessonsEval, savedCompetitors, type LessonsEvalMarket } from "@/lib/eval/lessons";
import type { EvidenceItem } from "@/lib/report/evidence";

// RR-05, part C5: the lessons check's own second reading of rule 7, its bars and its results file, on an invented AI and invented saved files.

const items: EvidenceItem[] = [
  { id: "c001", competitor: "Tally.ERP 9", text: "Plans start at ₹750 a year.", support: "₹750 per year", kind: "fact" },
  { id: "c002", competitor: "Zoho Invoice", text: "A free plan is offered.", support: "Free plan", kind: "reading" },
  { id: "n001", competitor: "Zoho Invoice", text: "Zoho Invoice: 20 App Store reviews about the product were tagged.", support: "", kind: "count" },
];
const shownIds = ["c001", "c002", "n001"];

describe("the check's own reading of rule 7", () => {
  it("reads the numbers that stand alone, one way", () => {
    expect(numbersRead("₹1,000 and $19.00 and 12% of B2B, Q3; v2 and 14-day")).toEqual([1000, 19, 12, 14]);
  });

  it("passes a lesson with 2 valid ids and numbers written in the entries it cites (a competitor's own name counts)", () => {
    const check = recheckLesson({ id: "l1", text: "Tally.ERP 9 starts at ₹750, so undercut it; Zoho Invoice offers a free plan.", claimIds: ["c001", "c002"] }, items, shownIds);
    expect(check).toMatchObject({ passes: true, ids: 2, invalidIds: [], numbersNotFound: [], spelled: false });
    expect(check.cites).toEqual([{ id: "c001", kind: "fact" }, { id: "c002", kind: "reading" }]);
  });

  it("fails a number that is not written, an id that is not on the list, a single id and an id left in the text", () => {
    expect(recheckLesson({ id: "l", text: "Charge ₹500.", claimIds: ["c001", "c002"] }, items, shownIds)).toMatchObject({ passes: false, numbersNotFound: [500] });
    expect(recheckLesson({ id: "l", text: "Free plans win.", claimIds: ["c001", "c009"] }, items, shownIds)).toMatchObject({ passes: false, invalidIds: ["c009"] });
    expect(recheckLesson({ id: "l", text: "Free plans win.", claimIds: ["c001"] }, items, shownIds).passes).toBe(false);
    expect(recheckLesson({ id: "l", text: "Free plans win (c001).", claimIds: ["c001", "c002"] }, items, shownIds).passes).toBe(false);
    // An id that exists but was not shown to the AI is not valid.
    expect(recheckLesson({ id: "l", text: "Free plans win.", claimIds: ["c001", "c002"] }, items, ["c001"]).invalidIds).toEqual(["c002"]);
  });

  it("notes a spelled-out number, which the rule does not read", () => {
    expect(recheckLesson({ id: "l", text: "All three rivals have a free plan.", claimIds: ["c001", "c002"] }, items, shownIds).spelled).toBe(true);
  });
});

const lesson = (n: number) => ({ id: `l${n}`, kind: "gap" as const, text: `Zoho Invoice offers a free plan, so the ${n}th is to match it.`, claimIds: ["c002", "n001"] });
const result = (lessons: ReturnType<typeof lesson>[], over: object = {}) => ({ lessons, rejected: [], written: lessons.length, rewritten: false, rewriteNote: null, players: [{ competitor: "Zoho Invoice", role: "leader" as const, claimIds: ["c002"] }], summary: [], summaryDropped: 0, shownIds, ...over });
const marketRun = (r: ReturnType<typeof result> | null) => ({ id: "in" as const, name: "India", idea: "A GST app.", names: ["Zoho Invoice", "Tally.ERP 9"], items, shown: 3, result: r, problem: null, tokens: 5_000, calls: 1, seconds: 12.3 });

describe("the bars", () => {
  it("bar 1 is at least 5 lessons, bar 2 is all of them passing the second reading, bar 3 is at most 30% dropped", () => {
    const five = lessonsBarsOf(marketRun(result([1, 2, 3, 4, 5].map((n) => ({ ...lesson(n), text: `Zoho Invoice offers a free plan, so match it, take ${"abcde"[n - 1]}.` })))));
    expect(five).toMatchObject({ shown: 5, bar1: true, bar2: true, written: 5, dropped: 0, rate: 0, bar3: true });
    const four = lessonsBarsOf(marketRun(result([1, 2, 3, 4].map((n) => ({ ...lesson(n), text: `Zoho Invoice offers a free plan, so match it, take ${"abcde"[n - 1]}.` })), { written: 6, rejected: [{ text: "x", reasons: ["y"] }, { text: "z", reasons: ["y"] }] })));
    expect(four).toMatchObject({ bar1: false, dropped: 2, bar3: false });
    expect(four.rate).toBeCloseTo(1 / 3);
    const bad = lessonsBarsOf(marketRun(result([{ ...lesson(1), text: "Match the 40 free plans." }])));
    expect(bad.bar2).toBe(false);
  });

  it("cannot show a bar it did not test: no lesson, or none written", () => {
    expect(lessonsBarsOf(marketRun(null))).toMatchObject({ shown: 0, bar1: false, bar2: null, bar3: null, rate: null });
  });
});

describe("the saved files", () => {
  it("joins the three files by domain for a market, and leaves out a file that is missing", () => {
    const facts = { markets: [{ id: "us", runs: [{ competitor: { name: "Otter.ai", domain: "otter.ai", pages: [{ url: "https://otter.ai/", text: "x" }] }, outcome: { claims: [] } }] }] };
    const history = { markets: [{ id: "us", runs: [{ name: "Otter.ai", domain: "otter.ai", outcome: { changes: [] } }, { name: "Gong", domain: "gong.io", outcome: { changes: [] } }] }] };
    const voice = { markets: [{ id: "in", runs: [{ name: "Zoho", domain: "zoho.com", counts: [] }] }] };
    const us = savedCompetitors("us", { facts: facts as never, history: history as never, voice: voice as never });
    expect(us.map((c) => [c.name, Boolean(c.facts), Boolean(c.history), Boolean(c.pages)])).toEqual([["Otter.ai", true, true, true], ["Gong", false, true, false]]);
    expect(savedCompetitors("in", { facts: null, history: null, voice: voice as never }).map((c) => c.name)).toEqual(["Zoho"]);
    expect(savedCompetitors("uk", { facts: null, history: null, voice: null })).toEqual([]);
  });
});

const market: LessonsEvalMarket = {
  id: "in",
  name: "India",
  idea: "A GST billing app.",
  countryNames: "India",
  competitors: [{ name: "Zoho Invoice", domain: "zoho.example.com", facts: { competitor: "Zoho Invoice", domain: "zoho.example.com", claims: [{ field: "free_tier", text: "A free plan is offered.", quote: "Free plan", sourceUrl: "https://zoho.example.com/pricing", capturedAt: "2026-12-06T10:00:00Z", page: "pricing", fromArchive: false, lines: [1, 1], kind: "fact" }, { field: "plan", text: "The Plus plan is ₹749 a month.", plan: "Plus", quote: "Plus ₹749 a month", sourceUrl: "https://zoho.example.com/pricing", capturedAt: "2026-12-06T10:00:00Z", page: "pricing", fromArchive: false, lines: [2, 2], kind: "fact" }], notFound: [], dropped: [], counts: { aiClaims: 2, refusedByCode: 0, movedToNotFound: 0, support: { yes: 2, partly: 0, no: 0, unanswered: 0 }, kept: 2 }, notes: [] } }],
};

function fakeAi(answers: (unknown | Error)[]) {
  const ledger = new Ledger();
  const ai = {
    chat: async (request: { label: string; user: string; schema: { parse: (v: unknown) => unknown } }) => {
      // The second check of each lesson (RR-06): an invented model says "yes" to every lesson.
      if (request.label === "lessons check") {
        ledger.record(MODELS.gptOss20b, 500, 50);
        const n = request.user.match(/^\d+\. LESSON:/gm)?.length ?? 0;
        return { data: request.schema.parse({ checks: Array.from({ length: n }, (_, i) => ({ n: i + 1, answer: "yes" })) }), model: MODELS.gptOss20b, attempts: 1 };
      }
      const next = answers.shift();
      if (next instanceof Error) throw next;
      ledger.record(MODELS.qwen, 3_000, 500);
      return { data: request.schema.parse(next), model: MODELS.qwen, attempts: 1 };
    },
  };
  return { ai: ai as never, ledger };
}

describe("the run", () => {
  it("writes the lessons of each market, counts the tokens of each, and writes the results with a table for the reviewer", async () => {
    const w = fakeAi([{ lessons: [{ kind: "gap", text: "Zoho Invoice offers a free plan, so match it; its Plus plan is ₹749 a month.", claim_ids: ["c001", "c002"] }] }]);
    let time = 0;
    const lines: string[] = [];
    const run = await runLessonsEval({ ai: w.ai, ledger: w.ledger, now: () => (time += 1_000) }, [market], (line) => lines.push(line));
    expect(run.stopped).toBeNull();
    expect(run.markets[0]).toMatchObject({ tokens: 4_050, calls: 2, seconds: 1 });
    expect(run.markets[0].result?.lessons).toHaveLength(1);
    expect(lines[0]).toContain("2 claims, 0 changes");
    const text = renderLessonsResults(run);
    expect(text).toContain("| India | 1 | FAIL | PASS | 1 | 0 | 0.0% | PASS | for the reviewer, below |");
    expect(text).toContain("Reviewer: specific, generic or wrong");
    expect(text).toContain("c001: A free plan is offered.");
    expect(text).toContain("The builder has not rated them");
    expect(text).toContain(`In all: 4050 of ${LESSONS_CHECK.cap} allowed.`);
  });

  it("waits out a short wait that Groq asks for, as the browser does, and asks again; a long wait is the day's allowance and stops it", async () => {
    const answer = { lessons: [{ kind: "gap", text: "Zoho Invoice offers a free plan, so match it; its Plus plan is ₹749 a month.", claim_ids: ["c001", "c002"] }] };
    const waits: number[] = [];
    const waiting = { sleep: async (ms: number) => void waits.push(ms), maxWaitMs: 90_000, maxWaits: 5 };
    const w = fakeAi([new AiError("capacity", "busy", 10_000), new AiError("capacity", "busy", 12_000), answer]);
    const run = await runLessonsEval({ ai: w.ai, ledger: w.ledger, now: () => 0, waiting }, [market], () => {});
    expect(waits).toEqual([11_000, 13_000]);
    expect(run.stopped).toBeNull();
    expect(run.markets[0].result?.lessons).toHaveLength(1);
    const long = fakeAi([new AiError("capacity", "used up", 3_600_000)]);
    const stopped = await runLessonsEval({ ai: long.ai, ledger: long.ledger, now: () => 0, waiting }, [market], () => {});
    expect(stopped.stopped).toContain("Groq refused");
    expect(waits).toHaveLength(2);
    // Five waits and no more.
    const never = fakeAi(Array.from({ length: 8 }, () => new AiError("capacity", "busy", 1_000)));
    expect((await runLessonsEval({ ai: never.ai, ledger: never.ledger, now: () => 0, waiting }, [market], () => {})).stopped).toContain("Groq refused");
    expect(waits).toHaveLength(7);
  });

  it("stops cleanly when the report's cap is reached or Groq refuses for the day, and says which markets were not run", async () => {
    const capped = fakeAi([new TokenCapError("the lessons check", 40_000, 39_000)]);
    const run = await runLessonsEval({ ai: capped.ai, ledger: capped.ledger, now: () => 0 }, [market, { ...market, id: "us", name: "US" }], () => {});
    expect(run.stopped).toContain("token cap");
    expect(run.markets.map((m) => m.problem)).toEqual([expect.stringContaining("token cap"), expect.stringContaining("Not run")]);
    const busy = fakeAi([new AiError("capacity", "The day's allowance is used up", 3_600_000)]);
    const second = await runLessonsEval({ ai: busy.ai, ledger: busy.ledger, now: () => 0 }, [market], () => {});
    expect(second.stopped).toContain("Groq refused");
    expect(renderLessonsResults(second)).toContain("STOPPED");
  });
});
