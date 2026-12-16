import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { claudeParams } from "../src/lib/ai/anthropic";
import { anthropicClient, claudeBatches } from "../src/lib/ai/anthropicSdk";
import { claudeChoice } from "../src/lib/ai/models";
import { dollarsOf } from "../src/lib/ai/providers";
import { SHAPES } from "../src/lib/ai/shapes";
import { ARM_MODELS, ARM_NAMES, CLAUDE1, estimate, lineCounts, ratingSheets, recorder, renderResults as renderClaudeResults, runArm, type Ai, type Frozen, type Inputs } from "../src/lib/eval/claude1";
import { createBatchSender, emptyBatchState, type BatchState } from "../src/lib/eval/claudeBatch";
import { runSmoke, SMOKE40, smokeEstimate, smokeLines } from "../src/lib/eval/smoke40";
import { RERUN61, rerunEstimate, rerunLines, runRerun, shapeOf, thinCompetitors } from "../src/lib/eval/rerun61";
import { assembleReport } from "../src/lib/report/assemble";
import { exportReportJson } from "../src/lib/report/file";
import { realServeDeps } from "../src/lib/intake/deps";
import { createBudget } from "../src/lib/ai/budget";
import { createGroqClient, type AnswerRecord, type CallRecord } from "../src/lib/ai/groq";
import { Ledger, tokensOf } from "../src/lib/ai/ledger";
import { MODEL_FOR_JOB, MODELS } from "../src/lib/ai/models";
import type { MarketState } from "../src/lib/day0/types";
import { CAPS, CAPS_2, day0Competitors, FACTS_2, renderFactsResults, runFactsEval, barsOf as factsBarsOf, survivalOf, type EvalCompetitor, type EvalMarket, type FactsEval } from "../src/lib/eval/facts";
import { FACTS_AI_LIMITS, FACTS_DEADLINE_MS, SUPPORT_DEADLINE_MS, SUPPORT_TIMEOUT_MS } from "../src/lib/facts/serve";
import { MAX_WAIT_MS, MAX_WAITS } from "../src/lib/run/executors";
import { readCompetitorPages } from "../src/lib/facts/pages";
import { HISTORY_AI_LIMITS, HISTORY_ARCHIVE, HISTORY_DEADLINE_MS } from "../src/lib/history/serve";
import { HISTORY_CAP, HISTORY_CHECKS, historyBarsOf, renderHistoryResults, runHistoryEval, TALLY, type HistoryCheck, type HistoryEval, type HistoryMarket } from "../src/lib/eval/history";
import { keys, stepOf } from "../src/lib/day0/results";
import { LESSONS_CHECK, lessonsBarsOf, renderLessonsResults, runLessonsEval, savedCompetitors, type LessonsEvalMarket } from "../src/lib/eval/lessons";
import { MARKETS } from "../src/lib/day0/markets";
import { LESSONS_AI_LIMITS } from "../src/lib/report/serve";
import { renderVoiceResults, runVoiceEval, VOICE_CHECKS, voiceBarsOf, type VoiceCheck, type VoiceEvalMarket } from "../src/lib/eval/voice";
import { selectedOf } from "../src/lib/day0/results";
import { createHnClient } from "../src/lib/sources/hn";
import { renderSupportResults, runSupportEval, savedSupportItems, SUPPORT_CHECKS, withUnanswered, type SupportCheck } from "../src/lib/eval/support";
import type { Snapshots } from "../src/lib/day0/types";
import { createMemoryCache } from "../src/lib/sources/cache";
import { createWaybackClient } from "../src/lib/sources/wayback";
import { MissingSettingError, optionalSetting, requireSetting } from "../src/lib/config";
import { barsOf, IDEAS, renderResults, runProposeEval, TOKEN_CAP } from "../src/lib/eval/propose";
import { barsOf2, IDEAS_2, renderResults2, savedForFacts, TOKEN_CAP_2 } from "../src/lib/eval/propose2";
import { ROUTE_AI_LIMITS } from "../src/lib/intake/serve";
import { createAppStoreClient } from "../src/lib/sources/appstore";
import { createTavilyClient } from "../src/lib/sources/tavily";
import { createWebsiteReader } from "../src/lib/sources/website";
import { buildCases, codeBars, emptyState, liveRefusal, ratingSheet, renderDryRun, renderResults as renderThinkingResults, runThinkingEval, THINKING_CHECK, tokenLines } from "../src/lib/eval/thinking";
import { parseReportFile } from "../src/lib/report/file";
import { sampleFile } from "../src/lib/samples/list";
import type { RunRecord } from "../src/lib/run/types";

// npm run eval -- propose    (docs/evals/PROPOSE-1.md: 3 ideas, cap 20,000 tokens)
// npm run eval -- propose2   (docs/evals/PROPOSE-2.md: 4 ideas, cap 15,000 tokens)
// npm run eval -- facts      (docs/evals/FACTS-1.md: 3 markets, cap 90,000 tokens: 60,000 on qwen, 30,000 on gpt-oss-20b)
// npm run eval -- facts2     (docs/evals/FACTS-2.md: US and India, cap 60,000 tokens: 45,000 on qwen, 15,000 on gpt-oss-20b)
// npm run eval -- history1   (docs/evals/HISTORY-1.md: US and India, cap 60,000 tokens, all on gpt-oss-120b)
// npm run eval -- history2   (docs/evals/HISTORY-2.md: the same, one call for each pair of copies with a changed line worth asking about)
// npm run eval -- support1   (docs/evals/SUPPORT-1.md: the support check alone on the FACTS-2 competitors that had unanswered claims, cap 3,000 tokens)
// npm run eval -- support2   (docs/evals/SUPPORT-1.md: the support check alone on every saved FACTS-2 claim, after the fix, cap 7,000 tokens)
// npm run eval -- voice1    (docs/evals/VOICE-1.md: US, India and UK, cap 50,000 tokens, all on gpt-oss-20b)
// npm run eval -- voice2    (docs/evals/VOICE-2.md: the UK, the newest texts only, cap 22,000 tokens, all on gpt-oss-20b; lists 30 tagged texts for the reviewer)
// npm run eval -- lessons1 [us|in]  (docs/evals/LESSONS-1.md: US and India, the saved claims, changes and counts of FACTS-2, HISTORY-2 and VOICE-1, cap 40,000 tokens, all on qwen/qwen3.8-27b)
// npm run eval -- thinking1 [--dry]  (docs/evals/THINKING-1.md: lessons, proposals and verdicts on Sonnet 5.5 through OpenRouter. PAID, at most $1.00, and only with RR_OPENROUTER_GO=yes; --dry sends nothing)
// npm run eval -- rerun61 [--dry]  (RR-61: the US sample made again with the fixes of the round, in .cache/rerun61, nothing published. PAID, at most 30 requests and $0.60, and only with RR_RERUN_GO=yes; --dry sends nothing)
// npm run eval -- smoke40 [--dry]  (RR-40: one small full report with battlecards on the step table. PAID, at most 15 requests and $0.25, and only with RR_SMOKE_GO=yes; --dry sends nothing)
// npm run eval -- claude1 [--dry]  (docs/evals/CLAUDE-1.md: Groq's models against Claude Haiku 5.5 and Sonnet 5.5, and the battlecards. PAID, at most $4.00, and only with RR_CLAUDE_GO=yes; --dry sends nothing)
// LIVE: asks Groq for competitors and reads the competitors' websites (and, for propose2, the App Store's search). The keys come from
// process.env (npm loads .env.local into it at start) and are never printed. Prints the tokens it used.

const USAGE = "Usage: npm run eval -- propose | propose2 | facts | facts2 | history1 | history2 | support1 | support2 | voice1 | voice2 | lessons1 | thinking1 [--dry] | claude1 [--dry] | rerun61 [--dry] | smoke40 [--dry]";

/** A second run never overwrites the first. */
function freeName(first: string, later: (n: number) => string): string {
  let out = first;
  for (let n = 2; existsSync(out); n++) out = later(n);
  return out;
}


/** The highest-numbered saved result of the last propose2 run: day0/raw/propose-2.json, propose-2-2.json, ... */
function latestProposeFile(): string | null {
  if (!existsSync("day0/raw")) return null;
  const files = readdirSync("day0/raw").filter((f) => /^propose-2(-\d+)?\.json$/.test(f));
  const number = (f: string) => Number(/-(\d+)\.json$/.exec(f)?.[1] ?? 1);
  files.sort((a, b) => number(a) - number(b));
  const last = files.at(-1);
  return last ? `day0/raw/${last}` : null;
}

/** US and India: the pages Day 0 saved. A competitor with no saved page at all is read live. */
async function day0Markets(web: ReturnType<typeof createWebsiteReader>, wayback: ReturnType<typeof createWaybackClient>): Promise<EvalMarket[]> {
  const markets: EvalMarket[] = [];
  for (const [id, name] of [["us", "US"], ["in", "India"]] as const) {
    const file = `day0/raw/${id}/state.json`;
    if (!existsSync(file)) {
      console.log(`${name}: ${file} is missing, so this market cannot be run.`);
      markets.push({ id, name, competitors: [] });
      continue;
    }
    const competitors: EvalCompetitor[] = [];
    for (const c of day0Competitors(JSON.parse(readFileSync(file, "utf8")) as MarketState)) {
      if (c.pages.length > 0) competitors.push(c);
      else {
        console.log(`${name}: ${c.name} has no saved page; reading it live`);
        const read = await readCompetitorPages({ domain: c.domain, productPage: "" }, { web, wayback });
        competitors.push({ ...c, from: "live", pages: read.pages, notes: read.notes });
      }
    }
    markets.push({ id, name, competitors });
  }
  return markets;
}

function newBudget(ledger: Ledger, caps: { total: number; qwen: number; small: number }, label: string) {
  const used = (model: string) => () => tokensOf(ledger.usage(model));
  return createBudget([
    { label, limit: caps.total, used: () => tokensOf(ledger.total()) },
    { label: `${label} on qwen/qwen3.8-27b`, limit: caps.qwen, used: used(MODELS.qwen), model: MODELS.qwen },
    { label: `${label} on openai/gpt-oss-20b`, limit: caps.small, used: used(MODELS.gptOss20b), model: MODELS.gptOss20b },
  ]);
}

function printFactsSummary(ledger: Ledger, run: FactsEval, caps: { total: number }, out: string): void {
  console.log("Tokens used:");
  for (const line of ledger.lines()) console.log(`  ${line}`);
  for (const market of run.markets.filter((m) => !m.extra)) {
    const b = factsBarsOf(market);
    console.log(`  ${market.name}: ${b.aiClaims} claims, ${b.refusedByCode} refused by code (${(b.refusedRate * 100).toFixed(1)}%), bar 1 ${b.bar1 ? "PASS" : "FAIL"}; ${b.keptQuotes} kept quotes, ${b.quotesNotFound} not found, bar 2 ${b.bar2 ? "PASS" : "FAIL"}; ${market.seconds.toFixed(1)} s`);
  }
  console.log(`Tokens used in all: ${tokensOf(ledger.total())} of ${caps.total}`);
  console.log(`Results: ${out}`);
  if (run.stopped) console.log(`STOPPED: ${run.stopped}`);
}

async function runFacts(apiKey: string): Promise<number> {
  const ledger = new Ledger();
  const budget = newBudget(ledger, CAPS, "the facts check");
  const ai = createGroqClient({ apiKey, ledger, budget, onWait: (message) => console.log(message) });
  const web = createWebsiteReader();
  const wayback = createWaybackClient({ cache: createMemoryCache(), timeoutMs: 8_000, retryDelaysMs: [] });

  const markets: EvalMarket[] = await day0Markets(web, wayback);

  // UK: the first 5 passing proposals of the Making Tax Digital idea, read live.
  const proposeFile = latestProposeFile();
  const uk: EvalCompetitor[] = [];
  if (!proposeFile) console.log("UK: no day0/raw/propose-2*.json found, so this market cannot be run.");
  else {
    const saved = JSON.parse(readFileSync(proposeFile, "utf8")) as { n: number; passing: { product: string; domain: string; productPage: string }[] }[];
    for (const p of (saved.find((s) => s.n === 3)?.passing ?? []).slice(0, 5)) {
      console.log(`UK: reading the pages of ${p.product}`);
      const read = await readCompetitorPages({ domain: p.domain, productPage: p.productPage }, { web, wayback });
      uk.push({ name: p.product, domain: p.domain, from: "live", pages: read.pages, notes: read.notes });
    }
  }
  markets.push({ id: "uk", name: "UK", competitors: uk });

  const run = await runFactsEval({ ai, ledger, now: () => Date.now() }, markets, (line) => console.log(line));
  const out = freeName("docs/evals/FACTS-1-results.md", (n) => `docs/evals/FACTS-1-results-${n}.md`);
  writeFileSync(out, renderFactsResults(run), "utf8");
  // The full outcomes, for the owner: never committed.
  mkdirSync("day0/raw", { recursive: true });
  writeFileSync(freeName("day0/raw/facts-1.json", (n) => `day0/raw/facts-1-${n}.json`), `${JSON.stringify(run, null, 2)}\n`, "utf8");

  printFactsSummary(ledger, run, CAPS, out);
  return run.stopped ? 2 : 0;
}

/**
 * Facts check 2 (docs/evals/FACTS-2.md): US and India on the pages Day 0 saved, and Xero (UK) apart, on the pages check 1 read, run as the
 * live facts route runs one competitor: a new client for each request, with the route's limits, and a wait that Groq asks for is waited
 * out and the request asked again, as the browser does.
 */
async function runFacts2(apiKey: string): Promise<number> {
  const ledger = new Ledger();
  const budget = newBudget(ledger, CAPS_2, "the facts check 2");
  const calls: CallRecord[] = [];
  const makeAi = () => createGroqClient({ apiKey, ledger, budget, ...FACTS_AI_LIMITS, onWait: (message) => console.log(message), onCall: (record) => void calls.push(record) });
  const web = createWebsiteReader();
  const wayback = createWaybackClient({ cache: createMemoryCache(), timeoutMs: 8_000, retryDelaysMs: [] });

  const markets: EvalMarket[] = await day0Markets(web, wayback);

  // Xero, from the pages check 1 saved (never committed), to answer one of the questions; it is not in any bar.
  const saved = ["facts-1.json", "facts-1-2.json"].map((f) => `day0/raw/${f}`).filter((f) => existsSync(f)).at(0);
  const xero = saved
    ? (JSON.parse(readFileSync(saved, "utf8")) as FactsEval).markets.flatMap((m) => m.runs).find((r) => r.competitor.domain === "xero.com")?.competitor
    : undefined;
  if (xero) markets.push({ id: "uk", name: "UK", competitors: [xero], extra: true });
  else console.log("Xero: no saved pages of check 1 found, so its claim cannot be answered.");

  const run = await runFactsEval(
    {
      ai: makeAi,
      ledger,
      now: () => Date.now(),
      limits: () => {
        const at = Date.now();
        return { factsDeadlineAt: at + FACTS_DEADLINE_MS, supportTimeoutMs: SUPPORT_TIMEOUT_MS, supportDeadlineAt: at + SUPPORT_DEADLINE_MS };
      },
      waiting: { sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)), maxWaitMs: MAX_WAIT_MS, maxWaits: MAX_WAITS },
      takeCalls: () => calls.splice(0),
    },
    markets,
    (line) => console.log(line),
  );
  const out = freeName("docs/evals/FACTS-2-results.md", (n) => `docs/evals/FACTS-2-results-${n}.md`);
  writeFileSync(out, renderFactsResults(run, FACTS_2), "utf8");
  mkdirSync("day0/raw", { recursive: true });
  writeFileSync(freeName("day0/raw/facts-2.json", (n) => `day0/raw/facts-2-${n}.json`), `${JSON.stringify(run, null, 2)}\n`, "utf8");

  printFactsSummary(ledger, run, CAPS_2, out);
  const { lost, wrong } = survivalOf(run.markets);
  console.log(`  Lost in FACTS-1, kept now: ${lost.filter((l) => l.standing === "kept").length} of ${lost.length}; wrong-plan prices kept: ${wrong.filter((w) => w.standing === "kept").length} of ${wrong.length}`);
  return run.stopped ? 2 : 0;
}

/**
 * History check 1 (docs/evals/HISTORY-1.md): the history step on the competitors Day 0 read in the US and India, as the live history route
 * runs one competitor. The archived copies are read live from web.archive.org (and each site's robots.txt, to see whether its pages may be read);
 * the page "as it is today" is the page Day 0 saved. Tally also gets the copy of 2025-06-10 that Day 0 saved, if the quarterly copies lack one.
 */
async function runHistory(apiKey: string, check: HistoryCheck): Promise<number> {
  const ledger = new Ledger();
  const budget = createBudget([{ label: "the history check", limit: HISTORY_CAP, used: () => tokensOf(ledger.total()) }]);
  const calls: CallRecord[] = [];
  const makeAi = () => createGroqClient({ apiKey, ledger, budget, ...HISTORY_AI_LIMITS, onWait: (message) => console.log(message), onCall: (record) => void calls.push(record) });
  const web = createWebsiteReader();
  const wayback = createWaybackClient({ cache: createMemoryCache(), timeoutMs: HISTORY_ARCHIVE.timeoutMs, retryDelaysMs: [...HISTORY_ARCHIVE.retryDelaysMs] });

  const markets: HistoryMarket[] = [];
  for (const [id, name] of [["us", "US"], ["in", "India"]] as const) {
    const file = `day0/raw/${id}/state.json`;
    if (!existsSync(file)) {
      console.log(`${name}: ${file} is missing, so this market cannot be run.`);
      markets.push({ id, name, competitors: [] });
      continue;
    }
    const state = JSON.parse(readFileSync(file, "utf8")) as MarketState;
    const competitors = day0Competitors(state)
      .filter((c) => c.pages.length > 0)
      .map((c) => {
        if (c.domain !== TALLY.domain) return c;
        const saved = stepOf<Snapshots>(state, keys.history(c.domain))?.copies ?? [];
        const extraCopies = saved.filter((copy) => copy.capturedAt.startsWith(TALLY.date)).map((copy) => ({ kind: "pricing" as const, url: copy.url, capturedAt: copy.capturedAt, text: copy.text, fromArchive: true, lang: copy.lang ?? "" }));
        return { ...c, extraCopies };
      });
    markets.push({ id, name, competitors });
  }

  const run = await runHistoryEval(
    {
      ai: makeAi,
      ledger,
      now: () => Date.now(),
      web,
      wayback,
      limits: () => ({ timeoutMs: HISTORY_AI_LIMITS.timeoutMs, deadlineAt: Date.now() + HISTORY_DEADLINE_MS }),
      waiting: { sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)), maxWaitMs: MAX_WAIT_MS, maxWaits: MAX_WAITS },
      takeCalls: () => calls.splice(0),
    },
    markets,
    (line) => console.log(line),
  );
  const out = freeName(check.results, (n) => check.results.replace(/\.md$/, `-${n}.md`));
  writeFileSync(out, renderHistoryResults(run, check), "utf8");
  // The full outcomes, for the owner: never committed.
  mkdirSync("day0/raw", { recursive: true });
  writeFileSync(freeName(check.raw, (n) => check.raw.replace(/\.json$/, `-${n}.json`)), `${JSON.stringify(run, null, 2)}\n`, "utf8");

  printHistorySummary(ledger, run, out, check);
  return run.stopped ? 2 : 0;
}

/**
 * The support check alone (docs/evals/SUPPORT-1.md, RR-04 part C): on the claims that FACTS-2 sent to its support check, saved in
 * day0/raw/facts-2.json. The raw answer of every request is recorded.
 */
async function runSupport(apiKey: string, check: SupportCheck): Promise<number> {
  const file = "day0/raw/facts-2.json";
  if (!existsSync(file)) {
    console.log(`${file} is missing, so the support check cannot be run on the saved claims.`);
    return 2;
  }
  const all = savedSupportItems(JSON.parse(readFileSync(file, "utf8")) as FactsEval);
  const chosen = check.n === 1 ? withUnanswered(all) : all;
  const ledger = new Ledger();
  const budget = createBudget([{ label: "the support check", limit: check.cap, used: () => tokensOf(ledger.total()) }]);
  const answers: AnswerRecord[] = [];
  const ai = createGroqClient({ apiKey, ledger, budget, ...FACTS_AI_LIMITS, onWait: (message) => console.log(message), onAnswer: (answer) => void answers.push(answer) });
  console.log(`${check.title}: ${chosen.length} competitors, ${chosen.reduce((n, c) => n + c.items.length, 0)} claims`);
  const run = await runSupportEval({ ai, ledger, now: () => Date.now(), takeAnswers: () => answers.splice(0) }, chosen, (line) => console.log(line));
  const out = freeName(`docs/evals/SUPPORT-${check.n}-results.md`, (n) => `docs/evals/SUPPORT-${check.n}-results-${n}.md`);
  writeFileSync(out, renderSupportResults(run, check), "utf8");
  mkdirSync("day0/raw", { recursive: true });
  writeFileSync(freeName(`day0/raw/support-${check.n}.json`, (n) => `day0/raw/support-${check.n}-${n}.json`), `${JSON.stringify(run, null, 2)}\n`, "utf8");
  console.log("Tokens used:");
  for (const line of ledger.lines()) console.log(`  ${line}`);
  const sum = (pick: (r: (typeof run.runs)[number]) => number) => run.runs.reduce((n, r) => n + pick(r), 0);
  console.log(`  claims ${sum((r) => r.items)}; not answered before ${sum((r) => r.before.unanswered)}, after ${sum((r) => r.after?.unanswered ?? r.items)}`);
  console.log(`Tokens used in all: ${tokensOf(ledger.total())} of ${check.cap}`);
  console.log(`Results: ${out} (check: ${check.doc})`);
  if (run.stopped) console.log(`STOPPED: ${run.stopped}`);
  return run.stopped ? 2 : 0;
}

function printHistorySummary(ledger: Ledger, run: HistoryEval, out: string, check: HistoryCheck): void {
  console.log("Tokens used:");
  for (const line of ledger.lines()) console.log(`  ${line}`);
  const yes = (ok: boolean | null) => (ok === null ? "n/a" : ok ? "PASS" : "FAIL");
  for (const market of run.markets) {
    const b = historyBarsOf(market, check.bar2);
    console.log(`  ${market.name}: bar 1 ${yes(b.bar1)}; ${b.aiChanges} AI changes, ${b.refusedByCode} refused by code, bar 2 ${yes(b.bar2)}; ${b.keptChanges} kept, ${b.quotesNotFound} quotes not found, bar 3 ${yes(b.bar3)}; ${b.decided} decided competitors, bar 4 ${yes(b.bar4)}; ${market.seconds.toFixed(1)} s`);
  }
  console.log(`Tokens used in all: ${tokensOf(ledger.total())} of ${HISTORY_CAP}`);
  console.log(`Results: ${out} (check: ${check.doc})`);
  if (run.stopped) console.log(`STOPPED: ${run.stopped}`);
}

/** The competitors of each market for the voice check: US and India from Day 0's saved sets, UK from the Making Tax Digital idea of propose check 2. */
function voiceMarkets(): VoiceEvalMarket[] {
  const markets: VoiceEvalMarket[] = [];
  for (const [id, name, country] of [["us", "US", "US"], ["in", "India", "IN"]] as const) {
    const file = `day0/raw/${id}/state.json`;
    if (!existsSync(file)) {
      console.log(`${name}: ${file} is missing, so this market cannot be run.`);
      markets.push({ id, name, countries: [country], competitors: [] });
      continue;
    }
    const state = JSON.parse(readFileSync(file, "utf8")) as MarketState;
    markets.push({ id, name, countries: [country], competitors: selectedOf(state).map((p) => ({ name: p.name, company: p.name, domain: p.domain })) });
  }
  const proposeFile = latestProposeFile();
  const uk: VoiceEvalMarket = { id: "uk", name: "UK", countries: ["GB"], competitors: [] };
  if (!proposeFile) console.log("UK: no day0/raw/propose-2*.json found, so this market cannot be run.");
  else {
    const saved = JSON.parse(readFileSync(proposeFile, "utf8")) as { n: number; passing: { company: string; product: string; domain: string }[] }[];
    uk.competitors = (saved.find((s) => s.n === 3)?.passing ?? []).slice(0, 5).map((p) => ({ name: p.product, company: p.company, domain: p.domain }));
  }
  markets.push(uk);
  return markets;
}

/** The customer voice checks (docs/evals/VOICE-1.md, VOICE-2.md). Only gpt-oss-20b may be used: the other models are given no allowance. */
async function runVoice(apiKey: string, check: VoiceCheck): Promise<number> {
  const ledger = new Ledger();
  const used = (model: string) => () => tokensOf(ledger.usage(model));
  const budget = createBudget([
    { label: "the voice check", limit: check.cap, used: () => tokensOf(ledger.total()) },
    // Only the model of the job "tagging" may be used (openai/gpt-oss-20b when VOICE-1 and VOICE-2 were run; openai/gpt-oss-120b since RR-08): the other models are given no allowance.
    ...Object.values(MODELS).map((model) => ({ label: `the voice check on ${model}`, limit: model === MODEL_FOR_JOB.tagging ? check.cap : 0, used: used(model), model })),
  ]);
  // A route may wait 20 seconds for a "busy" answer and the browser waits longer ones out (MAX_WAIT_MS): for a one-call route that is the same as waiting here.
  const ai = createGroqClient({ apiKey, ledger, budget, timeoutMs: ROUTE_AI_LIMITS.timeoutMs, maxWaitMs: MAX_WAIT_MS, onWait: (message) => console.log(message) });
  const markets = voiceMarkets().filter((m) => check.markets.includes(m.id));
  for (const m of markets) console.log(`${m.name}: ${m.competitors.map((c) => c.name).join(", ") || "no competitors"}`);
  const run = await runVoiceEval({ ai, ledger, appStore: createAppStoreClient(), hn: createHnClient(), now: () => Date.now() }, markets, (line) => console.log(line));

  const out = freeName(check.results, (n) => check.results.replace(/\.md$/, `-${n}.md`));
  writeFileSync(out, renderVoiceResults(run, check), "utf8");
  // The full texts and tags, for the owner: never committed.
  mkdirSync("day0/raw", { recursive: true });
  writeFileSync(freeName(check.raw, (n) => check.raw.replace(/\.json$/, `-${n}.json`)), `${JSON.stringify(run, null, 2)}\n`, "utf8");

  console.log("Tokens used:");
  for (const line of ledger.lines()) console.log(`  ${line}`);
  const yes = (ok: boolean | null) => (ok === null ? "FAIL (not tested)" : ok ? "PASS" : "FAIL");
  for (const market of run.markets) {
    const b = voiceBarsOf(market);
    console.log(`  ${market.name}: ${b.appsUsed} apps used (bar 1 is judged by hand); ${b.withCounts} competitors with counts, bar 2 ${yes(b.bar2)}; ${b.examples} examples, ${b.examplesNotFound} not found, bar 3 ${yes(b.bar3)}; ${b.untagged} of ${b.read} untagged, bar 4 ${yes(b.bar4)}; ${market.seconds.toFixed(1)} s`);
  }
  console.log(`Tokens used in all: ${tokensOf(ledger.total())} of ${check.cap}`);
  console.log(`Results: ${out} (check: ${check.doc})`);
  if (run.stopped) console.log(`STOPPED: ${run.stopped}`);
  return run.stopped ? 2 : 0;
}

/** The lessons check (docs/evals/LESSONS-1.md). Only qwen/qwen3.8-27b may be used: the other models are given no allowance. Nothing is read from the web. */
async function runLessons(apiKey: string, only: readonly string[]): Promise<number> {
  const read = <T>(file: string): T | null => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null);
  const saved = { facts: read<never>("day0/raw/facts-2.json"), history: read<never>("day0/raw/history-2.json"), voice: read<never>("day0/raw/voice-1.json") };
  for (const [name, file] of [["FACTS-2", saved.facts], ["HISTORY-2", saved.history], ["VOICE-1", saved.voice]] as const) if (!file) console.log(`${name}: its saved file in day0/raw/ is missing, so its evidence is left out.`);
  const markets: LessonsEvalMarket[] = MARKETS.filter((m) => only.length === 0 || only.includes(m.id)).map((m) => ({ id: m.id as "us" | "in", name: m.id === "us" ? "US" : "India", idea: m.idea, countryNames: m.countryName, competitors: savedCompetitors(m.id, saved) }));

  const ledger = new Ledger();
  const used = (model: string) => () => tokensOf(ledger.usage(model));
  const budget = createBudget([
    { label: "the lessons check", limit: LESSONS_CHECK.cap, used: () => tokensOf(ledger.total()) },
    { label: "the lessons check on qwen/qwen3.8-27b", limit: LESSONS_CHECK.cap, used: used(MODELS.qwen), model: MODELS.qwen },
    { label: "the lessons check on openai/gpt-oss-20b", limit: 0, used: used(MODELS.gptOss20b), model: MODELS.gptOss20b },
    { label: "the lessons check on openai/gpt-oss-120b", limit: 0, used: used(MODELS.gptOss120b), model: MODELS.gptOss120b },
  ]);
  // The browser waits out a "busy" answer for the free allowance (MAX_WAIT_MS); here the client does the same.
  const ai = createGroqClient({ apiKey, ledger, budget, timeoutMs: LESSONS_AI_LIMITS.timeoutMs, maxWaitMs: MAX_WAIT_MS, onWait: (message) => console.log(message) });
  const run = await runLessonsEval({ ai, ledger, now: () => Date.now(), waiting: { sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)), maxWaitMs: MAX_WAIT_MS, maxWaits: MAX_WAITS } }, markets, (line) => console.log(line));

  const out = freeName(LESSONS_CHECK.results, (n) => LESSONS_CHECK.results.replace(/\.md$/, `-${n}.md`));
  writeFileSync(out, renderLessonsResults(run), "utf8");
  // The full answers, for the owner: never committed.
  mkdirSync("day0/raw", { recursive: true });
  writeFileSync(freeName(LESSONS_CHECK.raw, (n) => LESSONS_CHECK.raw.replace(/\.json$/, `-${n}.json`)), `${JSON.stringify(run, null, 2)}\n`, "utf8");

  console.log("Tokens used:");
  for (const line of ledger.lines()) console.log(`  ${line}`);
  const yes = (ok: boolean | null) => (ok === null ? "FAIL (not tested)" : ok ? "PASS" : "FAIL");
  for (const market of run.markets) {
    const b = lessonsBarsOf(market);
    console.log(`  ${market.name}: ${b.shown} lessons shown, bar 1 ${yes(b.bar1)}; re-read bar 2 ${yes(b.bar2)}; ${b.dropped} of ${b.written} dropped, bar 3 ${yes(b.bar3)}; bar 4 is for the reviewer; ${market.tokens} tokens, ${market.seconds.toFixed(1)} s`);
  }
  console.log(`Tokens used in all: ${tokensOf(ledger.total())} of ${LESSONS_CHECK.cap}`);
  console.log(`Results: ${out} (check: ${LESSONS_CHECK.doc})`);
  if (run.stopped) console.log(`STOPPED: ${run.stopped}`);
  return run.stopped ? 2 : 0;
}

/** Thinking check 1 (RR-15, part D). The run's state, the rating sheet and its key stay in .cache/thinking, which git ignores. */
async function runThinking(dry: boolean): Promise<number> {
  const stateFile = `${THINKING_CHECK.dir}/state.json`;
  const state = existsSync(stateFile) ? { ...emptyState(), ...(JSON.parse(readFileSync(stateFile, "utf8")) as object) } : emptyState();
  const cases = buildCases(
    (id) => (existsSync(`.cache/samples/${id}.json`) ? (JSON.parse(readFileSync(`.cache/samples/${id}.json`, "utf8")) as { run: RunRecord }).run : null),
    (id) => {
      const read = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
      return read.ok ? read.report : null;
    },
  );
  const refused = dry ? null : liveRefusal(process.env);
  if (refused) {
    console.log(refused);
    console.log("Tokens used: 0");
    return 2;
  }
  console.log(renderDryRun(cases, state, dry));
  if (dry) {
    console.log("Tokens used: 0");
    return 0;
  }

  mkdirSync(THINKING_CHECK.dir, { recursive: true });
  const searchKey = optionalSetting("TAVILY_API_KEY");
  const { stopped } = await runThinkingEval({
    cases,
    deps: {
      groqKey: requireSetting("GROQ_API_KEY"),
      openrouterKey: requireSetting("OPENROUTER_API_KEY"),
      web: createWebsiteReader(),
      appStore: createAppStoreClient(),
      tavily: searchKey ? createTavilyClient({ apiKey: searchKey }) : null,
    },
    state,
    save: (now) => writeFileSync(stateFile, `${JSON.stringify(now)}\n`, "utf8"),
    log: (line) => console.log(line),
  });
  const { sheet, key } = ratingSheet(cases, state);
  writeFileSync(`${THINKING_CHECK.dir}/rating-sheet.md`, sheet, "utf8");
  writeFileSync(`${THINKING_CHECK.dir}/rating-key.json`, `${JSON.stringify(key, null, 2)}\n`, "utf8");
  const out = freeName(THINKING_CHECK.results, (n) => THINKING_CHECK.results.replace(".md", `-${n}.md`));
  writeFileSync(out, renderThinkingResults(cases, state, { searched: Boolean(searchKey), stopped, at: new Date().toISOString().slice(0, 10) }), "utf8");

  console.log("Tokens used:");
  for (const line of tokenLines(state)) console.log(`  ${line}`);
  console.log(`Spent: $${state.spentDollars.toFixed(4)} of $${THINKING_CHECK.capDollars.toFixed(2)}`);
  for (const bar of codeBars(cases, state)) console.log(`  ${bar.id}: ${bar.pass ? "PASS" : "FAIL"} (${bar.why})`);
  console.log(`Results: ${out}`);
  console.log(`For the reviewer: ${THINKING_CHECK.dir}/rating-sheet.md (the key, to open after rating: ${THINKING_CHECK.dir}/rating-key.json)`);
  if (stopped) console.log(`STOPPED: ${stopped}`);
  return stopped ? 2 : 0;
}

/** CLAUDE-1 (RR-39, Phase B). The state, the rating sheets and their key stay in .cache/claude1, which git ignores. */
async function runClaude1(dry: boolean): Promise<number> {
  const missing = [...CLAUDE1.samples.map((s) => s.file), CLAUDE1.texts].filter((file) => !existsSync(file));
  if (missing.length > 0) {
    console.log(`Saved data is missing: ${missing.join(", ")}`);
    console.log("Tokens used: 0");
    return 2;
  }
  const inputs: Inputs = {
    samples: CLAUDE1.samples.map(({ id, file }) => ({ id, run: (JSON.parse(readFileSync(file, "utf8")) as { run: RunRecord }).run })),
    texts: JSON.parse(readFileSync(CLAUDE1.texts, "utf8")) as Frozen[],
  };
  const log = (line: string) => console.log(line);
  const now = () => Date.now();

  if (dry) {
    const { ai, calls } = recorder();
    await runArm(ai, inputs, { together: false, now, log });
    console.log("Dry run: nothing is sent. Battlecard lines, which code writes without any AI:");
    for (const line of lineCounts(inputs.samples)) console.log(`  ${line}`);
    let likely = 0;
    let most = 0;
    for (const arm of ["haiku", "sonnet"] as const) {
      const e = estimate(calls, ARM_MODELS[arm]);
      likely += e.likely;
      most += e.most;
      console.log(`  ${ARM_NAMES[arm]}: about ${e.calls} questions, ${e.input} input tokens; likely $${e.likely.toFixed(2)}, at most $${e.most.toFixed(2)}`);
    }
    console.log(`  ${ARM_NAMES.groq}: the same questions, on the free plan ($0)`);
    console.log(`  Claude in all: likely $${likely.toFixed(2)}, at most $${most.toFixed(2)}, cap $${CLAUDE1.capDollars.toFixed(2)}`);
    console.log("Tokens used: 0");
    return 0;
  }

  if (process.env[CLAUDE1.goVariable] !== "yes") {
    console.log(`This run costs money. It runs only with ${CLAUDE1.goVariable}=yes, after the owner has typed "go RR-39-B".`);
    console.log("Tokens used: 0");
    return 2;
  }
  const groqKey = requireSetting("GROQ_API_KEY");
  const claudeKey = requireSetting("ANTHROPIC_API_KEY");
  mkdirSync(CLAUDE1.dir, { recursive: true });
  const stateFile = `${CLAUDE1.dir}/state.json`;
  type State = { batch: BatchState; groq: Record<string, unknown>; checked?: boolean };
  const state: State = existsSync(stateFile) ? (JSON.parse(readFileSync(stateFile, "utf8")) as State) : { batch: emptyBatchState(), groq: {} };
  // Written beside and then moved into place, so that a computer switched off mid-write does not lose the batches' ids.
  const save = () => {
    writeFileSync(`${stateFile}.tmp`, `${JSON.stringify(state)}\n`, "utf8");
    renameSync(`${stateFile}.tmp`, stateFile);
  };
  const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

  const batches = createBatchSender({ api: claudeBatches(claudeKey), state: state.batch, save, capDollars: CLAUDE1.capDollars, quietMs: 3_000, pollMs: 30_000, sleep, log });
  // One tiny question for each answer shape, sent the ordinary way before anything goes into a batch: a refused setting shows now and not tomorrow.
  if (!state.checked) {
    const direct = anthropicClient(claudeKey);
    const tries = [...Object.entries(SHAPES).map(([name, shape]) => ({ model: ARM_MODELS.haiku, name, shape })), { model: ARM_MODELS.sonnet, name: "card", shape: SHAPES.card }];
    for (const { model, name, shape } of tries) {
      const params = claudeParams({ choice: claudeChoice("battlecards", model), system: "Reply in the JSON form asked for, with empty lists and empty strings.", user: "There is nothing to report.", maxCompletionTokens: 200, shape });
      try {
        const { usage } = await direct.messages.create(params, { timeout: 60_000 });
        state.batch.spentDollars += dollarsOf(model, usage.input_tokens, usage.output_tokens);
        const used = (state.batch.tokens[model] ??= { input: 0, output: 0, calls: 0 });
        used.input += usage.input_tokens;
        used.output += usage.output_tokens;
        used.calls++;
        save();
      } catch (error) {
        console.log(`The check of the shape "${name}" on ${model} was refused: ${error instanceof Error ? error.message : "unknown"}`);
        console.log(`Spent: $${state.batch.spentDollars.toFixed(4)}`);
        return 2;
      }
    }
    state.checked = true;
    save();
    log(`The ${tries.length} checks passed. Spent so far: $${state.batch.spentDollars.toFixed(4)}`);
  }

  const groqLedger = new Ledger();
  const groq = createGroqClient({ apiKey: groqKey, ledger: groqLedger, timeoutMs: 120_000, maxWaitMs: MAX_WAIT_MS, onWait: log });
  // Groq's answers are kept too, so that a second run does not use the day's allowance again.
  const groqAi: Ai = {
    chat: async (request) => {
      const key = createHash("sha256").update(`${request.job}\n${request.system}\n${request.user}`).digest("hex");
      const kept = state.groq[key] as Awaited<ReturnType<typeof groq.chat<ReturnType<typeof request.schema.parse>>>> | undefined;
      if (kept) return kept;
      const answered = await groq.chat(request);
      state.groq[key] = answered;
      save();
      return answered;
    },
  };
  // The batches have their own queue, so the site's "two at once" does not hold them back.
  const claude = createGroqClient({ apiKey: "not used", claude: batches.send, claudeSlot: async () => () => {}, ledger: new Ledger(), maxWaitMs: 0 });
  const claudeAi = (model: (typeof ARM_MODELS)[keyof typeof ARM_MODELS]): Ai => ({ chat: (request) => claude.chat({ ...request, model, deadlineAt: undefined }) });

  const work = (async () => {
    await batches.resume();
    return Promise.all([
      runArm(groqAi, inputs, { together: false, now, log }),
      runArm(claudeAi(ARM_MODELS.haiku), inputs, { together: true, now, log }),
      runArm(claudeAi(ARM_MODELS.sonnet), inputs, { together: true, now, log }),
    ]);
  })();
  const waitMinutes = Number(process.env.RR_CLAUDE_WAIT_MINUTES) || CLAUDE1.waitMinutes;
  const done = await Promise.race([work, new Promise<null>((resolve) => setTimeout(() => resolve(null), waitMinutes * 60_000))]);
  const used = () => [...Object.entries(state.batch.tokens).map(([model, t]) => `${model}: ${t!.calls} answers, ${t!.input} tokens in, ${t!.output} out`), ...groqLedger.lines()];
  if (!done) {
    save();
    console.log(`Stopped waiting after ${waitMinutes} minutes. Everything sent and answered so far is kept, and the same command carries on.`);
    for (const [id, questions] of Object.entries(state.batch.pending)) console.log(`  Still out: ${id} (${Object.keys(questions).length} questions)`);
    console.log(`  Claude answers kept: ${Object.keys(state.batch.answers).length}. Groq answers kept: ${Object.keys(state.groq).length}.`);
    console.log("Tokens used:");
    for (const line of used()) console.log(`  ${line}`);
    console.log(`Spent so far: $${state.batch.spentDollars.toFixed(4)} of $${CLAUDE1.capDollars.toFixed(2)} (batches still out are not in this number)`);
    return 3;
  }
  const [fromGroq, haiku, sonnet] = done;
  const results = { groq: fromGroq, haiku, sonnet };
  writeFileSync(`${CLAUDE1.dir}/answers.json`, `${JSON.stringify(results, null, 2)}\n`, "utf8");
  const { sheets, key } = ratingSheets(results, inputs, Math.random);
  for (const [name, text] of Object.entries(sheets)) writeFileSync(freeName(`${CLAUDE1.dir}/rate-${name}.md`, (n) => `${CLAUDE1.dir}/rate-${name}-${n}.md`), text, "utf8");
  writeFileSync(freeName(`${CLAUDE1.dir}/rating-key.json`, (n) => `${CLAUDE1.dir}/rating-key-${n}.json`), `${JSON.stringify(key, null, 2)}\n`, "utf8");

  const tokenLines = used();
  const out = freeName(CLAUDE1.results, (n) => CLAUDE1.results.replace(".md", `-${n}.md`));
  writeFileSync(out, renderClaudeResults(results, inputs.samples, { claudeDollars: state.batch.spentDollars, tokenLines, stopped: batches.stopped(), at: new Date().toISOString().slice(0, 10) }), "utf8");
  console.log("Tokens used:");
  for (const line of tokenLines) console.log(`  ${line}`);
  console.log(`Spent: $${state.batch.spentDollars.toFixed(4)} of $${CLAUDE1.capDollars.toFixed(2)}`);
  console.log(`Results: ${out}`);
  console.log(`Rating sheets: ${CLAUDE1.dir}/rate-*.md (the key, to open after rating: ${CLAUDE1.dir}/rating-key.json)`);
  if (batches.stopped()) console.log(`STOPPED: ${batches.stopped()}`);
  return batches.stopped() ? 2 : 0;
}

/** RERUN-61 (RR-61, part 5). What it asked and what it cost is printed; the candidates are kept in .cache/rerun61, which git ignores. Nothing under public/ changes. */
async function runRerun61(dry: boolean): Promise<number> {
  const saved: Record<string, RunRecord> = {};
  for (const id of RERUN61.samples) {
    const file = `${RERUN61.dir}/${id}.json`;
    if (!existsSync(file)) {
      console.log(`Saved data is missing: ${file}`);
      console.log("Tokens used: 0");
      return 2;
    }
    const json = JSON.parse(readFileSync(file, "utf8")) as { run: RunRecord };
    saved[id] = json.run;
  }
  const published = (id: string) => {
    const opened = parseReportFile(readFileSync(`public/samples/${id}.json`, "utf8"));
    if (!opened.ok) throw new Error(`public/samples/${id}.json cannot be opened`);
    return opened.report;
  };
  if (dry) {
    const plan = rerunEstimate(saved);
    console.log("Dry run: nothing is sent, nothing is read from the Internet.");
    for (const p of plan.per) console.log(`  ${p.id}: pages read again for ${p.competitors.length ? p.competitors.join(", ") : "no one"}; about ${p.requests} requests, about $${p.dollars.toFixed(3)}`);
    console.log(`About ${plan.requests} AI requests (at most ${RERUN61.maxCalls}); Claude likely about $${plan.dollars.toFixed(2)}, at most $${RERUN61.capDollars.toFixed(2)}.`);
    console.log("Only the US sample is made again: the lessons and the pages are the only steps the fixes touch, and the India and UK samples have none to change (reassembling them from their saved runs would bring back the prices and changes that RR-45 and RR-46 took out).");
    console.log("What the code alone does to the saved US run (no AI): the same report put together again from what it saved.");
    for (const id of RERUN61.samples) {
      const before = shapeOf(published(id));
      const after = shapeOf(assembleReport({ ...saved[id], mode: "full", openedFromFile: false }));
      for (const key of ["map", "changes", "priced"] as const) console.log(`  ${id} ${key}: ${JSON.stringify(before[key]) === JSON.stringify(after[key]) ? "same as the published sample" : "differs from the published sample"}`);
    }
    console.log(`Thin pages saved: ${RERUN61.samples.map((id) => `${id} ${thinCompetitors(saved[id]).map((c) => c.product).join(", ") || "none"}`).join("; ")}`);
    console.log("Tokens used: 0");
    return 0;
  }
  if (process.env[RERUN61.goVariable] !== "yes") {
    console.log(`This run costs money. It runs only with ${RERUN61.goVariable}=yes, after the owner has typed "go RR-61".`);
    console.log("Tokens used: 0");
    return 2;
  }
  const groqKey = requireSetting("GROQ_API_KEY");
  requireSetting("ANTHROPIC_API_KEY");
  const deps = realServeDeps();
  if (deps.aiProvider !== "anthropic") {
    console.log("AI_PROVIDER has switched Claude off, so there is nothing to try. Remove it for this run.");
    console.log("Tokens used: 0");
    return 2;
  }
  const result = await runRerun({ ...deps, claude: deps.claude!, groqKey }, saved, { fetcher: (input, init) => fetch(input, init) });
  mkdirSync(RERUN61.out, { recursive: true });
  for (const sample of result.samples) if (sample.report) writeFileSync(`${RERUN61.out}/${sample.id}.json`, exportReportJson(sample.report, new Date()), "utf8");
  const compared = Object.fromEntries(RERUN61.samples.map((id) => [id, published(id)]));
  for (const line of rerunLines(result, compared)) console.log(line);
  console.log(`Kept in ${RERUN61.out}. Nothing was published.`);
  console.log("Tokens used:");
  result.calls.forEach((c, i) => console.log(`  ${i + 1}. ${c.phase}, ${c.model}: ${c.tokensIn} in, ${c.tokensOut} out, $${c.dollars.toFixed(5)}`));
  return result.samples.every((s) => s.report && s.problems.length === 0) && result.stopped === null ? 0 : 2;
}

/** SMOKE-40 (RR-40, Phase B). What it asked and what it cost is printed and kept in .cache, which git ignores. */
async function runSmoke40(dry: boolean): Promise<number> {
  if (!existsSync(SMOKE40.sample)) {
    console.log(`Saved data is missing: ${SMOKE40.sample}`);
    console.log("Tokens used: 0");
    return 2;
  }
  const saved = (JSON.parse(readFileSync(SMOKE40.sample, "utf8")) as { run: RunRecord }).run;
  if (dry) {
    const plan = smokeEstimate(saved);
    console.log(`Dry run: nothing is sent. Competitors: ${plan.competitors.join(", ")}`);
    console.log(`About ${plan.requests} AI requests (at most ${SMOKE40.maxCalls}); Claude likely about $${plan.dollars.toFixed(2)}, at most $${SMOKE40.capDollars.toFixed(2)}.`);
    console.log("Tokens used: 0");
    return 0;
  }
  if (process.env[SMOKE40.goVariable] !== "yes") {
    console.log(`This run costs money. It runs only with ${SMOKE40.goVariable}=yes, after the owner has typed "go RR-40-B".`);
    console.log("Tokens used: 0");
    return 2;
  }
  const groqKey = requireSetting("GROQ_API_KEY");
  requireSetting("ANTHROPIC_API_KEY");
  const deps = realServeDeps();
  if (deps.aiProvider !== "anthropic") {
    console.log("AI_PROVIDER has switched Claude off, so there is nothing to try. Remove it for this run.");
    console.log("Tokens used: 0");
    return 2;
  }
  const result = await runSmoke({ ...deps, claude: deps.claude!, groqKey }, saved, { now: () => Date.now(), fetcher: (input, init) => fetch(input, init) });
  mkdirSync(".cache", { recursive: true });
  writeFileSync(SMOKE40.out, JSON.stringify(result, null, 2), "utf8");
  for (const line of smokeLines(result)) console.log(line);
  console.log(`Kept in ${SMOKE40.out}`);
  return result.checks.every((c) => c.pass) ? 0 : 2;
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const which = args[0];
  if (which === "rerun61") {
    if (args.length > 2 || (args.length === 2 && args[1] !== "--dry")) {
      console.log(USAGE);
      return 1;
    }
    return runRerun61(args[1] === "--dry");
  }
  if (which === "smoke40") {
    if (args.length > 2 || (args.length === 2 && args[1] !== "--dry")) {
      console.log(USAGE);
      return 1;
    }
    return runSmoke40(args[1] === "--dry");
  }
  if (which === "claude1") {
    if (args.length > 2 || (args.length === 2 && args[1] !== "--dry")) {
      console.log(USAGE);
      return 1;
    }
    return runClaude1(args[1] === "--dry");
  }
  if (which === "thinking1") {
    if (args.length > 2 || (args.length === 2 && args[1] !== "--dry")) {
      console.log(USAGE);
      return 1;
    }
    return runThinking(args[1] === "--dry");
  }
  if ((args.length !== 1&& !(which === "lessons1" && args.length === 2)) || (which !== "propose" && which !== "propose2" && which !== "facts" && which !== "facts2" && which !== "history1" && which !== "history2" && which !== "support1" && which !== "support2" && which !== "voice1" && which !== "voice2" && which !== "lessons1")) {
    console.log(USAGE);
    return 1;
  }

  let apiKey: string;
  try {
    apiKey = requireSetting("GROQ_API_KEY");
  } catch (error) {
    if (!(error instanceof MissingSettingError)) throw error;
    console.log(`OWNER: add the Groq key to .env.local. ${error.message}`);
    console.log("Tokens used: 0");
    return 2;
  }
  if (which === "facts") return runFacts(apiKey);
  if (which === "facts2") return runFacts2(apiKey);
  if (which === "history1" || which === "history2") return runHistory(apiKey, HISTORY_CHECKS[which]);
  if (which === "support1" || which === "support2") return runSupport(apiKey, SUPPORT_CHECKS[which]);
  if (which === "voice1" || which === "voice2") return runVoice(apiKey, VOICE_CHECKS[which]);
  if (which === "lessons1") return runLessons(apiKey, args.slice(1));
  const searchKey = optionalSetting("TAVILY_API_KEY");

  const cap = which === "propose" ? TOKEN_CAP : TOKEN_CAP_2;
  const ledger = new Ledger();
  const budget = createBudget([{ label: which === "propose" ? "the propose check" : "the propose check 2", limit: cap, used: () => tokensOf(ledger.total()) }]);
  const ai = createGroqClient({ apiKey, ledger, budget, ...ROUTE_AI_LIMITS, onWait: (message) => console.log(message) });
  console.log(`Search candidates (Tavily): ${searchKey ? "key set, will be used" : "no key set, not used"}`);

  const deps = {
    ai,
    ledger,
    web: createWebsiteReader(),
    tavily: searchKey ? createTavilyClient({ apiKey: searchKey }) : null,
    // Check 1 was run before the App Store was searched; check 2 searches it, as the live product does.
    appStore: which === "propose2" ? createAppStoreClient() : null,
    now: () => Date.now(),
  };
  const run = await runProposeEval(deps, (line) => console.log(line), which === "propose" ? IDEAS : IDEAS_2);

  let out: string;
  if (which === "propose") {
    out = freeName("docs/evals/PROPOSE-1-results.md", (n) => `docs/evals/PROPOSE-1-results-${n}.md`);
    writeFileSync(out, renderResults(run), "utf8");
  } else {
    out = freeName("docs/evals/PROPOSE-2-results.md", (n) => `docs/evals/PROPOSE-2-results-${n}.md`);
    writeFileSync(out, renderResults2(run), "utf8");
    // For the facts check: names, domains and addresses only, in a folder that is never committed.
    mkdirSync("day0/raw", { recursive: true });
    writeFileSync(freeName("day0/raw/propose-2.json", (n) => `day0/raw/propose-2-${n}.json`), `${JSON.stringify(savedForFacts(run), null, 2)}\n`, "utf8");
  }

  console.log("Tokens used:");
  for (const line of ledger.lines()) console.log(`  ${line}`);
  for (const r of run.results) {
    let verdict = "not run";
    if (r.output && which === "propose") {
      const bars = barsOf(r);
      verdict = `${bars.passing} passed all checks; bar 1 ${bars.bar1 ? "PASS" : "FAIL"}, bar 2 ${bars.bar2 ? "PASS" : "FAIL"}`;
    } else if (r.output) {
      const idea = IDEAS_2.find((i) => i.n === r.n)!;
      const bars = barsOf2(r, idea);
      verdict = `${bars.passing} passed all checks; bar ${bars.bar ? "PASS" : "FAIL"}${bars.must === null ? "" : `, ${idea.mustHave!.label} ${bars.must ? "found" : "NOT found"}`}; AI asked ${r.output.asked} time(s), ${r.output.appStoreCandidates} App Store candidates`;
    }
    console.log(`  idea ${r.n}: ${verdict}; ${r.tokens} tokens, ${r.seconds.toFixed(1)} s`);
  }
  console.log(`Tokens used in all: ${tokensOf(ledger.total())} of ${cap}`);
  console.log(`Results: ${out}`);
  if (run.stopped) console.log(`STOPPED: ${run.stopped}`);
  return run.stopped ? 2 : 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.log(`The check broke: ${error instanceof Error ? (error.stack ?? error.message) : "unknown failure"}`);
    process.exit(1);
  },
);
