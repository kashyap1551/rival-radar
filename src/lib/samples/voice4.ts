import { MODEL_FOR_JOB } from "../ai/models";
import { cutAtWord } from "../day0/text";
import { VOICE3_BAR, VOICE3_CAP, type FrozenText, type Voice3Result } from "./voice3";

// VOICE-4 (RR-08, docs/evals/SAMPLES-3.md): the same 30 texts as VOICE-3 and SAMPLES-1, tagged again with the step's code as RR-08 part B1 made it: the larger model and the one new sentence.
// The texts are tagged by `runVoice3` (src/lib/samples/voice3.ts), which uses the step's own tagging code and so whatever model the job "tagging" names. This file holds what is new: the bar, the
// reviewer's judgement of VOICE-3, and the table that shows the tags of SAMPLES-1, of VOICE-3 and of now side by side.

export const VOICE4_CAP = 20_000;
/** The bar for the reviewer, written before the run, and the same as VOICE-3's. */
export const VOICE4_BAR = VOICE3_BAR;

/** The reviewer's judgement of each text in VOICE-3 (docs/evals/SAMPLES-2-results.md, 2026-12-07): 19 right, 9 weak, 2 wrong. */
const WEAK = new Set([2, 3, 6, 7, 14, 24, 25, 26, 27]);
const WRONG = new Set([13, 19]);
export const judgedInVoice3 = (n: number): "right" | "weak" | "wrong" => (WRONG.has(n) ? "wrong" : WEAK.has(n) ? "weak" : "right");

export { VOICE3_CAP };

type Tagged = { topics: string[]; sentiment: string; about: boolean };

const cell = (value: string) => value.replace(/\s+/g, " ").replace(/\|/g, "/").trim();
const tags = (t: Tagged | null) => (t ? `${t.topics.join(", ")}; ${t.sentiment}; ${t.about ? "about the product" : "not about the product"}` : "no tag");
const same = (a: Tagged | null, b: Tagged | null) => a !== null && b !== null && a.sentiment === b.sentiment && a.about === b.about && [...a.topics].sort().join() === [...b.topics].sort().join();

/** The 30 texts with their tags now beside those of VOICE-3, for the table. `before`: the tags of SAMPLES-1, kept with each frozen text. */
export type Voice4Row = FrozenText & { voice3: Tagged | null; now: Tagged | null };

export function voice4Rows(now: Voice3Result, voice3: Voice3Result | null): Voice4Row[] {
  return now.texts.map((t) => ({ ...t, voice3: voice3?.texts.find((v) => v.n === t.n)?.now ?? null }));
}

/** The table of VOICE-4. The reviewer's column is left blank: only the reviewer judges the tags. */
export function renderVoice4(now: Voice3Result, voice3: Voice3Result | null, model: string = MODEL_FOR_JOB.tagging): string[] {
  const rows = voice4Rows(now, voice3);
  const tagged = rows.filter((r) => r.now !== null).length;
  const changedFromVoice3 = rows.filter((r) => r.now !== null && r.voice3 !== null && !same(r.now, r.voice3)).length;
  const changedFromSamples1 = rows.filter((r) => r.now !== null && !same(r.now, r.before)).length;
  return [
    "## VOICE-4: the 30 texts, tagged with RR-08 part B1",
    "",
    `The same 30 texts as VOICE-3 and SAMPLES-1, tagged by the step's own code on \`${model}\`, with the sentence "If the text names a topic, give that topic, even when the text is mostly praise." added to the instructions of RR-07. The bar, for the reviewer: at least ${VOICE4_BAR.right} right and at most ${VOICE4_BAR.wrong} wrong (VOICE-3 was 19 right, 9 weak, 2 wrong; SAMPLES-1 16, 11, 3). The builder has not judged them.`,
    "",
    `${tagged} of ${rows.length} texts got a tag; ${changedFromVoice3} differ from their VOICE-3 tags and ${changedFromSamples1} from their SAMPLES-1 tags (topics, tone or "about the product"). Time: ${now.seconds.toFixed(0)} s.${rows.length - tagged > 0 ? ` ${rows.length - tagged} could not be tagged.` : ""}${now.stopped ? ` STOPPED: ${cell(now.stopped)}` : ""}`,
    ...(now.notes.length > 0 ? ["", ...now.notes.map((note) => `- ${cell(note)}`)] : []),
    "",
    "| # | Competitor | Text | SAMPLES-1 tags | VOICE-3 tags | Judged in VOICE-3 | Tags now | Reviewer (right, weak or wrong) |",
    "|---|---|---|---|---|---|---|---|",
    ...rows.map((r) => `| ${r.n} | ${cell(r.competitor)} | ${cell(cutAtWord(r.text.text.replace(/\s+/g, " ").trim(), 300))} | ${tags(r.before)} | ${tags(r.voice3)} | ${judgedInVoice3(r.n)} | ${tags(r.now)} | |`),
    "",
  ];
}
