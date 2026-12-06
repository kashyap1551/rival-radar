import { AiError, type GroqClient } from "../ai/groq";
import { TokenCapError } from "../ai/budget";
import { Ledger, tokensOf, type LedgerData } from "../ai/ledger";
import type { FactsOutcome } from "../facts/types";
import type { HistoryOutcome } from "../history/types";
import { buildEvidence, evidenceItems, type CompetitorInput, type EvidenceItem } from "../report/evidence";
import { LESSONS_STEP, writeLessons, type LessonsResult } from "../report/lessons";
import type { VoiceCounts } from "../report/types";

// The lessons check (docs/evals/LESSONS-1.md, RR-05 part C5): for each of two markets, the lessons step as the report runs it (src/lib/report/lessons.ts), on the evidence
// that FACTS-2, HISTORY-2 and VOICE-1 saved. Nothing is read from the web. Clients are handed in, so a test can run all of it on an invented one.

export const LESSONS_CAP = 40_000;
export const LESSONS_CHECK = { doc: "docs/evals/LESSONS-1.md", command: "lessons1", results: "docs/evals/LESSONS-1-results.md", raw: "day0/raw/lessons-1.json", cap: LESSONS_CAP } as const;

export type LessonsEvalMarket = { id: "us" | "in"; name: string; idea: string; countryNames: string; competitors: CompetitorInput[] };

export type LessonsMarketRun = {
  id: LessonsEvalMarket["id"];
  name: string;
  idea: string;
  names: string[];
  /** The evidence the AI could cite: every id with its statement. */
  items: EvidenceItem[];
  /** How many entries of the evidence the AI was shown (the rest were cut to the size of the prompt). */
  shown: number;
  result: LessonsResult | null;
  /** Why the market was not run or did not end, or null. */
  problem: string | null;
  tokens: number;
  calls: number;
  seconds: number;
};

export type LessonsEval = { markets: LessonsMarketRun[]; ledger: LedgerData; stopped: string | null };

export type LessonsDeps = {
  ai: Pick<GroqClient, "chat">;
  ledger: Ledger;
  now: () => number;
  /** As the browser does for a step: a short wait that Groq asks for (the free allowance is per minute) is waited out and the request made again. A longer one is the day's allowance. */
  waiting?: { sleep: (ms: number) => Promise<void>; maxWaitMs: number; maxWaits: number };
};

// ── The saved files, read back as the report's steps would have kept them ────────────────────────────────────────────────

type SavedFacts = { markets: { id: string; runs: { competitor: { name: string; domain: string; pages: { url: string; text: string }[] }; outcome: FactsOutcome }[] }[] };
type SavedHistory = { markets: { id: string; runs: { name: string; domain: string; outcome: HistoryOutcome }[] }[] };
type SavedVoice = { markets: { id: string; runs: { name: string; domain: string; counts: VoiceCounts[] }[] }[] };

/** One market's competitors, by domain, from the three saved files. A file that does not hold the market adds nothing. */
export function savedCompetitors(id: string, saved: { facts: SavedFacts | null; history: SavedHistory | null; voice: SavedVoice | null }): CompetitorInput[] {
  const found = new Map<string, CompetitorInput>();
  const entry = (name: string, domain: string) => {
    if (!found.has(domain)) found.set(domain, { name, domain });
    return found.get(domain)!;
  };
  for (const run of saved.facts?.markets.find((m) => m.id === id)?.runs ?? []) {
    Object.assign(entry(run.competitor.name, run.competitor.domain), { pages: run.competitor.pages, facts: run.outcome });
  }
  for (const run of saved.history?.markets.find((m) => m.id === id)?.runs ?? []) Object.assign(entry(run.name, run.domain), { history: run.outcome });
  for (const run of saved.voice?.markets.find((m) => m.id === id)?.runs ?? []) Object.assign(entry(run.name, run.domain), { voice: run.counts });
  return [...found.values()];
}

// ── The run ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

export async function runLessonsEval(deps: LessonsDeps, markets: readonly LessonsEvalMarket[], log: (line: string) => void): Promise<LessonsEval> {
  const runs: LessonsMarketRun[] = [];
  let stopped: string | null = null;
  for (const market of markets) {
    const built = buildEvidence(market.competitors);
    const items = evidenceItems(built);
    const names = market.competitors.map((c) => c.name);
    const run: LessonsMarketRun = { id: market.id, name: market.name, idea: market.idea, names, items, shown: 0, result: null, problem: null, tokens: 0, calls: 0, seconds: 0 };
    runs.push(run);
    if (stopped) {
      run.problem = `Not run: ${stopped}`;
      continue;
    }
    log(`${market.name}: ${built.facts.length} claims, ${built.changes.length} changes, ${built.counts.length} counted numbers for ${names.length} competitors`);
    const before = deps.ledger.total();
    const started = deps.now();
    try {
      for (let attempt = 0; ; attempt++) {
        try {
          run.result = await writeLessons({ ai: deps.ai, mode: "full", idea: market.idea, countryNames: market.countryNames, names, items });
          break;
        } catch (error) {
          const wait = error instanceof AiError && error.kind === "capacity" ? error.retryAfterMs : undefined;
          if (!deps.waiting || wait === undefined || wait > deps.waiting.maxWaitMs || attempt >= deps.waiting.maxWaits) throw error;
          log(`${market.name}: Groq asks to wait ${Math.ceil(wait / 1000)} seconds; waiting, then asking again.`);
          await deps.waiting.sleep(wait + 1_000);
        }
      }
      run.shown = run.result.shownIds.length;
    } catch (error) {
      if (error instanceof TokenCapError) stopped = error.message;
      else if (error instanceof AiError && error.kind === "capacity") stopped = `Groq refused for now: ${error.message}`;
      else if (error instanceof AiError) run.problem = error.message;
      else throw error;
      run.problem ??= stopped;
    }
    const after = deps.ledger.total();
    run.tokens = tokensOf(after) - tokensOf(before);
    run.calls = after.calls - before.calls;
    run.seconds = (deps.now() - started) / 1000;
    log(`${market.name}: ${run.result ? `${run.result.lessons.length} lessons shown, ${run.result.rejected.length} dropped of ${run.result.written} written` : `no lessons (${run.problem})`}; ${run.tokens} tokens, ${run.seconds.toFixed(1)} s`);
  }
  return { markets: runs, ledger: deps.ledger.toJSON(), stopped };
}

// ── The bars, read again by code that does not use the step's ─────────────────────────────────────────────────────────

/**
 * Every digit run of a text that stands on its own (not inside a word such as "B2B"), as a number: "$19.00" and "19" are the same, "1,000" is 1000.
 * Written apart from `numbersIn` in src/lib/report/lessons.ts, on purpose: bar 2 is a second reading of the same rule.
 */
export function numbersRead(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(/(^|[^\p{L}\p{N}])(\d[\d,]*(?:\.\d+)?)/gu)) out.push(Number(m[2].replace(/,/g, "")));
  return out;
}

const SPELLED = /\b(?:two|three|four|five|six|seven|eight|nine|ten)\b/i;

export type LessonCheck = { id: string; ids: number; invalidIds: string[]; numbersNotFound: number[]; passes: boolean; spelled: boolean; cites: { id: string; kind: EvidenceItem["kind"] }[] };

/** Bar 2 for one lesson: at least 2 ids, all of them on the list, none left written in the text, and every number written in a cited entry. */
export function recheckLesson(lesson: { id: string; text: string; claimIds: string[] }, items: readonly EvidenceItem[], shownIds: readonly string[]): LessonCheck {
  const byId = new Map(items.map((i) => [i.id, i]));
  const shown = new Set(shownIds);
  const invalid = lesson.claimIds.filter((id) => !byId.has(id) || !shown.has(id));
  const cited = lesson.claimIds.flatMap((id) => (byId.get(id) ? [byId.get(id)!] : []));
  const allowed = new Set(cited.flatMap((i) => numbersRead(`${i.competitor ?? ""} ${i.text} ${i.support}`)));
  const notFound = [...new Set(numbersRead(lesson.text))].filter((n) => !allowed.has(n));
  const idsInText = /\b[cn]\d{3}\b/i.test(lesson.text);
  return {
    id: lesson.id,
    ids: new Set(lesson.claimIds).size,
    invalidIds: invalid,
    numbersNotFound: notFound,
    passes: new Set(lesson.claimIds).size >= 2 && invalid.length === 0 && notFound.length === 0 && !idsInText,
    spelled: SPELLED.test(lesson.text),
    cites: cited.map((i) => ({ id: i.id, kind: i.kind })),
  };
}

export type LessonsBars = {
  shown: number;
  /** Bar 1: at least 5 shown. */
  bar1: boolean;
  checks: LessonCheck[];
  /** Bar 2: every shown lesson passes the second reading. Null when no lesson is shown, so that the bar was not tested. */
  bar2: boolean | null;
  written: number;
  dropped: number;
  rate: number | null;
  /** Bar 3: at most 30% dropped. Null when the AI wrote none. */
  bar3: boolean | null;
  withReading: number;
  withSpelledNumber: number;
};

export const MAX_DROPPED = 0.3;

export function lessonsBarsOf(run: LessonsMarketRun): LessonsBars {
  const result = run.result;
  const lessons = result?.lessons ?? [];
  const checks = lessons.map((l) => recheckLesson(l, run.items, result?.shownIds ?? []));
  const written = result?.written ?? 0;
  const dropped = result?.rejected.length ?? 0;
  const rate = written > 0 ? dropped / written : null;
  return {
    shown: lessons.length,
    bar1: lessons.length >= LESSONS_STEP.minimum,
    checks,
    bar2: lessons.length === 0 ? null : checks.every((c) => c.passes),
    written,
    dropped,
    rate,
    bar3: rate === null ? null : rate <= MAX_DROPPED,
    withReading: checks.filter((c) => c.cites.some((i) => i.kind === "reading")).length,
    withSpelledNumber: checks.filter((c) => c.spelled).length,
  };
}

// ── The results file ───────────────────────────────────────────────────────────────────────────────────────────────────

const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
const passFail = (ok: boolean | null) => (ok === null ? "FAIL (not tested)" : ok ? "PASS" : "FAIL");
const pct = (rate: number | null) => (rate === null ? "n/a" : `${(rate * 100).toFixed(1)}%`);

export function renderLessonsResults(run: LessonsEval, cap = LESSONS_CAP): string {
  const bars = run.markets.map((m) => ({ m, b: lessonsBarsOf(m) }));
  const total = Object.values(run.ledger).reduce((sum, u) => sum + u.promptTokens + u.completionTokens, 0);
  const out: string[] = [
    "# Lessons check 1: results",
    "",
    `Written by \`npm run eval -- lessons1\`. The inputs, the bars and the token cap are in \`docs/evals/LESSONS-1.md\`, written before the run. This file holds the lessons, each with the statements of the entries it cites, and a column for the reviewer. No keys.`,
    "",
    "## The bars",
    "",
    "| Market | Lessons shown | Bar 1: at least 5 | Bar 2: all cite 2 or more valid ids and pass rule 7 | Written by the AI | Dropped | Rate | Bar 3: at most 30% | Bar 4: the reviewer rates at least 7 of 10 as specific |",
    "|---|---|---|---|---|---|---|---|---|",
    ...bars.map(({ m, b }) => `| ${m.name} | ${b.shown} | ${passFail(b.bar1)} | ${passFail(b.bar2)} | ${b.written} | ${b.dropped} | ${pct(b.rate)} | ${passFail(b.bar3)} | for the reviewer, below |`),
    "",
    "A bar that could not be tested (no lesson shown, or none written) is shown as FAIL: a bar that was not tested is not passed. A market that was not run counts as failed.",
    "",
    "## Tokens and time",
    "",
    ...run.markets.map((m) => `- ${m.name}: ${m.calls} calls, ${m.tokens} tokens, ${m.seconds.toFixed(1)} s. ${m.problem ? `Problem: ${m.problem}` : ""}`.trim()),
    "",
    ...Object.entries(run.ledger).map(([model, u]) => `${model}: ${u.calls} calls, ${u.promptTokens} prompt + ${u.completionTokens} completion = ${u.promptTokens + u.completionTokens} tokens.`),
    "",
    `In all: ${total} of ${cap} allowed.${run.stopped ? ` STOPPED: ${run.stopped}` : ""}`,
    "",
    "## What the evidence was",
    "",
    "| Market | Entries (claims and counted numbers) | Shown to the AI | Competitors |",
    "|---|---|---|---|",
    ...run.markets.map((m) => `| ${m.name} | ${m.items.length} | ${m.shown} | ${m.names.join(", ")} |`),
  ];
  for (const { m, b } of bars) {
    out.push("", `## ${m.name}: the lessons`, "", `The idea: ${m.idea}`, "");
    const result = m.result;
    if (!result) {
      out.push(`No lessons. ${m.problem ?? ""}`);
      continue;
    }
    const statement = (id: string) => {
      const item = m.items.find((i) => i.id === id);
      return item ? `${id}${item.kind === "count" ? " (counted)" : item.kind === "reading" ? " (reading)" : ""}: ${cell(item.text)}` : `${id}: not on the list`;
    };
    out.push(
      "| # | Kind | Lesson | Cites (with what each says) | Re-read: ids / numbers | Reviewer: specific, generic or wrong |",
      "|---|---|---|---|---|---|",
      ...result.lessons.map((l, i) => {
        const c = b.checks[i];
        const reread = c.passes ? "passes" : `FAILS${c.invalidIds.length ? ` (ids not on the list: ${c.invalidIds.join(", ")})` : ""}${c.numbersNotFound.length ? ` (numbers not found: ${c.numbersNotFound.join(", ")})` : ""}${c.ids < 2 ? " (fewer than 2 ids)" : ""}`;
        return `| ${i + 1} | ${l.kind} | ${cell(l.text)} | ${l.claimIds.map(statement).map(cell).join("<br>")} | ${reread} | |`;
      }),
      "",
      `${b.withReading} of ${b.shown} shown lessons cite a reading. ${b.withSpelledNumber} of ${b.shown} contain a spelled-out number from two to ten, which rule 7 does not read.${result.rewriteNote ? ` ${result.rewriteNote}` : ""}${result.rewritten ? " One more ask was made for the lessons that failed." : ""}`,
      "",
      `### ${m.name}: lessons the code dropped (${result.rejected.length})`,
      "",
      ...(result.rejected.length === 0 ? ["None."] : result.rejected.map((r) => `- ${cell(r.text)} (${r.reasons.join("; ")})`)),
      "",
      `### ${m.name}: the market's players, and what is changing`,
      "",
      ...result.players.map((p) => `- ${p.competitor}: ${p.role ?? "not enough evidence"}${p.claimIds.length ? ` (${p.claimIds.join(", ")})` : ""}`),
      ...result.summary.map((s) => `- Changing: ${cell(s.text)} (${s.claimIds.join(", ")})`),
      `- Summary sentences dropped by the checks: ${result.summaryDropped}`,
    );
  }
  out.push("", "## Bar 4, for the reviewer", "", "Rate each lesson in the column above: **specific** (it could not be said of any company in any market), **generic** or **wrong** (it says something the entries it cites do not support). The builder has not rated them. Bar 4 is met in a market when at least 7 of 10 are rated specific.", "");
  return `${out.join("\n")}\n`;
}
