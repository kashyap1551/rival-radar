import { TokenCapError } from "../ai/budget";
import { AiError, type GroqClient } from "../ai/groq";
import { Ledger, tokensOf, type LedgerData } from "../ai/ledger";
import { MODELS } from "../ai/models";
import { keys, selectedOf, stepOf } from "../day0/results";
import type { MarketState, Pages as Day0Pages, SavedPage } from "../day0/types";
import { containsQuote, isLongEnough } from "../evidence/verify";
import { findFacts } from "../facts/find";
import { numbersIn, planInQuote, statesAbsence } from "../facts/rules";
import { DROP_TEXT, PAGE_NAME, type DropReason, type FactsOutcome, type PageRecord } from "../facts/types";
import { clean } from "./propose";

// Facts check 1 (docs/evals/FACTS-1.md): the facts step of RR-02 on 3 markets, live. The AI is handed in, so that a test can run all of
// it on an invented AI. The pages come from Day 0's saved state (US, India) or are read live (UK): see scripts/eval.ts.

export const CAPS = { total: 90_000, qwen: 60_000, small: 30_000 } as const;

export type MarketId = "us" | "in" | "uk";

export type EvalCompetitor = { name: string; domain: string; pages: PageRecord[]; /** Where the pages came from. */ from: "day0" | "live"; notes: string[] };

export type EvalMarket = { id: MarketId; name: string; competitors: EvalCompetitor[] };

export type CompetitorRun = { competitor: EvalCompetitor; outcome: FactsOutcome | null; seconds: number; tokens: number; stopped: string | null };

export type MarketRun = { id: MarketId; name: string; runs: CompetitorRun[]; seconds: number };

export type FactsEval = { markets: MarketRun[]; ledger: LedgerData; stopped: string | null };

// ── Pages from Day 0 ────────────────────────────────────────────────────────────────────────────────────────────────

const record = (kind: PageRecord["kind"], page: SavedPage): PageRecord => ({ kind, url: page.url, capturedAt: page.capturedAt, text: page.text, fromArchive: page.fromArchive, lang: page.lang ?? "" });

/** The home and pricing pages Day 0 saved for a competitor, as the facts step takes them. */
export function pagesFromDay0(saved: Day0Pages | undefined): PageRecord[] {
  return [saved?.home ? record("home", saved.home) : null, saved?.pricing ? record("pricing", saved.pricing) : null].filter((p): p is PageRecord => p !== null);
}

/** The competitors Day 0 read, with the pages it saved: the home and the pricing page. A competitor with no saved page has none here. */
export function day0Competitors(state: MarketState): EvalCompetitor[] {
  return selectedOf(state).map((p) => {
    const saved = stepOf<Day0Pages>(state, keys.pages(p.domain));
    return { name: p.name, domain: p.domain, from: "day0" as const, notes: saved?.notes.map((n) => `${n.what}: ${n.reason}`) ?? [], pages: pagesFromDay0(saved) };
  });
}

// ── Running ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export type EvalDeps = { ai: Pick<GroqClient, "chat">; ledger: Ledger; now: () => number };

export async function runFactsEval(deps: EvalDeps, markets: readonly EvalMarket[], log: (line: string) => void = () => undefined): Promise<FactsEval> {
  const out: MarketRun[] = [];
  let stopped: string | null = null;
  for (const market of markets) {
    const run: MarketRun = { id: market.id, name: market.name, runs: [], seconds: 0 };
    out.push(run);
    const started = deps.now();
    for (const competitor of market.competitors) {
      if (stopped) {
        run.runs.push({ competitor, outcome: null, seconds: 0, tokens: 0, stopped });
        continue;
      }
      log(`${market.name}: ${competitor.name}`);
      const before = tokensOf(deps.ledger.total());
      const t = deps.now();
      let outcome: FactsOutcome | null = null;
      let why: string | null = null;
      try {
        outcome = await findFacts({ competitor: competitor.name, domain: competitor.domain, mode: "full", pages: competitor.pages }, { ai: deps.ai });
      } catch (error) {
        why = error instanceof TokenCapError || error instanceof AiError ? error.message : "The check broke: the step failed.";
        // After a cap or a used-up allowance nothing more can be asked; one answer that could not be read stops only this competitor.
        if (error instanceof TokenCapError || (error instanceof AiError && error.kind !== "invalid_answer")) stopped = why;
      }
      const tokens = tokensOf(deps.ledger.total()) - before;
      run.runs.push({ competitor, outcome, seconds: (deps.now() - t) / 1000, tokens, stopped: why });
      log(outcome ? `  ${outcome.claims.length} kept of ${outcome.counts.aiClaims} claims, ${tokens} tokens` : `  stopped: ${why}`);
    }
    run.seconds = (deps.now() - started) / 1000;
  }
  return { markets: out, ledger: deps.ledger.toJSON(), stopped };
}

// ── The pass bars ───────────────────────────────────────────────────────────────────────────────────────────────────

export type MarketBars = {
  /** Every competitor of the market was run. */
  complete: boolean;
  aiClaims: number;
  refusedByCode: number;
  refusedRate: number;
  /** Bar 1: at most 10% of the AI's claims refused by code. */
  bar1: boolean;
  keptQuotes: number;
  quotesNotFound: number;
  /** Bar 2: every kept quote is found in its saved page. */
  bar2: boolean;
  both: boolean;
};

export const REFUSED_BAR = 0.1;

/** Checks every kept quote again against the saved pages, with the verifier's own function. */
export function quotesNotFound(run: MarketRun): number {
  let missing = 0;
  for (const { competitor, outcome } of run.runs) {
    for (const claim of outcome?.claims ?? []) {
      const page = competitor.pages.find((p) => p.url === claim.sourceUrl);
      if (!page || !containsQuote(page.text, claim.quote)) missing++;
    }
  }
  return missing;
}

export function barsOf(run: MarketRun): MarketBars {
  const outcomes = run.runs.flatMap((r) => (r.outcome ? [r.outcome] : []));
  const aiClaims = outcomes.reduce((sum, o) => sum + o.counts.aiClaims, 0);
  const refusedByCode = outcomes.reduce((sum, o) => sum + o.counts.refusedByCode, 0);
  const keptQuotes = outcomes.reduce((sum, o) => sum + o.claims.length, 0);
  const missing = quotesNotFound(run);
  const complete = run.runs.length > 0 && run.runs.every((r) => r.outcome !== null);
  const refusedRate = aiClaims === 0 ? 1 : refusedByCode / aiClaims;
  const bar1 = complete && aiClaims > 0 && refusedRate <= REFUSED_BAR;
  const bar2 = complete && keptQuotes > 0 && missing === 0;
  return { complete, aiClaims, refusedByCode, refusedRate, bar1, keptQuotes, quotesNotFound: missing, bar2, both: bar1 && bar2 };
}

// ── The Day 0 accuracy problems ─────────────────────────────────────────────────────────────────────────────────────

export type ProblemCheck = { problem: string; caught: boolean | null; evidence: string[] };

const findRun = (markets: readonly MarketRun[], id: MarketId, domain: string) => markets.find((m) => m.id === id)?.runs.find((r) => r.competitor.domain === domain);

const FREE = /\bfree\b/i;

/** Problems 2, 4 and 5 of docs/rounds/RR-00-report.md, answered from the run. `caught: null`: the competitor was not run. */
export function problemChecks(markets: readonly MarketRun[]): ProblemCheck[] {
  const checks: ProblemCheck[] = [];

  const busy = findRun(markets, "in", "busy.in")?.outcome;
  if (!busy) checks.push({ problem: "2. Busy's free plan (it was said to have become a trial)", caught: null, evidence: ["Busy was not run."] });
  else {
    const free = busy.claims.filter((c) => (c.field === "free_tier" || c.field === "plan") && FREE.test(`${c.quote} ${c.plan ?? ""}`));
    const deniedFree = busy.notFound.filter((n) => /free plan/i.test(n.what));
    checks.push({
      problem: "2. Busy's free plan (it was said to have become a trial)",
      caught: free.length > 0 && deniedFree.length === 0,
      evidence: [
        ...free.map((c) => `Kept (${c.kind}, ${c.field}): "${clean(c.text)}" Quote: "${clean(c.quote)}" (${PAGE_NAME[c.page]}, ${c.sourceUrl}).`),
        ...deniedFree.map((n) => `A "not found" line says there is no free plan: ${n.text}`),
        ...(free.length === 0 ? ["No kept fact states a free plan."] : []),
      ],
    });
  }

  const gong = findRun(markets, "us", "gong.io")?.outcome;
  if (!gong) checks.push({ problem: "4. Gong's \"no free plan and no free trial\"", caught: null, evidence: ["Gong was not run."] });
  else {
    const absent = gong.claims.filter((c) => statesAbsence(c.text));
    checks.push({
      problem: "4. Gong's \"no free plan and no free trial\"",
      caught: absent.length === 0,
      evidence: [
        ...absent.map((c) => `A kept claim says something is absent: "${clean(c.text)}"`),
        `Claims moved to "not found" by the absence rule: ${gong.counts.movedToNotFound}.`,
        `Claims refused because they said something was absent: ${gong.dropped.filter((d) => d.reason === "states_absence").length}.`,
        ...gong.notFound.map((n) => `Shown as: ${n.text}`),
        ...(gong.notFound.length === 0 ? ["No \"not found\" line for Gong."] : []),
        ...(gong.claims.length === 0 ? [`Gong's pages: ${(findRun(markets, "us", "gong.io")?.competitor.pages ?? []).map((p) => `${PAGE_NAME[p.kind]} ${p.text.length} characters`).join(", ") || "none"}.`] : []),
      ],
    });
  }

  // Problem 5: every kept plan claim names its plan and holds its numbers in the quote; every kept quote is long enough.
  const kept = markets.flatMap((m) => m.runs.flatMap((r) => (r.outcome?.claims ?? []).map((c) => ({ ...c, who: r.competitor.name }))));
  const plans = kept.filter((c) => c.field === "plan");
  const thin = kept.filter((c) => !isLongEnough(c.quote));
  const thinPlans = plans.filter((c) => !c.plan || !planInQuote(c.plan, c.quote) || numbersIn(c.text).some((n) => !numbersIn(c.quote).includes(n)));
  const byRule = new Map<DropReason, number>();
  for (const d of markets.flatMap((m) => m.runs.flatMap((r) => r.outcome?.dropped ?? []))) byRule.set(d.reason, (byRule.get(d.reason) ?? 0) + 1);
  const rules = (["plan_not_named", "plan_not_in_quote", "number_not_in_quote", "quote_too_short"] as const).map((r) => `${DROP_TEXT[r]}: ${byRule.get(r) ?? 0}`);
  checks.push({
    problem: "5. Thin quotes (a price with no plan named)",
    caught: kept.length > 0 && thin.length === 0 && thinPlans.length === 0,
    evidence: [
      `Kept plan claims: ${plans.length}. Of them, with a plan name or a number missing from the quote: ${thinPlans.length}. Kept quotes that are too short: ${thin.length}.`,
      `Claims refused, by rule, in all markets: ${rules.join("; ")}.`,
      ...thinPlans.map((c) => `Thin: ${c.who}: "${clean(c.text)}" Quote: "${clean(c.quote)}"`),
    ],
  });
  return checks;
}

// ── The results file ────────────────────────────────────────────────────────────────────────────────────────────────

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

export function renderFactsResults(run: FactsEval): string {
  const lines: string[] = [
    "# Facts check 1: results",
    "",
    "Written by `npm run eval -- facts`. The markets, the bars and the token caps are in `docs/evals/FACTS-1.md`, written before the run. Quotes are copied by code from the saved pages (at most 300 characters each); no page texts and no keys are kept here.",
    ...(run.stopped ? ["", `STOPPED: ${run.stopped}`] : []),
    "",
    "## Pass bars",
    "",
    "| Market | Competitors run | AI claims | Refused by code | Rate | Bar 1: at most 10% | Kept quotes | Not found in the saved page | Bar 2: all found |",
    "|---|---|---|---|---|---|---|---|---|",
  ];
  for (const market of run.markets) {
    const b = barsOf(market);
    const ran = market.runs.filter((r) => r.outcome).length;
    lines.push(`| ${market.name} | ${ran} of ${market.runs.length} | ${b.aiClaims} | ${b.refusedByCode} | ${pct(b.refusedRate)} | ${b.bar1 ? "PASS" : b.complete ? "FAIL" : "FAIL (not all run)"} | ${b.keptQuotes} | ${b.quotesNotFound} | ${b.bar2 ? "PASS" : b.complete ? "FAIL" : "FAIL (not all run)"} |`);
  }

  lines.push("", "## The support check, by market", "", "| Market | Yes | Partly (kept as a reading) | No (dropped) | Not answered (kept as a reading) | Moved to not found | Kept |", "|---|---|---|---|---|---|---|");
  const all = { yes: 0, partly: 0, no: 0, unanswered: 0, moved: 0, kept: 0 };
  for (const market of run.markets) {
    const outcomes = market.runs.flatMap((r) => (r.outcome ? [r.outcome] : []));
    const sum = (pick: (o: FactsOutcome) => number) => outcomes.reduce((total, o) => total + pick(o), 0);
    const row = { yes: sum((o) => o.counts.support.yes), partly: sum((o) => o.counts.support.partly), no: sum((o) => o.counts.support.no), unanswered: sum((o) => o.counts.support.unanswered), moved: sum((o) => o.counts.movedToNotFound), kept: sum((o) => o.claims.length) };
    for (const key of Object.keys(all) as (keyof typeof all)[]) all[key] += row[key];
    lines.push(`| ${market.name} | ${row.yes} | ${row.partly} | ${row.no} | ${row.unanswered} | ${row.moved} | ${row.kept} |`);
  }
  lines.push(`| all | ${all.yes} | ${all.partly} | ${all.no} | ${all.unanswered} | ${all.moved} | ${all.kept} |`);

  const byRule = new Map<DropReason, number>();
  for (const d of run.markets.flatMap((m) => m.runs.flatMap((r) => r.outcome?.dropped ?? []))) byRule.set(d.reason, (byRule.get(d.reason) ?? 0) + 1);
  lines.push("", "## Claims set aside, by rule", "", "| Rule | Claims |", "|---|---|");
  for (const [reason, n] of [...byRule].sort((a, b) => b[1] - a[1])) lines.push(`| ${reason}: ${DROP_TEXT[reason]} | ${n} |`);
  if (byRule.size === 0) lines.push("| none | 0 |");

  lines.push("", "## Tokens and time", "", "| Market | Seconds |", "|---|---|");
  for (const market of run.markets) lines.push(`| ${market.name} | ${market.seconds.toFixed(1)} |`);
  lines.push(`| all | ${run.markets.reduce((sum, m) => sum + m.seconds, 0).toFixed(1)} |`, "");
  const caps: Record<string, number> = { [MODELS.qwen]: CAPS.qwen, [MODELS.gptOss20b]: CAPS.small };
  for (const [model, u] of Object.entries(run.ledger)) lines.push(`${model}: ${u.calls} calls, ${u.promptTokens} prompt + ${u.completionTokens} completion = ${u.promptTokens + u.completionTokens} tokens${caps[model] ? ` of ${caps[model]} allowed` : ""}.`, "");
  lines.push(`In all: ${Object.values(run.ledger).reduce((sum, u) => sum + u.promptTokens + u.completionTokens, 0)} of ${CAPS.total} allowed.`);

  lines.push("", "## The Day 0 accuracy problems", "");
  for (const check of problemChecks(run.markets)) {
    lines.push(`### ${check.problem}`, "", `Caught: ${check.caught === null ? "cannot say" : check.caught ? "yes" : "no"}.`, "");
    for (const line of check.evidence) lines.push(`- ${line}`);
    lines.push("");
  }

  for (const market of run.markets) {
    lines.push(`## ${market.name}`);
    for (const { competitor, outcome, tokens, seconds, stopped } of market.runs) {
      lines.push("", `### ${clean(competitor.name)} (${competitor.domain})`, "");
      lines.push(`Pages: ${competitor.pages.length === 0 ? "none" : competitor.pages.map((p) => `${PAGE_NAME[p.kind]} (${p.text.length} characters${p.fromArchive ? ", archive copy" : ""})`).join(", ")}; from ${competitor.from === "day0" ? "Day 0's saved pages" : "a live read"}.`);
      for (const note of competitor.notes) lines.push("", `Note on the pages: ${clean(note)}`);
      if (!outcome) {
        lines.push("", `Not run: ${stopped ?? "the token cap or an earlier stop"}.`);
        continue;
      }
      const c = outcome.counts;
      lines.push(
        "",
        `${c.aiClaims} claims from the AI: ${c.refusedByCode} refused by code, ${c.movedToNotFound} moved to not found, support check yes ${c.support.yes} / partly ${c.support.partly} / no ${c.support.no} / not answered ${c.support.unanswered}; ${c.kept} kept. ${tokens} tokens, ${seconds.toFixed(1)} s.`,
      );
      for (const note of outcome.notes) lines.push("", `Note: ${clean(note)}`);
      if (outcome.claims.length > 0) {
        lines.push("", "Kept:", "");
        for (const k of outcome.claims) lines.push(`- ${k.kind === "reading" ? "(reading) " : ""}${k.field}${k.plan ? ` ${clean(k.plan)}` : ""}: ${clean(k.text)} Quote, lines ${k.lines[0]} to ${k.lines[1]} of the ${PAGE_NAME[k.page]}: "${clean(k.quote)}"`);
      }
      if (outcome.notFound.length > 0) {
        lines.push("", "Not found:", "");
        for (const n of outcome.notFound) lines.push(`- ${clean(n.text)}`);
      }
      if (outcome.dropped.length > 0) {
        lines.push("", "Set aside:", "");
        for (const d of outcome.dropped) lines.push(`- ${DROP_TEXT[d.reason]}: ${clean(d.text)}${d.quote ? ` Quote: "${clean(d.quote)}"` : ""}`);
      }
    }
    lines.push("");
  }
  return `${lines.join("\n")}\n`;
}
