import { describe, expect, it } from "vitest";
import { assembleReport } from "@/lib/report/assemble";
import type { RunRecord } from "@/lib/run/types";
import { renderComparison, renderSamplesResults } from "@/lib/samples/results";
import { BARS, publishDecision, sampleTags, statsOf } from "@/lib/samples/stats";
import { LESSONS, readRunWithOfferAndSelling } from "./helpers/reportRun";
import type { VoiceText } from "@/lib/voice/types";

// RR-06, part E: the numbers of a sample run are counted by code from the saved run. Nothing here calls the network or the AI.

const withLessons = (over: Partial<NonNullable<NonNullable<RunRecord["evidence"]>["lessons"]>> = {}): RunRecord => {
  const run = readRunWithOfferAndSelling();
  const lessons = { ...LESSONS, checked: { yes: 1, partly: 1, no: 0, unanswered: 0 }, checkNote: null, ...over };
  const made = { ...run, evidence: { ...run.evidence!, lessons } };
  return { ...made, report: assembleReport(made) };
};

const text = (id: string, body: string, n: number): VoiceText => ({ id, url: `https://apps.apple.com/us/app/id1?see-all=reviews#review-${id}`, text: body, body, rating: 1 + (n % 5), date: `2026-11-${10 + (n % 10)}T10:00:00-07:00`, source: "appstore", country: "US", signature: "invented" } as VoiceText);

describe("the numbers of a sample run", () => {
  it("adds the tokens of every step, by model, and the seconds that were measured", () => {
    const stats = statsOf(withLessons(), { propose: 12, facts: 100.5 });
    expect(stats.tokens).toBe(7_000);
    expect(stats.byModel.map((m) => m.model)).toEqual(["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"]);
    expect(stats.byModel.find((m) => m.model === "openai/gpt-oss-120b")).toEqual({ model: "openai/gpt-oss-120b", calls: 3, tokens: 3_000, guessed: 0 });
    expect(stats.seconds).toBe(112.5);
    expect(stats.steps.find((s) => s.id === "facts")).toMatchObject({ tokens: 3_000, seconds: 100.5, status: "done" });
    expect(stats.bars.tokens).toBe(true);
    expect(stats.bars.time).toBe(true);
  });

  it("fails the token bar over the cap of the mode, and the time bar over its minutes", () => {
    const run = withLessons();
    const over = { ...run, steps: { ...run.steps, facts: { ...run.steps.facts, tokens: 150_001 } } };
    expect(statsOf(over).bars.tokens).toBe(false);
    expect(statsOf({ ...over, mode: "brief" }).bars.tokens).toBe(false);
    expect(statsOf(run, { facts: BARS.seconds.full + 1 }).bars.time).toBe(false);
    expect(statsOf({ ...run, mode: "brief" }, { facts: BARS.seconds.brief }).bars.time).toBe(true);
    expect(statsOf({ ...run, mode: "brief" }, { facts: BARS.seconds.brief + 1 }).bars.time).toBe(false);
  });

  it("finds each shown quote again in the page the run kept, and says which it could not", () => {
    const run = withLessons();
    const stats = statsOf(run);
    expect(stats.quotes.shown).toBe(run.report!.claims.length);
    expect(stats.quotes.checkable + stats.quotes.onArchiveCopies).toBe(stats.quotes.shown);
    expect(stats.quotes.found).toBe(stats.quotes.checkable);
    expect(stats.bars.quotes).toBe(true);

    // A quote that is not in its page is not found: the bar fails and the claim is named.
    const changed: RunRecord = { ...run, report: { ...run.report!, claims: run.report!.claims.map((c, i) => (i === 0 ? { ...c, quote: "Words that no page holds" } : c)) } };
    const bad = statsOf(changed);
    expect(bad.quotes.found).toBe(bad.quotes.checkable - 1);
    expect(bad.quotes.notFound).toEqual([`${run.report!.claims[0].id}: ${run.report!.claims[0].competitor}`]);
    expect(bad.bars.quotes).toBe(false);
  });

  it("counts what the checks took out of what the AI wrote, and passes at 10% and fails above it", () => {
    const run = withLessons();
    const stats = statsOf(run);
    // The invented run: facts 0 refused, features 2 refused by code (Acme had 2 more written than kept), 1 role refused, and nothing set aside.
    expect(stats.dropped.byStep.map((t) => t.source)).toEqual(["Facts", "Changes over time", "Features", "Open roles"]);
    expect(stats.dropped.dropped).toBe(stats.dropped.byStep.reduce((s, t) => s + t.refusedByCode + t.supportNo, 0) + stats.dropped.setAside);
    expect(stats.dropped.share).toBeCloseTo(stats.dropped.dropped / stats.dropped.written, 10);
    expect(stats.bars.dropped).toBe(stats.dropped.share! <= BARS.maxDropped);

    const acme = "acme.example.com";
    const facts = run.evidence!.facts[acme];
    const bolt = run.evidence!.facts["bolt.example.com"];
    const clean: RunRecord = { ...run, evidence: { ...run.evidence!, facts: { ...run.evidence!.facts, "bolt.example.com": { ...bolt, counts: { ...bolt.counts, aiClaims: 0, refusedByCode: 0, support: { ...bolt.counts.support, no: 0 } } }, [acme]: { ...facts, counts: { ...facts.counts, aiClaims: 100, refusedByCode: 10, support: { ...facts.counts.support, no: 0 } } } }, offer: {}, selling: {}, history: {} } };
    expect(statsOf(clean).dropped).toMatchObject({ written: 100, dropped: 10, share: 0.1 });
    expect(statsOf(clean).bars.dropped).toBe(true);
    const worse: RunRecord = { ...clean, evidence: { ...clean.evidence!, facts: { ...clean.evidence!.facts, [acme]: { ...facts, counts: { ...facts.counts, aiClaims: 100, refusedByCode: 10, support: { ...facts.counts.support, no: 1 } } } } } };
    expect(statsOf(worse).bars.dropped).toBe(false);
    // Nothing written by the AI: the bar cannot be shown.
    expect(statsOf({ ...run, confirmed: [] }).bars.dropped).toBeNull();
  });

  it("says the lessons check ran only when its counts are kept and it left no note", () => {
    expect(statsOf(withLessons()).bars.lessonsCheck).toBe(true);
    expect(statsOf(withLessons({ checked: undefined })).bars.lessonsCheck).toBe(false);
    expect(statsOf(withLessons({ checkNote: "The check was not made: there was no time left." })).bars.lessonsCheck).toBe(false);
    const none = readRunWithOfferAndSelling();
    expect(statsOf(none).bars.lessonsCheck).toBeNull();
  });
});

describe("the 30 tags the reviewer judges", () => {
  const run = (count: number): RunRecord => {
    const base = withLessons();
    const texts = Array.from({ length: count }, (_, i) => text(`t${i}`, `Review number ${i}. ${"The app is slow and the price is high. ".repeat(12)}`, i));
    const domain = "acme.example.com";
    return {
      ...base,
      evidence: {
        ...base.evidence!,
        reviews: { ...base.evidence!.reviews, [domain]: { ...base.evidence!.reviews![domain], texts } },
        voice: { ...base.evidence!.voice, [domain]: { ...base.evidence!.voice![domain], tags: texts.filter((_, i) => i % 3 !== 0).map((t) => ({ textId: t.id, topics: ["price"], sentiment: "negative", about: true })) as never } },
      },
    };
  };

  it("draws the same 30 for the same runs, only from texts that got a tag, cut at a word", () => {
    const a = sampleTags([run(120)]);
    const b = sampleTags([run(120)]);
    expect(a).toHaveLength(30);
    expect(a).toEqual(b);
    expect(new Set(a.map((t) => t.url)).size).toBe(30);
    for (const t of a) {
      expect(Number(/Review number (\d+)/.exec(t.text)![1]) % 3).not.toBe(0);
      expect(t.text.length).toBeLessThanOrEqual(301);
    }
    expect(sampleTags([run(9)])).toHaveLength(6);
  });
});

describe("the results file", () => {
  it("shows the steps, the five bars, the lessons and the tags, with columns for the reviewer, and keeps no page text", () => {
    const run = withLessons();
    const file = renderSamplesResults([{ key: "us-meeting-notes", title: "Meeting notes", run, seconds: { facts: 90 } }], new Date("2026-12-07T00:00:00Z"), ["India GST billing"]);
    expect(file).toContain("# Sample reports and the free brief: results");
    expect(file).toContain("Not run yet: India GST billing.");
    expect(file).toContain("| Find the facts | done | 3,000 | 90 |");
    expect(file).toContain("| 1. Every shown claim has a found quote |");
    expect(file).toContain("| 5. The lessons check ran | yes 1, partly 1, no 0, not answered 0 | pass |");
    expect(file).toContain("| Report | Id | Kind | Lesson | Cites | Reviewer (specific or not) |");
    expect(file).not.toContain("Specific? (reviewer: yes or no)");
    expect(file).toContain("Acme's Pro plan is $19");
    expect(file).toContain("| Reviewer |");
    expect(file).not.toContain("Call recording for every call\nTeam folders");
  });

  it("lists every lesson of every report with its id, its kind and the ids it cites, and a blank column for the reviewer (RR-11, part D)", () => {
    const run = withLessons();
    const second = { ...run, report: { ...run.report!, lessons: run.report!.lessons.map((l) => ({ ...l, id: `${l.id}-b` })) } };
    const file = renderSamplesResults([{ key: "a", title: "First report", run, seconds: {} }, { key: "b", title: "Second report", run: second, seconds: {} }], new Date("2026-12-07T00:00:00Z"));
    const table = file.split("## The lessons, for the reviewer to rate")[1].split("\n## ")[0];
    const rows = table.split("\n").filter((line) => /^\| (First|Second) report \|/.test(line));
    expect(run.report!.lessons.length).toBeGreaterThan(0);
    expect(rows).toHaveLength(2 * run.report!.lessons.length);
    for (const lesson of run.report!.lessons) {
      const own = rows.find((row) => row.startsWith(`| First report | ${lesson.id} | ${lesson.kind}`));
      expect(own, `lesson ${lesson.id}`).toBeDefined();
      // The cited ids are in the row, in order, and the last cell (the reviewer's) is empty.
      expect(own).toContain(`| ${lesson.claimIds.join(", ")} | |`);
      expect(own!.endsWith("| |")).toBe(true);
      expect(rows.some((row) => row.startsWith(`| Second report | ${lesson.id}-b |`))).toBe(true);
    }
  });

  it("says how many tokens it cannot give to a model when a step failed (RR-08: the India lessons step)", () => {
    const run = withLessons();
    const finished = renderSamplesResults([{ key: "us", title: "US", run, seconds: {} }], new Date("2026-12-07T00:00:00Z"));
    const failed = { ...run, steps: { ...run.steps, lessons: { ...run.steps.lessons, status: "failed" as const, tokens: 47_038, usage: undefined } } };
    const file = renderSamplesResults([{ key: "us", title: "US", run: failed, seconds: {} }], new Date("2026-12-07T00:00:00Z"));
    expect(file).toContain("tokens of steps that failed or were refused. They record their tokens, not the model; the job of the step names it.");
    expect(file).toContain("and that part is guessed (Groq gave no count); a step that stopped does not record how much of its total that is");
    expect(file).toMatch(/- Not in the lines above: [\d,]+ tokens of steps that failed/);
    expect(finished).not.toContain("- Not in the lines above");
  });

  it("labels the tokens of a model that the client guessed, in the numbers and in the results (RR-10)", () => {
    const run = withLessons();
    const guessedRun = { ...run, steps: { ...run.steps, lessons: { ...run.steps.lessons, usage: { "qwen/qwen3.8-27b": { calls: 2, promptTokens: 7_900, completionTokens: 400, guessed: 7_900 } } } } };
    const stats = statsOf(guessedRun);
    expect(stats.byModel.find((m) => m.model === "qwen/qwen3.8-27b")).toMatchObject({ guessed: 7_900 });
    const file = renderSamplesResults([{ key: "us", title: "US", run: guessedRun, seconds: {} }], new Date("2026-12-07T00:00:00Z"));
    expect(file).toMatch(/- `qwen\/qwen3\.8-27b`: [\d,]+ tokens in \d+ calls \(of which 7,900 guessed \(Groq gave no count\)\)\./);
    expect(renderSamplesResults([{ key: "us", title: "US", run, seconds: {} }], new Date("2026-12-07T00:00:00Z"))).not.toContain("of which");
  });

  it("shows the earlier attempts that stopped before the report, with their tokens", () => {
    const run = withLessons();
    const file = renderSamplesResults([{ key: "us", title: "US", run, seconds: {}, attempts: [{ tokens: 792, seconds: 42, competitors: 0, note: '"Confirm competitors" needs_you: The App Store search took too long.' }] }], new Date("2026-12-07T00:00:00Z"));
    expect(file).toContain("Earlier attempts, kept when the run was started again: 1 (792 tokens in all, which are not in the table below).");
    expect(file).toContain("- Attempt 1: 792 tokens, 42 s, 0 proposals passed the checks. Stopped at");
    expect(renderSamplesResults([{ key: "us", title: "US", run, seconds: {} }], new Date("2026-12-07T00:00:00Z"))).not.toContain("Earlier attempts");
  });

  it("puts a run beside the run of the check before it, step by step, and says whether a named competitor is among them", () => {
    const run = withLessons();
    const names = (run.confirmed ?? []).map((c) => c.product);
    const before = { ...run, confirmed: (run.confirmed ?? []).map((c) => ({ ...c, product: "Acme", domain: "acme.example.com" })) };
    const lines = renderComparison([{ title: "US", before: { key: "us", title: "US", run: before, seconds: { facts: 100, history: 200 } }, after: { key: "us", title: "US", run, seconds: { facts: 60 } }, watch: "Bolt" }]).join("\n");
    expect(lines).toContain("## Compared with SAMPLES-1");
    expect(lines).toContain("| Step | Tokens, SAMPLES-1 | Tokens, now | Seconds, SAMPLES-1 | Seconds, now |");
    expect(lines).toContain("| Find the facts | 3,000 | 3,000 | 100 | 60 |");
    expect(lines).toContain("| Read their history | 1,000 | 1,000 | 200 | 0 |");
    expect(names).toContain("Bolt");
    expect(lines).toContain("Not a bar, reported: Bolt is among the competitors: in SAMPLES-1 no, now yes.");
    expect(lines).toContain("| 2. At most 10% of claims dropped |");
    expect(lines).toContain("| 5. The lessons check ran | yes 1, partly 1, no 0 (pass) | yes 1, partly 1, no 0 (pass) |");
    expect(lines).toContain("| Facts |");
    // A free brief has no lessons-check bar.
    const brief = { ...run, mode: "brief" as const };
    expect(renderComparison([{ title: "Brief", before: { key: "b", title: "Brief", run: brief, seconds: {} }, after: { key: "b", title: "Brief", run: brief, seconds: {} } }]).join("\n")).not.toContain("5. The lessons check ran");
  });

  it("checks that a free brief used one model only", () => {
    const run = withLessons();
    const brief = (usage: Record<string, { calls: number; promptTokens: number; completionTokens: number }>): RunRecord => ({ ...run, mode: "brief", steps: { ...run.steps, propose: { ...run.steps.propose, usage }, history: { ...run.steps.history, usage: undefined }, facts: { ...run.steps.facts, usage: undefined }, tags: { ...run.steps.tags, usage: undefined } } });
    const one = { "openai/gpt-oss-120b": { calls: 1, promptTokens: 100, completionTokens: 50 } };
    const two = { ...one, "openai/gpt-oss-20b": { calls: 1, promptTokens: 10, completionTokens: 5 } };
    const at = new Date("2026-12-07T00:00:00Z");
    expect(renderSamplesResults([{ key: "brief", title: "Brief", run: brief(one), seconds: {} }], at)).toContain("Only `openai/gpt-oss-120b` may appear for the free brief: pass.");
    expect(renderSamplesResults([{ key: "brief", title: "Brief", run: brief(two), seconds: {} }], at)).toContain("for the free brief: FAIL (also openai/gpt-oss-20b).");
    // A full report has no such line.
    expect(renderSamplesResults([{ key: "us", title: "US", run, seconds: {} }], at)).not.toContain("may appear for the free brief");
  });

  it("says plainly that a run is not finished, and names the step that stopped", () => {
    const run = withLessons();
    const stopped: RunRecord = { ...run, report: undefined, steps: { ...run.steps, lessons: { ...run.steps.lessons, status: "refused", message: "Groq's limit for qwen is used up for now." } } };
    const file = renderSamplesResults([{ key: "x", title: "Stopped one", run: stopped, seconds: {} }], new Date("2026-12-07T00:00:00Z"));
    expect(file).toContain('**Not finished.** "Write the lessons" is refused: Groq\'s limit for qwen is used up for now.');
    expect(file).toContain("| not finished |");
  });
});

describe("when a finished sample may replace its public file (RR-10)", () => {
  const bars = { quotes: true, dropped: true, tokens: true, time: true, lessonsCheck: true };

  it("publishes a run that met every bar it could be tested on, and does not block on a bar that could not be tested", () => {
    expect(publishDecision(bars)).toEqual({ publish: true, missed: [] });
    expect(publishDecision({ ...bars, quotes: null, lessonsCheck: null })).toEqual({ publish: true, missed: [] });
  });

  it("does not publish a run that missed a bar, and says which (the UK run of RR-10: 15.7% dropped)", () => {
    const decision = publishDecision({ ...bars, dropped: false });
    expect(decision.publish).toBe(false);
    expect(decision.missed).toEqual(["bar 2 (at most 10% dropped)"]);
    expect(publishDecision({ ...bars, tokens: false, time: false }).missed).toHaveLength(2);
  });

  it("is what a real run's numbers give: the saved run's own bars", () => {
    const stats = statsOf(withLessons(), { facts: 100 });
    expect(publishDecision(stats.bars).publish).toBe(Object.values(stats.bars).every((bar) => bar !== false));
  });
});
