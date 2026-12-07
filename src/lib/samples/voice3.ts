import { type GroqClient } from "../ai/groq";
import { cutAtWord } from "../day0/text";
import type { SavedText } from "../day0/types";
import type { RunRecord } from "../run/types";
import { tagBatch } from "../voice/tag";
import { drawTagged, TAGS_LISTED, TAGS_SEED } from "./stats";

// VOICE-3 (RR-07, docs/evals/SAMPLES-2.md): the 30 texts that the reviewer judged for SAMPLES-1, tagged again with the four sentences of RR-07, part B3. The texts are drawn once, before the
// US sample is made again (its saved run is then another), and kept under .cache/samples/ (never committed): the same texts, the same competitor names, the same batches as the step tags them in.

export const VOICE3_CAP = 20_000;
/** The bar for the reviewer, written before the run: at least this many right and at most this many wrong. */
export const VOICE3_BAR = { right: 24, wrong: 1 } as const;

type Tagged = { topics: string[]; sentiment: string; about: boolean };

export type FrozenText = {
  /** 1 to 30: the number of the text in the table of docs/evals/SAMPLES-1-results.md. */
  n: number;
  competitor: string;
  text: SavedText & { source: "appstore" | "hn" };
  /** The tags it got in SAMPLES-1. */
  before: Tagged;
};

/** The reviewer's judgement of each text in SAMPLES-1 (docs/evals/SAMPLES-1-results.md, 2026-12-07): 16 right, 11 weak, 3 wrong. */
const WEAK = new Set([2, 5, 7, 14, 17, 18, 20, 21, 22, 26, 29]);
const WRONG = new Set([6, 23, 30]);
export const judgedInSamples1 = (n: number): "right" | "weak" | "wrong" => (WRONG.has(n) ? "wrong" : WEAK.has(n) ? "weak" : "right");

/** The 30 texts of SAMPLES-1, from its three saved full reports, in the order of its table. */
export function freezeTexts(runs: readonly RunRecord[]): FrozenText[] {
  return drawTagged(runs, TAGS_LISTED, TAGS_SEED).map((pick, i) => ({
    n: i + 1,
    competitor: pick.competitor,
    text: pick.text,
    before: { topics: [...pick.tag.topics], sentiment: pick.tag.sentiment, about: pick.tag.about },
  }));
}

export type Voice3Text = FrozenText & { now: Tagged | null };
export type Voice3Result = { texts: Voice3Text[]; stopped: string | null; notes: string[]; seconds: number };

/** Tags the frozen texts again, one request for each competitor and source (as the step does), on the model the step uses. Stops cleanly when the AI stops; what is tagged stays. */
export async function runVoice3(ai: Pick<GroqClient, "chat">, frozen: readonly FrozenText[], now: () => number, log: (line: string) => void = () => undefined): Promise<Voice3Result> {
  const started = now();
  const found = new Map<number, Tagged>();
  const notes: string[] = [];
  let stopped: string | null = null;
  const groups = new Map<string, FrozenText[]>();
  for (const f of frozen) groups.set(`${f.competitor}|${f.text.source}`, [...(groups.get(`${f.competitor}|${f.text.source}`) ?? []), f]);
  for (const members of groups.values()) {
    const [competitor, source] = [members[0].competitor, members[0].text.source];
    log(`Tagging ${members.length} ${source === "appstore" ? "reviews" : "comments"} of ${competitor}`);
    try {
      const batch = await tagBatch(ai, { competitor, source, texts: members.map((m) => m.text) });
      for (const tag of batch.tags) {
        const member = members.find((m) => m.text.id === tag.textId);
        if (member) found.set(member.n, { topics: [...tag.topics], sentiment: tag.sentiment, about: tag.about });
      }
      if (batch.failed) notes.push(`${competitor}: ${batch.failed}`);
    } catch (error) {
      stopped = error instanceof Error ? error.message : "The AI stopped.";
      break;
    }
  }
  return { texts: frozen.map((f) => ({ ...f, now: found.get(f.n) ?? null })), stopped, notes, seconds: (now() - started) / 1000 };
}

const cell = (value: string) => value.replace(/\s+/g, " ").replace(/\|/g, "/").trim();
const tags = (t: Tagged | null) => (t ? `${t.topics.join(", ")}; ${t.sentiment}; ${t.about ? "about the product" : "not about the product"}` : "no tag");
const same = (a: Tagged, b: Tagged | null) => b !== null && a.sentiment === b.sentiment && a.about === b.about && [...a.topics].sort().join() === [...b.topics].sort().join();

/** The table of VOICE-3: each text with its tags then and now, and the reviewer's judgement of then. The column for the reviewer's judgement of now is left blank. */
export function renderVoice3(result: Voice3Result): string[] {
  const changed = result.texts.filter((t) => t.now !== null && !same(t.before, t.now)).length;
  const untagged = result.texts.filter((t) => t.now === null).length;
  return [
    "## VOICE-3: the 30 texts of SAMPLES-1, tagged again",
    "",
    `The same 30 texts (the table of [SAMPLES-1-results.md](SAMPLES-1-results.md)), tagged again by the step's own code with the four sentences of RR-07, part B3. The bar, for the reviewer: at least ${VOICE3_BAR.right} right and at most ${VOICE3_BAR.wrong} wrong. The builder has not judged them.`,
    "",
    `${result.texts.length - untagged} of ${result.texts.length} texts got a tag; ${changed} of them differ from their SAMPLES-1 tags (topics, tone or "about the product"). Time: ${result.seconds.toFixed(0)} s.${untagged > 0 ? ` ${untagged} could not be tagged.` : ""}${result.stopped ? ` STOPPED: ${cell(result.stopped)}` : ""}`,
    ...(result.notes.length > 0 ? ["", ...result.notes.map((note) => `- ${cell(note)}`)] : []),
    "",
    "| # | Competitor | Text | SAMPLES-1 tags | Judged in SAMPLES-1 | Tags now | Reviewer (right, weak or wrong) |",
    "|---|---|---|---|---|---|---|",
    ...result.texts.map((t) => `| ${t.n} | ${cell(t.competitor)} | ${cell(cutAtWord(t.text.text.replace(/\s+/g, " ").trim(), 300))} | ${tags(t.before)} | ${judgedInSamples1(t.n)} | ${tags(t.now)} | |`),
    "",
  ];
}
