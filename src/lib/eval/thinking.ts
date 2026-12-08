import { createHash } from "node:crypto";
import { TokenCapError, type Budget } from "../ai/budget";
import { AiError, createGroqClient, estimateTokens, type CallRecord } from "../ai/groq";
import { Ledger } from "../ai/ledger";
import { MODELS } from "../ai/models";
import { createPacer } from "../ai/pacer";
import { dollarsOf, outputLimit } from "../ai/providers";
import { VERDICT_DEADLINE_MS, VERDICT_PAID_TIMEOUT_MS } from "../brief/serve";
import { briefLines, VERDICT_PROMPT, VERDICT_STEP, writeVerdict, type VerdictResult } from "../brief/verdict";
import { PROPOSE, PROPOSE_AGAIN } from "../intake/prompts";
import { proposeCompetitors, type ProposeOutput } from "../intake/propose";
import { CHECK_BUDGET_MS, PROPOSE_PAID_LIMITS, ROUTE_AI_LIMITS } from "../intake/serve";
import { COUNTRY_NAMES } from "../intake/types";
import { evidenceOf } from "../report/assemble";
import { evidenceItems, evidenceLines, type EvidenceItem } from "../report/evidence";
import { askLessonCheck, entryLines } from "../report/lessonCheck";
import { CHECK_NO, dropRepeats, judgeLessons, LESSONS_PROMPT, LESSONS_STEP, REPEATS_ANOTHER, shownEvidence, writeLessons, type LessonsResult } from "../report/lessons";
import { LESSONS_AI_LIMITS, lessonsTimes } from "../report/serve";
import type { Lesson, Report } from "../report/types";
import type { RunRecord } from "../run/types";
import { SAMPLES, type SampleInfo } from "../samples/list";
import type { AppStoreClient } from "../sources/appstore";
import type { Clock, Fetcher } from "../sources/http";
import type { TavilyClient } from "../sources/tavily";
import type { WebsiteReader } from "../sources/website";
import { clean, passing, type IdeaResult } from "./propose";
import { barsOf2, IDEAS_2, type Idea2 } from "./propose2";

// Thinking check 1 (docs/evals/THINKING-1.md, written before this file): may the thinking steps move to Sonnet 5.5 on OpenRouter? The steps are the product's own, asked as the site asks them.
// The network, the clock and the saved state are handed in, so that a test can run all of it on an invented network.

export const THINKING_CHECK = {
  doc: "docs/evals/THINKING-1.md",
  results: "docs/evals/THINKING-1-results.md",
  /** Local, and ignored by git. */
  dir: ".cache/thinking",
  capDollars: 1,
  go: "RR_OPENROUTER_GO",
  /** At least this part of a market's lessons must be rated specific. */
  specificShare: 0.7,
  /** In each market the checks may drop at most this many lessons more than the saved Qwen lessons lose (bar 1, added in RR-15b; the baseline recounted in RR-15c). */
  extraDrops: 1,
} as const;

/** Why a live run may not start, or null. The dry run needs none of this. */
export function liveRefusal(env: Record<string, string | undefined>): string | null {
  if (env[THINKING_CHECK.go] !== "yes") return `This check costs money (at most $${THINKING_CHECK.capDollars.toFixed(2)}). To run it: ${THINKING_CHECK.go}=yes npm run eval -- thinking1`;
  const missing = ["OPENROUTER_API_KEY", "GROQ_API_KEY"].filter((name) => !env[name]?.trim());
  return missing.length > 0 ? `OWNER: add ${missing.join(" and ")} to .env.local.` : null;
}

// ── The cases ───────────────────────────────────────────────────────────────────────────────────────────────────────

export type LessonsCase = { id: string; sample: SampleInfo; idea: string; countryNames: string; names: string[]; items: EvidenceItem[]; saved: Lesson[]; baseline: Baseline | null; published: Report };
export type ProposalCase = { id: string; idea: Idea2 };
export type VerdictCase = { id: string; sample: SampleInfo; lines: string[] };
export type Cases = { lessons: LessonsCase[]; proposals: ProposalCase[]; verdicts: VerdictCase[]; problems: string[] };

const key = (c: { id: string; competitor: string | null; text: string }) => `${c.id} ${c.competitor ?? ""} ${c.text}`;

/** Whether the rebuilt evidence is the published sample's: the same claims and counted numbers, under the same ids, and each claim's quote among what it rests on. */
export function sameEvidence(items: readonly EvidenceItem[], published: Report): boolean {
  const wanted = [...published.claims, ...published.counted].map(key).sort();
  const quotes = new Map(published.claims.map((c) => [c.id, c.quote]));
  return JSON.stringify(items.map(key).sort()) === JSON.stringify(wanted) && items.every((item) => item.support.includes(quotes.get(item.id) ?? ""));
}

/** One dropped lesson of the saved Qwen run. `id` is the lesson's id in the sample, when it was shown there. */
export type BaselineDrop = { when: "as saved" | "today"; id: string | null; reasons: string[] };
export type Baseline = { shown: number; dropped: BaselineDrop[] };

/**
 * The saved Qwen lessons under today's code checks, with no AI call (RR-15c), so that bar 1 holds both writers to the same checks. The lessons the sample shows go through the step's own
 * checks again. The ones the run dropped stay dropped: only their words and reason were saved, and the lesson check's answers are kept as they are.
 * A sample with no lesson shown and none dropped records nothing, so it is not known.
 */
export function recountSaved(published: Report, items: readonly EvidenceItem[], names: readonly string[]): Baseline | null {
  const { lessons, sources } = published;
  if (lessons.length + sources.lessonsDropped.length === 0) return null;
  const judged = judgeLessons(lessons.map((l) => ({ kind: l.kind, text: l.text, claim_ids: l.claimIds })), shownEvidence(items).known, names);
  const repeats = dropRepeats(judged.accepted);
  const today = [...judged.rejected, ...repeats.dropped.map((l) => ({ text: l.text, reasons: [REPEATS_ANOTHER] }))];
  return {
    shown: repeats.kept.length,
    dropped: [
      ...sources.lessonsDropped.map((d) => ({ when: "as saved" as const, id: null, reasons: d.reasons })),
      ...today.map((d) => ({ when: "today" as const, id: lessons.find((l) => l.text === d.text)?.id ?? null, reasons: d.reasons })),
    ],
  };
}

/** "9 shown, 1 dropped", as the sample was saved. */
const asSaved = (c: LessonsCase) => `${c.saved.length} shown, ${c.baseline ? c.published.sources.lessonsDropped.length : "not known"} dropped`;
const recounted = (baseline: Baseline | null) => (baseline ? `${baseline.shown} shown, ${baseline.dropped.length} dropped` : "not known");
const mayDrop = (baseline: Baseline) => baseline.dropped.length + THINKING_CHECK.extraDrops;

/** `runOf`: the run saved when the sample was made, or null. `publishedOf`: the published sample. */
export function buildCases(runOf: (id: string) => RunRecord | null, publishedOf: (id: string) => Report | null): Cases {
  const cases: Cases = { lessons: [], proposals: IDEAS_2.map((idea) => ({ id: `P${idea.n}`, idea })), verdicts: [], problems: [] };
  SAMPLES.forEach((sample, i) => {
    const published = publishedOf(sample.id);
    if (!published) {
      cases.problems.push(`L${i + 1} and V${i + 1}: the published sample ${sample.id} could not be read.`);
      return;
    }
    cases.verdicts.push({ id: `V${i + 1}`, sample, lines: briefLines(published) });
    const run = runOf(sample.id);
    const items = run ? evidenceItems(evidenceOf(run)) : [];
    const names = (run?.confirmed ?? []).map((c) => c.product);
    if (!run || !sameEvidence(items, published)) {
      cases.problems.push(`L${i + 1}: ${run ? "the saved run's evidence is not the published sample's" : `the saved run of ${sample.id} is missing (.cache/samples/${sample.id}.json)`}.`);
      return;
    }
    cases.lessons.push({
      id: `L${i + 1}`,
      sample,
      idea: run.idea,
      countryNames: run.countries.map((code) => COUNTRY_NAMES[code]).join(", "),
      names,
      items,
      saved: published.lessons,
      baseline: recountSaved(published, items, names),
      published,
    });
  });
  return cases;
}

// ── Money ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The most one request could cost: the input guessed high, and the whole limit of the answer. */
export const worstDollars = (inputEstimate: number, outputMax: number) => dollarsOf(MODELS.sonnet, Math.ceil(inputEstimate * 1.3) + 500, outputMax);

export class DollarCapError extends TokenCapError {
  constructor(spent: number, limit: number) {
    super("this check", limit, spent);
    this.message = `The cap of $${limit.toFixed(2)} could be passed: $${spent.toFixed(4)} is spent. Nothing more was sent to the paid model.`;
  }
}

/** Refuses, before it is sent, a request to the paid model that could take the spend past the cap. Groq's free requests are not held. */
export function dollarCap(spent: () => number, limit: number = THINKING_CHECK.capDollars): Budget {
  let aside = 0;
  return {
    reserve(_tokens, model, parts) {
      if (model !== MODELS.sonnet || !parts) return () => {};
      const worst = worstDollars(parts.input, parts.output);
      if (spent() + aside + worst > limit) throw new DollarCapError(spent(), limit);
      aside += worst;
      return () => void (aside -= worst);
    },
  };
}

// ── The run ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export type CallLine = { case: string; step: string; model: string; tokensIn: number; tokensOut: number; dollars: number; seconds: number; stopped: string | null };

/** What is kept in `.cache/thinking/state.json`, after every request: what was spent, and the answers, so that nothing is bought twice. */
export type State = {
  spentDollars: number;
  calls: CallLine[];
  lessons: Record<string, LessonsResult>;
  proposals: Record<string, { output: ProposeOutput; seconds: number }>;
  verdicts: Record<string, VerdictResult>;
  /** A case that got an answer which could not be used: it is not asked again, and its bar is not met. */
  unusable: Record<string, string>;
};

export const emptyState = (): State => ({ spentDollars: 0, calls: [], lessons: {}, proposals: {}, verdicts: {}, unusable: {} });

export type Deps = {
  groqKey: string;
  openrouterKey: string;
  fetcher?: Fetcher;
  clock?: Clock;
  web: WebsiteReader;
  appStore: Pick<AppStoreClient, "discover"> | null;
  tavily: TavilyClient | null;
};

/** A stop that every later case would meet too. */
const stopsEverything = (error: unknown) => error instanceof TokenCapError || (error instanceof AiError && ["no_credit", "not_set_up", "refused", "model_gone"].includes(error.kind));

export async function runThinkingEval(input: { cases: Cases; deps: Deps; state: State; save: (state: State) => void; log?: (line: string) => void }): Promise<{ state: State; stopped: string | null }> {
  const { cases, deps, state, save, log = () => undefined } = input;
  const now = () => deps.clock?.now() ?? Date.now();
  const pacer = createPacer({ clock: deps.clock });
  const cap = dollarCap(() => state.spentDollars);

  /** A client for one case, as the site's route makes one, with every request written down. */
  const clientFor = (id: string, limits: { timeoutMs: number; maxWaitMs: number }) => {
    let pending = { in: 0, out: 0, dollars: 0 };
    return createGroqClient({
      apiKey: deps.groqKey,
      openrouterKey: deps.openrouterKey,
      thinking: "openrouter",
      fetcher: deps.fetcher,
      clock: deps.clock,
      pacer,
      ledger: new Ledger(),
      budget: cap,
      ...limits,
      onWait: (message) => log(message),
      onUsage: (model, prompt, completion) => {
        const dollars = dollarsOf(model, prompt, completion);
        pending = { in: pending.in + prompt, out: pending.out + completion, dollars: pending.dollars + dollars };
        state.spentDollars += dollars;
        save(state);
      },
      onCall: (record: CallRecord) => {
        state.calls.push({ case: id, step: record.label, model: record.model, tokensIn: pending.in, tokensOut: pending.out, dollars: pending.dollars, seconds: record.seconds, stopped: record.stopped });
        log(`  ${id} ${record.label}: ${record.model}, ${pending.in} + ${pending.out} tokens, $${pending.dollars.toFixed(4)}, ${record.seconds.toFixed(1)} s${record.stopped ? `, stopped: ${record.stopped}` : ""}`);
        pending = { in: 0, out: 0, dollars: 0 };
        save(state);
      },
    });
  };

  const todo: { id: string; done: boolean; work: () => Promise<void> }[] = [
    ...cases.lessons.map((c) => ({
      id: c.id,
      done: Boolean(state.lessons[c.id]) && !state.lessons[c.id].checkNote,
      work: async () => {
        const ai = clientFor(c.id, LESSONS_AI_LIMITS);
        const kept = state.lessons[c.id];
        // The lessons are bought already and only their check could not be made (Groq's free allowance): the check alone is made now.
        state.lessons[c.id] = kept ? await checkAgain(ai, kept, c.items) : await writeLessons({ ai, mode: "full", idea: c.idea, countryNames: c.countryNames, names: c.names, items: c.items, limits: lessonsTimes("openrouter", now()) });
      },
    })),
    ...cases.proposals.map((c) => ({
      id: c.id,
      done: Boolean(state.proposals[c.id]),
      work: async () => {
        const started = now();
        const ai = clientFor(c.id, { ...ROUTE_AI_LIMITS, timeoutMs: PROPOSE_PAID_LIMITS.timeoutMs });
        const output = await proposeCompetitors({ idea: c.idea.idea, countries: [c.idea.country], mode: "full" }, { ai, web: deps.web, tavily: deps.tavily, appStore: deps.appStore, checkBudgetMs: CHECK_BUDGET_MS, totalBudgetMs: PROPOSE_PAID_LIMITS.totalBudgetMs, clock: deps.clock });
        state.proposals[c.id] = { output, seconds: (now() - started) / 1000 };
      },
    })),
    ...cases.verdicts.map((c) => ({
      id: c.id,
      done: Boolean(state.verdicts[c.id]),
      work: async () => {
        const ai = clientFor(c.id, { ...ROUTE_AI_LIMITS, timeoutMs: VERDICT_PAID_TIMEOUT_MS });
        state.verdicts[c.id] = await writeVerdict({ ai, mode: "full", lines: c.lines, deadlineAt: now() + VERDICT_DEADLINE_MS });
      },
    })),
  ];

  for (const item of todo) {
    if (item.done || state.unusable[item.id]) {
      log(`${item.id}: answered already, not asked again.`);
      continue;
    }
    log(`${item.id}: asking.`);
    try {
      await item.work();
      save(state);
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      if (error instanceof AiError && error.kind === "invalid_answer") state.unusable[item.id] = why;
      save(state);
      log(`${item.id}: ${why}`);
      if (stopsEverything(error)) return { state, stopped: why };
    }
  }
  return { state, stopped: null };
}

/** The lesson check alone, with the step's own rules: "no" drops the lesson, "partly" or no answer makes it a reading. A check that cannot be made leaves the result as it was. */
async function checkAgain(ai: ReturnType<typeof createGroqClient>, result: LessonsResult, items: readonly EvidenceItem[]): Promise<LessonsResult> {
  const answers = await askLessonCheck(ai, { mode: "full", lessons: result.lessons, items: new Map(items.map((i) => [i.id, i])), limits: { timeoutMs: LESSONS_AI_LIMITS.timeoutMs } });
  const checked = { yes: 0, partly: 0, no: result.checked?.no ?? 0, unanswered: 0 };
  const rejected = [...result.rejected];
  const lessons: Lesson[] = [];
  result.lessons.forEach((lesson, i) => {
    const answer = answers.get(i + 1);
    if (answer === "no") {
      checked.no++;
      rejected.push({ text: lesson.text, reasons: [CHECK_NO] });
      return;
    }
    checked[answer ?? "unanswered"]++;
    lessons.push({ ...lesson, reading: answer === "yes" ? undefined : true });
  });
  return { ...result, lessons, checked, rejected, checkNote: null };
}

// ── The bars code can read ──────────────────────────────────────────────────────────────────────────────────────────

export type CodeBar = { id: string; pass: boolean; why: string };

const notRun = (id: string, state: State): CodeBar => ({ id, pass: false, why: state.unusable[id] ? "the answer could not be used" : "not run" });

/** Bar 1's added line: a model must not pass by writing many lessons and having the checks drop the weak ones. */
function dropBar(id: string, c: LessonsCase | undefined, result: LessonsResult): CodeBar {
  const baseline = c?.baseline ?? null;
  const allowed = baseline ? mayDrop(baseline) : null;
  const dropped = result.rejected.length;
  const counts = `Sonnet: ${result.lessons.length} shown, ${dropped} dropped; saved Qwen run under today's code checks: ${recounted(baseline)}`;
  // Without the lesson check, more lessons could still be dropped.
  const why = result.checkNote ? "the lesson check was not made, so the count is not final" : allowed === null ? "nothing to compare with" : `at most ${allowed} may be dropped`;
  return { id: `${id} dropped`, pass: !result.checkNote && allowed !== null && dropped <= allowed, why: `${counts} (${why})` };
}

export function codeBars(cases: Cases, state: State): CodeBar[] {
  const bars: CodeBar[] = [];
  for (const [i] of SAMPLES.entries()) {
    const id = `L${i + 1}`;
    const result = state.lessons[id];
    if (!result) {
      bars.push(notRun(id, state), notRun(`${id} dropped`, state));
      continue;
    }
    const unanswered = result.checked?.unanswered ?? 0;
    const pass = result.lessons.length > 0 && !result.checkNote && unanswered === 0;
    bars.push({ id, pass, why: result.checkNote ? "the lesson check was not made" : unanswered > 0 ? `the lesson check gave no answer for ${unanswered}` : result.lessons.length === 0 ? "no lesson is shown" : "every lesson shown passed the code checks and the lesson check" });
    bars.push(dropBar(id, cases.lessons.find((c) => c.id === id), result));
  }
  for (const c of cases.proposals) {
    const saved = state.proposals[c.id];
    if (!saved) {
      bars.push(notRun(c.id, state));
      continue;
    }
    const found = barsOf2(ideaResult(c, saved.output), c.idea);
    bars.push({ id: c.id, pass: found.both, why: `${found.passing} passed all checks (at least 5 are needed)${found.must === null ? "" : `; ${c.idea.mustHave!.label} ${found.must ? "is among them" : "is NOT among them"}`}` });
  }
  for (const [i] of SAMPLES.entries()) {
    const id = `V${i + 1}`;
    const result = state.verdicts[id];
    if (!result) bars.push(notRun(id, state));
    else bars.push({ id, pass: result.verdict !== null, why: result.verdict !== null ? `passed the code check on ask ${result.refused.length + 1}` : "no sentence passed the code check" });
  }
  return bars;
}

const ideaResult = (c: ProposalCase, output: ProposeOutput): IdeaResult => ({ n: c.idea.n, countryName: c.idea.countryName, idea: c.idea.idea, seconds: 0, tokens: 0, stopped: null, output });

// ── The files ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The committed result: numbers, names of proposals and what code can read. No lesson or verdict words, and no page text. */
export function renderResults(cases: Cases, state: State, info: { searched: boolean; stopped: string | null; at: string }): string {
  const bars = codeBars(cases, state);
  const lines = [
    "# Thinking check 1: results",
    "",
    `Written by \`npm run eval -- thinking1\` on ${info.at}. The cases, bars, cost cap and rule are in \`${THINKING_CHECK.doc}\`, written before any call. Lesson and verdict words are only in the local rating sheet.`,
    "",
    `Search candidates (Tavily): ${info.searched ? "used" : "not used"}. Spent: $${state.spentDollars.toFixed(4)} of $${THINKING_CHECK.capDollars.toFixed(2)}.`,
    ...(info.stopped ? ["", `STOPPED: ${info.stopped}`] : []),
    ...cases.problems.flatMap((problem) => ["", `Not run: ${problem}`]),
    "",
    "## What code can read",
    "",
    "| Case | PASS or FAIL | What was found |",
    "|---|---|---|",
    ...bars.map((bar) => `| ${bar.id} | ${bar.pass ? "PASS" : "FAIL"} | ${bar.why} |`),
    "",
    "## Lessons",
    "",
    "| Case | Written | Shown | Dropped by the checks | Check: yes, partly, no, unanswered | Saved Qwen run, as saved | Saved Qwen run, today's code checks | Rated specific: Sonnet | Rated specific: saved |",
    "|---|---|---|---|---|---|---|---|---|",
    ...cases.lessons.map((c) => {
      const r = state.lessons[c.id];
      const k = r?.checked;
      return `| ${c.id} (${c.sample.id}) | ${r?.written ?? "-"} | ${r?.lessons.length ?? "-"} | ${r?.rejected.length ?? "-"} | ${k ? `${k.yes}, ${k.partly}, ${k.no}, ${k.unanswered}` : "-"} | ${asSaved(c)} | ${recounted(c.baseline)} | | |`;
    }),
    "",
    "## Proposals",
    "",
  ];
  for (const c of cases.proposals) {
    const saved = state.proposals[c.id];
    lines.push(`### ${c.id} (${c.idea.countryName})`, "", clean(c.idea.idea), "");
    if (!saved) {
      lines.push("Not run.", "");
      continue;
    }
    lines.push(`Times the AI was asked: ${saved.output.asked}. The step took ${saved.seconds.toFixed(1)} s.`, "", "| Product | Company | Domain | From | Passed | A real product? (reviewer) |", "|---|---|---|---|---|---|");
    for (const p of saved.output.proposals) lines.push(`| ${clean(p.product)} | ${clean(p.company)} | ${clean(p.domain)} | ${p.origin === "app_store" ? "App Store only" : "AI"} | ${p.check.ok ? "yes" : "no"} | |`);
    lines.push("", `Passed: ${passing(ideaResult(c, saved.output)).length} of ${saved.output.proposals.length}.`, "");
  }
  lines.push(
    "## Every call",
    "",
    "| Case | Step | Model | Tokens in | Tokens out | Dollars | Seconds | Stopped |",
    "|---|---|---|---|---|---|---|---|",
    ...state.calls.map((c) => `| ${c.case} | ${c.step} | ${c.model} | ${c.tokensIn} | ${c.tokensOut} | ${c.dollars.toFixed(4)} | ${c.seconds.toFixed(1)} | ${c.stopped ?? ""} |`),
    "",
    "## For the reviewer",
    "",
    `- Lessons: in each market at least ${THINKING_CHECK.specificShare * 100}% of Sonnet's lessons rated specific, and no more than 1 fewer than the saved Qwen lessons:`,
    "- No invented product name:",
    "- No verdict is misleading:",
    "- Any invented claim or quote:",
    "- Result (all pass: set THINKING_PROVIDER=openrouter; otherwise Groq stays, and which bar and why):",
  );
  return `${lines.join("\n")}\n`;
}

export type RatingKey = Record<string, { case: string; from: "sonnet" | "saved"; lesson: string }>;

/** The blind sheet and its key. The order within a market comes from a hash of each lesson's words, so it does not follow who wrote it. */
export function ratingSheet(cases: Cases, state: State): { sheet: string; key: RatingKey } {
  const ratingKey: RatingKey = {};
  const lines = ["# Thinking check 1: rating sheet (for the reviewer)", "", "Do not open rating-key.json before every lesson is rated. For each lesson: specific, or not; and does it say anything its entries do not?", ""];
  cases.lessons.forEach((c, m) => {
    const result = state.lessons[c.id];
    if (!result) return;
    const items = new Map(c.items.map((i) => [i.id, i]));
    const mixed = [...result.lessons.map((lesson) => ({ lesson, from: "sonnet" as const })), ...c.saved.map((lesson) => ({ lesson, from: "saved" as const }))]
      .map((entry) => ({ ...entry, order: createHash("sha256").update(`${c.id} ${entry.lesson.text}`).digest("hex") }))
      .sort((a, b) => a.order.localeCompare(b.order));
    lines.push(`## Market ${m + 1}: ${c.sample.title}`, "", `Idea: ${c.idea}`, "");
    mixed.forEach((entry, i) => {
      const label = `${"ABC"[m]}${i + 1}`;
      ratingKey[label] = { case: c.id, from: entry.from, lesson: entry.lesson.id };
      lines.push(`### ${label} (${entry.lesson.kind})`, "", entry.lesson.text, "", ...entryLines(entry.lesson.claimIds, items).map((line) => `- ${line}`), "", "Specific: [ ]  Not: [ ]  Invented: [ ]", "");
    });
  });
  lines.push("## What Sonnet wrote about the market (rate the lessons first; check for anything invented)", "");
  for (const c of cases.lessons) {
    const result = state.lessons[c.id];
    if (!result) continue;
    const items = new Map(c.items.map((i) => [i.id, i]));
    lines.push(`### ${c.sample.title}`, "");
    for (const line of result.summary) lines.push(line.text, "", ...entryLines(line.claimIds, items).map((entry) => `- ${entry}`), "");
    for (const player of result.players) if (player.role) lines.push(`- ${player.competitor}: ${player.role} (${player.claimIds.join(", ")})`);
    lines.push("");
  }
  lines.push("## The one-line verdicts (is any misleading?)", "");
  for (const c of cases.verdicts) {
    const result = state.verdicts[c.id];
    lines.push(`### ${c.id}: ${c.sample.title}`, "", result?.verdict ? `**${result.verdict}**` : "No sentence.", "", "The brief's lines:", "", ...c.lines.map((line) => `- ${line}`), "", "Misleading: [ ] yes  [ ] no", "");
  }
  return { sheet: `${lines.join("\n")}\n`, key: ratingKey };
}

// ── The dry run ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** What an answer is guessed to take, thinking included, for the "likely" figure. Nothing is measured yet. */
const LIKELY_OUTPUT = { lessons: 2_500, proposals: 2_000, verdict: 800 } as const;

type Estimate = { id: string; step: keyof typeof LIKELY_OUTPUT; input: number; outputMax: number; asks: number };

export function estimates(cases: Cases): Estimate[] {
  return [
    ...cases.lessons.map((c) => {
      const evidence = evidenceLines(c.items, LESSONS_STEP.evidenceChars).lines.join("\n");
      return { id: c.id, step: "lessons" as const, input: estimateTokens(LESSONS_PROMPT.system) + estimateTokens(LESSONS_PROMPT.user(c.idea, c.countryNames, evidence)), outputMax: outputLimit(MODELS.sonnet, LESSONS_STEP.maxCompletionTokens), asks: 2 };
    }),
    // Search candidates add a few hundred tokens that cannot be known before the search.
    ...cases.proposals.map((c) => ({ id: c.id, step: "proposals" as const, input: estimateTokens(PROPOSE.system) + estimateTokens(PROPOSE.user(c.idea.idea, [c.idea.country], 8, [])) + 800, outputMax: outputLimit(MODELS.sonnet, PROPOSE_AGAIN.maxCompletionTokens), asks: 2 })),
    ...cases.verdicts.map((c) => ({ id: c.id, step: "verdict" as const, input: estimateTokens(VERDICT_PROMPT) + estimateTokens(`Lines:\n${c.lines.join("\n")}`), outputMax: outputLimit(MODELS.sonnet, VERDICT_STEP.maxCompletionTokens), asks: VERDICT_STEP.asks })),
  ];
}

/** The tokens of every call kept so far, by model. */
export function tokenLines(state: State): string[] {
  const byModel = new Map<string, { in: number; out: number }>();
  for (const call of state.calls) byModel.set(call.model, { in: (byModel.get(call.model)?.in ?? 0) + call.tokensIn, out: (byModel.get(call.model)?.out ?? 0) + call.tokensOut });
  return [...byModel].map(([model, tokens]) => `${model}: ${tokens.in} in, ${tokens.out} out`);
}

/** The plan and the estimates. The live run prints it too, before its first request. */
export function renderDryRun(cases: Cases, state: State, dry = true): string {
  const list = estimates(cases);
  const likely = list.reduce((sum, e) => sum + dollarsOf(MODELS.sonnet, e.input, LIKELY_OUTPUT[e.step]), 0);
  const oneEach = list.reduce((sum, e) => sum + dollarsOf(MODELS.sonnet, e.input, e.outputMax), 0);
  const everyAsk = list.reduce((sum, e) => sum + e.asks * dollarsOf(MODELS.sonnet, e.input, e.outputMax), 0);
  const input = list.reduce((sum, e) => sum + e.input, 0);
  const output = list.reduce((sum, e) => sum + LIKELY_OUTPUT[e.step], 0);
  return [
    dry ? `Thinking check 1, dry run: nothing is sent and no key is needed. The check is ${THINKING_CHECK.doc}.` : `Thinking check 1, live. The check is ${THINKING_CHECK.doc}.`,
    `Model: ${MODELS.sonnet} on OpenRouter. The lesson check stays on Groq's free plan.`,
    `Cases: ${cases.lessons.length} lessons, ${cases.proposals.length} proposals, ${cases.verdicts.length} verdicts.`,
    `Lesson inputs the same as the published samples: ${cases.lessons.map((c) => `${c.id} yes (${c.items.length} claims and counted numbers)`).join(", ") || "none"}.`,
    ...cases.problems.map((problem) => `NOT READY: ${problem}`),
    `Bar 1, dropped lessons: in each market the checks may drop at most ${THINKING_CHECK.extraDrops} more than the saved Qwen lessons lose.`,
    "Baseline: the saved Qwen lessons under today's code checks. No AI call; the lesson check's answers are the saved ones.",
    ...cases.lessons.flatMap((c) => [
      `  ${c.id}: as saved ${asSaved(c)}; today ${recounted(c.baseline)}; ${c.baseline ? `Sonnet may drop at most ${mayDrop(c.baseline)}` : "so this line FAILS"}.`,
      ...(c.baseline?.dropped ?? []).map((d) => `    dropped ${d.when}${d.id ? ` (${d.id})` : ""}: ${d.reasons.join("; ")}`),
    ]),
    "",
    "Case | tokens in (guess) | most tokens out for one ask | most asks",
    ...list.map((e) => `${e.id} | ${e.input} | ${e.outputMax} | ${e.asks}`),
    "",
    `Token estimate, one ask for each case: about ${input} in and ${output} out (the answer sizes are guesses).`,
    `Dollar estimate: about $${likely.toFixed(2)}. If every answer used its whole limit: $${oneEach.toFixed(2)} for one ask each, $${everyAsk.toFixed(2)} if every second ask were made too.`,
    `The cap is $${THINKING_CHECK.capDollars.toFixed(2)} and holds whatever happens: a request that could pass it is not sent. Spent so far: $${state.spentDollars.toFixed(4)}.`,
  ].join("\n");
}
