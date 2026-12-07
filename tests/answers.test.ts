import { describe, expect, it } from "vitest";
import { askEntry, askFailed, parseAsks, renderFailedAsks, tokensOfAsk } from "@/lib/ai/answers";
import { usageOf, type AnswerRecord } from "@/lib/ai/groq";

// RR-09, part B1: what a failed ask leaves behind. Invented answers and invented numbers; nothing here calls the network or the AI.

const record = (over: Partial<AnswerRecord> = {}): AnswerRecord => ({ label: "lessons", model: "qwen/qwen3.8-27b", attempt: 1, finishReason: "length", usable: false, content: "", whole: "", usage: null, refusal: null, ...over });

describe("the numbers of Groq's usage object", () => {
  it("lists every number by its path and picks out the four that matter", () => {
    const usage = usageOf({ prompt_tokens: 4_400, completion_tokens: 3_500, total_tokens: 7_900, queue_time: 0.02, completion_tokens_details: { reasoning_tokens: 2_100 }, note: "text is not a number" });
    expect(usage).toEqual({ prompt: 4_400, completion: 3_500, total: 7_900, reasoning: 2_100, numbers: { prompt_tokens: 4_400, completion_tokens: 3_500, total_tokens: 7_900, queue_time: 0.02, "completion_tokens_details.reasoning_tokens": 2_100 } });
  });

  it("takes a top-level reasoning count too, and says nothing for a body without usage", () => {
    expect(usageOf({ prompt_tokens: 10, completion_tokens: 5, reasoning_tokens: 3 })?.reasoning).toBe(3);
    expect(usageOf({ prompt_tokens: 10, completion_tokens: 5 })?.reasoning).toBeNull();
    expect(usageOf(undefined)).toBeNull();
    expect(usageOf("nothing")).toBeNull();
  });
});

describe("the tokens of one ask, thinking apart from the answer", () => {
  it("uses the thinking that Groq reports apart, and takes it from what was generated", () => {
    const tokens = tokensOfAsk(record({ usage: usageOf({ prompt_tokens: 4_400, completion_tokens: 3_500, total_tokens: 7_900, completion_tokens_details: { reasoning_tokens: 2_100 } }) }));
    expect(tokens).toEqual({ input: 4_400, generated: 3_500, thinking: 2_100, answer: 1_400, thinkingFrom: "reported" });
  });

  it("reads the thinking from what the total holds beyond the prompt and the completion", () => {
    // The same measure as the ledger's: the total, less the prompt, is what was generated; the completion count is the answer's own.
    const tokens = tokensOfAsk(record({ usage: usageOf({ prompt_tokens: 100, completion_tokens: 20, total_tokens: 420 }) }));
    expect(tokens).toEqual({ input: 100, generated: 320, thinking: 300, answer: 20, thinkingFrom: "total" });
  });

  it("estimates the thinking when nothing is apart, from the visible words, and says so", () => {
    const whole = "x".repeat(1_400);
    const tokens = tokensOfAsk(record({ whole, usage: usageOf({ prompt_tokens: 4_400, completion_tokens: 3_500, total_tokens: 7_900 }) }));
    expect(tokens.thinkingFrom).toBe("estimated");
    expect(tokens.generated).toBe(3_500);
    // 1,400 characters are about 400 tokens the client's way, so about 3,100 of the 3,500 were not the visible answer.
    expect(tokens.answer).toBe(400);
    expect(tokens.thinking).toBe(3_100);
  });

  it("never takes more thinking than was generated, and gives nothing when Groq gave no count", () => {
    expect(tokensOfAsk(record({ whole: "x".repeat(40_000), usage: usageOf({ prompt_tokens: 10, completion_tokens: 50, total_tokens: 60 }) }))).toMatchObject({ generated: 50, thinking: 0, answer: 50 });
    expect(tokensOfAsk(record({ usage: null }))).toEqual({ input: null, generated: null, thinking: null, answer: null, thinkingFrom: null });
  });
});

describe("a run's answers file", () => {
  const cut = record({ whole: '{"lessons":[{"kind":"gap","text":"A secret-looking invented sentence', usage: usageOf({ prompt_tokens: 4_400, completion_tokens: 3_500, total_tokens: 7_900, completion_tokens_details: { reasoning_tokens: 3_000 } }) });
  const good = record({ attempt: 2, finishReason: "stop", usable: true, whole: '{"lessons":[]}', usage: usageOf({ prompt_tokens: 4_400, completion_tokens: 900, total_tokens: 5_300 }) });

  it("keeps the whole answer of a failed ask and only the numbers of an answer that was used", () => {
    const failed = askEntry(cut, new Date("2026-12-07T05:00:00Z"));
    expect(failed).toMatchObject({ at: "2026-12-07T05:00:00.000Z", label: "lessons", attempt: 1, finishReason: "length", usable: false, whole: cut.whole, wholeChars: cut.whole.length });
    expect(failed.tokens).toMatchObject({ input: 4_400, thinking: 3_000, answer: 500 });
    const used = askEntry(good, new Date());
    expect(used.whole).toBeNull();
    expect(used.wholeChars).toBe(14);
    expect(askFailed(failed)).toBe(true);
    expect(askFailed(used)).toBe(false);
  });

  it("keeps Groq's own sentence when it refused the answer, and shows it beside the finish reason of the ask only in the file kept on this computer", () => {
    const refused = askEntry(record({ finishReason: "json_validate_failed", usable: false, whole: "", usage: null, refusal: { status: 400, code: "json_validate_failed", type: "invalid_request_error", message: "Failed to generate JSON. Please adjust your prompt." } }), new Date());
    expect(refused.refusal).toEqual({ status: 400, code: "json_validate_failed", type: "invalid_request_error", message: "Failed to generate JSON. Please adjust your prompt." });
    expect(refused.tokens).toEqual({ input: null, generated: null, thinking: null, answer: null, thinkingFrom: null });
    expect(askFailed(refused)).toBe(true);
  });

  it("counts an answer that read but was cut off as a failed ask, because the step refuses it", () => {
    const entry = askEntry(record({ usable: true, finishReason: "length", whole: '{"lessons":[]}' }), new Date());
    expect(askFailed(entry)).toBe(true);
    expect(entry.whole).toBe('{"lessons":[]}');
  });

  it("reads back what was written, one line each, and skips a line it cannot read", () => {
    const lines = [askEntry(cut, new Date()), askEntry(good, new Date())].map((e) => JSON.stringify(e)).join("\n");
    expect(parseAsks(`${lines}\nnot json\n\n`)).toHaveLength(2);
  });

  it("shows the finish reason and the tokens of each failed ask in a results file, and never the words of an answer", () => {
    const shown = renderFailedAsks("## Asks that failed", [askEntry(cut, new Date()), askEntry(good, new Date())]).join("\n");
    expect(shown).toContain("| lessons | `qwen/qwen3.8-27b` | 1 | length | no | 4,400 | 3,000 | 500 | " + cut.whole.length + " |");
    expect(shown).not.toContain("secret-looking");
    expect(shown).not.toContain('{"lessons"');
    // The ask that was used is not a failure.
    expect(shown.split("\n").filter((l) => l.startsWith("| lessons"))).toHaveLength(1);
  });

  it("says so when no ask failed", () => {
    expect(renderFailedAsks("## Asks that failed", [askEntry(good, new Date())]).join("\n")).toContain("No ask failed");
    expect(renderFailedAsks("## Asks that failed", []).join("\n")).toContain("No ask failed");
  });
});
