import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { optionalSetting } from "../src/lib/config";
import { handleFacts, handlePages } from "../src/lib/facts/serve";
import { handleHistory } from "../src/lib/history/serve";
import { realServeDeps } from "../src/lib/intake/deps";
import { handleCheck, handleConfirm, handlePropose, type ServeDeps } from "../src/lib/intake/serve";
import { CONFIRM_RANGE, confirmedOf, TOKEN_CAP, type Mode } from "../src/lib/intake/types";
import { handleOffer } from "../src/lib/offer/serve";
import { exportReportJson } from "../src/lib/report/file";
import { handleLessons } from "../src/lib/report/serve";
import { createApi } from "../src/lib/run/api";
import { createExecutors } from "../src/lib/run/executors";
import { createRunner, newRun, newRunId } from "../src/lib/run/runner";
import type { RunStore } from "../src/lib/run/store";
import { STEPS } from "../src/lib/run/steps";
import type { RunRecord, StepId } from "../src/lib/run/types";
import { renderSamplesResults, type ResultRun } from "../src/lib/samples/results";
import { SAMPLES, sampleById } from "../src/lib/samples/list";
import { statsOf } from "../src/lib/samples/stats";
import { handleSelling } from "../src/lib/selling/serve";
import { handleReviews, handleTags } from "../src/lib/voice/serve";

// npm run sample -- <id>      makes one sample report (docs/evals/SAMPLES-1.md) and writes it to public/samples/<id>.json: us-meeting-notes | in-gst-billing | uk-mtd-bookkeeping
// npm run sample -- brief     makes the free brief on the US idea (3 competitors, no reviews, openai/gpt-oss-120b only). It is not published; its numbers go in the results.
// npm run sample -- <id> --again   keeps the saved run as an earlier attempt (its tokens stay in the results) and starts the report again from the proposals
// npm run sample -- results   writes docs/evals/SAMPLES-1-results.md from the runs saved so far (calls nothing)
// LIVE (all but "results"): it runs the same steps as the report page, in this process: the step routes' own code (src/lib/*/serve.ts) answers each request, so the server
// reads competitors' websites, the App Store, Hacker News and the web archive, and asks Groq. The keys come from process.env (npm loads .env.local into it) and are never
// printed. It needs no access code: a full run uses a random code that exists in this process only. Each run is saved in .cache/samples/ after every change, so a run that
// stops (the free allowance of a model is used up, the token cap is near) is continued by the same command. It never switches model. It prints the tokens it used.

const DIR = ".cache/samples";
const RESULTS = "docs/evals/SAMPLES-1-results.md";
const BRIEF = "brief";
const BRIEF_IDEA = "us-meeting-notes";
const USAGE = `Usage: npm run sample -- ${[...SAMPLES.map((s) => s.id), BRIEF, "results"].join(" | ")}`;

type Saved = { run: RunRecord; seconds: Partial<Record<StepId, number>> };

const fileOf = (key: string) => `${DIR}/${key}.json`;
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
};

function titleOf(key: string): string {
  return key === BRIEF ? `Free brief: ${sampleById(BRIEF_IDEA)!.title}` : sampleById(key)!.title;
}

async function make(key: string, again: boolean): Promise<number> {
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
  for (const m of stats.byModel) console.log(`  ${m.model}: ${n(m.tokens)} tokens in ${m.calls} calls`);

  if (run.report) {
    if (key !== BRIEF) {
      mkdirSync("public/samples", { recursive: true });
      writeFileSync(`public/samples/${key}.json`, exportReportJson(run.report, new Date()));
      console.log(`Written: public/samples/${key}.json (${run.report.claims.length} claims, ${run.report.lessons.length} lessons).`);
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

function writeResults(): number {
  const keys = [BRIEF, ...SAMPLES.map((s) => s.id)];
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
      return { tokens: stats.tokens, seconds: stats.seconds, note: stopped ? `"${stopped.label}" ${earlier.run.steps[stopped.id].status}: ${message || "too few proposals passed the checks"}${reasons ? `. Why the others did not pass: ${reasons}.` : ""}` : "not finished", competitors: earlier.run.proposals.filter((p) => p.check.ok).length };
    });
    if (saved) entries.push({ key, title: titleOf(key), run: saved.run, seconds: saved.seconds, attempts });
    else notRun.push(titleOf(key));
  }
  if (entries.length === 0) {
    console.log("No run is saved yet, so there is nothing to write.");
    return 1;
  }
  writeFileSync(RESULTS, renderSamplesResults(entries, new Date(), notRun));
  console.log(`Written: ${RESULTS} (${entries.length} runs${notRun.length ? `, not run: ${notRun.length}` : ""}).`);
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
  if (key === "results") return writeResults();
  if (key === BRIEF || sampleById(key)) return make(key, again);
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
