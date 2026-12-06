import { TokenCapError } from "../ai/budget";
import { AiError, type AnswerRecord, type GroqClient } from "../ai/groq";
import { Ledger, tokensOf, type LedgerData } from "../ai/ledger";
import { askSupport, type SupportItem } from "../facts/find";
import type { SupportAnswer } from "../facts/answer";
import type { FactsEval } from "./facts";
import { clean } from "./propose";

// The support check run alone (docs/evals/SUPPORT-1.md, RR-04 part C): on the claims that FACTS-2 kept before its support check, which is the
// claims it kept, and the claims the check itself dropped as "the quote does not state it". The AI is handed in, so that a test can run all of
// it on an invented AI. The claims come from day0/raw/facts-2.json, which is never committed.

export type SupportCounts = { yes: number; partly: number; no: number; unanswered: number };

export type SupportCompetitor = {
  market: string;
  name: string;
  domain: string;
  /** The claims and quotes the check is asked about: the ones FACTS-2 kept, then the ones its support check dropped. */
  items: SupportItem[];
  /** What the check said in FACTS-2. */
  before: SupportCounts;
};

/** The claims of FACTS-2 that went to its support check, for each competitor that had any. The Xero run apart is included, marked by its market name. */
export function savedSupportItems(run: FactsEval): SupportCompetitor[] {
  return run.markets.flatMap((market) =>
    market.runs.flatMap((r): SupportCompetitor[] => {
      const o = r.outcome;
      if (!o) return [];
      const items: SupportItem[] = [...o.claims.map((c) => ({ text: c.text, quote: c.quote })), ...o.dropped.filter((d) => d.reason === "not_supported" && d.quote).map((d) => ({ text: d.text, quote: d.quote! }))];
      return items.length === 0 ? [] : [{ market: market.name, name: r.competitor.name, domain: r.competitor.domain, items, before: { ...o.counts.support } }];
    }),
  );
}

/** Only the competitors that had a claim the check did not answer: the ones to look at first. */
export const withUnanswered = (all: readonly SupportCompetitor[]): SupportCompetitor[] => all.filter((c) => c.before.unanswered > 0);

export type SupportRun = {
  market: string;
  name: string;
  domain: string;
  items: number;
  before: SupportCounts;
  /** Null when the call stopped without an answer. */
  after: SupportCounts | null;
  /** The answer for each item, in order: null when the check gave none for it. */
  each: (SupportAnswer | null)[];
  tokens: number;
  seconds: number;
  /** Why the call ended without an answer, or null. */
  stopped: string | null;
  /** The raw answers of the requests this competitor took. */
  answers: AnswerRecord[];
};

export type SupportEval = { runs: SupportRun[]; ledger: LedgerData; stopped: string | null };

export type SupportDeps = {
  ai: Pick<GroqClient, "chat">;
  ledger: Ledger;
  now: () => number;
  /** The raw answers received since this was last asked. */
  takeAnswers?: () => AnswerRecord[];
};

export async function runSupportEval(deps: SupportDeps, competitors: readonly SupportCompetitor[], log: (line: string) => void = () => undefined): Promise<SupportEval> {
  const runs: SupportRun[] = [];
  let stopped: string | null = null;
  for (const c of competitors) {
    const base = { market: c.market, name: c.name, domain: c.domain, items: c.items.length, before: c.before };
    if (stopped) {
      runs.push({ ...base, after: null, each: [], tokens: 0, seconds: 0, stopped, answers: [] });
      continue;
    }
    log(`${c.market}: ${c.name} (${c.items.length} claims)`);
    const before = tokensOf(deps.ledger.total());
    const t = deps.now();
    let answers = new Map<number, SupportAnswer>();
    let why: string | null = null;
    try {
      answers = await askSupport(deps.ai, { competitor: c.name, mode: "full", items: c.items });
    } catch (error) {
      why = error instanceof TokenCapError || error instanceof AiError ? error.message : "The check broke: the call failed.";
      if (error instanceof TokenCapError || (error instanceof AiError && error.kind !== "invalid_answer" && error.kind !== "unavailable")) stopped = why;
    }
    const each = c.items.map((_, i) => answers.get(i + 1) ?? null);
    const after: SupportCounts | null = why ? null : { yes: each.filter((a) => a === "yes").length, partly: each.filter((a) => a === "partly").length, no: each.filter((a) => a === "no").length, unanswered: each.filter((a) => a === null).length };
    runs.push({ ...base, after, each, tokens: tokensOf(deps.ledger.total()) - before, seconds: (deps.now() - t) / 1000, stopped: why, answers: deps.takeAnswers?.() ?? [] });
    log(after ? `  yes ${after.yes}, partly ${after.partly}, no ${after.no}, not answered ${after.unanswered}` : `  stopped: ${why}`);
  }
  return { runs, ledger: deps.ledger.toJSON(), stopped };
}

const sum = (counts: readonly (SupportCounts | null)[]): SupportCounts => counts.reduce<SupportCounts>((t, c) => (c ? { yes: t.yes + c.yes, partly: t.partly + c.partly, no: t.no + c.no, unanswered: t.unanswered + c.unanswered } : t), { yes: 0, partly: 0, no: 0, unanswered: 0 });

export type SupportCheck = { n: 1 | 2; title: string; doc: string; command: string; cap: number };
export const SUPPORT_CHECKS: Record<"support1" | "support2", SupportCheck> = {
  support1: { n: 1, title: "Support check 1 (the competitors with claims left unanswered, to find the cause)", doc: "docs/evals/SUPPORT-1.md", command: "support1", cap: 3_000 },
  support2: { n: 2, title: "Support check 2 (every saved claim of FACTS-2, after the fix)", doc: "docs/evals/SUPPORT-1.md", command: "support2", cap: 7_000 },
};

export function renderSupportResults(run: SupportEval, check: SupportCheck): string {
  const total = run.runs.reduce((n, r) => n + r.items, 0);
  const before = sum(run.runs.map((r) => r.before));
  const after = sum(run.runs.map((r) => r.after));
  const lines: string[] = [
    `# ${check.title}: results`,
    "",
    `Written by \`npm run eval -- ${check.command}\`. What is run, the cap and how the counts are read are in \`${check.doc}\`, written before the run. The claims are the ones FACTS-2 sent to its support check (its kept claims, and the claims that check dropped). Quotes are at most 300 characters; no page text and no keys are kept here.`,
    "",
    "## Before and after",
    "",
    "| Market | Competitor | Claims | Before: yes / partly / no / not answered | After: yes / partly / no / not answered | Tokens | Seconds |",
    "|---|---|---|---|---|---|---|",
  ];
  const text = (c: SupportCounts | null) => (c ? `${c.yes} / ${c.partly} / ${c.no} / ${c.unanswered}` : "no answer");
  for (const r of run.runs) lines.push(`| ${r.market} | ${clean(r.name)} | ${r.items} | ${text(r.before)} | ${r.stopped && !r.after ? `not run or stopped: ${clean(r.stopped)}` : text(r.after)} | ${r.tokens} | ${r.seconds.toFixed(1)} |`);
  lines.push(`| all | | ${total} | ${text(before)} | ${text(after)} | ${run.runs.reduce((n, r) => n + r.tokens, 0)} | |`);

  lines.push("", "## Tokens", "");
  for (const [model, u] of Object.entries(run.ledger)) lines.push(`${model}: ${u.calls} calls, ${u.promptTokens} prompt + ${u.completionTokens} completion = ${u.promptTokens + u.completionTokens} tokens.`, "");
  lines.push(`In all: ${Object.values(run.ledger).reduce((n, u) => n + u.promptTokens + u.completionTokens, 0)} of ${check.cap} allowed for this run.`);

  lines.push("", "## Claims with no answer", "");
  const gaps = run.runs.filter((r) => r.each.some((a) => a === null));
  if (gaps.length === 0) lines.push("None: every claim was answered.");
  for (const r of gaps) {
    const missing = r.each.flatMap((a, i) => (a === null ? [i + 1] : []));
    lines.push(`- ${clean(r.name)}: no answer for item${missing.length === 1 ? "" : "s"} ${missing.join(", ")} of ${r.items}.`);
  }

  lines.push("", "## The raw answers", "", "What the model wrote back for each request, cut at 700 characters here (the whole answer is in `day0/raw/`, never committed). `usable` is whether the schema took it.", "");
  for (const r of run.runs) {
    for (const a of r.answers) lines.push(`- ${clean(r.name)}, attempt ${a.attempt}, stopped by "${a.finishReason ?? "unknown"}", ${a.usable ? "usable" : "not usable"}: \`${clean(a.content).slice(0, 700)}\``);
  }
  if (run.runs.every((r) => r.answers.length === 0)) lines.push("None were recorded.");
  if (run.stopped) lines.push("", `Stopped: ${clean(run.stopped)}`);
  lines.push("");
  return lines.join("\n");
}
