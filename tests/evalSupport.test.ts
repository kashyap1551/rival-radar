import { describe, expect, it } from "vitest";
import { TokenCapError } from "@/lib/ai/budget";
import { AiError, type AnswerRecord } from "@/lib/ai/groq";
import { Ledger } from "@/lib/ai/ledger";
import type { FactsEval } from "@/lib/eval/facts";
import { renderSupportResults, runSupportEval, savedSupportItems, SUPPORT_CHECKS, withUnanswered } from "@/lib/eval/support";

// RR-04, part C: the support check run alone on the claims FACTS-2 saved. No network, no AI: the answers are invented.

const claim = (text: string, quote: string) => ({ field: "plan", text, quote, kind: "fact" });

/** A saved FACTS-2 run in the shape of day0/raw/facts-2.json, cut down to what the check reads. */
const saved = {
  ledger: {},
  stopped: null,
  markets: [
    {
      id: "in",
      name: "India",
      seconds: 1,
      runs: [
        {
          competitor: { name: "Busy", domain: "busy.example.com" },
          outcome: {
            claims: [claim("Start costs ₹5,000.", "Start ₹5,000"), claim("Smart costs ₹8,000.", "Smart ₹8,000"), claim("Power costs ₹12,000.", "Power ₹12,000")],
            dropped: [{ text: "Free for ever.", reason: "not_supported", quote: "Try free" }, { text: "Made up.", reason: "plan_not_in_quote", quote: "x" }],
            counts: { support: { yes: 1, partly: 0, no: 1, unanswered: 2 } },
          },
        },
        { competitor: { name: "Zoho", domain: "zoho.example.com" }, outcome: { claims: [], dropped: [], counts: { support: { yes: 0, partly: 0, no: 0, unanswered: 0 } } } },
        { competitor: { name: "Tally", domain: "tally.example.com" }, outcome: { claims: [claim("Silver costs ₹750.", "Silver ₹750")], dropped: [], counts: { support: { yes: 1, partly: 0, no: 0, unanswered: 0 } } } },
        { competitor: { name: "Ghost", domain: "ghost.example.com" }, outcome: null },
      ],
    },
  ],
} as unknown as FactsEval;

describe("the saved claims", () => {
  it("are the claims FACTS-2 kept and the ones its support check dropped, for each competitor that had any", () => {
    const all = savedSupportItems(saved);
    expect(all.map((c) => [c.name, c.items.length])).toEqual([["Busy", 4], ["Tally", 1]]);
    expect(all[0].items.map((i) => i.text)).toEqual(["Start costs ₹5,000.", "Smart costs ₹8,000.", "Power costs ₹12,000.", "Free for ever."]);
    expect(all[0].before).toEqual({ yes: 1, partly: 0, no: 1, unanswered: 2 });
  });

  it("start with the competitors that had a claim left unanswered", () => {
    expect(withUnanswered(savedSupportItems(saved)).map((c) => c.name)).toEqual(["Busy"]);
  });
});

function fakeAi(answers: unknown[]) {
  const ledger = new Ledger();
  const raw: AnswerRecord[] = [];
  let next = 0;
  return {
    ledger,
    raw,
    ai: {
      chat: async (request: { label: string; schema: { parse: (v: unknown) => unknown } }) => {
        const answer = answers[next++];
        if (answer instanceof Error) throw answer;
        ledger.record("openai/gpt-oss-20b", 700, 100);
        raw.push({ label: request.label, model: "openai/gpt-oss-20b", attempt: 1, finishReason: "stop", usable: true, content: JSON.stringify(answer), whole: JSON.stringify(answer), usage: null, refusal: null });
        return { data: request.schema.parse(answer), model: "openai/gpt-oss-20b" as const, attempts: 1 };
      },
    },
  };
}

describe("the support check run alone", () => {
  it("counts yes, partly, no and not answered for each competitor, and keeps the raw answers", async () => {
    const f = fakeAi([{ checks: [{ n: 1, answer: "yes" }, { n: 2, answer: "yes" }, { n: 4, answer: "no" }] }, { checks: [{ n: 1, answer: "partly" }] }]);
    const run = await runSupportEval({ ai: f.ai as never, ledger: f.ledger, now: () => 0, takeAnswers: () => f.raw.splice(0) }, savedSupportItems(saved));
    expect(run.runs.map((r) => [r.name, r.after])).toEqual([["Busy", { yes: 2, partly: 0, no: 1, unanswered: 1 }], ["Tally", { yes: 0, partly: 1, no: 0, unanswered: 0 }]]);
    expect(run.runs[0].each).toEqual(["yes", "yes", null, "no"]);
    expect(run.runs[0].answers[0].content).toContain('"n":4');
    expect(run.runs[0].tokens).toBe(800);
  });

  it("says why a call ended without an answer, and goes on to the next competitor", async () => {
    const f = fakeAi([new AiError("invalid_answer", "not json"), { checks: [{ n: 1, answer: "yes" }] }]);
    const run = await runSupportEval({ ai: f.ai as never, ledger: f.ledger, now: () => 0 }, savedSupportItems(saved));
    expect(run.runs[0]).toMatchObject({ after: null, stopped: "not json" });
    expect(run.runs[1].after).toEqual({ yes: 1, partly: 0, no: 0, unanswered: 0 });
    expect(run.stopped).toBeNull();
  });

  it("stops everything after the token cap, and says which competitors were not run", async () => {
    const f = fakeAi([new TokenCapError("the support check", 3_000, 2_900)]);
    const run = await runSupportEval({ ai: f.ai as never, ledger: f.ledger, now: () => 0 }, savedSupportItems(saved));
    expect(run.stopped).toContain("support check");
    expect(run.runs.map((r) => r.stopped !== null)).toEqual([true, true]);
    expect(run.runs[1].tokens).toBe(0);
  });

  it("writes before and after side by side, the claims with no answer, and the raw answers", async () => {
    const f = fakeAi([{ checks: [{ n: 1, answer: "yes" }, { n: 2, answer: "yes" }, { n: 4, answer: "no" }] }, { checks: [{ n: 1, answer: "yes" }] }]);
    const run = await runSupportEval({ ai: f.ai as never, ledger: f.ledger, now: () => 0, takeAnswers: () => f.raw.splice(0) }, savedSupportItems(saved));
    const text = renderSupportResults(run, SUPPORT_CHECKS.support2);
    expect(text).toContain("# Support check 2 (every saved claim of FACTS-2, after the fix): results");
    expect(text).toContain("| India | Busy | 4 | 1 / 0 / 1 / 2 | 2 / 0 / 1 / 1 |");
    expect(text).toContain("| all | | 5 | 2 / 0 / 1 / 2 | 3 / 0 / 1 / 1 |");
    expect(text).toContain("Busy: no answer for item 3 of 4.");
    expect(text).toContain('Busy, attempt 1, stopped by "stop", usable: `{"checks"');
    expect(text).toContain("of 7000 allowed");
    expect(SUPPORT_CHECKS.support1.cap + SUPPORT_CHECKS.support2.cap).toBe(10_000);
  });
});
