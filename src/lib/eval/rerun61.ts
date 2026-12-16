import { accessHeaders } from "../access/header";
import type { ClaudeSender } from "../ai/anthropic";
import { estimateTokens } from "../ai/groq";
import { MODELS } from "../ai/models";
import { dollarsOf } from "../ai/providers";
import { readCompetitorPages } from "../facts/pages";
import { FACTS } from "../facts/prompts";
import { signingKey, signPage } from "../facts/sign";
import type { FactsOutcome, PageRecord } from "../facts/types";
import { handleFacts } from "../facts/serve";
import type { ServeDeps } from "../intake/serve";
import { COUNTRY_NAMES } from "../intake/types";
import { changesOf } from "../brief/screen";
import { positioningOf } from "../map/map";
import { assembleReport, evidenceOf } from "../report/assemble";
import { evidenceItems } from "../report/evidence";
import { shownEvidence, type LessonsResult } from "../report/lessons";
import { handleLessons } from "../report/serve";
import type { Report } from "../report/types";
import type { RunRecord } from "../run/types";
import type { Fetcher } from "../sources/http";
import { createGuard } from "./smoke40";

// RERUN-61 (RR-61, part 5): the US sample made again with the fixes of this round, and no more than that. PAID, at most $0.60 of Claude and RERUN61.maxCalls requests, and only with
// RR_RERUN_GO=yes. Nothing is published: the candidate is kept in .cache/rerun61/, which git ignores, and the owner reads the comparison before any file of public/samples changes.
//
// Why the US sample only. The fixes that need the AI again are (b) the lessons and (c) the pages read; no lesson of the India or UK sample is refused by the new rule, and neither has a
// thin page. Those two samples must not be put together again from their saved runs either: since they were saved, RR-45 and RR-46 took four prices of ClearTax GST (India) and four
// price changes of Xero (UK) out of the published files, and a report assembled from the saved run would bring them back. The fixes (a) and (d) are code on a report as it is shown, so
// all three samples have them already, with no run.
//
// What is made again, and why only that:
//  - The pages of a competitor whose saved pages are nothing but a title and a description (RR-61, part c: Otter's /us/ pages), read again by the reader as it now is, then their facts and
//    the quote check on them (Claude Sonnet 5.5). A competitor whose pages hold text is not read again.
//  - The lessons of each sample, with the rule that refuses a repeat of a competitor's point (part b), from the evidence the sample saved (Claude Haiku 5.5, and the check).
//  - Everything else the fixes touch is code on what is saved: the price map's groups (part a) and the order of what changed (part d). It costs nothing and is shown in the comparison.
// Not made again: history, offer, how they sell, reviews and tags, the battlecards. The report says so.

export const RERUN61 = {
  goVariable: "RR_RERUN_GO",
  maxCalls: 30,
  capDollars: 0.6,
  samples: ["us-meeting-notes"] as const,
  dir: ".cache/samples",
  out: ".cache/rerun61",
  reportId: "rerun61",
  /** Opens nothing: it is checked only by the handlers this script calls itself, against this same value. */
  code: "rerun61-invented-access-code-000000",
  /** A saved page with less text than this, and no more than two lines, is a page that the site draws in the browser. */
  thinChars: 400,
} as const;

const pagesOf = (run: RunRecord, domain: string): PageRecord[] => run.evidence?.pages[domain]?.pages ?? [];
export const isThin = (page: PageRecord) => page.text.trim().length < RERUN61.thinChars && page.text.split("\n").filter((line) => line.trim()).length <= 2;

/** The competitors of a saved run with at least one saved page that holds only a title and a description. */
export const thinCompetitors = (run: RunRecord) => (run.confirmed ?? []).filter((c) => pagesOf(run, c.domain).some(isThin));

/** What the run is likely to cost, for the dry run (nothing is sent): from the real size of the saved evidence, at the full (not batch) price. */
export function rerunEstimate(runs: Record<string, RunRecord>) {
  const per = Object.entries(runs).map(([id, run]) => {
    const thin = thinCompetitors(run);
    // A page read again is about as large as the largest saved page of its competitor, and never smaller than 6,000 characters.
    const facts = thin.reduce((sum, c) => sum + dollarsOf(MODELS.claudeSonnet, estimateTokens(FACTS.system) + 1_500 + estimateTokens("x".repeat(6_000)) * 2, 1_000) + dollarsOf(MODELS.claudeSonnet, 3_000, 600), 0);
    const lines = shownEvidence(evidenceItems(evidenceOf({ ...run, evidence: { ...run.evidence!, lessons: undefined } }))).lines.join("\n");
    const lessons = dollarsOf(MODELS.claudeHaiku, estimateTokens(lines) + 1_500, 3_000) + dollarsOf(MODELS.claudeSonnet, 3_000, 800);
    return { id, competitors: thin.map((c) => c.product), requests: thin.length * 2 + 2, dollars: facts + lessons };
  });
  return { per, requests: per.reduce((s, p) => s + p.requests, 0), dollars: per.reduce((s, p) => s + p.dollars, 0) };
}

export type RerunSample = {
  id: string;
  reread: { competitor: string; pages: string[]; notes: string[]; kept: number; dropped: number }[];
  lessons: number;
  lessonsRejected: { text: string; reasons: string[] }[];
  problems: string[];
  report: Report | null;
};
export type RerunResult = { samples: RerunSample[]; calls: ReturnType<typeof createGuard>["calls"]; dollars: number; stopped: string | null };

/** `deps` are the site's own, with its step table and its keys. Its Claude sender is wrapped here, and so is its network; the access code is the run's own. */
export async function runRerun(deps: ServeDeps & { claude: ClaudeSender; groqKey: string }, saved: Record<string, RunRecord>, options: { fetcher: Fetcher; now?: Date }): Promise<RerunResult> {
  const guard = createGuard(deps.claude, options.fetcher, RERUN61);
  const site: ServeDeps = { ...deps, accessCode: RERUN61.code, claude: guard.claude, fetcher: guard.fetcher };
  const key = signingKey(deps.groqKey);
  let used = 0;

  async function ask<T>(handler: (request: Request, deps: ServeDeps) => Promise<Response>, what: string, body: object, problems: string[]): Promise<T | null> {
    const request = new Request("http://rerun.invalid/", { method: "POST", headers: { "Content-Type": "application/json", ...accessHeaders(RERUN61.code) }, body: JSON.stringify(body) });
    const answer = (await (await handler(request, site)).json()) as { ok: boolean; message?: string; tokens?: number };
    used += answer.tokens ?? 0;
    if (answer.ok) return answer as T;
    problems.push(`${what}: ${answer.message ?? "it failed"}`);
    return null;
  }

  const samples: RerunSample[] = [];
  for (const [id, saved1] of Object.entries(saved)) {
    const problems: string[] = [];
    let run: RunRecord = { ...saved1, mode: "full", openedFromFile: false };
    const reread: RerunSample["reread"] = [];

    // 1. The pages of a competitor whose saved pages are thin, read again with the reader as it now is, and their facts.
    guard.at("facts");
    for (const c of thinCompetitors(saved1)) {
      const read = await readCompetitorPages({ domain: c.domain, productPage: c.productPage, country: saved1.countries[0], product: c.product, company: c.company, now: options.now }, { web: deps.web, wayback: deps.wayback });
      const better = read.pages.some((p) => !isThin(p));
      if (!better) {
        problems.push(`${c.product}: the pages read again are no better than the saved ones, so their facts are not asked for again.`);
        reread.push({ competitor: c.product, pages: read.pages.map((p) => p.url), notes: read.notes, kept: 0, dropped: 0 });
        continue;
      }
      const pages = read.pages.map(({ kind, url, text, capturedAt, fromArchive, lang }) => ({ kind, url, text, capturedAt, fromArchive, lang, signature: signPage(key, { reportId: RERUN61.reportId, url, text, capturedAt }) }));
      const found = await ask<{ outcome: FactsOutcome }>(handleFacts, `Facts for ${c.product}`, { reportId: RERUN61.reportId, competitor: c.product, domain: c.domain, pages, usedTokens: used }, problems);
      reread.push({ competitor: c.product, pages: read.pages.map((p) => p.url), notes: read.notes, kept: found?.outcome.claims.length ?? 0, dropped: found?.outcome.dropped.length ?? 0 });
      if (found) {
        run = {
          ...run,
          evidence: { ...run.evidence!, pages: { ...run.evidence!.pages, [c.domain]: { ...run.evidence!.pages[c.domain], pages: read.pages, notes: read.notes } }, facts: { ...run.evidence!.facts, [c.domain]: found.outcome } },
        };
      }
    }

    // 2. The lessons and their check, from the report as it now stands.
    guard.at("lessons");
    const names = (run.confirmed ?? []).map((c) => c.product);
    const items = evidenceItems(evidenceOf({ ...run, evidence: { ...run.evidence!, lessons: undefined } }));
    const written = await ask<{ result: LessonsResult }>(handleLessons, "Lessons", { idea: run.idea, countryNames: run.countries.map((c) => COUNTRY_NAMES[c]).join(", "), names, items, usedTokens: used }, problems);
    if (written) run = { ...run, evidence: { ...run.evidence!, lessons: written.result } };

    samples.push({ id, reread, lessons: written?.result.lessons.length ?? 0, lessonsRejected: written?.result.rejected ?? [], problems, report: written ? assembleReport(run) : null });
  }
  return { samples, calls: guard.calls, dollars: guard.spent(), stopped: guard.stopped() };
}

/** The groups of the price map and the order of what changed, for the comparison. Pure: the same of a published report and of a candidate. */
export function shapeOf(report: Report) {
  return {
    map: Object.fromEntries(positioningOf(report).groups.map((g) => [g.group, g.points.map((p) => p.name)])),
    changes: changesOf(report).map((s) => `${s.change.field}: ${s.change.competitor}`),
    lessons: report.lessons.map((l) => `${l.kind}: ${l.text.slice(0, 70)}`),
    priced: report.pricing.map((p) => `${p.competitor}: ${p.plans.length} plans`),
  };
}

export function rerunLines(result: RerunResult, published: Record<string, Report>): string[] {
  const lines: string[] = [];
  for (const sample of result.samples) {
    lines.push(`\n${sample.id}`);
    for (const r of sample.reread) lines.push(`  Read again: ${r.competitor}: ${r.pages.length} pages, ${r.kept} claims kept, ${r.dropped} dropped${r.notes.length ? ` (${r.notes.join("; ")})` : ""}`);
    for (const p of sample.problems) lines.push(`  Problem: ${p}`);
    lines.push(`  Lessons: ${sample.lessons}; refused by code: ${sample.lessonsRejected.length}`);
    if (!sample.report) continue;
    const before = shapeOf(published[sample.id]);
    const after = shapeOf(sample.report);
    for (const key of ["map", "changes", "lessons", "priced"] as const) {
      const same = JSON.stringify(before[key]) === JSON.stringify(after[key]);
      lines.push(`  ${key}: ${same ? "no change" : "CHANGED"}`);
      if (!same) {
        lines.push(`    before: ${JSON.stringify(before[key])}`);
        lines.push(`    after:  ${JSON.stringify(after[key])}`);
      }
    }
  }
  lines.push(`\nClaude cost $${result.dollars.toFixed(4)} of $${RERUN61.capDollars.toFixed(2)}, ${result.calls.length} of ${RERUN61.maxCalls} requests${result.stopped ? ` (STOPPED: ${result.stopped})` : ""}.`);
  return lines;
}
