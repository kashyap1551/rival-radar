import { estimateTokens, type AnswerRecord } from "./groq";

// What a failed ask leaves behind (RR-09, part B1). The client hands over every raw answer (`onAnswer`); this file turns one into a line for a run's local folder (git-ignored, never
// published) and into the numbers and words the results file may show: the finish reason and the tokens, never the text. Pure: nothing here calls the network or the AI.

/** The tokens of one ask, with the thinking apart from the answer when Groq's numbers allow it. */
export type AskTokens = {
  /** What the request sent (Groq's prompt count). */
  input: number | null;
  /** Everything the model generated, thinking included: the larger of Groq's completion count and what its total holds beyond the prompt (the measure the ledger uses). */
  generated: number | null;
  thinking: number | null;
  /** What was generated, less the thinking: the words of the answer, cut off or not. */
  answer: number | null;
  /** How the thinking was found: "reported" (Groq gives it apart), "total" (what the total holds beyond the prompt and the completion), "estimated" (what was generated, less the client's estimate of the visible words). */
  thinkingFrom: "reported" | "total" | "estimated" | null;
};

const NONE: AskTokens = { input: null, generated: null, thinking: null, answer: null, thinkingFrom: null };

/** The tokens of an ask, apart. A rule written before any call (docs/evals/LESSONS-2.md): the thinking is the number Groq reports for it; failing that, what the total holds beyond the prompt and the completion; failing that, an estimate. */
export function tokensOfAsk(record: Pick<AnswerRecord, "usage" | "whole">): AskTokens {
  const usage = record.usage;
  if (!usage || (usage.completion === null && usage.total === null)) return NONE;
  const prompt = usage.prompt ?? 0;
  const completion = usage.completion ?? 0;
  const generated = Math.max(completion, (usage.total ?? 0) - prompt);
  let thinking: number;
  let thinkingFrom: AskTokens["thinkingFrom"];
  if (usage.reasoning !== null) {
    thinking = usage.reasoning;
    thinkingFrom = "reported";
  } else if (usage.total !== null && usage.total - prompt > completion) {
    thinking = usage.total - prompt - completion;
    thinkingFrom = "total";
  } else {
    // Nothing apart: the visible words are counted the client's way (about four characters a token, without its constant), and the rest of what was generated is the thinking.
    thinking = Math.max(0, generated - Math.max(0, estimateTokens(record.whole) - 20));
    thinkingFrom = "estimated";
  }
  thinking = Math.min(thinking, generated);
  return { input: usage.prompt, generated, thinking, answer: generated - thinking, thinkingFrom };
}

/** One line of a run's answers file (`.cache/samples/<key>.answers.jsonl`). The whole answer is kept only when the ask failed: it was not usable, or it was cut off. */
export type AskEntry = {
  at: string;
  label: string;
  model: string;
  attempt: number;
  finishReason: string | null;
  usable: boolean;
  tokens: AskTokens;
  /** Every number Groq's usage object held, by path. */
  numbers: Record<string, number>;
  /** Groq's own refusal of the answer (its status, code, type and sentence), when it gave one. Left out in an answers file written before it was kept. */
  refusal?: AnswerRecord["refusal"];
  wholeChars: number;
  /** The raw answer of a failed ask; null for an answer that was used. Never shown in a results file. */
  whole: string | null;
};

/** An ask that gave no usable answer, or that was cut off at its limit (a cut-off answer is refused when the step needs a whole one). */
export const askFailed = (entry: Pick<AskEntry, "usable" | "finishReason">): boolean => !entry.usable || entry.finishReason === "length";

export function askEntry(record: AnswerRecord, now: Date): AskEntry {
  const entry: AskEntry = {
    at: now.toISOString(),
    label: record.label,
    model: record.model,
    attempt: record.attempt,
    finishReason: record.finishReason,
    usable: record.usable,
    tokens: tokensOfAsk(record),
    numbers: record.usage?.numbers ?? {},
    refusal: record.refusal,
    wholeChars: record.whole.length,
    whole: null,
  };
  return askFailed(entry) ? { ...entry, whole: record.whole } : entry;
}

const n = (value: number | null) => (value === null ? "not given" : value.toLocaleString("en-US"));

/**
 * The asks that failed, for a results file: the step, the model, the try, the finish reason and the tokens. Never the text of an answer. `title` is the heading; a run with no failed ask says so.
 */
export function renderFailedAsks(title: string, entries: readonly AskEntry[]): string[] {
  const failed = entries.filter(askFailed);
  const lines = [title, ""];
  if (failed.length === 0) return [...lines, "No ask failed in the runs that kept their answers.", ""];
  lines.push(
    "Each row is one request that Groq answered and that gave no usable answer, or that was cut off at its limit. The raw answers are kept in the run's local folder (git-ignored) and are not shown. The thinking is what Groq reports apart, or else what its total holds beyond the prompt and the completion, or else an estimate (marked); the answer is what was generated, less the thinking.",
    "",
    "| Step | Model | Try | Finish reason | Usable | Input tokens | Thinking tokens | Answer tokens | Characters of answer |",
    "|---|---|---|---|---|---|---|---|---|",
    ...failed.map((e) => `| ${e.label} | \`${e.model}\` | ${e.attempt} | ${e.finishReason ?? "none"} | ${e.usable ? "yes (refused: cut off)" : "no"} | ${n(e.tokens.input)} | ${n(e.tokens.thinking)}${e.tokens.thinkingFrom === "estimated" ? " (estimated)" : ""} | ${n(e.tokens.answer)} | ${e.wholeChars.toLocaleString("en-US")} |`),
    "",
  );
  return lines;
}

/** The lines of an answers file, read back. A line that cannot be read is skipped. */
export function parseAsks(text: string): AskEntry[] {
  return text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as AskEntry];
      } catch {
        return [];
      }
    });
}
