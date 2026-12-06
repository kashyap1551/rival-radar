import { TokenCapError } from "../ai/budget";
import { AiError, type CallRecord, type GroqClient } from "../ai/groq";
import { Ledger, tokensOf, type LedgerData } from "../ai/ledger";
import { containsQuote } from "../evidence/verify";
import { PAGE_NAME, type PageRecord } from "../facts/types";
import { readCopies, type CopiesDeps } from "../history/copies";
import { findChanges, type HistoryLimits } from "../history/find";
import { DROP_TEXT, KIND_NAME, type HistoryOutcome, type HistoryResult } from "../history/types";
import { clean } from "./propose";
import type { EvalCompetitor } from "./facts";

// History check 1 (docs/evals/HISTORY-1.md, RR-03 part D5): the history step on the US and India sets of Day 0, live. The archive is read for
// real (web.archive.org only); the AI is handed in, so that a test can run all of it on an invented AI. The pages come from Day 0's saved state.

/** All of it on `openai/gpt-oss-120b`, the history model. */
export const HISTORY_CAP = 60_000;
export const HISTORY_DOC = "docs/evals/HISTORY-1.md";

/** The checks that run this code: HISTORY-1 (RR-03, one call for all the changed lines) and HISTORY-2 (RR-04, one call for each pair of copies). */
export type HistoryCheck = { n: 1 | 2; doc: string; command: string; results: string; raw: string; /** How bar 2 is read in this check. */ bar2: Bar2Rule };
export const HISTORY_CHECKS: Record<"history1" | "history2", HistoryCheck> = {
  history1: { n: 1, doc: HISTORY_DOC, command: "history1", results: "docs/evals/HISTORY-1-results.md", raw: "day0/raw/history-1.json", bar2: "ten_percent" },
  history2: { n: 2, doc: "docs/evals/HISTORY-2.md", command: "history2", results: "docs/evals/HISTORY-2-results.md", raw: "day0/raw/history-2.json", bar2: "ten_percent" },
};

/** The Day 0 case of Tally: a copy of this date showed ₹285 and ₹300, and every copy after it showed ₹750 and more. */
export const TALLY = { domain: "tallysolutions.com", date: "2025-06-10" } as const;

export type HistoryCompetitor = EvalCompetitor & {
  /** Copies Day 0 saved, added when the quarterly copies hold none of that date (within 20 days): only the Tally copy of 2025-06-10 is. */
  extraCopies?: PageRecord[];
};
export type HistoryMarket = { id: "us" | "in"; name: string; competitors: HistoryCompetitor[] };

export type HistoryCompetitorRun = {
  name: string;
  domain: string;
  pagesFrom: string;
  outcome: HistoryOutcome | null;
  /** Archived copies read from the archive, and the dates of extra copies that Day 0 saved and were added. */
  archivedCopies: number;
  extraAdded: string[];
  seconds: number;
  tokens: number;
  stopped: string | null;
  /** Kept changes whose quote is not found again in its saved copy, checked with the verifier's own function. */
  quotesNotFound: number;
  calls?: CallRecord[];
  waits?: { count: number; seconds: number };
};
export type HistoryMarketRun = { id: "us" | "in"; name: string; runs: HistoryCompetitorRun[]; seconds: number };
export type HistoryEval = { markets: HistoryMarketRun[]; ledger: LedgerData; stopped: string | null };

export type HistoryDeps = {
  /** A function: a new client for each request, as the history route makes one. */
  ai: Pick<GroqClient, "chat"> | (() => Pick<GroqClient, "chat">);
  ledger: Ledger;
  now: () => number;
  web: CopiesDeps["web"];
  wayback: CopiesDeps["wayback"];
  limits?: () => HistoryLimits;
  waiting?: { sleep: (ms: number) => Promise<void>; maxWaitMs: number; maxWaits: number };
  takeCalls?: () => CallRecord[];
};

const DAY = 24 * 60 * 60 * 1000;

export async function runHistoryEval(deps: HistoryDeps, markets: readonly HistoryMarket[], log: (line: string) => void = () => undefined): Promise<HistoryEval> {
  const out: HistoryMarketRun[] = [];
  let stopped: string | null = null;
  for (const market of markets) {
    const run: HistoryMarketRun = { id: market.id, name: market.name, runs: [], seconds: 0 };
    out.push(run);
    const started = deps.now();
    for (const competitor of market.competitors) {
      const base = { name: competitor.name, domain: competitor.domain, pagesFrom: competitor.from === "day0" ? "Day 0's saved pages" : "a live read" };
      if (stopped) {
        run.runs.push({ ...base, outcome: null, archivedCopies: 0, extraAdded: [], seconds: 0, tokens: 0, stopped, quotesNotFound: 0 });
        continue;
      }
      log(`${market.name}: ${competitor.name}`);
      const before = tokensOf(deps.ledger.total());
      const t = deps.now();
      const read: Awaited<ReturnType<typeof readCopies>> = { copies: [], notes: [], sources: [] };
      await readCopies({ domain: competitor.domain, pages: competitor.pages, now: new Date(deps.now()) }, { web: deps.web, wayback: deps.wayback }, read);
      const archivedCopies = read.copies.filter((c) => c.fromArchive).length;
      const extraAdded: string[] = [];
      for (const extra of competitor.extraCopies ?? []) {
        const near = read.copies.some((c) => c.kind === extra.kind && Math.abs(Date.parse(c.capturedAt) - Date.parse(extra.capturedAt)) < 20 * DAY);
        if (!near) {
          read.copies.push(extra);
          extraAdded.push(extra.capturedAt.slice(0, 10));
        }
      }
      let outcome: HistoryOutcome | null = null;
      let why: string | null = null;
      const waits = { count: 0, seconds: 0 };
      try {
        for (;;) {
          try {
            const ai = typeof deps.ai === "function" ? deps.ai() : deps.ai;
            outcome = await findChanges({ competitor: competitor.name, domain: competitor.domain, mode: "full", copies: read.copies, notes: read.notes }, { ai, limits: deps.limits?.() });
            break;
          } catch (error) {
            const wait = error instanceof AiError && error.kind === "capacity" ? error.retryAfterMs : undefined;
            if (!deps.waiting || wait === undefined || wait > deps.waiting.maxWaitMs || waits.count >= deps.waiting.maxWaits) throw error;
            waits.count++;
            waits.seconds += (wait + 1_000) / 1000;
            log(`  waiting ${Math.round((wait + 1_000) / 1000)} s for Groq's allowance, then asking again`);
            await deps.waiting.sleep(wait + 1_000);
          }
        }
      } catch (error) {
        why = error instanceof TokenCapError || error instanceof AiError ? error.message : "The check broke: the step failed.";
        if (error instanceof TokenCapError || (error instanceof AiError && error.kind !== "invalid_answer")) stopped = why;
      }
      const tokens = tokensOf(deps.ledger.total()) - before;
      // Every kept change has both quotes, found again in the saved copies with the verifier's own function.
      const texts = new Map(read.copies.map((c) => [c.url, c.text]));
      const missing = (outcome?.changes ?? []).reduce((sum, c) => sum + (containsQuote(texts.get(c.before.sourceUrl) ?? "", c.before.quote) ? 0 : 1) + (containsQuote(texts.get(c.after.sourceUrl) ?? "", c.after.quote) ? 0 : 1), 0);
      run.runs.push({ ...base, outcome, archivedCopies, extraAdded, seconds: (deps.now() - t) / 1000, tokens, stopped: why, quotesNotFound: missing, ...(deps.takeCalls ? { calls: deps.takeCalls(), waits } : {}) });
      log(outcome ? `  ${outcome.result}: ${outcome.summary} (${outcome.counts.aiChanges} changes from the AI, ${tokens} tokens)` : `  stopped: ${why}`);
    }
    run.seconds = (deps.now() - started) / 1000;
  }
  return { markets: out, ledger: deps.ledger.toJSON(), stopped };
}

// ── The pass bars ───────────────────────────────────────────────────────────────────────────────────────────────────

export const REFUSED_BAR = 0.1;

/**
 * How bar 2 is read. HISTORY-1 and HISTORY-2 were run with "ten_percent": at most 10% of the AI's changes refused by code. For checks after
 * HISTORY-2 the reviewer changed it (RR-05, answer 4, 2026-12-06, after HISTORY-2's result was seen): with fewer than 10 changes one refusal is
 * allowed, because 1 of 7 is already 14%; with 10 or more it is 10% as before. HISTORY-2's own result stays FAIL.
 */
export type Bar2Rule = "ten_percent" | "one_refusal_under_ten";
export const bar2Holds = (rule: Bar2Rule, aiChanges: number, refusedByCode: number): boolean =>
  aiChanges > 0 && (rule === "one_refusal_under_ten" && aiChanges < 10 ? refusedByCode <= 1 : refusedByCode / aiChanges <= REFUSED_BAR);

export type TallyCheck = {
  /** The copy of 2025-06-10 was one of the copies compared. */
  exercised: boolean;
  /** Counted changes with that copy on either side: the bar needs 0. */
  counted: number;
  held: number;
  refused: number;
};

export type HistoryBars = {
  /** Every competitor of the market was run. */
  complete: boolean;
  /** Bar 1 (India): no counted Tally change from the copy of 2025-06-10. null for a market that has no Tally. */
  bar1: boolean | null;
  tally: TallyCheck | null;
  aiChanges: number;
  refusedByCode: number;
  refusedRate: number;
  /** Bar 2: at most 10% of the AI's changes refused by code. Not tested when the AI gave none. */
  bar2: boolean;
  keptChanges: number;
  quotesNotFound: number;
  /** Bar 3: every kept change has both quotes found. Not tested when none was kept. */
  bar3: boolean;
  decided: number;
  /** Bar 4: at least 2 competitors with dated changes, or a clear "did not change". */
  bar4: boolean;
  all: boolean;
};

const touches = (date: string) => (c: { before: { capturedAt: string }; after: { capturedAt: string } }) => c.before.capturedAt.startsWith(date) || c.after.capturedAt.startsWith(date);

export function tallyCheck(run: HistoryMarketRun): TallyCheck | null {
  const tally = run.runs.find((r) => r.domain === TALLY.domain);
  if (!tally) return null;
  const outcome = tally.outcome;
  const exercised = (outcome?.copies ?? []).some((c) => c.capturedAt.startsWith(TALLY.date));
  const touching = touches(TALLY.date);
  return {
    exercised,
    counted: (outcome?.changes ?? []).filter(touching).length,
    held: (outcome?.held ?? []).filter(touching).length,
    // A refused change has no copy of its own to point at: those that name an amount of the copy are told apart by the reader of the results.
    refused: (outcome?.dropped ?? []).length,
  };
}

export function historyBarsOf(run: HistoryMarketRun, rule: Bar2Rule = "ten_percent"): HistoryBars {
  const outcomes = run.runs.flatMap((r) => (r.outcome ? [r.outcome] : []));
  const aiChanges = outcomes.reduce((sum, o) => sum + o.counts.aiChanges, 0);
  const refusedByCode = outcomes.reduce((sum, o) => sum + o.counts.refusedByCode, 0);
  const keptChanges = outcomes.reduce((sum, o) => sum + o.changes.length, 0);
  const missing = run.runs.reduce((sum, r) => sum + r.quotesNotFound, 0);
  const decided = outcomes.filter((o) => o.result === "changes" || o.result === "unchanged").length;
  const complete = run.runs.length > 0 && run.runs.every((r) => r.outcome !== null);
  const tally = tallyCheck(run);
  const refusedRate = aiChanges === 0 ? 0 : refusedByCode / aiChanges;
  const bar1 = tally ? complete && tally.exercised && tally.counted === 0 : null;
  const bar2 = complete && bar2Holds(rule, aiChanges, refusedByCode);
  const bar3 = complete && keptChanges > 0 && missing === 0;
  const bar4 = decided >= 2;
  return { complete, bar1, tally, aiChanges, refusedByCode, refusedRate, bar2, keptChanges, quotesNotFound: missing, bar3, decided, bar4, all: (bar1 ?? true) && bar2 && bar3 && bar4 };
}

// ── The results ─────────────────────────────────────────────────────────────────────────────────────────────────────

const RESULT_TEXT: Record<HistoryResult, string> = { changes: "dated changes", unchanged: "no change", unconfirmed: "not confirmed", unreadable: "no history" };
const yes = (ok: boolean | null) => (ok === null ? "n/a" : ok ? "PASS" : "FAIL");

export function renderHistoryResults(run: HistoryEval, check: HistoryCheck = HISTORY_CHECKS.history1): string {
  const lines: string[] = [
    `# History check ${check.n}: results`,
    "",
    `Written by \`npm run eval -- ${check.command}\`. The markets, the bars and the token cap are in \`${check.doc}\`, written before the run. Quotes are copied by code from the saved copies (at most 300 characters each); no page texts and no keys are kept here.`,
    "",
    "## Pass bars",
    "",
    `| Market | Competitors run | Bar 1: no counted Tally change from the 2025-06-10 copy | AI changes | Refused by code | Rate | Bar 2: ${check.bar2 === "ten_percent" ? "at most 10%" : "at most 1 refusal under 10 changes, else 10%"} | Kept changes | Quotes not found | Bar 3: all found | Decided competitors | Bar 4: at least 2 |`,
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
  ];
  for (const market of run.markets) {
    const b = historyBarsOf(market, check.bar2);
    lines.push(
      `| ${market.name} | ${market.runs.filter((r) => r.outcome).length} of ${market.runs.length} | ${yes(b.bar1)} | ${b.aiChanges} | ${b.refusedByCode} | ${b.aiChanges === 0 ? "none given" : `${(b.refusedRate * 100).toFixed(1)}%`} | ${yes(b.bar2)} | ${b.keptChanges} | ${b.quotesNotFound} | ${yes(b.bar3)} | ${b.decided} | ${yes(b.bar4)} |`,
    );
  }
  lines.push("", "A bar that could not be tested (the AI gave no change, or none was kept) is shown as FAIL: a bar that was not tested is not passed.", "", "## The Tally case (the copy of 2025-06-10)", "");
  for (const market of run.markets) {
    const t = tallyCheck(market);
    if (!t) continue;
    const tallyRun = market.runs.find((r) => r.domain === TALLY.domain)!;
    lines.push(
      `- The copy was one of the copies compared: ${t.exercised ? "yes" : "no"}${tallyRun.extraAdded.length > 0 ? ` (it was not among the quarterly copies, so the copy Day 0 saved was added: ${tallyRun.extraAdded.join(", ")})` : ""}.`,
      `- Counted changes with that copy on either side: ${t.counted}. Held back by Rule 5: ${t.held}. All changes set aside by the code for Tally: ${t.refused}.`,
    );
    for (const held of tallyRun.outcome?.held.filter(touches(TALLY.date)) ?? []) lines.push(`  - Held: ${clean(held.text)} Before: "${clean(held.before.quote)}" (${held.before.capturedAt.slice(0, 10)}). After: "${clean(held.after.quote)}" (${held.after.capturedAt.slice(0, 10)}). Why: ${held.why}`);
  }

  lines.push("", "## Tokens and time", "", "| Market | Seconds |", "|---|---|");
  for (const market of run.markets) lines.push(`| ${market.name} | ${market.seconds.toFixed(1)} |`);
  lines.push("");
  for (const [model, u] of Object.entries(run.ledger)) lines.push(`${model}: ${u.calls} calls, ${u.promptTokens} prompt + ${u.completionTokens} completion = ${u.promptTokens + u.completionTokens} tokens.`, "");
  lines.push(`In all: ${Object.values(run.ledger).reduce((sum, u) => sum + u.promptTokens + u.completionTokens, 0)} of ${HISTORY_CAP} allowed.`);

  lines.push("", "## How each competitor ended", "", "| Market | Competitor | How it ended | Archived copies | Pairs compared (changed, asked about) | AI changes | Kept | Held back | Set aside | Tokens | Seconds |", "|---|---|---|---|---|---|---|---|---|---|---|");
  for (const market of run.markets) {
    for (const r of market.runs) {
      const o = r.outcome;
      lines.push(`| ${market.name} | ${clean(r.name)} | ${o ? RESULT_TEXT[o.result] : "not run"} | ${r.archivedCopies}${r.extraAdded.length ? ` + ${r.extraAdded.length} from Day 0` : ""} | ${o ? `${o.counts.pairs} (${o.counts.pairsChanged}, ${o.counts.pairsAsked})` : "-"} | ${o?.counts.aiChanges ?? "-"} | ${o?.counts.kept ?? "-"} | ${o?.counts.held ?? "-"} | ${o?.counts.refusedByCode ?? "-"} | ${r.tokens} | ${r.seconds.toFixed(1)} |`);
    }
  }

  lines.push("", "## Every call to the AI", "", "Seconds in all; seconds the client held the request back (its own pacing, and a wait that Groq asked for); seconds Groq took to answer; waits Groq asked for; requests sent; and why the call stopped, if it did.", "", "| Market | Competitor | Asked about | Model | Seconds | Held | Groq's answer | Groq asked to wait | Requests | Stopped |", "|---|---|---|---|---|---|---|---|---|---|");
  const all: CallRecord[] = [];
  for (const market of run.markets) {
    for (const r of market.runs) {
      for (const c of r.calls ?? []) {
        all.push(c);
        lines.push(`| ${market.name} | ${clean(r.name)} | ${clean(c.label.replace(/^history changes for [^,]*,? ?/, "") || "all the changed lines")} | ${c.model} | ${c.seconds.toFixed(1)} | ${c.heldSeconds.toFixed(1)} | ${c.answerSeconds.toFixed(1)} | ${c.waitsAsked} (${c.askedSeconds.toFixed(0)} s) | ${c.requests} | ${c.stopped ?? "no"} |`);
      }
    }
  }
  if (all.length === 0) lines.push("| none | | | | | | | | | |");
  lines.push("", `${all.length} calls; the slowest took ${Math.max(0, ...all.map((c) => c.seconds)).toFixed(1)} s; ${all.filter((c) => c.stopped).length} were stopped.`);

  const reasons = new Map<string, number>();
  for (const market of run.markets) for (const r of market.runs) for (const d of r.outcome?.dropped ?? []) reasons.set(d.reason, (reasons.get(d.reason) ?? 0) + 1);
  lines.push("", "## Changes set aside, by rule", "", "| Rule | Changes |", "|---|---|");
  for (const [reason, n] of [...reasons].sort((a, b) => b[1] - a[1])) lines.push(`| ${reason}: ${DROP_TEXT[reason as keyof typeof DROP_TEXT]} | ${n} |`);
  if (reasons.size === 0) lines.push("| none | 0 |");

  for (const market of run.markets) {
    lines.push("", `## ${market.name}`);
    for (const r of market.runs) {
      lines.push("", `### ${clean(r.name)} (${r.domain})`, "", `Pages: ${r.pagesFrom}.`);
      const o = r.outcome;
      if (!o) {
        lines.push("", `Not run: ${r.stopped ?? "the token cap or an earlier stop"}.`);
        continue;
      }
      lines.push("", `${RESULT_TEXT[o.result][0].toUpperCase()}${RESULT_TEXT[o.result].slice(1)}: ${clean(o.summary)}`);
      if (o.copies.length > 0) lines.push("", `Copies compared: ${o.copies.map((c) => `${PAGE_NAME[c.page]} ${c.capturedAt.slice(0, 10)}${c.fromArchive ? "" : " (the page today)"}`).join("; ")}.`);
      for (const note of o.notes) lines.push("", `Note: ${clean(note)}`);
      if (o.changes.length > 0) {
        lines.push("", "Kept:", "");
        for (const c of o.changes) lines.push(`- ${KIND_NAME[c.kind]}${c.plan ? ` (${clean(c.plan)})` : ""}, ${PAGE_NAME[c.page]}: ${clean(c.text)} Before, ${c.before.capturedAt.slice(0, 10)}, lines ${c.before.lines[0]} to ${c.before.lines[1]}: "${clean(c.before.quote)}" (${c.before.sourceUrl}). After, ${c.after.capturedAt.slice(0, 10)}, lines ${c.after.lines[0]} to ${c.after.lines[1]}: "${clean(c.after.quote)}" (${c.after.sourceUrl}).`);
      }
      if (o.held.length > 0) {
        lines.push("", "Held back by Rule 5:", "");
        for (const h of o.held) lines.push(`- ${clean(h.text)} Before, ${h.before.capturedAt.slice(0, 10)}: "${clean(h.before.quote)}". After, ${h.after.capturedAt.slice(0, 10)}: "${clean(h.after.quote)}". Why: ${h.why}`);
      }
      if (o.dropped.length > 0) {
        lines.push("", "Set aside:", "");
        for (const d of o.dropped) lines.push(`- ${clean(d.text)} (${DROP_TEXT[d.reason]}).${d.before ? ` Before: "${clean(d.before)}"` : ""}${d.after ? ` After: "${clean(d.after)}"` : ""}`);
      }
    }
  }
  lines.push("");
  return lines.join("\n");
}
