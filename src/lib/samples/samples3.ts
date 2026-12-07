import { TOKEN_CAP } from "../intake/types";
import { REPEATS_ANOTHER } from "../report/lessons";
import type { ResultRun } from "./results";
import { renderTagCost, type TagCost } from "./tagcost";
import { VOICE4_CAP } from "./voice4";

// The parts of the results file of SAMPLES-3 (RR-08) that are new: the cost of tagging counted before any call, the rule that decides whether the larger tagging model fits, and the lessons
// that were dropped for making the same point as another lesson. Counts only; pure; nothing here calls the network or the AI.

/** One saved full report, as the counting step kept it before the runs: what its tags step would send, counted, and the tokens of the whole run. */
export type TagCostEntry = { key: string; title: string; cost: TagCost; /** The tokens of the whole run, all steps. */ total: number };

export type Projection = { title: string; total: number; tagTokens: number; projectedTag: number; projectedTotal: number; cap: number; fits: boolean };

/**
 * What a saved full report would have cost with the tags written by the larger model, scaled by what VOICE-4 measured against VOICE-3 on the same 30 texts: the tokens of the report, with the
 * tags step's tokens multiplied by `ratio`. An estimate, not a run. A report with no measured tags step is projected at its own total.
 */
export function project(entries: readonly TagCostEntry[], ratio: number, cap: number = TOKEN_CAP.full): Projection[] {
  return entries.map((e) => {
    const tag = e.cost.measured ?? 0;
    const projectedTag = Math.round(tag * ratio);
    const projectedTotal = e.total - tag + projectedTag;
    return { title: e.title, total: e.total, tagTokens: tag, projectedTag, projectedTotal, cap, fits: projectedTotal <= cap };
  });
}

/** What VOICE-3 and VOICE-4 measured, for the rule. */
export type VoiceMeasure = { tokens: number; tagged: number; texts: number; stopped: string | null };

export type Verdict = { fits: boolean; ratio: number | null; projections: Projection[]; reasons: string[] };

/**
 * The rule of docs/evals/SAMPLES-3.md, written before any call. The larger tagging model fits when VOICE-4 tagged all 30 texts without stopping, within its own cap, and each of the three full
 * reports, projected with the tags step scaled by VOICE-4's tokens over VOICE-3's, stays within the report's cap (150,000 tokens). Otherwise the small model stays and the reviewer decides.
 */
export function decide(entries: readonly TagCostEntry[], voice3: VoiceMeasure | null, voice4: VoiceMeasure | null): Verdict {
  const reasons: string[] = [];
  if (!voice3 || voice3.tokens <= 0) return { fits: false, ratio: null, projections: [], reasons: ["VOICE-3's tokens are not known, so no projection can be made."] };
  if (!voice4) return { fits: false, ratio: null, projections: [], reasons: ["VOICE-4 was not run."] };
  const ratio = voice4.tokens / voice3.tokens;
  const projections = project(entries, ratio);
  if (voice4.stopped) reasons.push(`VOICE-4 stopped: ${voice4.stopped}`);
  if (voice4.tagged < voice4.texts) reasons.push(`VOICE-4 tagged ${voice4.tagged} of ${voice4.texts} texts.`);
  if (voice4.tokens > VOICE4_CAP) reasons.push(`VOICE-4 used ${voice4.tokens.toLocaleString("en-US")} tokens, over its cap of ${VOICE4_CAP.toLocaleString("en-US")}.`);
  for (const p of projections) if (!p.fits) reasons.push(`${p.title} would use about ${p.projectedTotal.toLocaleString("en-US")} tokens, over the cap of ${p.cap.toLocaleString("en-US")}.`);
  if (projections.length === 0) reasons.push("No saved full report was counted.");
  return { fits: reasons.length === 0, ratio, projections, reasons };
}

const n = (value: number) => value.toLocaleString("en-US");

/** A results file whose text says the reviewer rated it (RR-08, part A) is written by hand from then on: writing it again from the saved runs would erase the ratings. */
export const holdsRatings = (text: string): boolean => /\*\*(?:Rated|Judged) by the reviewer/.test(text);

/** The section of the results about the cost of tagging: counted for each saved full report, and the rule's verdict. */
export function renderTaggingDecision(entries: readonly TagCostEntry[], voice3: VoiceMeasure | null, voice4: VoiceMeasure | null, model: string): string[] {
  const verdict = decide(entries, voice3, voice4);
  const lines: string[] = [
    "## The tagging model: what it costs, and whether the larger one fits",
    "",
    "Counted before any call (no AI): what the tags step sends for the texts of each saved full report, with the instructions of RR-07 and with the new sentence, beside the tokens that the saved run measured for that step. The counts are the client's own estimate (about 4 characters a token) of the words sent and of the words of the answer that the saved tags make, so they are a floor: the thinking that the model does before it answers is counted by Groq and cannot be counted here. What the thinking costs on the larger model is what VOICE-4 measures (live) against VOICE-3 on the same 30 texts.",
    "",
  ];
  for (const e of entries) lines.push(...renderTagCost(e.title, e.cost));
  lines.push("### The rule, and what it says", "");
  lines.push(
    "The rule was written in `docs/evals/SAMPLES-3.md` before any call: the larger model fits when VOICE-4 tagged all 30 texts without stopping and within its cap of 20,000 tokens, and each of the three full reports, with its tags step scaled by VOICE-4's tokens over VOICE-3's, stays within the report's cap of 150,000 tokens.",
    "",
  );
  if (verdict.ratio === null) {
    lines.push(`**No verdict.** ${verdict.reasons.join(" ")}`, "");
    return lines;
  }
  lines.push(
    `VOICE-3 (\`openai/gpt-oss-20b\`): ${n(voice3!.tokens)} tokens. VOICE-4 (\`${model}\`): ${n(voice4!.tokens)} tokens. The ratio is ${verdict.ratio.toFixed(2)}.`,
    "",
    "| Report | Tokens in its run | Of them, the tags step | The tags step, scaled | The report, projected | Cap | Within it |",
    "|---|---|---|---|---|---|---|",
    ...verdict.projections.map((p) => `| ${p.title} | ${n(p.total)} | ${n(p.tagTokens)} | ${n(p.projectedTag)} | ${n(p.projectedTotal)} | ${n(p.cap)} | ${p.fits ? "yes" : "NO"} |`),
    "",
    verdict.fits
      ? `**The larger model fits.** The runs made with \`${model}\` for the tags are listed under "Which model tagged each report"; a run that stopped before its tags step is not in that list.`
      : `**The larger model does not fit by the rule.** ${verdict.reasons.join(" ")} The small model \`openai/gpt-oss-20b\` was kept for the tags, and the reviewer decides.`,
    "",
  );
  return lines;
}

/** The lessons that a run dropped, and how many of them for making the same point as another lesson (RR-08, part B3). */
export function lessonsDropped(run: ResultRun["run"]): { dropped: number; repeats: number; written: number; kept: number } {
  const lessons = run.evidence?.lessons;
  const rejected = lessons?.rejected ?? [];
  return { dropped: rejected.length, repeats: rejected.filter((r) => r.reasons.includes(REPEATS_ANOTHER)).length, written: lessons?.written ?? 0, kept: lessons?.lessons.length ?? 0 };
}

/** The models that wrote the tags of each run, from the tags step's own record of its tokens. */
export function renderTaggedBy(entries: readonly ResultRun[]): string[] {
  const lines = ["## Which model tagged each report", "", "From the tokens that the tags step recorded for each model.", "", "| Report | Model of the tags | Tokens of the tags step |", "|---|---|---|"];
  for (const entry of entries) {
    const step = entry.run.steps.tags;
    const models = Object.entries(step?.usage ?? {}).filter(([, u]) => u.promptTokens + u.completionTokens > 0).map(([model, u]) => `\`${model}\` (${(u.promptTokens + u.completionTokens).toLocaleString("en-US")})`);
    lines.push(`| ${entry.title} | ${models.join(", ") || "none recorded"} | ${(step?.tokens ?? 0).toLocaleString("en-US")} |`);
  }
  lines.push("");
  return lines;
}

export function renderLessonsDropped(entries: readonly ResultRun[]): string[] {
  const lines = [
    "## Lessons dropped for making the same point (RR-08, part B3)",
    "",
    "A lesson is dropped when every id it cites is also cited by another lesson of the same kind; of two lessons that cite the same ids the later one goes. The drop is counted with the lessons that the checks dropped.",
    "",
    "| Report | Written by the AI | Kept | Dropped by the checks | Of them, for making the same point |",
    "|---|---|---|---|---|",
  ];
  for (const entry of entries) {
    const d = lessonsDropped(entry.run);
    lines.push(`| ${entry.title} | ${d.written} | ${d.kept} | ${d.dropped} | ${d.repeats} |`);
  }
  lines.push("");
  return lines;
}
