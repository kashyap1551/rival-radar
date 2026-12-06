import { TokenCapError } from "../ai/budget";
import { AiError, type GroqClient } from "../ai/groq";
import { tokensOf, type LedgerData } from "../ai/ledger";
import { proposeCompetitors, type ProposeOutput } from "../intake/propose";
import { CHECK_BUDGET_MS } from "../intake/serve";
import type { Proposal } from "../intake/types";
import type { Country } from "../report/types";
import { isOnDomain } from "../sources/address";
import type { AppStoreClient } from "../sources/appstore";
import type { TavilyClient } from "../sources/tavily";
import type { WebsiteReader } from "../sources/website";
import { Ledger } from "../ai/ledger";

// Propose check 1 (docs/evals/PROPOSE-1.md): the propose step of RR-01 on 3 ideas, live. The AI, the websites, the search and the clock are
// handed in, so that a test can run all of it on an invented network.

export const TOKEN_CAP = 20_000;

export const IDEAS: readonly { n: number; country: Country; countryName: string; idea: string }[] = [
  { n: 1, country: "US", countryName: "US", idea: "An AI tool that finds and ranks B2B leads for small sales teams." },
  { n: 2, country: "IN", countryName: "India", idea: "A UPI app for flatmates to split rent, bills and groceries." },
  { n: 3, country: "GB", countryName: "UK", idea: "Invoicing and tax returns for UK sole traders under Making Tax Digital." },
];

export type IdeaResult = {
  n: number;
  countryName: string;
  idea: string;
  seconds: number;
  tokens: number;
  /** Set when the idea could not be run: a cap, a used-up allowance, a failed answer. */
  stopped: string | null;
  output: ProposeOutput | null;
};

export type ProposeEval = { results: IdeaResult[]; ledger: LedgerData; searchUsed: boolean; stopped: string | null };

export type EvalDeps = {
  ai: Pick<GroqClient, "chat">;
  ledger: Ledger;
  web: WebsiteReader;
  tavily: TavilyClient | null;
  /** The App Store, searched with the AI's terms (RR-02). Left out: not searched, as in check 1. */
  appStore?: Pick<AppStoreClient, "discover"> | null;
  now: () => number;
};

export type EvalIdea = { n: number; country: Country; countryName: string; idea: string };

export async function runProposeEval(deps: EvalDeps, log: (line: string) => void = () => undefined, ideas: readonly EvalIdea[] = IDEAS): Promise<ProposeEval> {
  const results: IdeaResult[] = [];
  let stopped: string | null = null;
  for (const item of ideas) {
    if (stopped) break;
    log(`Idea ${item.n} (${item.countryName}): asking for competitors and checking them`);
    const started = deps.now();
    const before = tokensOf(deps.ledger.total());
    let output: ProposeOutput | null = null;
    let why: string | null = null;
    try {
      output = await proposeCompetitors({ idea: item.idea, countries: [item.country], mode: "full" }, { ai: deps.ai, web: deps.web, tavily: deps.tavily, appStore: deps.appStore, checkBudgetMs: CHECK_BUDGET_MS });
    } catch (error) {
      // After a cap, a used-up allowance or a refused request nothing more can be asked.
      why = error instanceof TokenCapError || error instanceof AiError ? error.message : "The check broke: the step failed.";
      stopped = why;
    }
    const result: IdeaResult = { n: item.n, countryName: item.countryName, idea: item.idea, seconds: (deps.now() - started) / 1000, tokens: tokensOf(deps.ledger.total()) - before, stopped: why, output };
    results.push(result);
    log(`Idea ${item.n}: ${result.tokens} tokens, ${result.seconds.toFixed(1)} s${why ? `, stopped: ${why}` : `, ${passing(result).length} of ${output!.proposals.length} proposals pass`}`);
  }
  return { results, ledger: deps.ledger.toJSON(), searchUsed: results.some((r) => r.output?.searched), stopped };
}

// ── The pass bar ────────────────────────────────────────────────────────────────────────────────────────────────────

export const passing = (r: IdeaResult): Proposal[] => (r.output?.proposals ?? []).filter((p) => p.check.ok);

/** A product page "on its own domain": the address is on the proposal's domain, or one of its subdomains. */
const pageOnOwnDomain = (p: Proposal) => {
  try {
    return isOnDomain(new URL(p.productPage).hostname, p.domain);
  } catch {
    return false;
  }
};

export type Bars = { passing: number; bar1: boolean; bar2: boolean; both: boolean };

export function barsOf(r: IdeaResult): Bars {
  const ok = passing(r);
  const bar1 = ok.length >= 5;
  const bar2 = ok.length > 0 && ok.every(pageOnOwnDomain);
  return { passing: ok.length, bar1, bar2, both: bar1 && bar2 };
}

export const topFive = (r: IdeaResult) => passing(r).slice(0, 5);

// ── The results file ────────────────────────────────────────────────────────────────────────────────────────────────

export const clean = (text: string) => text.replace(/\s+/g, " ").replace(/\|/g, "/").trim();

export function renderResults(run: ProposeEval): string {
  const lines: string[] = [
    "# Propose check 1: results",
    "",
    "Written by `npm run eval -- propose`. The ideas, the bar and the token cap are in `docs/evals/PROPOSE-1.md`, written before the run. Names, domains and reasons are the AI's; each proposal was then checked by code. No page texts are kept here.",
    "",
    `Search candidates (Tavily): ${run.searchUsed ? "used" : "not used (no key was set, or the search failed)"}.`,
    ...(run.stopped ? ["", `STOPPED: ${run.stopped}`] : []),
    "",
    "## Pass bars",
    "",
    "| Idea | Country | Proposals | Passed all checks | Bar 1: at least 5 pass | Bar 2: product page on its own domain |",
    "|---|---|---|---|---|---|",
  ];
  for (const r of run.results) {
    const bars = barsOf(r);
    lines.push(`| ${r.n} | ${r.countryName} | ${r.output?.proposals.length ?? 0} | ${bars.passing} | ${r.output ? (bars.bar1 ? "PASS" : "FAIL") : "not run"} | ${r.output ? (bars.bar2 ? "PASS" : "FAIL") : "not run"} |`);
  }
  lines.push("", "## Tokens and time", "", "| Idea | Tokens | Seconds |", "|---|---|---|");
  for (const r of run.results) lines.push(`| ${r.n} | ${r.tokens} | ${r.seconds.toFixed(1)} |`);
  const total = Object.values(run.ledger).reduce((sum, u) => sum + u.promptTokens + u.completionTokens, 0);
  lines.push(`| all | ${total} of ${TOKEN_CAP} allowed | ${run.results.reduce((sum, r) => sum + r.seconds, 0).toFixed(1)} |`);
  for (const [model, u] of Object.entries(run.ledger)) lines.push("", `${model}: ${u.calls} calls, ${u.promptTokens} prompt + ${u.completionTokens} completion = ${u.promptTokens + u.completionTokens} tokens.`);

  for (const r of run.results) {
    lines.push("", `## Idea ${r.n} (${r.countryName})`, "", `Idea: ${clean(r.idea)}`);
    if (!r.output) {
      lines.push("", `Not run: ${r.stopped ?? "no answer"}.`);
      continue;
    }
    for (const note of r.output.notes) lines.push("", `Note: ${clean(note)}`);
    const top = topFive(r);
    lines.push("", "### Top 5 for the owner to judge", "");
    if (top.length === 0) lines.push("None passed.");
    else lines.push(top.length < 5 ? `Only ${top.length} passed, so there are not 5 to judge. Would you name these ${top.length}? [ ] yes  [ ] no` : "Are at least 4 of these 5 ones you would name? [ ] yes  [ ] no", "");
    top.forEach((p, i) => lines.push(`${i + 1}. **${clean(p.product)}** by ${clean(p.company)}, ${p.domain}. Product page: ${p.productPage}. ${clean(p.reason)}${p.check.ok && p.check.note ? ` (${clean(p.check.note)})` : ""}`));
    const rest = r.output.proposals.filter((p) => !top.includes(p));
    if (rest.length > 0) {
      lines.push("", "### The other proposals", "", "| Product | Company | Domain | Product page tried | Result |", "|---|---|---|---|---|");
      for (const p of rest) {
        const result = p.check.ok ? `passed${p.check.note ? ` (${clean(p.check.note)})` : ""}` : `${p.check.where}: ${clean(p.check.reason)}`;
        lines.push(`| ${clean(p.product)} | ${clean(p.company)} | ${p.domain} | ${clean(p.productPage)} | ${result} |`);
      }
    }
  }
  return `${lines.join("\n")}\n`;
}
