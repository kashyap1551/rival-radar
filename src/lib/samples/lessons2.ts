import { askFailed, renderFailedAsks, type AskEntry } from "../ai/answers";
import { estimateTokens } from "../ai/groq";
import { GUESSED, guessedNote, tokensOf, type LedgerData } from "../ai/ledger";
import { COUNTRY_NAMES } from "../intake/types";
import { evidenceOf } from "../report/assemble";
import { evidenceItems, evidenceLines, type EvidenceItem } from "../report/evidence";
import { LESSONS_PROMPT, LESSONS_STEP, type LessonsResult } from "../report/lessons";
import { lessonsStepAnswerSchema } from "../report/types";
import type { RunRecord } from "../run/types";

// LESSONS-2 (RR-09, part B; docs/evals/LESSONS-2.md): why the India lessons step failed, found on the evidence that the RR-08 run saved. This file holds the rule of that document in code, so
// that the verdict is read the same way every time, and the parts of the results file. Counts and shapes only: the words of an answer are never shown. Pure; nothing here calls the network or the AI.

/** The cap of LESSONS-2: 20,000 tokens in all, for each run (the diagnosis and the run on the fix). */
export const LESSONS2_CAP = 20_000;

/** The sample whose saved evidence LESSONS-2 reads. */
export const LESSONS2_SAMPLE = "in-gst-billing";

/** "Thinking using more than half of the limit": more than this many tokens of the step's answer limit of 3,500. */
export const THINKING_HALF = LESSONS_STEP.maxCompletionTokens / 2;

export type Lessons2Input = { idea: string; countryNames: string; names: string[]; items: EvidenceItem[] };

/** What the lessons route is given, rebuilt from a saved run: the same code the report's steps run (`evidenceOf`, then `evidenceItems`), so the evidence is the evidence of the failed run. */
export function lessonsInputOf(run: RunRecord): Lessons2Input {
  const confirmed = run.confirmed ?? [];
  return { idea: run.idea, countryNames: run.countries.map((code) => COUNTRY_NAMES[code]).join(", "), names: confirmed.map((c) => c.product), items: evidenceItems(evidenceOf(run)) };
}

export type AskCount = { ids: number; shown: number; evidenceChars: number; system: number; user: number; askSize: number };

/** The size of the lessons ask for this evidence, counted with the client's own estimate (about four characters a token) and the answer limit: no call. */
export function countAsk(input: Lessons2Input): AskCount {
  const { lines, shown } = evidenceLines(input.items, LESSONS_STEP.evidenceChars);
  const evidence = lines.join("\n");
  const system = estimateTokens(LESSONS_PROMPT.system);
  const user = estimateTokens(LESSONS_PROMPT.user(input.idea, input.countryNames, evidence));
  return { ids: input.items.length, shown: shown.size, evidenceChars: evidence.length, system, user, askSize: system + user + LESSONS_STEP.maxCompletionTokens };
}

// ── What a failed answer looks like, in counts ──────────────────────────────────────────────────────────────────────────

export type Shape = {
  chars: number;
  startsWithBrace: boolean;
  endsWithBrace: boolean;
  /** Open braces and brackets less closed ones, outside strings: 0 for a whole object. */
  depthAtEnd: number;
  /** The answer ends inside a string: it was cut in the middle of a sentence. */
  endsInString: boolean;
  /** How many lessons were begun ("kind" keys), and how many different lesson texts were written: fewer different than begun means the model repeated itself. */
  lessonsBegun: number;
  distinctTexts: number;
  /** Does it read as JSON, and if not, why (the parser's own reason, no text of the answer); if it does, does it have the shape the step asks for. */
  reads: "valid" | "not valid JSON" | "wrong shape";
};

/** The shape of a raw answer, in counts. No word of the answer is returned. */
export function shapeOf(whole: string): Shape {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (const ch of whole) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") depth--;
  }
  const texts = [...whole.matchAll(/"text"\s*:\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);
  const trimmed = whole.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  let reads: Shape["reads"];
  try {
    reads = lessonsStepAnswerSchema.safeParse(JSON.parse(trimmed)).success ? "valid" : "wrong shape";
  } catch {
    reads = "not valid JSON";
  }
  return {
    chars: whole.length,
    startsWithBrace: trimmed.startsWith("{"),
    endsWithBrace: trimmed.endsWith("}"),
    depthAtEnd: depth,
    endsInString: inString,
    lessonsBegun: (whole.match(/"kind"\s*:/g) ?? []).length,
    distinctTexts: new Set(texts).size,
    reads,
  };
}

// ── The rule of docs/evals/LESSONS-2.md, written before any call ─────────────────────────────────────────────────────────

export type Verdict = {
  /** R0: no verdict (no answer, or no count); R1: cut off, thinking more than half of the limit; R2: cut off, thinking at most half; R3: not cut off, not usable; R4: the failure did not repeat. */
  rule: "R0" | "R1" | "R2" | "R3" | "R4";
  thinking: number | null;
  because: string;
  /** What the rule says to do next. */
  next: string;
};

const NEXT = {
  R0: "No verdict. Nothing is built. If no answer came back because of a network trouble or the day's allowance, the same command is run again later.",
  R1: "Thinking is the cause. Docs: Qwen 3.8 27B allows reasoning_effort \"none\" (it \"will not use any reasoning tokens\"). Build (a): the lessons step asks with thinking off. Then run LESSONS-2 once more, with the same cap.",
  R2: "Thinking is not the cause: the answer itself fills the limit. The rule names no fix. Nothing is built. The reviewer decides (see the report).",
  R3: "The answer was not cut off and could not be used. The shape is shown, nothing is built, and the reviewer decides (see the report).",
  R4: "The failure did not repeat. It is recorded and nothing is built.",
} as const;

/**
 * Reads the first ask of the lessons step (the request with its settings as the step sends them, try 1) by the rule. The repair (try 2) is reported but does not change the verdict. `limit`
 * is the answer limit of the ask: thinking and answer share it.
 */
export function diagnose(entries: readonly AskEntry[], limit: number = LESSONS_STEP.maxCompletionTokens): Verdict {
  const first = entries.find((e) => e.label === "lessons" && e.attempt === 1);
  if (!first) return { rule: "R0", thinking: null, because: "No answer to the first ask came back.", next: NEXT.R0 };
  if (first.finishReason === "length") {
    const thinking = first.tokens.thinking;
    if (thinking === null) return { rule: "R0", thinking: null, because: "The first ask was cut off, but Groq gave no count, so the thinking cannot be told from the answer.", next: NEXT.R0 };
    const share = `${thinking.toLocaleString("en-US")} of its ${limit.toLocaleString("en-US")} tokens${first.tokens.thinkingFrom === "estimated" ? " (estimated)" : ""}`;
    return thinking > limit / 2
      ? { rule: "R1", thinking, because: `The first ask was cut off at its limit, and thinking used ${share}, more than half.`, next: NEXT.R1 }
      : { rule: "R2", thinking, because: `The first ask was cut off at its limit, and thinking used ${share}, at most half.`, next: NEXT.R2 };
  }
  if (!first.usable) return { rule: "R3", thinking: first.tokens.thinking, because: `The first ask ended with "${first.finishReason ?? "no reason"}" and its answer could not be used.`, next: NEXT.R3 };
  return { rule: "R4", thinking: first.tokens.thinking, because: `The first ask ended with "${first.finishReason ?? "no reason"}" and its answer was used.`, next: NEXT.R4 };
}

/** The asks of the lessons step that a sample run kept (RR-09, part B1), read by the rule of LESSONS-2: the same step with the same settings, in a run that is not run 1. */
export type AlsoSeen = { sample: string; entries: AskEntry[] };

export type FixReading = {
  /** Run 2 may be made. */
  allowed: boolean;
  /** Where the R1 reading comes from: run 1 (the rule's own input), or a sample run's kept answers (added in RR-10, answer to RR-09 question 1). Null when there is none. */
  from: "run 1" | "a sample run" | null;
  because: string;
};

/**
 * The guard of the run on the fix (RR-10, part B; docs/evals/LESSONS-2.md, "Added in RR-10"). Run 2 is made when the rule reads run 1 as R1, as RR-09 wrote it, and now also when it reads the
 * first lessons ask that a sample run kept as R1: the same step with the same settings, with Groq's own numbers. Run 1's own reading comes first; the sample run is looked at only when run 1
 * did not read R1. Any other reading names no fix.
 */
export function fixReading(first: Lessons2Run | null, seen: readonly AlsoSeen[]): FixReading {
  const own = first ? diagnose(first.entries) : null;
  if (own?.rule === "R1") return { allowed: true, from: "run 1", because: `Run 1 reads as R1. ${own.because}` };
  for (const s of seen) {
    const verdict = diagnose(s.entries.filter((e) => e.label.startsWith("lessons")));
    if (verdict.rule === "R1") return { allowed: true, from: "a sample run", because: `Run 1 reads as ${own?.rule ?? "not run"}; the first lessons ask in the run "${s.sample}" reads as R1. ${verdict.because}` };
  }
  return { allowed: false, from: null, because: `Run 1 reads as ${own?.rule ?? "not run"}, and no sample run kept a first lessons ask that reads as R1.` };
}

// ── The bar of the run on the fix ────────────────────────────────────────────────────────────────────────────────────────

export type Lessons2Run = {
  at: string;
  /** Seconds the whole run took. */
  seconds: number;
  entries: AskEntry[];
  tokens: number;
  usage: LedgerData;
  result: LessonsResult | null;
  /** The sentence the step stopped with, or null. */
  error: string | null;
};

export type Bar = { name: string; pass: boolean; detail: string };

/** The bar of LESSONS-2: valid lessons that pass the lessons check, within the cap. */
export function barsOf(run: Lessons2Run, cap: number = LESSONS2_CAP): Bar[] {
  const result = run.result;
  const kept = result?.lessons.length ?? 0;
  const first = run.entries.find((e) => e.label === "lessons" && e.attempt === 1);
  return [
    { name: "The first ask gave a whole, usable answer", pass: first !== undefined && first.usable && first.finishReason !== "length", detail: first ? `finish reason "${first.finishReason ?? "none"}", ${first.usable ? "usable" : "not usable"}` : "no answer came back" },
    { name: `At least ${LESSONS_STEP.minimum} lessons passed the code's checks`, pass: kept >= LESSONS_STEP.minimum, detail: `${kept} kept${result ? `, ${result.written} written, ${result.rejected.length} dropped` : ""}` },
    { name: "The lessons check (the second check) ran", pass: result !== null && !result.checkNote && result.checked !== undefined, detail: result ? (result.checkNote ?? (result.checked ? `yes ${result.checked.yes}, partly ${result.checked.partly}, no ${result.checked.no}, unanswered ${result.checked.unanswered}` : "no counts")) : "the step did not finish" },
    { name: `Within the cap of ${cap.toLocaleString("en-US")} tokens`, pass: run.tokens <= cap, detail: `${run.tokens.toLocaleString("en-US")} tokens` },
  ];
}

// ── The results file ──────────────────────────────────────────────────────────────────────────────────────────────────────

const n = (value: number | null) => (value === null ? "not given" : value.toLocaleString("en-US"));
const clock = (seconds: number) => `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;

/** Every ask of a run, in order, with its finish reason and tokens. Never the words of an answer. */
export function renderAsks(entries: readonly AskEntry[]): string[] {
  if (entries.length === 0) return ["No request was answered.", ""];
  return [
    "| # | Step | Model | Try | Finish reason | Usable | Input tokens | Thinking tokens | Answer tokens | Generated in all | Characters of answer |",
    "|---|---|---|---|---|---|---|---|---|---|---|",
    ...entries.map((e, i) => `| ${i + 1} | ${e.label} | \`${e.model}\` | ${e.attempt} | ${e.finishReason ?? "none"} | ${e.usable ? "yes" : "no"} | ${n(e.tokens.input)} | ${n(e.tokens.thinking)}${e.tokens.thinkingFrom === "estimated" ? " (estimated)" : ""} | ${n(e.tokens.answer)} | ${n(e.tokens.generated)} | ${e.wholeChars.toLocaleString("en-US")} |`),
    "",
    "Thinking: what Groq reports apart; failing that, what its total holds beyond the prompt and the completion; failing that, an estimate (marked). Answer: what was generated, less the thinking.",
    "",
  ];
}

/** The shape of each failed answer: counts only. */
export function renderShapes(entries: readonly AskEntry[]): string[] {
  const failed = entries.filter((e) => askFailed(e) && e.whole !== null);
  if (failed.length === 0) return [];
  return [
    "The shape of each failed answer (counts, read from the raw answer kept on this computer; no word of it is shown):",
    "",
    "| # | Try | Characters | Starts with `{` | Ends with `}` | Open braces at the end | Ends inside a string | Lessons begun | Different lesson texts | Reads as |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...failed.map((e) => {
      const s = shapeOf(e.whole ?? "");
      return `| ${entries.indexOf(e) + 1} | ${e.attempt} | ${s.chars.toLocaleString("en-US")} | ${s.startsWithBrace ? "yes" : "no"} | ${s.endsWithBrace ? "yes" : "no"} | ${s.depthAtEnd} | ${s.endsInString ? "yes" : "no"} | ${s.lessonsBegun} | ${s.distinctTexts} | ${s.reads} |`;
    }),
    "",
  ];
}

/** What Groq said when it refused an answer itself (its error code and its own sentence, which holds no text of the model's), or that the run did not keep it. */
export function renderRefusals(entries: readonly AskEntry[]): string[] {
  const refused = entries.map((e, i) => ({ e, i })).filter(({ e }) => e.finishReason === "json_validate_failed");
  if (refused.length === 0) return [];
  return [
    "What Groq said when it refused an answer as not valid JSON:",
    "",
    ...refused.map(({ e, i }) =>
      e.refusal
        ? `- Ask ${i + 1}: HTTP ${e.refusal.status}, code \`${e.refusal.code ?? "none"}\`, type \`${e.refusal.type ?? "none"}\`, its sentence: "${e.refusal.message}". The model's own text, which Groq may send back with such a refusal (\`failed_generation\`), held ${e.wholeChars.toLocaleString("en-US")} characters: none came, or it came empty.`
        : `- Ask ${i + 1}: Groq's error code was \`json_validate_failed\` and no token count came with it. Its sentence was not kept in this run (the record held only the code); it is kept from the next run on. The model's own text, which Groq may send back with such a refusal (\`failed_generation\`), held ${e.wholeChars.toLocaleString("en-US")} characters: none came, or it came empty.`,
    ),
    "",
  ];
}

export function renderRun(heading: string, run: Lessons2Run | null, notRun: string, withBars: boolean): string[] {
  const lines = [heading, ""];
  if (!run) return [...lines, notRun, ""];
  const verdict = diagnose(run.entries);
  lines.push(`Run on ${run.at.slice(0, 10)}. Tokens: ${run.tokens.toLocaleString("en-US")} of ${LESSONS2_CAP.toLocaleString("en-US")} (${Object.entries(run.usage).map(([model, u]) => `\`${model}\` ${tokensOf(u).toLocaleString("en-US")}${guessedNote(u)}`).join(", ") || "none"}). Time: ${clock(run.seconds)}.`, "");
  lines.push(...renderAsks(run.entries), ...renderRefusals(run.entries), ...renderShapes(run.entries));
  const uncounted = run.entries.filter((e) => e.tokens.generated === null).length;
  if (uncounted > 0) {
    // A run kept after RR-10 knows how many of its tokens were guessed; run 1 (kept before) had no separate count, and both of its requests came back with none.
    const known = Object.values(run.usage).some((u) => u.guessed !== undefined);
    const guessed = Object.values(run.usage).reduce((sum, u) => sum + (u.guessed ?? 0), 0);
    const share = known ? `${guessed.toLocaleString("en-US")} of the ${run.tokens.toLocaleString("en-US")} tokens of this run are ${GUESSED}` : `the ${run.tokens.toLocaleString("en-US")} tokens of this run are ${GUESSED}`;
    lines.push(`**${uncounted} of the ${run.entries.length} requests came back with no token count from Groq, so ${share}** (the whole ask is counted for an answer that Groq refuses without a count, so that the caps stay on the safe side), not what Groq counted.`, "");
  }
  // The "what is done next" of the rule belongs to run 1's reading; for the run on the fix, R4 says only that the failure did not repeat.
  lines.push(`**The rule reads this as ${verdict.rule}.** ${verdict.because}${withBars ? "" : ` ${verdict.next}`}`, "");
  const first = run.entries.find((e) => e.label === "lessons" && e.attempt === 1);
  if (withBars && first && first.tokens.thinkingFrom === "estimated" && first.tokens.generated !== null) {
    lines.push(`Groq reported no thinking apart for the first ask (thinking is off for it), so the thinking shown for it, ${n(first.tokens.thinking)}, is the client's estimate (what was generated, ${n(first.tokens.generated)}, less its own count of the visible words), which is within the error of that count; it is not a number from Groq. The finish reason and the tokens generated are Groq's.`, "");
  }
  if (run.error) lines.push(`The step stopped: ${run.error}`, "");
  else if (run.result) {
    lines.push(`The step finished: ${run.result.lessons.length} lessons kept, ${run.result.rejected.length} dropped by the checks, ${run.result.written} written by the AI${run.result.rewritten ? ", a second ask was made for the lessons that failed" : ""}.`, "");
    if (run.result.rewriteNote) lines.push(`${run.result.rewriteNote}`, "");
  }
  if (withBars) {
    const bars = barsOf(run);
    lines.push("| Bar | Result | What was found |", "|---|---|---|", ...bars.map((b) => `| ${b.name} | ${b.pass ? "PASS" : "FAIL"} | ${b.detail} |`), "", `**The bar of LESSONS-2: ${bars.every((b) => b.pass) ? "PASS" : "FAIL"}.**`, "");
  }
  return lines;
}

export function renderAlsoSeen(seen: readonly AlsoSeen[]): string[] {
  const rows = seen.flatMap((s) => s.entries.filter((e) => e.label === "lessons" && e.attempt === 1).map((e) => ({ sample: s.sample, e, verdict: diagnose([e]) })));
  if (rows.length === 0) return [];
  return [
    "## The same step in the sample runs (not part of the run above)",
    "",
    "The first ask of the lessons step, as a sample run made it through the step's own code, with its answers kept by RR-09 part B1. It is the same step with an answer limit of 3,500 tokens (thinking \"low\" in an ask made before RR-10, thinking off in an ask made after it, which is the fix), read by the same rule, but it is **not run 1 of LESSONS-2** (its input is a different report's evidence, and it was not asked for by this check), so it does not change the reading of run 1 above. The numbers are Groq's.",
    "",
    "| Sample run | Finish reason | Usable | Input tokens | Thinking tokens | Answer tokens | Generated in all | Characters of answer | The rule reads it as |",
    "|---|---|---|---|---|---|---|---|---|",
    ...rows.map(({ sample, e, verdict }) => `| ${sample} | ${e.finishReason ?? "none"} | ${e.usable ? "yes" : "no"} | ${n(e.tokens.input)} | ${n(e.tokens.thinking)}${e.tokens.thinkingFrom === "estimated" ? " (estimated)" : ""} | ${n(e.tokens.answer)} | ${n(e.tokens.generated)} | ${e.wholeChars.toLocaleString("en-US")} | ${verdict.rule} |`),
    "",
    ...rows.filter(({ verdict }) => verdict.rule === "R1").map(({ sample, e }) => `In ${sample}, thinking used ${n(e.tokens.thinking)} of the ${LESSONS_STEP.maxCompletionTokens.toLocaleString("en-US")} tokens of the limit and the visible answer got ${n(e.tokens.answer)}, so the answer was cut off; Groq reports the thinking apart (\`completion_tokens_details.reasoning_tokens\`).`),
    "",
  ];
}

/** The whole results file of LESSONS-2, from the runs kept so far. */
export function renderLessons2(first: Lessons2Run | null, second: Lessons2Run | null, today: string, checkpoint?: AskCount, alsoSeen: readonly AlsoSeen[] = []): string[] {
  const lines = [
    "# Lessons check 2: why the India lessons fail (RR-09, part B; run 2 in RR-10, part B): results",
    "",
    `Written by \`npm run sample -- lessons2-results\` on ${today}. The evidence, the cap, the rule and the bar are in \`docs/evals/LESSONS-2.md\`, written before any call. This file holds counts, finish reasons and tokens, never the words of an answer. The raw answers of a failed ask are kept in \`.cache/samples/\` on the builder's computer (git-ignored, never published). No keys.`,
    "",
  ];
  if (checkpoint) lines.push(`Counted before any call (no AI): the lessons ask for the saved India evidence is made of ${checkpoint.ids.toLocaleString("en-US")} entries, of which ${checkpoint.shown.toLocaleString("en-US")} fit in the evidence given (${checkpoint.evidenceChars.toLocaleString("en-US")} characters). The instructions are about ${checkpoint.system.toLocaleString("en-US")} tokens and the request's words ${checkpoint.user.toLocaleString("en-US")}; with the answer limit of ${LESSONS_STEP.maxCompletionTokens.toLocaleString("en-US")} the ask is about ${checkpoint.askSize.toLocaleString("en-US")} tokens, against the 8,000 a minute of the free plan.`, "");
  lines.push(...renderRun("## Run 1: the step as RR-08 left it", first, "Not run yet.", false));
  const reading = fixReading(first, alsoSeen);
  lines.push(...renderRun("## Run 2: on the fix (thinking off for the lessons step)", second, first && !reading.allowed ? `Not run: the rule names no fix. ${reading.because}` : "Not run yet.", true));
  if (second && reading.allowed) lines.push(`Why run 2 was made: ${reading.because}`, "");
  lines.push(...renderAlsoSeen(alsoSeen));
  lines.push(...renderFailedAsks("## Every ask that failed, from the answers kept", [...(first?.entries ?? []), ...(second?.entries ?? [])]));
  return lines;
}
