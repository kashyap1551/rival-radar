import { withoutCountedTexts } from "../src/lib/report/publish";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { askEntry, parseAsks, renderFailedAsks, type AskEntry } from "../src/lib/ai/answers";
import { createBudget } from "../src/lib/ai/budget";
import { createGroqClient } from "../src/lib/ai/groq";
import { GUESSED, guessedNote, Ledger, tokensOf } from "../src/lib/ai/ledger";
import { MODEL_FOR_JOB, MODELS } from "../src/lib/ai/models";
import { optionalSetting } from "../src/lib/config";
import { cutPageText } from "../src/lib/facts/pages";
import { handleFacts, handlePages } from "../src/lib/facts/serve";
import { handleHistory } from "../src/lib/history/serve";
import { realServeDeps } from "../src/lib/intake/deps";
import { handleCheck, handleConfirm, handlePropose, type ServeDeps } from "../src/lib/intake/serve";
import { CONFIRM_RANGE, confirmedOf, TOKEN_CAP, type Mode } from "../src/lib/intake/types";
import { handleOffer } from "../src/lib/offer/serve";
import { createWaybackClient } from "../src/lib/sources/wayback";
import { exportReportJson } from "../src/lib/report/file";
import { writeLessons } from "../src/lib/report/lessons";
import { handleLessons, LESSONS_AI_LIMITS } from "../src/lib/report/serve";
import { handleVerdict } from "../src/lib/brief/serve";
import { createApi } from "../src/lib/run/api";
import { createExecutors } from "../src/lib/run/executors";
import { MAX_WAIT_MS } from "../src/lib/run/executors";
import { createRunner, newRun, newRunId } from "../src/lib/run/runner";
import type { RunStore } from "../src/lib/run/store";
import { STEPS } from "../src/lib/run/steps";
import type { RunRecord, StepId } from "../src/lib/run/types";
import { barTwoAfter, recheckRun, refusedByPlan, renderRecheck, type RecheckSample } from "../src/lib/samples/recheck";
import { renderComparison, renderSamplesResults, type Compared, type ResultRun } from "../src/lib/samples/results";
import { SAMPLES, sampleById } from "../src/lib/samples/list";
import { publishDecision, statsOf } from "../src/lib/samples/stats";
import { describeLayout, planLayout } from "../src/lib/samples/layout";
import { renderDrops1, type DropsInput } from "../src/lib/samples/drops";
import { holdsRatings, renderLessonsDropped, renderTaggedBy, renderTaggingDecision, type TagCostEntry, type VoiceMeasure } from "../src/lib/samples/samples3";
import { countTagging } from "../src/lib/samples/tagcost";
import { freezeTexts, renderVoice3, runVoice3, VOICE3_CAP, type FrozenText, type Voice3Result } from "../src/lib/samples/voice3";
import { renderVoice4, VOICE4_CAP } from "../src/lib/samples/voice4";
import { countAsk, diagnose, fixReading, LESSONS2_CAP, LESSONS2_SAMPLE, lessonsInputOf, renderLessons2, type AlsoSeen, type Lessons2Run } from "../src/lib/samples/lessons2";
import { ROUTE_AI_LIMITS } from "../src/lib/intake/serve";
import type { CopyInfo } from "../src/lib/history/types";
import { handleSelling } from "../src/lib/selling/serve";
import { handleReviews, handleTags } from "../src/lib/voice/serve";

// npm run sample -- <id>      makes one sample report (docs/evals/SAMPLES-1.md) and writes it to public/samples/<id>.json: us-meeting-notes | in-gst-billing | uk-mtd-bookkeeping
// npm run sample -- brief     makes the free brief on the US idea (3 competitors, no reviews, openai/gpt-oss-120b only). It is not published; its numbers go in the results.
// npm run sample -- <id> --again   keeps the saved run as an earlier attempt (its tokens stay in the results) and starts the report again from the proposals
// npm run sample -- results   writes docs/evals/SAMPLES-1-results.md from the runs saved so far (calls nothing)
// RR-07 (docs/evals/SAMPLES-2.md), in this order:
// npm run sample -- freeze-voice3     draws the 30 texts of SAMPLES-1 from its three saved reports and keeps them in .cache/samples/voice3-texts.json (calls nothing). Before the US sample is made again.
// npm run sample -- recheck-history   the plan rule of RR-07 on the changes that SAMPLES-1 refused for a plan's name, in its US and UK runs (reads the web archive, no AI, no tokens)
// npm run sample -- voice3            VOICE-3: the 30 texts tagged again with the sentences of RR-07, part B3 (gpt-oss-20b only, cap 20,000 tokens)
// npm run sample -- us-meeting-notes --again, and npm run sample -- brief --again     the US sample and the free brief again (the earlier runs stay as earlier attempts)
// npm run sample -- results2          writes docs/evals/SAMPLES-2-results.md from the runs saved so far (calls nothing)
// RR-08 (docs/evals/SAMPLES-3.md), in this order:
// npm run sample -- count-tags        counts what the tags step would send for the three saved full reports (no AI, no network) and keeps it in .cache/samples/tagcost.json, before the runs
// npm run sample -- voice4            VOICE-4: the 30 texts tagged with RR-08 part B1 (the model of the job "tagging", cap 20,000 tokens)
// npm run sample -- in-gst-billing --again, and npm run sample -- uk-mtd-bookkeeping --again     the India and UK samples again (the earlier runs stay as earlier attempts)
// npm run sample -- results3          writes docs/evals/SAMPLES-3-results.md from the runs saved so far (calls nothing). It refuses to write over a file that holds the reviewer's ratings, unless --force
// RR-09 (docs/evals/LESSONS-2.md, part B), in this order:
// npm run sample -- lessons2          LESSONS-2, run 1: the lessons step alone, on the saved India evidence, through the step's own code (cap 20,000 tokens). Keeps every answer, with its finish reason and tokens, in .cache/samples/
// npm run sample -- lessons2-fix      LESSONS-2, run 2: the same on the fix, only when the rule of LESSONS-2.md named one for run 1
// npm run sample -- lessons2-results  writes docs/evals/LESSONS-2-results.md from the two runs (calls nothing)
// Every full run also keeps the raw answers of its asks in .cache/samples/<id>.answers.jsonl (git-ignored, never published): the whole answer of a failed ask, and the numbers Groq gave for each.
// npm run sample -- results4         writes docs/evals/SAMPLES-4-results.md from the runs saved so far (calls nothing). It refuses to write over a file that holds the reviewer's ratings, unless --force
// npm run sample -- plan-layout     where the plan's name stands against the price, for each claim of the saved India run that was refused because the plan's name is not in its quote (no AI, no network: counts only)
// RR-11 (docs/evals/DROPS-1.md, part B):
// npm run sample -- drops1          writes docs/evals/DROPS-1.md: the cause of every claim the checks dropped in the saved UK and India reports (and the bar 2 of every saved full report), from the saved runs (no AI, no network: counts only)
// LIVE (all but "results", "plan-layout", "drops1" and "lessons2-results"): it runs the same steps as the report page, in this process: the step routes' own code (src/lib/*/serve.ts) answers each request, so the server
// reads competitors' websites, the App Store, Hacker News and the web archive, and asks Groq. The keys come from process.env (npm loads .env.local into it) and are never
// printed. It needs no access code: a full run uses a random code that exists in this process only. Each run is saved in .cache/samples/ after every change, so a run that
// stops (the free allowance of a model is used up, the token cap is near) is continued by the same command. It never switches model. It prints the tokens it used.

const DIR = ".cache/samples";
const RESULTS = "docs/evals/SAMPLES-1-results.md";
const RESULTS_2 = "docs/evals/SAMPLES-2-results.md";
const RESULTS_3 = "docs/evals/SAMPLES-3-results.md";
const RESULTS_4 = "docs/evals/SAMPLES-4-results.md";
const RESULTS_LESSONS2 = "docs/evals/LESSONS-2-results.md";
const DROPS_1 = "docs/evals/DROPS-1.md";
const LESSONS2_RUN = (which: 1 | 2) => `${DIR}/lessons2-${which}.json`;
const VOICE4 = `${DIR}/voice4.json`;
const TAGCOST = `${DIR}/tagcost.json`;
const FROZEN = `${DIR}/voice3-texts.json`;
const VOICE3 = `${DIR}/voice3.json`;
const RECHECK = `${DIR}/recheck-history.json`;
const BRIEF = "brief";
const BRIEF_IDEA = "us-meeting-notes";
const USAGE = `Usage: npm run sample -- ${[...SAMPLES.map((s) => s.id), BRIEF, "results", "freeze-voice3", "recheck-history", "voice3", "results2", "count-tags", "voice4", "results3", "lessons2", "lessons2-fix", "lessons2-results", "plan-layout", "results4", "drops1"].join(" | ")}`;

type Saved = { run: RunRecord; seconds: Partial<Record<StepId, number>> };

const fileOf = (key: string) => `${DIR}/${key}.json`;
/** The raw answers of a run's asks, one line each (RR-09, part B1): local, git-ignored, never published. */
const answersOf = (key: string) => `${DIR}/${key}.answers.jsonl`;
function keepAnswer(file: string, entry: AskEntry): void {
  mkdirSync(DIR, { recursive: true });
  appendFileSync(file, `${JSON.stringify(entry)}\n`);
}
const load = (key: string): Saved | null => (existsSync(fileOf(key)) ? (JSON.parse(readFileSync(fileOf(key), "utf8")) as Saved) : null);
const save = (key: string, saved: Saved) => {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(fileOf(key), `${JSON.stringify(saved)}\n`);
};

/** Earlier attempts of a run, kept by `--again`: .cache/samples/<key>.attempt-1.json, ... */
const attemptsOf = (key: string) => (existsSync(DIR) ? readdirSync(DIR).filter((f) => f.startsWith(`${key}.attempt-`) && f.endsWith(".json")).sort() : []);

const n = (value: number) => value.toLocaleString("en-US");
const clock = (seconds: number) => `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;

/** The step routes, answered in this process by the code that answers them on the server. */
const HANDLERS: Record<string, (request: Request, deps: ServeDeps) => Promise<Response>> = {
  "/api/run/propose": handlePropose,
  "/api/run/check": handleCheck,
  "/api/run/confirm": handleConfirm,
  "/api/run/pages": handlePages,
  "/api/run/history": handleHistory,
  "/api/run/facts": handleFacts,
  "/api/run/reviews": handleReviews,
  "/api/run/tags": handleTags,
  "/api/run/offer": handleOffer,
  "/api/run/selling": handleSelling,
  "/api/run/lessons": handleLessons,
  "/api/run/verdict": handleVerdict,
};

function titleOf(key: string): string {
  return key === BRIEF ? `Free brief: ${sampleById(BRIEF_IDEA)!.title}` : sampleById(key)!.title;
}

async function make(key: string, again: boolean, publish: boolean): Promise<number> {
  const info = sampleById(key === BRIEF ? BRIEF_IDEA : key)!;
  const mode: Mode = key === BRIEF ? "brief" : "full";
  if (!optionalSetting("GROQ_API_KEY")) {
    console.error("GROQ_API_KEY is not set. Put it in .env.local (npm run sample loads that file).");
    return 1;
  }
  // A full run sends a code that only this process knows, and the same process checks it. No real access code is read.
  if (again && existsSync(fileOf(key))) {
    const kept = `${key}.attempt-${attemptsOf(key).length + 1}.json`;
    renameSync(fileOf(key), `${DIR}/${kept}`);
    console.log(`The saved run is kept as ${DIR}/${kept}; starting again from the proposals.`);
  }
  const code = mode === "full" ? randomBytes(12).toString("hex") : "";
  const deps = (): ServeDeps => ({
    ...realServeDeps(),
    accessCode: mode === "full" ? code : undefined,
    // One visitor, in one process: the limits that guard the open routes do not apply.
    checkLimiter: undefined,
    pagesLimiter: undefined,
    factsLimiter: undefined,
    historyLimiter: undefined,
    reviewsLimiter: undefined,
    tagsLimiter: undefined,
    lessonsLimiter: undefined,
    offerLimiter: undefined,
    sellingLimiter: undefined,
    verdictLimiter: undefined,
    onAnswer: (answer) => keepAnswer(answersOf(key), askEntry(answer, new Date())),
  });
  const fetcher: typeof fetch = async (input, init) => {
    const path = String(input);
    const handler = HANDLERS[path];
    if (!handler) return Response.json({ ok: false, kind: "failed", message: `No route ${path}.`, tokens: 0 }, { status: 404 });
    return handler(new Request(`http://sample.invalid${path}`, init), deps());
  };
  const api = createApi({ code: () => code, fetcher });

  // The run, and the seconds each step has run for, are kept in one file after every change.
  const saved: Saved = load(key) ?? { run: newRun({ id: newRunId(), idea: info.idea, countries: info.countries, mode, now: Date.now() }), seconds: {} };
  console.log(`${titleOf(key)} (${mode === "full" ? "full report" : "free brief"}, cap ${n(TOKEN_CAP[mode])} tokens)${load(key) ? ": continuing the saved run" : ""}`);
  const store: RunStore = {
    get: async () => saved.run,
    put: async (run) => {
      saved.run = run;
      save(key, saved);
    },
    list: async () => [saved.run],
  };

  const startedAt: Partial<Record<StepId, number>> = {};
  const seen: Partial<Record<StepId, string>> = {};
  const runner = createRunner({
    store,
    executors: createExecutors(api),
    onChange: (run) => {
      for (const def of STEPS) {
        const state = run.steps[def.id];
        if (state.status === "running" && startedAt[def.id] === undefined) startedAt[def.id] = Date.now();
        if (state.status !== "running" && startedAt[def.id] !== undefined) {
          saved.seconds[def.id] = (saved.seconds[def.id] ?? 0) + (Date.now() - startedAt[def.id]!) / 1000;
          delete startedAt[def.id];
          save(key, saved);
        }
        if (seen[def.id] !== state.status && state.status !== "running" && state.status !== "waiting") {
          console.log(`  ${def.label}: ${state.status}, ${n(state.tokens)} tokens, ${(saved.seconds[def.id] ?? 0).toFixed(0)} s${state.message ? `. ${state.message}` : ""}`);
        }
        seen[def.id] = state.status;
      }
    },
  });

  let run = saved.run;
  const stoppedBy = () => STEPS.find((def) => ["failed", "refused"].includes(run.steps[def.id].status));
  // A run that stopped is continued by trying the step that stopped once more; a new run starts at the first step.
  const first = stoppedBy();
  if (first) console.log(`  Trying "${first.label}" again.`);
  run = first ? await runner.retry(run, first.id) : await runner.advance(run);
  if (run.steps.confirm.status === "needs_you") {
    // The sample is not asked about: it takes the first competitors that passed the checks, as many as it needs (5 for a sample report, 3 for the free brief).
    const want = mode === "brief" ? CONFIRM_RANGE.brief.min : 5;
    const ticked = run.proposals.filter((p) => p.ticked && p.check.ok);
    const passed = run.proposals.filter((p) => p.check.ok && !ticked.includes(p));
    const chosen = [...ticked, ...passed].slice(0, want);
    if (chosen.length < CONFIRM_RANGE[mode].min) {
      console.log(`STOPPED: only ${chosen.length} competitors passed the checks; ${CONFIRM_RANGE[mode].min} are needed. The saved run is in ${fileOf(key)}. To ask for the proposals again (the saved run stays as an earlier attempt): npm run sample -- ${key} --again`);
      return 2;
    }
    run = { ...run, proposals: run.proposals.map((p) => ({ ...p, ticked: chosen.includes(p) })) };
    const { confirmed } = await api.confirm({ confirmed: chosen.map(confirmedOf) });
    console.log(`  Chose ${confirmed.length} competitors: ${confirmed.map((c) => c.product).join(", ")}`);
    run = await runner.complete(run, "confirm", { patch: { confirmed } });
  }

  const stats = statsOf(run, saved.seconds);
  console.log("");
  console.log(`Tokens used: ${n(stats.tokens)} of ${n(TOKEN_CAP[mode])}. Time: ${clock(stats.seconds)}.`);
  for (const m of stats.byModel) console.log(`  ${m.model}: ${n(m.tokens)} tokens in ${m.calls} calls${m.guessed > 0 ? ` (of which ${n(m.guessed)} ${GUESSED})` : ""}`);

  if (run.report) {
    if (key !== BRIEF) {
      // The rule of SAMPLES-3 and SAMPLES-4: the public file is replaced only by a run that met its bars. Otherwise the report is kept in the git-ignored folder and the reviewer decides (`--publish`).
      const decision = publishDecision(stats.bars);
      if (decision.publish || publish) {
        mkdirSync("public/samples", { recursive: true });
        writeFileSync(`public/samples/${key}.json`, exportReportJson(withoutCountedTexts(run.report), new Date()));
        console.log(`Written: public/samples/${key}.json (${run.report.claims.length} claims, ${run.report.lessons.length} lessons).${decision.publish ? "" : ` Published with --publish although it missed: ${decision.missed.join("; ")}.`}`);
      } else {
        mkdirSync(DIR, { recursive: true });
        writeFileSync(`${DIR}/${key}.report.json`, exportReportJson(run.report, new Date()));
        console.log(`NOT published: the run missed ${decision.missed.join("; ")}. The report is in ${DIR}/${key}.report.json (git-ignored); public/samples/${key}.json is unchanged. The reviewer decides; to publish it anyway: npm run sample -- ${key} --publish`);
      }
    } else console.log(`The free brief is made (${run.report.claims.length} claims, ${run.report.lessons.length} lessons). It is not published; its numbers go in the results.`);
    console.log(`Bars: quotes ${stats.bars.quotes}, dropped ${stats.bars.dropped} (${stats.dropped.share === null ? "n/a" : `${(stats.dropped.share * 100).toFixed(1)}%`}), tokens ${stats.bars.tokens}, time ${stats.bars.time}${mode === "full" ? `, lessons check ${stats.bars.lessonsCheck}` : ""}.`);
    return 0;
  }
  const stopped = stoppedBy();
  if (stopped) {
    console.log(`STOPPED at "${stopped.label}" (${run.steps[stopped.id].status}): ${run.steps[stopped.id].message}`);
    console.log(`What is done is saved in ${fileOf(key)}. To go on: npm run sample -- ${key}`);
    return 2;
  }
  console.log(`The run did not finish and nothing stopped it. The saved run is in ${fileOf(key)}. To go on: npm run sample -- ${key}`);
  return 2;
}

/** The runs saved under these keys, each with its earlier attempts, and the titles of the ones that were not run. */
function gather(keys: readonly string[]): { entries: ResultRun[]; notRun: string[] } {
  const entries: ResultRun[] = [];
  const notRun: string[] = [];
  for (const key of keys) {
    const saved = load(key);
    const attempts = attemptsOf(key).map((f) => {
      const earlier = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as Saved;
      const stats = statsOf(earlier.run, earlier.seconds);
      const stopped = STEPS.find((def) => ["failed", "refused", "needs_you"].includes(earlier.run.steps[def.id].status));
      // A run that waits at "Confirm competitors" with too few proposals left: say why each proposal did not pass.
      const why = new Map<string, number>();
      for (const p of earlier.run.proposals) if (!p.check.ok) why.set(p.check.reason, (why.get(p.check.reason) ?? 0) + 1);
      const reasons = [...why].map(([reason, count]) => `${reason} (${count})`).join(", ");
      const message = earlier.run.steps[stopped?.id ?? "propose"].message;
      return { finished: Boolean(earlier.run.report), tokens: stats.tokens, seconds: stats.seconds, note: stopped ? `"${stopped.label}" ${earlier.run.steps[stopped.id].status}: ${message || "too few proposals passed the checks"}${reasons ? `. Why the others did not pass: ${reasons}.` : ""}` : "not finished", competitors: earlier.run.proposals.filter((p) => p.check.ok).length };
    });
    if (saved) entries.push({ key, title: titleOf(key), run: saved.run, seconds: saved.seconds, attempts });
    else notRun.push(titleOf(key));
  }
  return { entries, notRun };
}

/** A results file that holds the reviewer's ratings is written by hand from then on: writing it again from the saved runs would erase them (RR-08, part A). */
function holdsRatingsFile(file: string, force: boolean): boolean {
  if (force || !existsSync(file) || !holdsRatings(readFileSync(file, "utf8"))) return false;
  console.error(`${file} holds the reviewer's ratings, which writing it again would erase, so nothing was written. To write it anyway: add --force.`);
  return true;
}

function writeResults(force = false): number {
  if (holdsRatingsFile(RESULTS, force)) return 1;
  const { entries, notRun } = gather([BRIEF, ...SAMPLES.map((s) => s.id)]);
  if (entries.length === 0) {
    console.log("No run is saved yet, so there is nothing to write.");
    return 1;
  }
  writeFileSync(RESULTS, renderSamplesResults(entries, new Date(), notRun));
  console.log(`Written: ${RESULTS} (${entries.length} runs${notRun.length ? `, not run: ${notRun.length}` : ""}).`);
  return 0;
}

// ── RR-07 (docs/evals/SAMPLES-2.md) ───────────────────────────────────────────────────────────────────────────────────

const readJson = <T>(file: string): T | null => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null);

/** The 30 texts of SAMPLES-1, kept before the US sample is made again. Calls nothing. */
function freezeVoice3(): number {
  if (existsSync(FROZEN)) {
    console.log(`${FROZEN} is already there: the 30 texts are kept as they are.`);
    return 0;
  }
  const runs = SAMPLES.map((s) => load(s.id)?.run).filter((run): run is RunRecord => run !== undefined && run.mode === "full" && Boolean(run.report));
  if (runs.length !== 3) {
    console.error(`The three saved reports of SAMPLES-1 are needed, and ${runs.length} were found.`);
    return 1;
  }
  const frozen = freezeTexts(runs);
  mkdirSync(DIR, { recursive: true });
  writeFileSync(FROZEN, `${JSON.stringify(frozen)}\n`);
  console.log(`Kept ${frozen.length} texts in ${FROZEN} (never committed).`);
  return 0;
}

/** The plan rule of RR-07 on the changes that SAMPLES-1 refused for a plan's name, in its US and UK runs. Reads the web archive; no AI, no tokens. */
async function recheckHistory(): Promise<number> {
  const wayback = createWaybackClient({ timeoutMs: 25_000, retryDelaysMs: [3_000] });
  const samples: RecheckSample[] = [];
  for (const id of ["us-meeting-notes", "uk-mtd-bookkeeping"]) {
    // The run of SAMPLES-1: the earliest saved run of this sample that made its report (after the US sample is made again, that is one of its earlier attempts).
    const finished = [fileOf(id), ...attemptsOf(id).map((f) => `${DIR}/${f}`)].map((file) => readJson<Saved>(file)).filter((saved): saved is Saved => saved !== null && Boolean(saved.run.report));
    const saved = finished.sort((a, b) => a.run.createdAt - b.run.createdAt)[0];
    if (!saved) {
      console.log(`${id}: no saved run that made its report.`);
      continue;
    }
    const run = saved.run;
    const refused = refusedByPlan(run, id);
    console.log(`${titleOf(id)}: ${refused.length} changes were refused because the plan's name is not in the quote.`);
    const textOf = async (copy: CopyInfo, domain: string): Promise<string | null> => {
      if (!copy.fromArchive) return run.evidence?.pages[domain]?.pages.find((page) => page.url === copy.url)?.text ?? null;
      const match = /^https:\/\/web\.archive\.org\/web\/(\d{14})\/(https?:\/\/.+)$/.exec(copy.url);
      if (!match) return null;
      const got = await wayback.read({ timestamp: match[1], original: match[2], capturedAt: copy.capturedAt });
      return got.ok && got.page.capturedAt === copy.capturedAt ? cutPageText(got.page.text).text : null;
    };
    const rechecked = await recheckRun(run, id, textOf);
    for (const r of rechecked) console.log(`  ${r.competitor} (${r.page}, ${r.older.slice(0, 10)} to ${r.newer.slice(0, 10)}): ${r.outcome}. ${r.why}`);
    samples.push({ sample: id, title: titleOf(id), rechecked, bar: barTwoAfter(run, id, rechecked) });
  }
  mkdirSync(DIR, { recursive: true });
  writeFileSync(RECHECK, `${JSON.stringify(samples)}\n`);
  for (const s of samples) console.log(`${s.title}: bar 2 was ${s.bar.dropped} of ${s.bar.written}; ${s.bar.standing} of ${s.rechecked.length} would now stand, so ${s.bar.droppedAfter} of ${s.bar.written} (post hoc).`);
  console.log("Tokens used: 0 (the web archive was read; no AI).");
  return 0;
}

/** A budget for a run that only tags texts: the cap goes to the model that the job "tagging" names, and the other models are given no allowance. */
function taggingBudget(label: string, cap: number, ledger: Ledger) {
  const used = (model: string) => () => tokensOf(ledger.usage(model));
  return createBudget([
    { label, limit: cap, used: () => tokensOf(ledger.total()) },
    ...Object.values(MODELS).map((model) => ({ label: `${label} on ${model}`, limit: model === MODEL_FOR_JOB.tagging ? cap : 0, used: used(model), model })),
  ]);
}

/** Tags the frozen texts with the step's own code: VOICE-3 (RR-07) and VOICE-4 (RR-08) are this, at two times. Saves the result in `file`. */
async function tagFrozen(name: string, file: string, cap: number): Promise<number> {
  const apiKey = optionalSetting("GROQ_API_KEY");
  if (!apiKey) {
    console.error("GROQ_API_KEY is not set. Put it in .env.local (npm run sample loads that file).");
    return 1;
  }
  const frozen = readJson<FrozenText[]>(FROZEN);
  if (!frozen) {
    console.error("Run `npm run sample -- freeze-voice3` first.");
    return 1;
  }
  const earlier = readJson<{ result: Voice3Result }>(file);
  if (earlier && earlier.result.stopped === null) {
    console.log(`${name} was run already and its result is kept in ${file}. Delete that file by hand to run it again.`);
    return 0;
  }
  const ledger = new Ledger();
  const budget = taggingBudget(name, cap, ledger);
  const ai = createGroqClient({ apiKey, ledger, budget, timeoutMs: ROUTE_AI_LIMITS.timeoutMs, maxWaitMs: MAX_WAIT_MS, onWait: (message) => console.log(message) });
  console.log(`${name}: tagging on ${MODEL_FOR_JOB.tagging}, cap ${n(cap)} tokens.`);
  const result = await runVoice3(ai, frozen, () => Date.now(), (line) => console.log(`  ${line}`));
  mkdirSync(DIR, { recursive: true });
  writeFileSync(file, `${JSON.stringify({ result, tokens: tokensOf(ledger.total()), usage: ledger.toJSON(), model: MODEL_FOR_JOB.tagging })}\n`);
  console.log("Tokens used:");
  for (const line of ledger.lines()) console.log(`  ${line}`);
  console.log(`Tokens used in all: ${n(tokensOf(ledger.total()))}${guessedNote(ledger.total())} of ${n(cap)}. Time: ${clock(result.seconds)}. ${result.texts.filter((t) => t.now).length} of ${result.texts.length} texts tagged.`);
  if (result.stopped) {
    console.log(`STOPPED: ${result.stopped}. What is done is saved in ${file}. To go on: npm run sample -- ${name === "VOICE-3" ? "voice3" : "voice4"}`);
    return 2;
  }
  return 0;
}

/** VOICE-3 (RR-07, docs/evals/SAMPLES-2.md): the frozen texts tagged again with the sentences of RR-07, part B3, within 20,000 tokens. It was run once, on gpt-oss-20b, and its result is kept. */
const voice3 = (): Promise<number> => tagFrozen("VOICE-3", VOICE3, VOICE3_CAP);

/** VOICE-4 (RR-08, docs/evals/SAMPLES-3.md): the same texts tagged with RR-08 part B1, on the model of the job "tagging", within 20,000 tokens. */
const voice4 = (): Promise<number> => tagFrozen("VOICE-4", VOICE4, VOICE4_CAP);

/** What the tags step would send for the three saved full reports, counted (no AI, no network), and kept before the runs of SAMPLES-3 change the saved runs. */
function countTags(): number {
  if (existsSync(TAGCOST)) {
    console.log(`${TAGCOST} is there already: what the saved reports would cost was counted before the runs, and is kept.`);
    return 0;
  }
  const entries: TagCostEntry[] = [];
  for (const id of ["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]) {
    const saved = load(id);
    if (!saved || !saved.run.report) {
      console.log(`${id}: no saved run that made its report.`);
      continue;
    }
    const cost = countTagging(saved.run);
    entries.push({ key: id, title: titleOf(id), cost, total: statsOf(saved.run, saved.seconds).tokens });
    console.log(`${titleOf(id)}: ${n(cost.texts)} texts in ${n(cost.requests)} requests; counted ${n(cost.promptNow + cost.answer)} tokens (no thinking); the saved run measured ${cost.measured === null ? "nothing" : n(cost.measured)} for the tags step, of ${n(statsOf(saved.run, saved.seconds).tokens)} in all.`);
  }
  mkdirSync(DIR, { recursive: true });
  writeFileSync(TAGCOST, `${JSON.stringify(entries)}\n`);
  console.log("Tokens used: 0 (nothing was asked of the AI).");
  return 0;
}

/** docs/evals/SAMPLES-2-results.md, from the runs saved so far, VOICE-3 and the re-check. Calls nothing. */
function writeResults2(force = false): number {
  if (holdsRatingsFile(RESULTS_2, force)) return 1;
  const { entries, notRun } = gather([BRIEF, "us-meeting-notes"]);
  const voice = readJson<{ result: Voice3Result; tokens: number }>(VOICE3);
  const recheck = readJson<RecheckSample[]>(RECHECK);
  const extra: string[] = [];
  // Each run beside the run of SAMPLES-1: the earliest saved run of the same key that made its report (it is now one of the earlier attempts).
  const compared: Compared[] = [];
  for (const entry of entries) {
    const finished = attemptsOf(entry.key)
      .map((f) => readJson<Saved>(`${DIR}/${f}`))
      .filter((saved): saved is Saved => saved !== null && Boolean(saved.run.report))
      .sort((a, b) => a.run.createdAt - b.run.createdAt);
    if (finished[0] && entry.run.report) compared.push({ title: entry.title, before: { key: entry.key, title: entry.title, run: finished[0].run, seconds: finished[0].seconds }, after: entry, watch: entry.key === "us-meeting-notes" ? "Gong" : undefined });
  }
  if (compared.length > 0) extra.push(...renderComparison(compared));
  if (voice) {
    extra.push(...renderVoice3(voice.result));
    extra.push(`VOICE-3 used ${n(voice.tokens)} of ${n(VOICE3_CAP)} tokens, all on \`openai/gpt-oss-20b\`.`, "");
  } else extra.push("## VOICE-3: the 30 texts of SAMPLES-1, tagged again", "", "Not run yet.", "");
  if (recheck) extra.push(...renderRecheck(recheck));
  else extra.push("## The plan rule re-checked on the saved runs (post hoc, rule written after the results)", "", "Not run yet.", "");
  const title = "# Sample reports and the free brief, again: results (RR-07, part C)";
  const intro = `Written by \`npm run sample -- results2\` on ${new Date().toISOString().slice(0, 10)}. The checks, the bars and the caps are in \`docs/evals/SAMPLES-2.md\`, written before any live call. The bars are those of [SAMPLES-1](SAMPLES-1.md); the results of that check are in [SAMPLES-1-results.md](SAMPLES-1-results.md). This file holds counts, names and the report's own words (each claim's quote is at most 300 characters and is in the report file). No page text, no keys, no raw run data.`;
  writeFileSync(RESULTS_2, renderSamplesResults(entries, new Date(), notRun, { title, intro, tags: false, extra }));
  console.log(`Written: ${RESULTS_2} (${entries.length} runs${notRun.length ? `, not run: ${notRun.length}` : ""}${voice ? ", VOICE-3" : ""}${recheck ? ", the re-check" : ""}).`);
  return 0;
}

/** The tokens and the texts tagged of a saved VOICE-3 or VOICE-4 run, for the rule. */
const measureOf = (saved: { result: Voice3Result; tokens: number } | null): VoiceMeasure | null =>
  saved ? { tokens: saved.tokens, tagged: saved.result.texts.filter((t) => t.now !== null).length, texts: saved.result.texts.length, stopped: saved.result.stopped } : null;

/** docs/evals/SAMPLES-3-results.md, from the runs saved so far, the counted cost of tagging, VOICE-3 and VOICE-4. Calls nothing. */
function writeResults3(force = false): number {
  if (holdsRatingsFile(RESULTS_3, force)) return 1;
  const { entries, notRun } = gather(["in-gst-billing", "uk-mtd-bookkeeping"]);
  const voice3Saved = readJson<{ result: Voice3Result; tokens: number }>(VOICE3);
  const voice4Saved = readJson<{ result: Voice3Result; tokens: number; model?: string }>(VOICE4);
  const counted = readJson<TagCostEntry[]>(TAGCOST) ?? [];
  // Each run beside the run of SAMPLES-1: the earliest saved run of the same key that made its report (it is now one of the earlier attempts).
  const compared: Compared[] = [];
  for (const entry of entries) {
    const finished = attemptsOf(entry.key)
      .map((f) => readJson<Saved>(`${DIR}/${f}`))
      .filter((saved): saved is Saved => saved !== null && Boolean(saved.run.report))
      .sort((a, b) => a.run.createdAt - b.run.createdAt);
    if (finished[0] && entry.run.report) compared.push({ title: entry.title, before: { key: entry.key, title: entry.title, run: finished[0].run, seconds: finished[0].seconds }, after: entry });
  }
  const extra: string[] = [];
  if (compared.length > 0) extra.push(...renderComparison(compared));
  if (entries.length > 0) extra.push(...renderLessonsDropped(entries), ...renderTaggedBy(entries));
  if (counted.length > 0) extra.push(...renderTaggingDecision(counted, measureOf(voice3Saved), measureOf(voice4Saved), voice4Saved?.model ?? MODEL_FOR_JOB.tagging));
  else extra.push("## The tagging model: what it costs, and whether the larger one fits", "", "Not counted yet.", "");
  if (voice4Saved) {
    extra.push(...renderVoice4(voice4Saved.result, voice3Saved?.result ?? null, voice4Saved.model ?? MODEL_FOR_JOB.tagging));
    extra.push(`VOICE-4 used ${n(voice4Saved.tokens)} of ${n(VOICE4_CAP)} tokens, all on \`${voice4Saved.model ?? MODEL_FOR_JOB.tagging}\`.`, "");
  } else extra.push("## VOICE-4: the 30 texts, tagged with RR-08 part B1", "", "Not run yet.", "");
  const title = "# The India and UK samples again, and VOICE-4: results (RR-08, part C)";
  const intro = `Written by \`npm run sample -- results3\` on ${new Date().toISOString().slice(0, 10)}. The checks, the bars and the caps are in \`docs/evals/SAMPLES-3.md\`, written before any live call. The bars are those of [SAMPLES-1](SAMPLES-1.md); the results of that check are in [SAMPLES-1-results.md](SAMPLES-1-results.md). This file holds counts, names and the report's own words (each claim's quote is at most 300 characters and is in the report file). No page text, no keys, no raw run data.`;
  writeFileSync(RESULTS_3, renderSamplesResults(entries, new Date(), notRun, { title, intro, tags: false, extra }));
  console.log(`Written: ${RESULTS_3} (${entries.length} runs${notRun.length ? `, not run: ${notRun.length}` : ""}${voice4Saved ? ", VOICE-4" : ""}${counted.length ? ", the counted cost of tagging" : ""}).`);
  return 0;
}

// ── RR-09 (docs/evals/LESSONS-2.md): why the India lessons fail ──────────────────────────────────────────────────────────────────

/** docs/evals/LESSONS-2-results.md, from the two runs kept so far. Calls nothing. */
/** The lessons asks that the sample runs kept (RR-09, part B1): the same step in other runs, read by the same rule and shown apart. */
function lessonsSeen(): AlsoSeen[] {
  return ["in-gst-billing", "uk-mtd-bookkeeping", "us-meeting-notes", BRIEF]
    .filter((key) => existsSync(answersOf(key)))
    .map((key) => ({ sample: key === BRIEF ? "free brief" : titleOf(key), entries: parseAsks(readFileSync(answersOf(key), "utf8")).filter((e) => e.label.startsWith("lessons")) }));
}

function writeLessons2Results(): number {
  const first = readJson<Lessons2Run>(LESSONS2_RUN(1));
  const second = readJson<Lessons2Run>(LESSONS2_RUN(2));
  const saved = load(LESSONS2_SAMPLE);
  const counted = saved ? countAsk(lessonsInputOf(saved.run)) : undefined;
  const alsoSeen = lessonsSeen();
  writeFileSync(RESULTS_LESSONS2, `${renderLessons2(first, second, new Date().toISOString().slice(0, 10), counted, alsoSeen).join("\n")}\n`);
  console.log(`Written: ${RESULTS_LESSONS2}${first ? ", run 1" : ""}${second ? ", run 2" : ""}.`);
  return 0;
}

/**
 * LESSONS-2: the lessons step alone, on the evidence that the saved India run kept, through the step's own code (`writeLessons`, as the lessons route calls it). One run, within 20,000 tokens, and the
 * answers of every ask are kept with their finish reason and tokens. Run 2 is the same on the fix, and only when the rule named one.
 */
async function lessons2(which: 1 | 2): Promise<number> {
  const apiKey = optionalSetting("GROQ_API_KEY");
  if (!apiKey) {
    console.error("GROQ_API_KEY is not set. Put it in .env.local (npm run sample loads that file).");
    return 1;
  }
  const file = LESSONS2_RUN(which);
  const earlier = readJson<Lessons2Run>(file);
  if (earlier && earlier.entries.length > 0) {
    console.log(`LESSONS-2 run ${which} was run already and its answers are kept in ${file}. Delete that file by hand to run it again.`);
    return 0;
  }
  if (which === 2) {
    // Run 2 is made when the rule reads run 1 as R1, or (RR-10, answer to RR-09 question 1) the first lessons ask that a sample run kept as R1.
    const reading = fixReading(readJson<Lessons2Run>(LESSONS2_RUN(1)), lessonsSeen());
    if (!reading.allowed) {
      console.error(`Run 2 is made only when the rule reads run 1, or a sample run's first lessons ask, as R1. ${reading.because} Nothing was asked.`);
      return 1;
    }
    console.log(`Run 2 is made: ${reading.because}`);
  }
  const saved = load(LESSONS2_SAMPLE);
  if (!saved) {
    console.error(`The saved run ${fileOf(LESSONS2_SAMPLE)} is needed.`);
    return 1;
  }
  const input = lessonsInputOf(saved.run);
  const count = countAsk(input);
  console.log(`LESSONS-2, run ${which}: ${input.items.length} entries (${count.shown} shown), the ask is about ${n(count.askSize)} tokens. Cap ${n(LESSONS2_CAP)}.`);

  const ledger = new Ledger();
  const used = (model: string) => () => tokensOf(ledger.usage(model));
  // Qwen writes the lessons and the small model checks them; the larger model is not part of this step, so it is given no allowance.
  const budget = createBudget([
    { label: "LESSONS-2", limit: LESSONS2_CAP, used: () => tokensOf(ledger.total()) },
    ...Object.values(MODELS).map((model) => ({ label: `LESSONS-2 on ${model}`, limit: model === MODELS.gptOss120b ? 0 : LESSONS2_CAP, used: used(model), model })),
  ]);
  const entries: AskEntry[] = [];
  const started = Date.now();
  const ai = createGroqClient({
    apiKey,
    ledger,
    budget,
    timeoutMs: LESSONS_AI_LIMITS.timeoutMs,
    maxWaitMs: MAX_WAIT_MS,
    onWait: (message) => console.log(message),
    onAnswer: (answer) => {
      const entry = askEntry(answer, new Date());
      entries.push(entry);
      const t = entry.tokens;
      console.log(`  ask ${entries.length}: ${entry.label}, try ${entry.attempt}, finish reason ${entry.finishReason ?? "none"}, ${entry.usable ? "usable" : "not usable"}; input ${t.input ?? "?"}, thinking ${t.thinking ?? "?"}${t.thinkingFrom === "estimated" ? " (estimated)" : ""}, answer ${t.answer ?? "?"} tokens`);
    },
  });
  let result: Lessons2Run["result"] = null;
  let error: string | null = null;
  try {
    result = await writeLessons({ ai, mode: "full", idea: input.idea, countryNames: input.countryNames, names: input.names, items: input.items, limits: { timeoutMs: LESSONS_AI_LIMITS.timeoutMs } });
  } catch (e) {
    error = e instanceof Error ? e.message : "The step failed.";
  }
  const run: Lessons2Run = { at: new Date().toISOString(), seconds: (Date.now() - started) / 1000, entries, tokens: tokensOf(ledger.total()), usage: ledger.toJSON(), result, error };
  // A run that got no answer at all (a network trouble, the day's allowance) is not kept, so that the same command can be run again.
  if (entries.length > 0) {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(file, `${JSON.stringify(run)}\n`);
  }
  console.log("Tokens used:");
  for (const line of ledger.lines()) console.log(`  ${line}`);
  console.log(`Tokens used in all: ${n(run.tokens)}${guessedNote(ledger.total())} of ${n(LESSONS2_CAP)}. Time: ${clock(run.seconds)}.`);
  if (entries.length === 0) {
    console.log(`No answer came back: ${error ?? "nothing was asked"}. Nothing was kept; the same command can be run again.`);
    return 2;
  }
  const verdict = diagnose(entries);
  console.log(`The rule reads run ${which} as ${verdict.rule}. ${verdict.because}`);
  console.log(error ? `The step stopped: ${error}` : `The step finished: ${result?.lessons.length ?? 0} lessons kept, ${result?.rejected.length ?? 0} dropped.`);
  writeLessons2Results();
  return error ? 2 : 0;
}

/** What became of the India run since RR-08, read from the saved run (RR-10, part C): the lessons step now asks with thinking off ([LESSONS-2](LESSONS-2.md)), so the stopped run is carried on once. */
function indiaNote(): string[] {
  const saved = load("in-gst-billing");
  const lines = ["## India: carried on in RR-10", ""];
  if (!saved) return [...lines, "No saved India run.", ""];
  const step = saved.run.steps.lessons;
  lines.push("The India run of RR-08 stopped at the lessons step, which failed again on the saved evidence in [LESSONS-2](LESSONS-2.md) (run 1: both tries refused by Groq as not valid JSON, with no count). RR-10 turned thinking off for that step; [LESSONS-2 run 2](LESSONS-2-results.md) finished on the same evidence. By [SAMPLES-4](SAMPLES-4.md) (the section added in RR-10) the stopped run is carried on once by the same command, and a fresh run is made only if that fails.", "");
  if (saved.run.report) lines.push(`The run was carried on and made its report. The lessons step: ${step.status}, ${step.message}`, "");
  else lines.push(`**The run is not finished.** The lessons step is \`${step.status}\`: ${step.message || "no message"} The command to go on, when the allowance of \`qwen/qwen3.8-27b\` is back: \`npm run sample -- in-gst-billing\`. The India sample's public file is not replaced.`, "");
  return lines;
}

/** docs/evals/SAMPLES-4-results.md (RR-09, part D), from the runs saved so far and the answers kept for them. Calls nothing. */
function writeResults4(force = false): number {
  if (holdsRatingsFile(RESULTS_4, force)) return 1;
  const keys = ["in-gst-billing", "uk-mtd-bookkeeping"];
  const { entries, notRun } = gather(keys);
  // Each run beside the run of SAMPLES-1: the earliest saved run of the same key that made its report (it is now one of the earlier attempts).
  const compared: Compared[] = [];
  for (const entry of entries) {
    const finished = attemptsOf(entry.key)
      .map((file) => readJson<Saved>(`${DIR}/${file}`))
      .filter((saved): saved is Saved => saved !== null && Boolean(saved.run.report))
      .sort((a, b) => a.run.createdAt - b.run.createdAt);
    if (finished[0] && entry.run.report) compared.push({ title: entry.title, before: { key: entry.key, title: entry.title, run: finished[0].run, seconds: finished[0].seconds }, after: entry });
  }
  const extra: string[] = [];
  if (compared.length > 0) extra.push(...renderComparison(compared));
  if (entries.length > 0) extra.push(...renderLessonsDropped(entries), ...renderTaggedBy(entries));
  const asks = keys.flatMap((key) => (existsSync(answersOf(key)) ? parseAsks(readFileSync(answersOf(key), "utf8")) : []));
  extra.push(...renderFailedAsks("## Asks that failed in the runs of this check (RR-09, part B1)", asks));
  extra.push(...indiaNote());
  const title = "# The India and UK samples, finished: results (RR-09, part D; carried on in RR-10, part C)";
  const intro = `Written by \`npm run sample -- results4\` on ${new Date().toISOString().slice(0, 10)}. The checks, the bars and the caps are in \`docs/evals/SAMPLES-4.md\`, written before any live call. The bars are those of [SAMPLES-1](SAMPLES-1.md); the results of the check before this one are in [SAMPLES-3-results.md](SAMPLES-3-results.md). This file holds counts, names and the report's own words (each claim's quote is at most 300 characters and is in the report file). No page text, no keys, no raw run data.`;
  writeFileSync(RESULTS_4, renderSamplesResults(entries, new Date(), notRun, { title, intro, tags: false, extra }));
  console.log(`Written: ${RESULTS_4} (${entries.length} runs${notRun.length ? `, not run: ${notRun.length}` : ""}).`);
  return 0;
}

/** RR-11, part B: docs/evals/DROPS-1.md from every saved full report that made its report (the SAMPLES-1 run of each idea and the newest run). Calls nothing. */
function writeDrops1(): number {
  const inputs: DropsInput[] = [];
  const prefixes: Record<string, string> = { "us-meeting-notes": "us", "in-gst-billing": "in", "uk-mtd-bookkeeping": "uk" };
  for (const info of SAMPLES) {
    const finished = attemptsOf(info.id)
      .map((file) => readJson<Saved>(`${DIR}/${file}`))
      .filter((saved): saved is Saved => saved !== null && Boolean(saved.run.report))
      .sort((a, b) => a.run.createdAt - b.run.createdAt);
    const now = load(info.id);
    const first = finished[0];
    if (first) inputs.push({ key: info.id, title: info.title, label: "first run, SAMPLES-1", prefix: `${prefixes[info.id]}-old`, run: first.run, listed: false });
    if (now?.run.report) inputs.push({ key: info.id, title: info.title, label: "newest run", prefix: prefixes[info.id], run: now.run, listed: info.id !== "us-meeting-notes" });
  }
  if (inputs.length === 0) {
    console.error(`No saved full report was found in ${DIR}.`);
    return 1;
  }
  writeFileSync(DROPS_1, renderDrops1(inputs, new Date().toISOString().slice(0, 10)));
  console.log(`Written: ${DROPS_1} (${inputs.length} saved reports read). Tokens used: 0 (no AI, no network).`);
  return 0;
}

/** RR-09, part C: for each claim or change of the saved India run that was refused because the plan's name is not in its quote, where does the plan's name stand against the price? Counts only. */
function planLayoutCommand(): number {
  const saved = load(LESSONS2_SAMPLE);
  const evidence = saved?.run.evidence;
  if (!evidence) {
    console.error(`The saved run ${fileOf(LESSONS2_SAMPLE)} is needed.`);
    return 1;
  }
  console.log("| Competitor | Where it was refused | Plan (as the AI named it) | Page | Quote at lines | Layout |");
  console.log("|---|---|---|---|---|---|");
  let rows = 0;
  for (const [domain, facts] of Object.entries(evidence.facts)) {
    const pages = evidence.pages[domain]?.pages ?? [];
    const refused = [
      ...facts.dropped.filter((d) => d.reason === "plan_not_in_quote").map((d) => ({ where: "facts", plan: /^The (.+?) plan/.exec(d.text)?.[1] ?? "", quote: d.quote ?? "" })),
      ...(evidence.history?.[domain]?.dropped ?? []).filter((d) => d.reason === "plan_not_in_quote").map((d) => ({ where: "history (the new price)", plan: "plan", quote: d.after ?? "" })),
    ];
    for (const r of refused) {
      const found = pages.map((p) => ({ page: p, layout: planLayout(p.text, r.quote, r.plan) })).find((x) => x.layout !== null);
      rows++;
      console.log(`| ${facts.competitor} | ${r.where} | ${r.where === "facts" ? r.plan : "the word \"plan\""} | ${found ? found.page.kind : "none"} | ${found?.layout ? found.layout.quoteAt.join("-") : "n/a"} | ${describeLayout(found?.layout ?? null)}${found?.layout?.lineAbove ? `; the line above the quote has ${found.layout.lineAbove.chars} characters${found.layout.lineAbove.amount ? " and an amount" : ", no amount"}` : ""} |`);
    }
  }
  console.log(`\n${rows} refusals read. Tokens used: 0 (no AI, no network).`);
  return 0;
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const again = args.includes("--again");
  const key = args.find((a) => !a.startsWith("--"));
  if (!key) {
    console.error(USAGE);
    return 1;
  }
  if (key === "results") return writeResults(args.includes("--force"));
  if (key === "results2") return writeResults2(args.includes("--force"));
  if (key === "results3") return writeResults3(args.includes("--force"));
  if (key === "results4") return writeResults4(args.includes("--force"));
  if (key === "plan-layout") return planLayoutCommand();
  if (key === "drops1") return writeDrops1();
  if (key === "lessons2") return lessons2(1);
  if (key === "lessons2-fix") return lessons2(2);
  if (key === "lessons2-results") return writeLessons2Results();
  if (key === "count-tags") return countTags();
  if (key === "voice4") return voice4();
  if (key === "freeze-voice3") return freezeVoice3();
  if (key === "recheck-history") return recheckHistory();
  if (key === "voice3") return voice3();
  if (key === BRIEF || sampleById(key)) return make(key, again, args.includes("--publish"));
  console.error(USAGE);
  return 1;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    // Never print more than the message: an error from a request can name a header or an address.
    console.error(error instanceof Error ? error.message : "The run failed.");
    process.exit(1);
  },
);
