import { accessHeaders } from "../access/header";
import type { ClaudeSender } from "../ai/anthropic";
import { createGroqClient, estimateTokens } from "../ai/groq";
import { modelFor, MODELS, type Job, type ModelId } from "../ai/models";
import { dollarsOf, GROQ_URL } from "../ai/providers";
import { isFound, savedSources } from "../battlecards/lines";
import { writeBattlecards } from "../battlecards/run";
import { handleBattlecards } from "../battlecards/serve";
import { numberPages, showPages } from "../facts/lines";
import { FACTS } from "../facts/prompts";
import { handleFacts } from "../facts/serve";
import { signingKey, signPage } from "../facts/sign";
import type { FactsOutcome, PageRecord } from "../facts/types";
import { claudeFor, type ServeDeps } from "../intake/serve";
import { COUNTRY_NAMES } from "../intake/types";
import { assembleReport, evidenceOf } from "../report/assemble";
import { evidenceItems } from "../report/evidence";
import type { LessonsResult } from "../report/lessons";
import { handleLessons } from "../report/serve";
import type { RunRecord } from "../run/types";
import type { Fetcher } from "../sources/http";
import { tagBatch, voiceBatches } from "../voice/tag";

// SMOKE-40 (RR-40 Phase B): one small full report with battlecards, on the step table as it is, through the site's own route handlers, so that what is tried is what a visitor gets.
// Two competitors of a saved sample: facts and the quote check, the lessons and their check, the battlecards and the openings, one batch of review tags. Code holds it to 15 AI
// requests and $0.25 and refuses the next one that could pass either. It reads no website: the pages and reviews are the ones saved with the sample.

export const SMOKE40 = {
  goVariable: "RR_SMOKE_GO",
  maxCalls: 15,
  capDollars: 0.25,
  competitors: 2,
  /** A competitor whose saved pages hold less than this is passed over: there is nothing to find facts in. */
  minPageChars: 2_000,
  sample: ".cache/samples/us-meeting-notes.json",
  out: ".cache/smoke40.json",
  reportId: "smoke40",
  /** Opens nothing: it is checked only by the handlers this script calls itself, against this same value. */
  code: "smoke40-invented-access-code-0000000",
} as const;

export type Phase = "facts" | "lessons" | "battlecards" | "tags";
export type SmokeCall = { phase: Phase; company: "Claude" | "Groq"; model: string; tokensIn: number; tokensOut: number; dollars: number };

/** Every AI request passes through here: counted, priced, and refused before it is sent when it could pass the number of requests or the money. `limits` are SMOKE-40's own unless a run gives its own (RR-61). */
export function createGuard(claude: ClaudeSender, fetcher: Fetcher, limits: { maxCalls: number; capDollars: number } = SMOKE40) {
  const calls: SmokeCall[] = [];
  let spent = 0;
  let stopped: string | null = null;
  let phase: Phase = "facts";
  const full = () => {
    if (calls.length < limits.maxCalls) return false;
    stopped = `the limit of ${limits.maxCalls} requests was reached`;
    return true;
  };

  const guardedClaude: ClaudeSender = async (params, timeoutMs) => {
    const refused = { ok: false as const, status: 400, retryAfterMs: null, billing: true };
    if (full()) return refused;
    // Half as much again as the guess: the guess was made for another model's way of counting.
    const input = Math.ceil((estimateTokens(params.system) + estimateTokens(params.messages.map((m) => m.content).join("\n"))) * 1.5);
    const worst = dollarsOf(params.model, input, params.max_tokens);
    if (spent + worst > limits.capDollars) {
      stopped = `the next request could pass $${limits.capDollars.toFixed(2)}`;
      return refused;
    }
    // Set aside before it is sent, so that two requests that are out together cannot pass the cap between them.
    spent += worst;
    const call: SmokeCall = { phase, company: "Claude", model: params.model, tokensIn: 0, tokensOut: 0, dollars: worst };
    calls.push(call);
    const reply = await claude(params, timeoutMs);
    if (reply.ok) Object.assign(call, { tokensIn: reply.tokensIn, tokensOut: reply.tokensOut, dollars: dollarsOf(params.model, reply.tokensIn, reply.tokensOut) });
    // A request that was refused is not billed. One with no answer, or a server's error, may have been worked on: it stays counted at its worst.
    else if (reply.status !== null && reply.status < 500) call.dollars = 0;
    else if (reply.status === 529) call.dollars = 0;
    spent += call.dollars - worst;
    return reply;
  };

  const guardedFetch: Fetcher = async (input, init) => {
    if (String(input) !== GROQ_URL) throw new Error("The smoke run asks only Claude and Groq.");
    if (full()) throw new Error("The smoke run's limit of requests was reached.");
    const call: SmokeCall = { phase, company: "Groq", model: (JSON.parse(String(init?.body)) as { model: string }).model, tokensIn: 0, tokensOut: 0, dollars: 0 };
    calls.push(call);
    const response = await fetcher(input, init);
    const usage = ((await response.clone().json().catch(() => null)) as { usage?: { prompt_tokens?: number; completion_tokens?: number } } | null)?.usage;
    Object.assign(call, { tokensIn: usage?.prompt_tokens ?? 0, tokensOut: usage?.completion_tokens ?? 0 });
    return response;
  };

  return {
    claude: guardedClaude,
    fetcher: guardedFetch,
    calls,
    at: (next: Phase) => void (phase = next),
    spent: () => spent,
    stopped: () => stopped,
  };
}

const pagesOf = (run: RunRecord, domain: string): PageRecord[] => run.evidence?.pages[domain]?.pages ?? [];
const reviewsOf = (run: RunRecord, domain: string) => run.evidence?.reviews?.[domain]?.texts ?? [];

/** The two competitors with saved pages to read and the most saved reviews. */
export function smokeCompetitors(run: RunRecord) {
  return (run.confirmed ?? [])
    .filter((c) => pagesOf(run, c.domain).reduce((sum, p) => sum + p.text.length, 0) >= SMOKE40.minPageChars)
    .sort((a, b) => reviewsOf(run, b.domain).length - reviewsOf(run, a.domain).length)
    .slice(0, SMOKE40.competitors);
}

/** What the run is likely to cost, for the dry run: the page facts from the real size of the pages, the rest from what CLAUDE-1 measured, at the full (not batch) price. */
export function smokeEstimate(run: RunRecord): { competitors: string[]; requests: number; dollars: number } {
  const chosen = smokeCompetitors(run);
  const facts = chosen.reduce((sum, c) => sum + dollarsOf(MODELS.claudeSonnet, estimateTokens(FACTS.system) + estimateTokens(FACTS.user(c.product, showPages(numberPages(pagesOf(run, c.domain))))), 1_000), 0);
  // Two support checks and the lessons' check on Sonnet; the lessons, two cards and the openings on Haiku.
  const rest = 3 * dollarsOf(MODELS.claudeSonnet, 3_000, 600) + 4 * dollarsOf(MODELS.claudeHaiku, 5_000, 1_000);
  // Facts and check for each competitor, lessons and check, a card for each, the openings, one tag batch (Groq).
  return { competitors: chosen.map((c) => c.product), requests: chosen.length * 3 + 4, dollars: facts + rest };
}

export type SmokeResult = {
  competitors: string[];
  calls: SmokeCall[];
  dollars: number;
  stopped: string | null;
  problems: string[];
  claims: { kept: number; dropped: number };
  tags: number;
  lessons: number;
  cards: { cards: number; lines: number; unverified: number; openings: number };
  checks: { what: string; pass: boolean }[];
};

/** `deps` are the site's own, with its step table and its keys. Its Claude sender and its network are wrapped here; the access code is the run's own. */
export async function runSmoke(deps: ServeDeps & { claude: ClaudeSender; groqKey: string }, saved: RunRecord, options: { now: () => number; fetcher: Fetcher }): Promise<SmokeResult> {
  const guard = createGuard(deps.claude, options.fetcher);
  const site: ServeDeps = { ...deps, accessCode: SMOKE40.code, claude: guard.claude, fetcher: guard.fetcher };
  const problems: string[] = [];
  let used = 0;

  async function ask<T>(handler: (request: Request, deps: ServeDeps) => Promise<Response>, what: string, body: object): Promise<T | null> {
    const request = new Request("http://smoke.invalid/", { method: "POST", headers: { "Content-Type": "application/json", ...accessHeaders(SMOKE40.code) }, body: JSON.stringify(body) });
    const answer = (await (await handler(request, site)).json()) as { ok: boolean; message?: string; tokens?: number };
    used += answer.tokens ?? 0;
    if (answer.ok) return answer as T;
    problems.push(`${what}: ${answer.message ?? "it failed"}`);
    return null;
  }

  const chosen = smokeCompetitors(saved);
  const key = signingKey(deps.groqKey);

  // 1. Facts and the quote check.
  guard.at("facts");
  const facts: Record<string, FactsOutcome> = {};
  for (const c of chosen) {
    const pages = pagesOf(saved, c.domain).map(({ kind, url, text, capturedAt, fromArchive, lang }) => ({ kind, url, text, capturedAt, fromArchive, lang, signature: signPage(key, { reportId: SMOKE40.reportId, url, text, capturedAt }) }));
    const found = await ask<{ outcome: FactsOutcome }>(handleFacts, `Facts for ${c.product}`, { reportId: SMOKE40.reportId, competitor: c.product, domain: c.domain, pages, usedTokens: used });
    if (found) facts[c.domain] = found.outcome;
  }

  // 2. The lessons and their check, from the report as it now stands.
  guard.at("lessons");
  const domains = chosen.map((c) => c.domain);
  const run: RunRecord = { ...saved, mode: "full", openedFromFile: false, confirmed: chosen, evidence: { ...saved.evidence!, facts: { ...saved.evidence!.facts, ...facts }, lessons: undefined } };
  const items = evidenceItems(evidenceOf(run));
  const written = await ask<{ result: LessonsResult }>(handleLessons, "Lessons", { idea: run.idea, countryNames: run.countries.map((c) => COUNTRY_NAMES[c]).join(", "), names: chosen.map((c) => c.product), items, usedTokens: used });
  const lessons = written?.result;
  if (lessons) run.evidence = { ...run.evidence!, lessons };

  // 3. The battlecards and the openings.
  guard.at("battlecards");
  const report = assembleReport(run);
  const cards = { cards: 0, lines: 0, unverified: 0, openings: 0 };
  try {
    const set = await writeBattlecards(
      { ...run, report },
      {
        battlecard: async (body) => need(await ask(handleBattlecards, `Battlecard for ${body.competitor}`, body)),
        openings: async (body) => need(await ask(handleBattlecards, "Openings", body)),
      },
      { id: SMOKE40.reportId, now: options.now },
    );
    const sources = savedSources(run);
    const lines = set.cards.flatMap((card) => card.lines);
    Object.assign(cards, { cards: set.cards.length, lines: lines.length, unverified: lines.filter((line) => !isFound(line, sources)).length, openings: set.openings.length });
  } catch (error) {
    problems.push(`Battlecards: ${error instanceof Error ? error.message : "it failed"}`);
  }

  // 4. One batch of tags, which the table keeps on Groq with Claude on. Last, so that texts asked for again cannot use up the requests that the Claude steps need.
  guard.at("tags");
  let tags = 0;
  const first = chosen.find((c) => reviewsOf(saved, c.domain).length > 0);
  if (first) {
    const batch = voiceBatches(reviewsOf(saved, first.domain))[0];
    try {
      const ai = createGroqClient({ apiKey: deps.groqKey, ...claudeFor("full", site), fetcher: guard.fetcher });
      tags = (await tagBatch(ai, { competitor: first.product, source: batch[0].source, texts: batch })).tags.length;
    } catch (error) {
      problems.push(`Tags: ${error instanceof Error ? error.message : "it failed"}`);
    }
  }

  const kept = domains.reduce((sum, d) => sum + (facts[d]?.claims.length ?? 0), 0);
  const dropped = domains.reduce((sum, d) => sum + (facts[d]?.dropped.length ?? 0), 0);
  /** Every request of these steps went to the model the table names, and there was at least one. */
  const went = (phase: Phase, jobs: Job[]) => {
    const models = new Set<ModelId>(jobs.map((job) => modelFor(job, "groq", "anthropic")));
    const asked = guard.calls.filter((c) => c.phase === phase);
    return asked.length > 0 && asked.every((c) => models.has(c.model as ModelId));
  };
  const checks = [
    { what: "Every step answered", pass: problems.length === 0 },
    { what: "Facts and the quote check went to Claude Sonnet 5.5", pass: went("facts", ["page_facts", "fact_support"]) },
    { what: "Tags went to Groq", pass: went("tags", ["tagging"]) },
    { what: "The lessons went to Claude Haiku 5.5 and their check to Claude Sonnet 5.5", pass: went("lessons", ["lessons", "fact_support"]) && new Set(guard.calls.filter((c) => c.phase === "lessons").map((c) => c.model)).size === 2 },
    { what: "Battlecards and openings went to Claude Haiku 5.5", pass: went("battlecards", ["battlecards", "white_space"]) },
    { what: "Battlecards were written, with no line without a verified quote", pass: cards.lines > 0 && cards.unverified === 0 },
    { what: `At most ${SMOKE40.maxCalls} requests and $${SMOKE40.capDollars.toFixed(2)}`, pass: guard.stopped() === null && guard.calls.length <= SMOKE40.maxCalls && guard.spent() <= SMOKE40.capDollars },
  ];
  return { competitors: chosen.map((c) => c.product), calls: guard.calls, dollars: guard.spent(), stopped: guard.stopped(), problems, claims: { kept, dropped }, tags, lessons: lessons?.lessons.length ?? 0, cards, checks };
}

function need<T>(answer: unknown): T {
  if (!answer) throw new Error("a request failed (above)");
  return answer as T;
}

export function smokeLines(result: SmokeResult): string[] {
  return [
    `Competitors: ${result.competitors.join(", ")}`,
    ...result.problems.map((p) => `Problem: ${p}`),
    "Tokens used:",
    ...result.calls.map((c, i) => `  ${i + 1}. ${c.phase}, ${c.model}: ${c.tokensIn} in, ${c.tokensOut} out, $${c.dollars.toFixed(5)}`),
    `Claude cost $${result.dollars.toFixed(4)} of $${SMOKE40.capDollars.toFixed(2)}, ${result.calls.length} of ${SMOKE40.maxCalls} requests${result.stopped ? ` (STOPPED: ${result.stopped})` : ""}.`,
    `Claims kept ${result.claims.kept}, dropped ${result.claims.dropped}. Texts tagged ${result.tags}. Lessons ${result.lessons}. Cards ${result.cards.cards} with ${result.cards.lines} lines, ${result.cards.unverified} unverified; openings ${result.cards.openings}.`,
    ...result.checks.map((c) => `${c.pass ? "PASS" : "FAIL"}: ${c.what}`),
  ];
}
