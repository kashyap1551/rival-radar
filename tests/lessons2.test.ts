import { describe, expect, it } from "vitest";
import { askEntry, type AskEntry } from "@/lib/ai/answers";
import { usageOf, type AnswerRecord } from "@/lib/ai/groq";
import { barsOf, countAsk, diagnose, fixReading, LESSONS2_CAP, lessonsInputOf, renderLessons2, shapeOf, THINKING_HALF, type Lessons2Run } from "@/lib/samples/lessons2";
import { LESSONS, readRun } from "./helpers/reportRun";

// RR-09, part B: LESSONS-2 (docs/evals/LESSONS-2.md). The rule is read the same way every time; the results show counts and tokens, never the words of an answer. Invented answers; no network, no AI.

const record = (over: Partial<AnswerRecord> = {}): AnswerRecord => ({ label: "lessons", model: "qwen/qwen3.8-27b", attempt: 1, finishReason: "length", usable: false, content: "", whole: "", usage: null, refusal: null, ...over });
const usage = (reasoning: number | null, completion = 3_500) => usageOf({ prompt_tokens: 4_400, completion_tokens: completion, total_tokens: 4_400 + completion, ...(reasoning === null ? {} : { completion_tokens_details: { reasoning_tokens: reasoning } }) });
const entry = (over: Partial<AnswerRecord> = {}): AskEntry => askEntry(record(over), new Date("2026-12-07T05:00:00Z"));

describe("the shape of a raw answer, in counts", () => {
  it("shows a whole answer as valid, with its lessons counted", () => {
    const whole = JSON.stringify({ lessons: [{ kind: "gap", text: "One.", claim_ids: ["c001", "c002"] }, { kind: "copy", text: "Two.", claim_ids: ["c001", "c003"] }], players: [], summary: [] });
    expect(shapeOf(whole)).toMatchObject({ reads: "valid", startsWithBrace: true, endsWithBrace: true, depthAtEnd: 0, endsInString: false, lessonsBegun: 2, distinctTexts: 2 });
  });

  it("shows a cut-off answer: open braces left at the end, and a sentence cut in the middle", () => {
    const whole = '{"lessons":[{"kind":"gap","text":"Tally is the only one that';
    expect(shapeOf(whole)).toMatchObject({ reads: "not valid JSON", endsWithBrace: false, depthAtEnd: 3, endsInString: true, lessonsBegun: 1 });
  });

  it("shows an answer that repeats itself: more lessons begun than different texts", () => {
    const one = '{"kind":"gap","text":"The same sentence.","claim_ids":["c001","c002"]}';
    const shape = shapeOf(`{"lessons":[${[one, one, one, one].join(",")},{"kind":"gap","text":"The same sent`);
    expect(shape.lessonsBegun).toBe(5);
    expect(shape.distinctTexts).toBe(1);
  });

  it("tells text before the JSON, and the right JSON in the wrong shape", () => {
    expect(shapeOf('Here are the lessons: {"lessons":[]}')).toMatchObject({ startsWithBrace: false, reads: "not valid JSON" });
    expect(shapeOf('{"advice":[]}').reads).toBe("wrong shape");
  });
});

describe("the rule of LESSONS-2, read from the first ask", () => {
  it("R1: cut off at the limit, with thinking using more than half of it", () => {
    const v = diagnose([entry({ usage: usage(2_100) })]);
    expect(THINKING_HALF).toBe(1_750);
    expect(v).toMatchObject({ rule: "R1", thinking: 2_100 });
    expect(v.next).toContain("thinking off");
    // The edge: exactly half is not more than half.
    expect(diagnose([entry({ usage: usage(1_750) })]).rule).toBe("R2");
    expect(diagnose([entry({ usage: usage(1_751) })]).rule).toBe("R1");
  });

  it("R2: cut off at the limit, with thinking at most half of it: no fix is named", () => {
    const v = diagnose([entry({ usage: usage(0), whole: "x".repeat(12_000) })]);
    expect(v.rule).toBe("R2");
    expect(v.next).toContain("names no fix");
  });

  it("R3: not cut off and not usable (not valid JSON): nothing is built", () => {
    const v = diagnose([entry({ finishReason: "stop", usable: false, whole: "Sure, here you go", usage: usage(0, 900) })]);
    expect(v.rule).toBe("R3");
    expect(v.next).toContain("nothing is built");
  });

  it("R4: the first ask was used, so the failure did not repeat", () => {
    expect(diagnose([entry({ finishReason: "stop", usable: true, usage: usage(0, 1_200) })]).rule).toBe("R4");
  });

  it("R0: no answer, or a cut-off answer with no count, gives no verdict", () => {
    expect(diagnose([]).rule).toBe("R0");
    expect(diagnose([entry({ usage: null })]).rule).toBe("R0");
  });

  it("reads the first ask of the lessons step only, not its repair, not the second ask", () => {
    const repair = entry({ attempt: 2, finishReason: "stop", usable: true, usage: usage(0, 900) });
    const other = entry({ label: "lessons (second ask)", usage: usage(3_000) });
    expect(diagnose([entry({ usage: usage(2_100) }), repair]).rule).toBe("R1");
    expect(diagnose([repair, other]).rule).toBe("R0");
  });

  it("uses an estimate when Groq gives nothing apart, and says so", () => {
    const v = diagnose([entry({ usage: usage(null), whole: "x".repeat(1_000) })]);
    expect(v.rule).toBe("R1");
    expect(v.because).toContain("(estimated)");
  });
});

const finished = (over: Partial<Lessons2Run> = {}): Lessons2Run => ({
  at: "2026-12-07T05:00:00.000Z",
  seconds: 61,
  entries: [entry({ finishReason: "stop", usable: true, usage: usage(0, 1_300) })],
  tokens: 14_000,
  usage: { "qwen/qwen3.8-27b": { calls: 2, promptTokens: 9_000, completionTokens: 3_000 } },
  result: { ...LESSONS, lessons: Array.from({ length: 6 }, (_, i) => ({ id: `l${i + 1}`, kind: "gap" as const, text: `Lesson ${i + 1}.`, claimIds: ["c001", "c002"] })), checked: { yes: 5, partly: 1, no: 0, unanswered: 0 }, checkNote: null },
  error: null,
  ...over,
});

describe("the bar of the run on the fix", () => {
  it("passes with a whole first answer, at least 5 lessons, the lessons check run, and the cap kept", () => {
    const bars = barsOf(finished());
    expect(bars.map((b) => b.pass)).toEqual([true, true, true, true]);
  });

  it("fails on each point alone", () => {
    expect(barsOf(finished({ entries: [entry({ usage: usage(2_100) })] }))[0].pass).toBe(false);
    expect(barsOf(finished({ result: { ...LESSONS, lessons: LESSONS.lessons.slice(0, 2), checked: { yes: 2, partly: 0, no: 0, unanswered: 0 }, checkNote: null } }))[1].pass).toBe(false);
    expect(barsOf(finished({ result: { ...finished().result!, checkNote: "The check was not made." } }))[2].pass).toBe(false);
    expect(barsOf(finished({ tokens: LESSONS2_CAP + 1 }))[3].pass).toBe(false);
    expect(barsOf(finished({ result: null, error: "The step stopped." })).map((b) => b.pass)).toEqual([true, false, false, true]);
  });
});

describe("the evidence of the saved run, counted", () => {
  it("is rebuilt by the report's own code, and the size of the ask is counted without a call", () => {
    const input = lessonsInputOf(readRun());
    expect(input.names).toEqual(["Acme", "Bolt"]);
    expect(input.countryNames).toBe("United States");
    expect(input.items.map((i) => i.id)).toContain("c001");
    const count = countAsk(input);
    expect(count.ids).toBe(input.items.length);
    expect(count.shown).toBe(input.items.length);
    expect(count.askSize).toBe(count.system + count.user + 3_500);
  });
});

describe("the results file", () => {
  it("shows finish reasons, tokens and shapes, never the words of an answer", () => {
    const secret = '{"lessons":[{"kind":"gap","text":"An invented sentence that must not be shown';
    const run = finished({ entries: [entry({ usage: usage(2_100), whole: secret }), entry({ attempt: 2, finishReason: "stop", usable: false, usage: usage(0, 700), whole: "not json at all, invented" })], result: null, error: "The AI step \"lessons\" failed: the answer was cut off before its end, also on the second try.", tokens: 15_800 });
    const text = renderLessons2(run, null, "2026-12-07").join("\n");
    expect(text).toContain("| 1 | lessons | `qwen/qwen3.8-27b` | 1 | length | no | 4,400 | 2,100 | 1,400 |");
    expect(text).toContain("The rule reads this as R1.");
    expect(text).toContain("Ends inside a string");
    expect(text).toContain("Run 2: on the fix");
    expect(text).toContain("Not run yet.");
    expect(text).not.toContain("invented sentence");
    expect(text).not.toContain("not json at all");
  });

  it("says that run 2 is not made when the rule named no fix", () => {
    const run = finished({ entries: [entry({ usage: usage(0) })], result: null });
    expect(renderLessons2(run, null, "2026-12-07").join("\n")).toContain("Not run: the rule names no fix");
  });
});

describe("what Groq said when it refused an answer", () => {
  const refusedRecord = (refusal: AnswerRecord["refusal"]) => entry({ finishReason: "json_validate_failed", usable: false, whole: "", usage: null, refusal });

  it("is shown with its code and its own sentence when the run kept it, and says plainly when it did not", () => {
    const kept = renderLessons2(finished({ entries: [refusedRecord({ status: 400, code: "json_validate_failed", type: "invalid_request_error", message: "Failed to generate JSON. Please adjust your prompt." })], result: null, error: "stopped" }), null, "2026-12-07").join("\n");
    expect(kept).toContain('HTTP 400, code `json_validate_failed`, type `invalid_request_error`, its sentence: "Failed to generate JSON. Please adjust your prompt."');
    const older = renderLessons2(finished({ entries: [{ ...refusedRecord(null), refusal: undefined }], result: null, error: "stopped" }), null, "2026-12-07").join("\n");
    expect(older).toContain("Its sentence was not kept in this run");
  });
});

describe("tokens that Groq did not count", () => {
  it("says so when a request came back with no count, because the run's total is then a guess", () => {
    const refused = entry({ finishReason: "json_validate_failed", usable: false, usage: null });
    const text = renderLessons2(finished({ entries: [refused, refused], tokens: 15_783, result: null, error: "stopped" }), null, "2026-12-07").join("\n");
    expect(text).toContain("2 of the 2 requests came back with no token count from Groq, so the 15,783 tokens of this run are guessed (Groq gave no count)");
    expect(renderLessons2(finished(), null, "2026-12-07").join("\n")).not.toContain("no token count from Groq");
  });
});

describe("the same step in a sample run", () => {
  it("is shown apart from run 1, read by the same rule, with Groq's numbers", () => {
    const cut = entry({ usage: usageOf({ prompt_tokens: 3_798, completion_tokens: 3_500, total_tokens: 7_298, completion_tokens_details: { reasoning_tokens: 3_188 } }), usable: true, whole: "{}" });
    const text = renderLessons2(null, null, "2026-12-07", undefined, [{ sample: "Bookkeeping (United Kingdom)", entries: [cut] }]).join("\n");
    expect(text).toContain("## The same step in the sample runs (not part of the run above)");
    expect(text).toContain("| Bookkeeping (United Kingdom) | length | yes | 3,798 | 3,188 | 312 | 3,500 | 2 | R1 |");
    expect(text).toContain("thinking used 3,188 of the 3,500 tokens of the limit and the visible answer got 312");
    expect(text).toContain("it does not change the reading of run 1");
    expect(renderLessons2(null, null, "2026-12-07", undefined, []).join("\n")).not.toContain("The same step in the sample runs");
    expect(text).toContain("thinking \"low\" in an ask made before RR-10, thinking off in an ask made after it");
  });

  it("reads each first ask of the sample by itself: a later ask with thinking off is not read as the cut-off one before it (RR-10)", () => {
    const cut = entry({ usage: usageOf({ prompt_tokens: 3_798, completion_tokens: 3_500, total_tokens: 7_298, completion_tokens_details: { reasoning_tokens: 3_188 } }), usable: true, whole: "{}" });
    const whole = entry({ finishReason: "stop", usable: true, usage: usageOf({ prompt_tokens: 3_774, completion_tokens: 1_444, total_tokens: 5_218 }), whole: "{}" });
    const text = renderLessons2(null, null, "2026-12-07", undefined, [{ sample: "Bookkeeping (United Kingdom)", entries: [cut, whole] }]).join("\n");
    expect(text).toContain("| Bookkeeping (United Kingdom) | length | yes | 3,798 | 3,188 | 312 | 3,500 | 2 | R1 |");
    expect(text).toMatch(/\| Bookkeeping \(United Kingdom\) \| stop \| yes \| 3,774 \| [^|]+ \| [^|]+ \| 1,444 \| 2 \| R4 \|/);
  });
});

describe("the guard of the run on the fix (RR-10, answer to RR-09 question 1)", () => {
  const cutAsk = (thinking: number | null) => entry({ usage: thinking === null ? null : usage(thinking), usable: true, whole: "{}" });
  const run1 = (entries: AskEntry[]): Lessons2Run => ({ at: "2026-12-07T05:00:00Z", seconds: 68, entries, tokens: 15_783, usage: {}, result: null, error: "stopped" });
  const refused = entry({ finishReason: "json_validate_failed", usable: false, usage: null });

  it("allows run 2 when run 1 itself reads R1, as before", () => {
    const r = fixReading(run1([cutAsk(3_188)]), []);
    expect(r).toMatchObject({ allowed: true, from: "run 1" });
  });

  it("allows run 2 when run 1 reads R3 and a sample run's first lessons ask reads R1 (the UK ask: thinking 3,188 of 3,500)", () => {
    const r = fixReading(run1([refused, refused]), [{ sample: "Bookkeeping (United Kingdom)", entries: [cutAsk(3_188)] }]);
    expect(r.allowed).toBe(true);
    expect(r.from).toBe("a sample run");
    expect(r.because).toContain("Run 1 reads as R3");
    expect(r.because).toContain("Bookkeeping (United Kingdom)");
    // Also when run 1 was not made at all.
    expect(fixReading(null, [{ sample: "UK", entries: [cutAsk(3_188)] }])).toMatchObject({ allowed: true, from: "a sample run" });
  });

  it("does not allow it when nothing reads R1: R2 (thinking at most half), R3, R4 (used), R0 (no count) or no answer", () => {
    for (const ask of [cutAsk(1_750), refused, entry({ finishReason: "stop", usable: true, usage: usage(0, 900) }), cutAsk(null)]) {
      expect(fixReading(run1([refused]), [{ sample: "UK", entries: [ask] }]).allowed).toBe(false);
    }
    expect(fixReading(null, [])).toMatchObject({ allowed: false, from: null });
    expect(fixReading(null, [{ sample: "UK", entries: [] }]).allowed).toBe(false);
  });

  it("reads only the first lessons ask of a sample run, not its repair or another step", () => {
    const repair = entry({ attempt: 2, usage: usage(3_188), usable: true, whole: "{}" });
    const facts = entry({ label: "facts for Acme", usage: usage(3_188), usable: true, whole: "{}" });
    expect(fixReading(null, [{ sample: "UK", entries: [repair, facts] }]).allowed).toBe(false);
  });

  it("says in the results file why run 2 was made, and why it was not", () => {
    const seen = [{ sample: "Bookkeeping (United Kingdom)", entries: [cutAsk(3_188)] }];
    const second = run1([cutAsk(null)]);
    const made = renderLessons2(run1([refused, refused]), second, "2026-12-07", undefined, seen).join("\n");
    expect(made).toContain("## Run 2: on the fix (thinking off for the lessons step)");
    expect(made).toContain("Why run 2 was made: Run 1 reads as R3; the first lessons ask in the run \"Bookkeeping (United Kingdom)\" reads as R1.");
    const notMade = renderLessons2(run1([refused, refused]), null, "2026-12-07", undefined, []).join("\n");
    expect(notMade).toContain("Not run: the rule names no fix. Run 1 reads as R3, and no sample run kept a first lessons ask that reads as R1.");
  });

  it("labels run 2's guessed tokens when a request came back with no count", () => {
    const text = renderLessons2(run1([refused]), { ...run1([refused]), usage: { "qwen/qwen3.8-27b": { calls: 1, promptTokens: 7_900, completionTokens: 0, guessed: 7_900 } }, tokens: 7_900 }, "2026-12-07").join("\n");
    expect(text).toContain("7,900 of the 7,900 tokens of this run are guessed (Groq gave no count)");
    expect(text).toContain("`qwen/qwen3.8-27b` 7,900 (of which 7,900 guessed (Groq gave no count))");
  });
});

describe("the results of the run on the fix, in words (RR-10)", () => {
  const ok = entry({ finishReason: "stop", usable: true, usage: usageOf({ prompt_tokens: 4_046, completion_tokens: 1_388, total_tokens: 5_434 }), whole: "x".repeat(4_741) });
  const result = { lessons: [], rejected: [{ text: "x", reasons: ["r"] }], written: 10, rewritten: false, rewriteNote: "A second ask for the lessons that failed the checks was not made: the free AI allowance was used up for the moment.", players: [], summary: [], summaryDropped: 0, shownIds: [], checked: { yes: 5, partly: 3, no: 1, unanswered: 0 }, checkNote: null };
  const run = { at: "2026-12-07T05:00:00Z", seconds: 71, entries: [ok], tokens: 7_896, usage: {}, result, error: null } as Lessons2Run;

  it("does not tell run 2 to build nothing: that is the rule's next step for run 1's reading, and run 1 is not run 2", () => {
    const withBars = renderLessons2(null, run, "2026-12-07").join("\n");
    expect(withBars).toContain("**The rule reads this as R4.** The first ask ended with \"stop\" and its answer was used.");
    expect(withBars).not.toContain("The failure did not repeat. It is recorded and nothing is built.");
    const asRunOne = renderLessons2(run, null, "2026-12-07").join("\n");
    expect(asRunOne).toContain("The failure did not repeat. It is recorded and nothing is built.");
  });

  it("says when a second ask was not made, and says that an estimated thinking is not Groq's number", () => {
    const text = renderLessons2(null, run, "2026-12-07").join("\n");
    expect(text).toContain("A second ask for the lessons that failed the checks was not made: the free AI allowance was used up for the moment.");
    expect(text).toContain("Groq reported no thinking apart for the first ask (thinking is off for it), so the thinking shown for it");
    expect(text).toContain("it is not a number from Groq");
  });
});
