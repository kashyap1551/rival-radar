import { numberPages, type NumberedPage } from "../facts/lines";
import { hasAmount, planInQuote } from "../facts/rules";
import type { PageRecord } from "../facts/types";
import type { CopyInfo } from "../history/types";
import { DROP_TEXT, HISTORY_PAGES } from "../history/types";
import { amountsIn, HEADING_CHARS, judgeChange, NAME_LINES_UP, type DraftChange } from "../history/judge";
import type { RunRecord } from "../run/types";
import { statsOf } from "./stats";

// The re-check of the plan rule (RR-07, part B1; docs/evals/SAMPLES-2.md). Post hoc: the rule was written after the results of SAMPLES-1, and the saved runs do not keep what the AI
// pointed at or the text of the archive copies, so the saved answers are rebuilt as far as they can be:
//   - each change that was refused for "the plan's name is not in the quote" is found again in its two copies by its saved quotes;
//   - the plan is the heading line (at most 60 characters, no amount) within 3 lines above the price whose words stand in the change's own sentence;
//   - the change is judged again by `judgeChange`, with every other rule as it was.
// The copies are read again from the web archive (free, no AI) by whoever calls this; a copy that cannot be read again leaves its changes "not re-checked". No file here is written.

/** A change that the plan rule refused, as the saved run holds it. */
export type Refusal = { sample: string; competitor: string; domain: string; page: "home" | "pricing"; older: string; newer: string; text: string; before: string; after: string };

export type Rechecked = Refusal & {
  /** "kept" and "held" would now stand (a held price change is not dropped); "refused" is refused again; "not_rechecked" could not be rebuilt. */
  outcome: "kept" | "held" | "refused" | "not_rechecked";
  why: string;
  plan?: string;
  beforeQuote?: string;
  afterQuote?: string;
};

export const standsNow = (r: Pick<Rechecked, "outcome">): boolean => r.outcome === "kept" || r.outcome === "held";

/** The changes of a saved run that were refused because the plan's name is not in the quote. */
export function refusedByPlan(run: RunRecord, sample: string): Refusal[] {
  const out: Refusal[] = [];
  for (const c of run.confirmed ?? []) {
    const work = run.evidence?.historyWork?.[c.domain];
    for (const result of work?.results ?? []) {
      const [page, older, newer] = result.key.split("|");
      for (const item of result.items) {
        const j = item.judged;
        if (j.kind === "refused" && j.reason === "plan_not_in_quote" && j.before !== undefined && j.after !== undefined) {
          out.push({ sample, competitor: c.product, domain: c.domain, page: page as Refusal["page"], older, newer, text: item.text, before: j.before, after: j.after });
        }
      }
    }
  }
  return out;
}

const space = (text: string) => text.replace(/\s+/g, " ").trim();

/** The first and last line (their numbers in the numbered pages) of the shortest run of lines of one copy whose words hold the quote, or null. */
export function locate(copy: NumberedPage, quote: string): [number, number] | null {
  const wanted = space(quote);
  if (!wanted) return null;
  const lines = copy.lines.map(space);
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i]) continue;
    let run = "";
    for (let j = i; j < lines.length; j++) {
      if (!lines[j]) continue;
      run = run ? `${run} ${lines[j]}` : lines[j];
      if (run.includes(wanted)) {
        // The quote starts in line i: the same words without that line do not hold it.
        const rest = lines.slice(i + 1, j + 1).filter(Boolean).join(" ");
        if (j === i || !rest.includes(wanted)) return [copy.first + i, copy.first + j];
        break;
      }
      if (run.length > wanted.length + 300) break;
    }
  }
  return null;
}

/** The plan's name as the page writes it: the nearest heading above the price whose words are in the change's own sentence. Null when there is none. */
export function guessPlan(copy: NumberedPage, firstLine: number, sentence: string): string | null {
  let seen = 0;
  for (let k = firstLine - copy.first - 1; k >= 0 && seen < NAME_LINES_UP; k--) {
    const line = space(copy.lines[k]);
    if (!line) continue;
    seen++;
    if (hasAmount(line)) return null;
    if (line.length <= HEADING_CHARS && planInQuote(line, sentence)) return line;
  }
  return null;
}

export type CopyText = (copy: CopyInfo, domain: string) => Promise<string | null>;

/** Judges each refusal again with the rule of RR-07, part B1. `textOf` gives the saved text of a copy (read again from the archive, or kept by the run). */
export async function recheckRun(run: RunRecord, sample: string, textOf: CopyText): Promise<Rechecked[]> {
  const all = refusedByPlan(run, sample);
  const out: Rechecked[] = [];
  for (const domain of new Set(all.map((r) => r.domain))) {
    const mine = all.filter((r) => r.domain === domain);
    const copies = run.evidence?.historyWork?.[domain]?.plan.copies ?? [];
    const records: PageRecord[] = [];
    const missing: string[] = [];
    for (const kind of HISTORY_PAGES.filter((k) => mine.some((r) => r.page === k))) {
      for (const copy of copies.filter((c) => c.page === kind).sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))) {
        const text = await textOf(copy, domain);
        if (text === null) missing.push(`${kind} ${copy.capturedAt.slice(0, 10)}`);
        else records.push({ kind, url: copy.url, capturedAt: copy.capturedAt, text, fromArchive: copy.fromArchive, lang: "en" });
      }
    }
    const numbered = numberPages(records);
    for (const refusal of mine) out.push(recheckOne(refusal, numbered, missing));
  }
  return out;
}

function recheckOne(refusal: Refusal, numbered: readonly NumberedPage[], missing: readonly string[]): Rechecked {
  const not = (why: string): Rechecked => ({ ...refusal, outcome: "not_rechecked", why });
  const older = numbered.find((n) => n.page.kind === refusal.page && n.page.capturedAt === refusal.older);
  const newer = numbered.find((n) => n.page.kind === refusal.page && n.page.capturedAt === refusal.newer);
  if (!older || !newer) return not(`a copy of the pair could not be read again (${missing.join(", ") || "not found"})`);
  const [b, a] = [locate(older, refusal.before), locate(newer, refusal.after)];
  if (!b || !a) return not("its saved quote was not found again in the copy");
  if (amountsIn(refusal.before).length === 0 || amountsIn(refusal.after).length === 0) return { ...refusal, outcome: "refused", why: "not a price change, so the rule for a plan's name above a price does not apply" };
  const plan = guessPlan(older, b[0], refusal.text);
  if (!plan) return { ...refusal, outcome: "refused", why: "no plan name stands as a heading within 3 lines above the price" };
  // The words of each side are its own saved quote, so that every number of a side is in its quote; the sentence is the AI's own.
  const draft: DraftChange = { kind: "price", text: refusal.text, plan, before_text: refusal.before, after_text: refusal.after, before_first: b[0], before_last: b[1], after_first: a[0], after_last: a[1] };
  const judged = judgeChange(draft, numbered, { older, newer });
  const incomplete = missing.length > 0 ? ` (${missing.length} other ${missing.length === 1 ? "copy" : "copies"} of this competitor could not be read again, which can change a price change's last check)` : "";
  if (judged.kind === "refused") return { ...refusal, outcome: "refused", why: `${DROP_TEXT[judged.reason]}${incomplete}`, plan };
  const change = judged.change;
  return { ...refusal, outcome: judged.kind, why: judged.kind === "held" ? `${judged.change.why}${incomplete}` : `all the rules of the code${incomplete}`, plan, beforeQuote: change.before.quote, afterQuote: change.after.quote };
}

export type BarTwo = { sample: string; written: number; dropped: number; share: number | null; standing: number; droppedAfter: number; shareAfter: number | null };

/** Bar 2 of SAMPLES-1 (at most 10% dropped) as it was, and as it would be if the changes that would now stand had not been dropped. */
export function barTwoAfter(run: RunRecord, sample: string, rechecked: readonly Rechecked[]): BarTwo {
  const { written, dropped, share } = statsOf(run).dropped;
  const standing = rechecked.filter(standsNow).length;
  const droppedAfter = Math.max(0, dropped - standing);
  return { sample, written, dropped, share, standing, droppedAfter, shareAfter: written > 0 ? droppedAfter / written : null };
}

export type RecheckSample = { sample: string; title: string; rechecked: Rechecked[]; bar: BarTwo };

const cell = (value: string) => value.replace(/\s+/g, " ").replace(/\|/g, "/").trim();
const pct = (value: number | null) => (value === null ? "not tested" : `${(value * 100).toFixed(1)}%`);
const OUTCOME = { kept: "would stand", held: "would stand, held back by Rule 5 (not counted yet)", refused: "still refused", not_rechecked: "not re-checked" } as const;

/** The section of the results file for B1's re-check: the numbers beside SAMPLES-1's, then each change. Labelled post hoc, as the round file asks. */
export function renderRecheck(samples: readonly RecheckSample[]): string[] {
  const lines = [
    "## The plan rule re-checked on the saved runs (post hoc, rule written after the results)",
    "",
    "The rule of RR-07, part B1 (a price change may stand when the plan's name is a heading at most 3 lines above the price, with no other plan's name or price between them) was written after the results of SAMPLES-1. The saved runs do not keep the lines that the AI pointed at or the text of the archive copies, so each change that was refused for \"the plan's name is not in the quote\" was rebuilt: its two copies were read again from the web archive (no AI, no tokens), its two saved quotes were found again in them, the plan was taken to be the heading above the price whose words are in the change's own sentence, and the change was judged again with every other rule as it was. A change that cannot be rebuilt is counted as still dropped. These numbers are an estimate of what the rule does on the same changes, not a new run; the US sample is run again in this round for the real figure.",
    "",
    "| Sample | Refused for the plan's name | Would now stand | Still refused | Not re-checked | Bar 2 in SAMPLES-1 | Bar 2 now (post hoc) |",
    "|---|---|---|---|---|---|---|",
  ];
  for (const s of samples) {
    const count = (outcome: Rechecked["outcome"]) => s.rechecked.filter((r) => r.outcome === outcome).length;
    lines.push(`| ${cell(s.title)} | ${s.rechecked.length} | ${s.bar.standing} | ${count("refused")} | ${count("not_rechecked")} | ${s.bar.dropped} of ${s.bar.written} (${pct(s.bar.share)}) | ${s.bar.droppedAfter} of ${s.bar.written} (${pct(s.bar.shareAfter)}), ${s.bar.shareAfter !== null && s.bar.shareAfter <= 0.1 ? "would pass" : "would still fail"} |`);
  }
  lines.push("");
  for (const s of samples) {
    if (s.rechecked.length === 0) continue;
    lines.push(`### ${cell(s.title)}`, "", "| Competitor | Page | Copies | The change | Plan taken | Now | Why |", "|---|---|---|---|---|---|---|");
    for (const r of s.rechecked) lines.push(`| ${cell(r.competitor)} | ${r.page} | ${r.older.slice(0, 10)} and ${r.newer.slice(0, 10)} | ${cell(r.text)} | ${r.plan ? cell(r.plan) : "none"} | ${OUTCOME[r.outcome]} | ${cell(r.why)} |`);
    lines.push("");
  }
  return lines;
}
