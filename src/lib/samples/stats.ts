import { guessedOf, mergeUsage, tokensOf, type LedgerData } from "../ai/ledger";
import { cutAtWord } from "../day0/text";
import type { SavedText, Tag } from "../day0/types";
import { seededRandom } from "../eval/voice";
import { containsQuote } from "../evidence/verify";
import { TOKEN_CAP, type Mode } from "../intake/types";
import { STEPS } from "../run/steps";
import type { RunRecord, StepId, StepStatus } from "../run/types";
import { evidenceOf } from "../report/assemble";

// What a finished (or stopped) sample run shows, counted by code from the saved run (docs/evals/SAMPLES-1.md, RR-06 part E). Pure: `scripts/sample.ts` reads the files and writes the
// results; the numbers come from here, so that a test can check them on an invented run. Nothing in this file calls the network or the AI.

/** The bars of docs/evals/SAMPLES-1.md. */
export const BARS = {
  /** Bar 4, in seconds. */
  seconds: { full: 25 * 60, brief: 5 * 60 },
  /** Bar 2. */
  maxDropped: 0.1,
} as const;

/** The seed of the 30 tags listed for the reviewer, as in docs/evals/VOICE-2.md. */
export const TAGS_SEED = 20_261_206;
export const TAGS_LISTED = 30;
const TEXT_CHARS = 300;

export type StepStats = { id: StepId; label: string; status: StepStatus; tokens: number; seconds: number };

export type DroppedTally = { source: string; written: number; refusedByCode: number; supportNo: number; held: number };

export type RunStats = {
  mode: Mode;
  idea: string;
  steps: StepStats[];
  tokens: number;
  /** `guessed`: the tokens among them that the client counted itself because Groq gave no count (RR-10). */
  byModel: { model: string; calls: number; tokens: number; guessed: number }[];
  seconds: number;
  /** Bar 1: the shown claims whose page the run kept (facts, features, and changes whose newer words stand on the page as read), and how many of them are found again in it. */
  quotes: { shown: number; checkable: number; found: number; notFound: string[]; onArchiveCopies: number };
  /**
   * Bar 2. `written` is what the AI wrote; `dropped` is what the checks took out (refused by code, support check "no", and set aside when the evidence was checked again).
   * Bar 2 is also reported as two numbers (RR-12, part A, answer to RR-11 question 2): `planRefused`, the claims the plan rules refused (the plan's name not in the quote, or no plan
   * named), and `rest`, every other drop. The bar itself is the share of all of them and has not changed.
   */
  dropped: { written: number; dropped: number; setAside: number; share: number | null; byStep: DroppedTally[]; refusedByCodeShare: number | null; planRefused: number; rest: number; planRefusedShare: number | null; restShare: number | null };
  /** Bar 5: the lessons check ran (its counts are kept and it left no note that it could not be made). Null when there is no lessons step result. */
  lessonsCheck: { ran: boolean; checked: { yes: number; partly: number; no: number; unanswered: number } | null; note: string | null; lessons: number } | null;
  bars: { quotes: boolean | null; dropped: boolean | null; tokens: boolean; time: boolean; lessonsCheck: boolean | null };
};

const share = (part: number, whole: number): number | null => (whole > 0 ? part / whole : null);

/** The reasons of the plan rules: the plan a claim names is not in its quote, or a plan claim names none. The same words in the facts step and the history step. */
export const PLAN_RULES: readonly string[] = ["plan_not_in_quote", "plan_not_named"];

/** How many claims of a saved run the plan rules refused (RR-12): the first of the two numbers of bar 2. Counted from the records of what was refused. */
export function planRefusedCount(run: RunRecord): number {
  let count = 0;
  for (const c of run.confirmed ?? []) {
    for (const d of run.evidence?.facts[c.domain]?.dropped ?? []) if (PLAN_RULES.includes(d.reason)) count++;
    for (const d of run.evidence?.history?.[c.domain]?.dropped ?? []) if (PLAN_RULES.includes(d.reason)) count++;
    for (const d of run.evidence?.offer?.[c.domain]?.dropped ?? []) if (PLAN_RULES.includes(d.reason)) count++;
  }
  return count;
}

/**
 * Whether a finished sample report may replace its public file (docs/evals/SAMPLES-3.md and SAMPLES-4.md, RR-10): only when every bar that could be tested is met. A bar that could not be
 * tested (null) does not block; a bar that is missed does, and the reviewer decides. `--publish` on the command overrides this, for the reviewer's decision.
 */
export function publishDecision(bars: RunStats["bars"]): { publish: boolean; missed: string[] } {
  const names: Record<keyof RunStats["bars"], string> = { quotes: "bar 1 (every shown claim has a found quote)", dropped: "bar 2 (at most 10% dropped)", tokens: "bar 3 (tokens)", time: "bar 4 (time)", lessonsCheck: "bar 5 (the lessons check ran)" };
  const missed = (Object.keys(names) as (keyof RunStats["bars"])[]).filter((key) => bars[key] === false).map((key) => names[key]);
  return { publish: missed.length === 0, missed };
}

/** The numbers of a run. `seconds`: the time each step ran for, as the script measured it (a step that was continued after a stop adds up). */
export function statsOf(run: RunRecord, seconds: Partial<Record<StepId, number>> = {}): RunStats {
  const steps: StepStats[] = STEPS.map((def) => ({ id: def.id, label: def.label, status: run.steps[def.id].status, tokens: run.steps[def.id].tokens, seconds: seconds[def.id] ?? 0 }));
  const tokens = steps.reduce((sum, step) => sum + step.tokens, 0);
  const usage: LedgerData = steps.reduce((all, step) => mergeUsage(all, run.steps[step.id].usage), {} as LedgerData);
  const byModel = Object.entries(usage)
    .map(([model, u]) => ({ model, calls: u.calls, tokens: tokensOf(u), guessed: guessedOf(u) }))
    .sort((a, b) => b.tokens - a.tokens);
  const total = steps.reduce((sum, step) => sum + step.seconds, 0);

  // Bar 1: look for each shown claim's words once more in the page the run kept for its address. A change rests on two copies, and the older ones come from the web archive,
  // whose text the run does not keep: those are counted apart (the history step found them when it copied them).
  const report = run.report;
  const pageTexts = new Map<string, string>();
  for (const read of Object.values(run.evidence?.pages ?? {})) for (const page of read.pages) pageTexts.set(page.url, page.text);
  let checkable = 0;
  let found = 0;
  let onArchiveCopies = 0;
  const notFound: string[] = [];
  for (const claim of report?.claims ?? []) {
    const text = pageTexts.get(claim.sourceUrl);
    if (text === undefined) {
      onArchiveCopies++;
      continue;
    }
    checkable++;
    if (containsQuote(text, claim.quote)) found++;
    else notFound.push(`${claim.id}: ${claim.competitor}`);
  }

  // Bar 2: what the checks took out of what the AI wrote.
  const tally: DroppedTally[] = [];
  const confirmed = run.confirmed ?? [];
  const add = (source: string, written: number, refusedByCode: number, supportNo: number, held = 0) => tally.push({ source, written, refusedByCode, supportNo, held });
  let facts = [0, 0, 0];
  let offer = [0, 0, 0];
  let history = [0, 0, 0, 0];
  let roles = [0, 0];
  for (const c of confirmed) {
    const f = run.evidence?.facts[c.domain]?.counts;
    if (f) facts = [facts[0] + f.aiClaims, facts[1] + f.refusedByCode, facts[2] + f.support.no];
    const o = run.evidence?.offer?.[c.domain]?.counts;
    if (o) offer = [offer[0] + o.aiClaims, offer[1] + o.refusedByCode, offer[2] + o.support.no];
    const h = run.evidence?.history?.[c.domain]?.counts;
    if (h) history = [history[0] + h.aiChanges, history[1] + h.refusedByCode, 0, history[3] + h.held];
    const s = run.evidence?.selling?.[c.domain]?.counts;
    if (s) roles = [roles[0] + s.aiRoles, roles[1] + s.refusedByCode];
  }
  add("Facts", facts[0], facts[1], facts[2]);
  add("Changes over time", history[0], history[1], 0, history[3]);
  add("Features", offer[0], offer[1], offer[2]);
  add("Open roles", roles[0], roles[1], 0);
  const setAside = report ? evidenceOf(run).setAside.length : 0;
  const written = tally.reduce((sum, t) => sum + t.written, 0);
  const refused = tally.reduce((sum, t) => sum + t.refusedByCode, 0);
  const dropped = refused + tally.reduce((sum, t) => sum + t.supportNo, 0) + setAside;
  const droppedShare = share(dropped, written);
  const planRefused = planRefusedCount(run);

  // Bar 5.
  const lessons = run.evidence?.lessons;
  const lessonsCheck = lessons ? { ran: lessons.checked !== undefined && !lessons.checkNote, checked: lessons.checked ?? null, note: lessons.checkNote ?? null, lessons: lessons.lessons.length } : null;

  return {
    mode: run.mode,
    idea: run.idea,
    steps,
    tokens,
    byModel,
    seconds: total,
    quotes: { shown: report?.claims.length ?? 0, checkable, found, notFound, onArchiveCopies },
    dropped: { written, dropped, setAside, share: droppedShare, byStep: tally, refusedByCodeShare: share(refused, written), planRefused, rest: dropped - planRefused, planRefusedShare: share(planRefused, written), restShare: share(dropped - planRefused, written) },
    lessonsCheck,
    bars: {
      quotes: report && checkable > 0 ? found === checkable : null,
      dropped: droppedShare === null ? null : droppedShare <= BARS.maxDropped,
      tokens: tokens <= TOKEN_CAP[run.mode],
      time: total <= BARS.seconds[run.mode],
      lessonsCheck: lessonsCheck ? lessonsCheck.ran : null,
    },
  };
}

// ── The 30 tags the reviewer judges ─────────────────────────────────────────────────────────────────────────────────────

export type SampledTag = { competitor: string; source: "appstore" | "hn"; date: string; url: string; rating: number | null; text: string; topics: string[]; sentiment: string; about: boolean };

/** A text that got a tag, with the text as it was read (RR-07: VOICE-3 tags the same texts again). */
export type TaggedPick = { sample: string; competitor: string; domain: string; text: SavedText & { source: "appstore" | "hn" }; tag: Tag };

/** `n` of the texts that got a tag, drawn at random with a fixed seed from all of them (as src/lib/eval/voice.ts does). The same draw for the same runs, whatever it is used for. */
export function drawTagged(runs: readonly RunRecord[], n = TAGS_LISTED, seed = TAGS_SEED): TaggedPick[] {
  const pool: TaggedPick[] = [];
  for (const run of runs) {
    for (const c of run.confirmed ?? []) {
      const read = run.evidence?.reviews?.[c.domain];
      const tagOf = new Map((run.evidence?.voice?.[c.domain]?.tags ?? []).map((tag) => [tag.textId, tag]));
      for (const text of read?.texts ?? []) {
        const tag = tagOf.get(text.id);
        if (tag) pool.push({ sample: run.idea, competitor: c.product, domain: c.domain, text, tag });
      }
    }
  }
  const random = seededRandom(seed);
  return pool
    .map((pick, index) => ({ pick, index, key: random() }))
    .sort((a, b) => a.key - b.key || a.index - b.index)
    .slice(0, n)
    .map((s) => s.pick);
}

/** `n` of the texts that got a tag, drawn at random with a fixed seed from all of them (as src/lib/eval/voice.ts does), each cut at a word. The builder does not judge them. */
export function sampleTags(runs: readonly RunRecord[], n = TAGS_LISTED, seed = TAGS_SEED): (SampledTag & { sample: string })[] {
  return drawTagged(runs, n, seed).map(({ sample, competitor, text, tag }) => ({
    sample,
    competitor,
    source: text.source,
    date: text.date,
    url: text.url,
    rating: text.rating,
    text: cutAtWord(text.text.replace(/\s+/g, " ").trim(), TEXT_CHARS),
    topics: tag.topics,
    sentiment: tag.sentiment,
    about: tag.about,
  }));
}
