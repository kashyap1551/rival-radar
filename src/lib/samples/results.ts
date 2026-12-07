import { GUESSED } from "../ai/ledger";
import type { RunRecord, StepId } from "../run/types";
import { TOKEN_CAP } from "../intake/types";
import { BARS, sampleTags, statsOf, TAGS_LISTED, TAGS_SEED, type RunStats } from "./stats";

// The results file of docs/evals/SAMPLES-1.md (RR-06, part E): per-step tokens and seconds for each report, the five bars, the lessons for the reviewer to rate and 30 random
// tagged texts for the reviewer to judge. Counts, names and the report's own words only: no page text, no keys, no raw run data. Pure.

export type Attempt = { tokens: number; seconds: number; note: string; competitors: number; /** The earlier run made its report (it was kept because the report was made again). */ finished?: boolean };
/** `attempts`: runs of the same report that stopped before it was made and were started again (`npm run sample -- <id> --again`). Their tokens were spent, so they are shown. */
export type ResultRun = { key: string; title: string; run: RunRecord; seconds: Partial<Record<StepId, number>>; attempts?: Attempt[] };

const cell = (value: string) => value.replace(/\s+/g, " ").replace(/\|/g, "/").trim();
const pct = (value: number | null) => (value === null ? "not tested" : `${(value * 100).toFixed(1)}%`);
const mark = (ok: boolean | null) => (ok === null ? "not tested" : ok ? "pass" : "FAIL");
const clock = (seconds: number) => `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;
const n = (value: number) => value.toLocaleString("en-US");

function renderOne(entry: ResultRun, stats: RunStats): string[] {
  const { run } = entry;
  const cap = TOKEN_CAP[run.mode];
  const lines: string[] = [`## ${entry.title}`, "", `Idea: ${run.idea}`, "", `Mode: ${run.mode === "full" ? "full report" : "free brief"}. Countries: ${run.countries.join(", ")}. Competitors confirmed: ${(run.confirmed ?? []).map((c) => c.product).join(", ") || "none yet"}.`, ""];

  if (entry.attempts?.length) {
    const spent = entry.attempts.reduce((sum, a) => sum + a.tokens, 0);
    lines.push(`Earlier attempts, kept when the run was started again: ${entry.attempts.length} (${n(spent)} tokens in all, which are not in the table below).`, "");
    for (const [i, a] of entry.attempts.entries()) lines.push(`- Attempt ${i + 1}: ${n(a.tokens)} tokens, ${a.seconds.toFixed(0)} s, ${a.competitors} proposals passed the checks. ${a.finished ? "The earlier run, which made its report (its results are in the file of the check before this one)." : `Stopped at ${cell(a.note)}`}`);
    lines.push("");
  }
  const stopped = stats.steps.find((s) => s.status === "failed" || s.status === "refused" || s.status === "needs_you");
  const unfinished = stats.steps.filter((s) => s.status === "waiting" || s.status === "running");
  if (stopped || unfinished.length > 0) {
    lines.push(`**Not finished.** ${stopped ? `"${stopped.label}" is ${stopped.status}: ${cell(run.steps[stopped.id].message)}` : `Steps still waiting: ${unfinished.map((s) => s.label).join(", ")}.`} The report is saved; the bars below are for what exists so far.`, "");
  }

  lines.push("| Step | Status | Tokens | Seconds |", "|---|---|---|---|");
  for (const step of stats.steps) lines.push(`| ${step.label} | ${step.status} | ${n(step.tokens)} | ${step.seconds.toFixed(0)} |`);
  lines.push(`| **All** | | **${n(stats.tokens)}** | **${stats.seconds.toFixed(0)}** (${clock(stats.seconds)}) |`, "");

  lines.push("Tokens by model:", "");
  for (const m of stats.byModel) lines.push(`- \`${m.model}\`: ${n(m.tokens)} tokens in ${m.calls} calls${m.guessed > 0 ? ` (of which ${n(m.guessed)} ${GUESSED})` : ""}.`);
  if (stats.byModel.length === 0) lines.push("- none recorded.");
  // A step that failed or was refused records its tokens but not the lines of each model, so they are not in the list above (RR-08: the India lessons step, 47,038 tokens).
  const listed = stats.byModel.reduce((sum, m) => sum + m.tokens, 0);
  if (stats.tokens > listed) lines.push(`- Not in the lines above: ${n(stats.tokens - listed)} tokens of steps that failed or were refused. They record their tokens, not the model; the job of the step names it. If Groq gave no count for an answer it refused, the client counted the whole ask for it, and that part is ${GUESSED}; a step that stopped does not record how much of its total that is (the failed asks table below shows which asks came back with a count).`);
  lines.push("");
  // The free brief may use one model only (docs/evals/SAMPLES-1.md).
  if (run.mode === "brief") {
    const others = stats.byModel.filter((m) => m.model !== "openai/gpt-oss-120b" && m.tokens > 0);
    lines.push(`Only \`openai/gpt-oss-120b\` may appear for the free brief: ${others.length === 0 ? "pass" : `FAIL (also ${others.map((m) => m.model).join(", ")})`}.`, "");
  }

  const q = stats.quotes;
  lines.push(
    `### The bars`,
    "",
    "| Bar | Measured | Result |",
    "|---|---|---|",
    `| 1. Every shown claim has a found quote | ${q.found} of ${q.checkable} claims found again in the page the run kept; ${q.onArchiveCopies} more rest on a web archive copy that the run does not keep (shown claims: ${q.shown}) | ${mark(stats.bars.quotes)} |`,
    `| 2. At most ${BARS.maxDropped * 100}% of claims dropped | ${stats.dropped.dropped} of ${stats.dropped.written} written by the AI (${pct(stats.dropped.share)}); refused by code alone: ${pct(stats.dropped.refusedByCodeShare)}. As two numbers: refused by the plan rules ${stats.dropped.planRefused} (${pct(stats.dropped.planRefusedShare)}), every other drop ${stats.dropped.rest} (${pct(stats.dropped.restShare)}) | ${mark(stats.bars.dropped)} |`,
    `| 3. At most ${n(cap)} tokens | ${n(stats.tokens)} | ${mark(stats.bars.tokens)} |`,
    `| 4. At most ${BARS.seconds[run.mode] / 60} minutes | ${clock(stats.seconds)} | ${mark(stats.bars.time)} |`,
    run.mode === "full" ? `| 5. The lessons check ran | ${stats.lessonsCheck ? (stats.lessonsCheck.checked ? `yes ${stats.lessonsCheck.checked.yes}, partly ${stats.lessonsCheck.checked.partly}, no ${stats.lessonsCheck.checked.no}, not answered ${stats.lessonsCheck.checked.unanswered}${stats.lessonsCheck.note ? `; note: ${cell(stats.lessonsCheck.note)}` : ""}` : `no counts kept${stats.lessonsCheck.note ? `; note: ${cell(stats.lessonsCheck.note)}` : ""}`) : "the lessons step has not run"} | ${mark(stats.bars.lessonsCheck)} |` : "",
    "",
  );
  if (q.notFound.length > 0) lines.push(`Claims whose quote was not found again: ${q.notFound.join(", ")}.`, "");

  lines.push("What the checks took out of what the AI wrote:", "", "| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |", "|---|---|---|---|---|");
  for (const t of stats.dropped.byStep) lines.push(`| ${t.source} | ${t.written} | ${t.refusedByCode} | ${t.supportNo} | ${t.held} |`);
  lines.push(`| Set aside when the evidence was checked again | | ${stats.dropped.setAside} | | |`, "");
  return lines;
}

/** What differs in the results file of a later check. */
export type ResultsOptions = {
  title?: string;
  /** The first paragraph, after the title. */
  intro?: string;
  /** List 30 tagged texts for the reviewer (SAMPLES-1). Left out for a check that has its own table of tagged texts. */
  tags?: boolean;
  /** Sections added at the end, as lines of Markdown. */
  extra?: readonly string[];
};

/** The whole results file, from the runs on disk. `now`: the day it is written. */
export function renderSamplesResults(entries: readonly ResultRun[], now: Date, notRun: readonly string[] = [], options: ResultsOptions = {}): string {
  const stats = entries.map((entry) => statsOf(entry.run, entry.seconds));
  const lines: string[] = [
    options.title ?? "# Sample reports and the free brief: results (RR-06, part E)",
    "",
    options.intro ?? `Written by \`npm run sample -- results\` on ${now.toISOString().slice(0, 10)}. The ideas, the bars and the caps are in \`docs/evals/SAMPLES-1.md\`, written before any call. This file holds counts, names and the report's own words (each claim's quote is at most 300 characters and is in the report file). No page text, no keys, no raw run data.`,
    "",
    "## Summary",
    "",
    ...(notRun.length > 0 ? [`Not run yet: ${notRun.join(", ")}.`, ""] : []),
    "| Run | Mode | Tokens | Time | Bar 1 | Bar 2 | Bar 3 | Bar 4 | Bar 5 | State |",
    "|---|---|---|---|---|---|---|---|---|---|",
  ];
  for (const [i, entry] of entries.entries()) {
    const s = stats[i];
    const done = Boolean(entry.run.report);
    lines.push(`| ${entry.title} | ${entry.run.mode === "full" ? "full" : "brief"} | ${n(s.tokens)} | ${clock(s.seconds)} | ${mark(s.bars.quotes)} | ${mark(s.bars.dropped)} | ${mark(s.bars.tokens)} | ${mark(s.bars.time)} | ${entry.run.mode === "full" ? mark(s.bars.lessonsCheck) : "n/a"} | ${done ? "report made" : "not finished"} |`);
  }
  lines.push("");
  for (const [i, entry] of entries.entries()) lines.push(...renderOne(entry, stats[i]));

  // The lessons, for the reviewer: the bar is 7 of 10 specific, judged by hand.
  lines.push(
    "## The lessons, for the reviewer to rate",
    "",
    "The bar is **7 of 10 lessons specific** (a lesson is specific when it names a competitor or a number and says what to do about it), as in [LESSONS-1](LESSONS-1.md). The builder has not rated them: the last column is for the reviewer. Each lesson is listed with its id, its kind and the ids it cites (claims and counted numbers); the report file holds the words they rest on.",
    "",
    "| Report | Id | Kind | Lesson | Cites | Reviewer (specific or not) |",
    "|---|---|---|---|---|---|",
  );
  for (const entry of entries) {
    for (const lesson of entry.run.report?.lessons ?? []) lines.push(`| ${cell(entry.title)} | ${lesson.id} | ${lesson.kind}${lesson.reading ? " (reading)" : ""} | ${cell(lesson.text)} | ${lesson.claimIds.join(", ")} | |`);
  }
  lines.push("");

  if (options.tags === false) {
    lines.push(...(options.extra ?? []));
    return lines.join("\n");
  }
  const texts = sampleTags(entries.filter((e) => e.run.mode === "full").map((e) => e.run));
  lines.push(
    `## ${texts.length} tagged texts for the reviewer to judge`,
    "",
    `Drawn at random with the fixed seed ${TAGS_SEED} from every text that got a tag in the full reports (up to ${TAGS_LISTED}). The builder has not judged them. Each row: the text (cut at 300 characters, links and numbers taken out when it was read), the topics and tone the AI gave, whether the AI said it is about the product, and a column for the reviewer ("right", "weak" or "wrong"). No name of a writer is ever read.`,
    "",
    "| # | Competitor | Source | Date | Text | Topics | Tone | About the product | Reviewer |",
    "|---|---|---|---|---|---|---|---|---|",
  );
  for (const [i, t] of texts.entries()) lines.push(`| ${i + 1} | ${cell(t.competitor)} | ${t.source === "appstore" ? `review, ${t.rating} stars` : "comment"} | ${t.date.slice(0, 10)} | ${cell(t.text)} ([link](${t.url})) | ${t.topics.join(", ")} | ${t.sentiment} | ${t.about ? "yes" : "no"} | |`);
  lines.push("", ...(options.extra ?? []));
  return lines.join("\n");
}

/** A run beside the run of the check before it (RR-07, part C): the same idea, made again. */
export type Compared = {
  title: string;
  /** The run of SAMPLES-1. */
  before: ResultRun;
  /** The run now. */
  after: ResultRun;
  /** Not a bar: a name to look for among the competitors confirmed, in both runs (for example "Gong"). */
  watch?: string;
};

const named = (run: RunRecord, name: string) => (run.confirmed ?? []).some((c) => `${c.product} ${c.domain}`.toLowerCase().includes(name.toLowerCase()));
const quotesCell = (s: RunStats) => `${s.quotes.found} of ${s.quotes.checkable} found again; ${s.quotes.onArchiveCopies} on archive copies (${mark(s.bars.quotes)})`;
const droppedCell = (s: RunStats) => `${s.dropped.dropped} of ${s.dropped.written} (${pct(s.dropped.share)}); refused by code alone ${pct(s.dropped.refusedByCodeShare)} (${mark(s.bars.dropped)})`;
const lessonsCell = (s: RunStats) => (s.lessonsCheck?.checked ? `yes ${s.lessonsCheck.checked.yes}, partly ${s.lessonsCheck.checked.partly}, no ${s.lessonsCheck.checked.no} (${mark(s.bars.lessonsCheck)})` : "not kept");

/** The runs of SAMPLES-1 and of this check side by side: tokens and seconds of each step, then the bars. Counts only. */
export function renderComparison(items: readonly Compared[]): string[] {
  const lines: string[] = ["## Compared with SAMPLES-1", "", "The same ideas, made again. Pages, prices, the web archive and the network change from day to day, so the proposals and the competitors can differ: the bars are compared, not the reports. The seconds are the time each step ran for, as the script measured it.", ""];
  for (const item of items) {
    const a = statsOf(item.before.run, item.before.seconds);
    const b = statsOf(item.after.run, item.after.seconds);
    lines.push(`### ${item.title}`, "", `Competitors confirmed in SAMPLES-1: ${(item.before.run.confirmed ?? []).map((c) => c.product).join(", ") || "none"}. Now: ${(item.after.run.confirmed ?? []).map((c) => c.product).join(", ") || "none"}.`, "");
    if (item.watch) lines.push(`Not a bar, reported: ${item.watch} is among the competitors: in SAMPLES-1 ${named(item.before.run, item.watch) ? "yes" : "no"}, now ${named(item.after.run, item.watch) ? "yes" : "no"}. The competitors are still the first proposals that pass the checks, in the order the list gives them; nothing is chosen by hand.`, "");
    lines.push("| Step | Tokens, SAMPLES-1 | Tokens, now | Seconds, SAMPLES-1 | Seconds, now |", "|---|---|---|---|---|");
    for (const [i, step] of b.steps.entries()) lines.push(`| ${step.label} | ${n(a.steps[i].tokens)} | ${n(step.tokens)} | ${a.steps[i].seconds.toFixed(0)} | ${step.seconds.toFixed(0)} |`);
    lines.push(`| **All** | **${n(a.tokens)}** | **${n(b.tokens)}** | **${a.seconds.toFixed(0)}** (${clock(a.seconds)}) | **${b.seconds.toFixed(0)}** (${clock(b.seconds)}) |`, "");
    lines.push("| Bar | SAMPLES-1 | Now |", "|---|---|---|");
    lines.push(`| 1. Every shown claim has a found quote | ${quotesCell(a)} | ${quotesCell(b)} |`);
    lines.push(`| 2. At most ${BARS.maxDropped * 100}% of claims dropped | ${droppedCell(a)} | ${droppedCell(b)} |`);
    lines.push(`| 3. At most ${n(TOKEN_CAP[item.after.run.mode])} tokens | ${n(a.tokens)} (${mark(a.bars.tokens)}) | ${n(b.tokens)} (${mark(b.bars.tokens)}) |`);
    lines.push(`| 4. At most ${BARS.seconds[item.after.run.mode] / 60} minutes | ${clock(a.seconds)} (${mark(a.bars.time)}) | ${clock(b.seconds)} (${mark(b.bars.time)}) |`);
    if (item.after.run.mode === "full") lines.push(`| 5. The lessons check ran | ${lessonsCell(a)} | ${lessonsCell(b)} |`);
    lines.push("");
    // Where the drops came from, per kind of text, so a changed share can be traced.
    lines.push("| Dropped, by source | Written, SAMPLES-1 | Dropped, SAMPLES-1 | Written, now | Dropped, now |", "|---|---|---|---|---|");
    for (const [i, t] of b.dropped.byStep.entries()) {
      const o = a.dropped.byStep[i];
      lines.push(`| ${t.source} | ${o.written} | ${o.refusedByCode + o.supportNo} | ${t.written} | ${t.refusedByCode + t.supportNo} |`);
    }
    lines.push(`| Set aside when the evidence was checked again | | ${a.dropped.setAside} | | ${b.dropped.setAside} |`, "");
  }
  return lines;
}
