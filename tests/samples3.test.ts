import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TAGGING } from "@/lib/day0/prompts";
import { MODEL_FOR_JOB } from "@/lib/ai/models";
import type { RunRecord } from "@/lib/run/types";
import { REPEATS_ANOTHER } from "@/lib/report/lessons";
import { decide, holdsRatings, lessonsDropped, project, renderLessonsDropped, renderTaggingDecision, type TagCostEntry } from "@/lib/samples/samples3";
import { countTagging, NEW_SENTENCE, renderTagCost, systemBefore } from "@/lib/samples/tagcost";
import { judgedInVoice3, renderVoice4, VOICE4_BAR, VOICE4_CAP, voice4Rows } from "@/lib/samples/voice4";
import { freezeTexts, runVoice3 } from "@/lib/samples/voice3";
import type { VoiceText } from "@/lib/voice/types";
import { LESSONS, readRunWithOfferAndSelling } from "./helpers/reportRun";

// RR-08, part B1 and part C: the cost of tagging counted without the AI, the rule that decides whether the larger tagging model fits, VOICE-4's table, and the lessons dropped for making the same
// point. Invented texts and an invented AI: no network, no AI.

const text = (n: number, source: "appstore" | "hn" = "appstore"): VoiceText =>
  ({ id: `${source}${n}`, url: source === "appstore" ? `https://apps.apple.com/us/app/id1?see-all=reviews#review-${n}` : `https://news.ycombinator.com/item?id=${n}`, text: `Review number ${n}. The app is slow and the price is high.`, body: "x", rating: source === "appstore" ? 1 + (n % 5) : null, date: `2026-11-${10 + (n % 10)}T10:00:00-07:00`, source, country: source === "appstore" ? "US" : null, signature: "invented" }) as VoiceText;

/** A saved full run whose first competitor has `reviews` App Store reviews and `comments` comments, all tagged, and whose tags step measured `tagTokens`. */
function run(reviews: number, comments: number, tagTokens = 5_000): RunRecord {
  const base = readRunWithOfferAndSelling();
  const domain = "acme.example.com";
  const texts = [...Array.from({ length: reviews }, (_, i) => text(i)), ...Array.from({ length: comments }, (_, i) => text(i, "hn"))];
  return {
    ...base,
    steps: { ...base.steps, tags: { ...base.steps.tags, status: "done", tokens: tagTokens, usage: { "openai/gpt-oss-20b": { calls: 4, promptTokens: tagTokens - 500, completionTokens: 500 } } } },
    evidence: {
      ...base.evidence!,
      lessons: LESSONS,
      reviews: { [domain]: { ...base.evidence!.reviews![domain], texts } },
      voice: { [domain]: { ...base.evidence!.voice![domain], tags: texts.map((t) => ({ textId: t.id, topics: ["price", "bugs"], sentiment: "negative", about: true })) as never } },
    },
  };
}

describe("tagging, counted without the AI (RR-08, part B1)", () => {
  it("builds the requests the step would send: the newest 50 reviews in groups of 25, the newest 25 comments in groups of 15", () => {
    const cost = countTagging(run(70, 30));
    expect(cost.competitors).toBe(1);
    expect(cost.texts).toBe(75);
    expect(cost.requests).toBe(2 + 2);
  });

  it("counts the new sentence as added words, and the answer from the saved tags, and takes the measured tokens from the saved run", () => {
    const cost = countTagging(run(40, 0, 7_000));
    expect(cost.promptNow).toBeGreaterThan(cost.promptBefore);
    // Two requests, each carrying the instructions once: the sentence is a few tokens each time.
    expect(cost.promptNow - cost.promptBefore).toBeLessThan(2 * 40);
    expect(cost.promptNow - cost.promptBefore).toBeGreaterThanOrEqual(2 * 10);
    expect(cost.answer).toBeGreaterThan(0);
    expect(cost.measured).toBe(7_000);
    expect(cost.measuredModels).toEqual(["openai/gpt-oss-20b"]);
  });

  it("says the instructions of RR-07 are the present ones without that one sentence", () => {
    expect(TAGGING.system).toContain(NEW_SENTENCE);
    expect(systemBefore()).not.toContain(NEW_SENTENCE);
    expect(systemBefore().split("\n")).toHaveLength(TAGGING.system.split("\n").length - 1);
  });

  it("calls no AI, no network, and gives nothing for a run with no read texts", () => {
    const empty = { ...run(0, 0), evidence: { ...run(0, 0).evidence!, reviews: {} } } as RunRecord;
    expect(countTagging(empty)).toMatchObject({ competitors: 0, texts: 0, requests: 0, promptNow: 0, answer: 0 });
  });

  it("renders the counted floor beside what the saved run measured, with the difference", () => {
    const lines = renderTagCost("US", countTagging(run(40, 0, 7_000))).join("\n");
    expect(lines).toContain("### US");
    expect(lines).toContain("Counted, no AI call: 40 texts of 1 competitors, sent in 2 requests.");
    expect(lines).toContain("The difference: thinking, and the estimate's own error");
    expect(lines).toMatch(/Measured by the saved run for the tags step \(`openai\/gpt-oss-20b`\) \| 7,000/);
  });
});

const entry = (title: string, total: number, tag: number): TagCostEntry => ({ key: title, title, total, cost: { ...countTagging(run(10, 0, tag)), measured: tag } });

describe("the rule: does the larger tagging model fit (RR-08, SAMPLES-3)", () => {
  const voice3 = { tokens: 6_398, tagged: 30, texts: 30, stopped: null };

  it("scales each report's tags step by VOICE-4's tokens over VOICE-3's and compares the report with its cap of 150,000", () => {
    const [us] = project([entry("US", 90_143, 17_647)], 2);
    expect(us).toMatchObject({ total: 90_143, tagTokens: 17_647, projectedTag: 35_294, projectedTotal: 107_790, cap: 150_000, fits: true });
    expect(project([entry("UK", 108_911, 25_000)], 2.7)[0]).toMatchObject({ projectedTotal: 108_911 - 25_000 + 67_500, fits: false });
  });

  it("fits when VOICE-4 tagged all 30 within its cap and every report stays within its cap", () => {
    const verdict = decide([entry("US", 90_143, 17_647), entry("India", 82_158, 12_000), entry("UK", 108_911, 25_000)], voice3, { tokens: 9_000, tagged: 30, texts: 30, stopped: null });
    expect(verdict.fits).toBe(true);
    expect(verdict.ratio).toBeCloseTo(1.41, 2);
    expect(verdict.reasons).toEqual([]);
  });

  it("does not fit, and says why, when a report would pass its cap, VOICE-4 passed its own, or VOICE-4 stopped or tagged fewer", () => {
    const entries = [entry("US", 90_143, 17_647), entry("UK", 108_911, 25_000)];
    const over = decide(entries, voice3, { tokens: 19_000, tagged: 30, texts: 30, stopped: null });
    expect(over.fits).toBe(false);
    expect(over.reasons.join(" ")).toContain("UK would use about");
    const capped = decide(entries, voice3, { tokens: 20_001, tagged: 30, texts: 30, stopped: null });
    expect(capped.reasons.join(" ")).toContain("over its cap of 20,000");
    const stopped = decide([entry("US", 90_143, 1_000)], voice3, { tokens: 3_000, tagged: 12, texts: 30, stopped: "the allowance is used up" });
    expect(stopped.fits).toBe(false);
    expect(stopped.reasons.join(" ")).toContain("VOICE-4 stopped");
    expect(stopped.reasons.join(" ")).toContain("tagged 12 of 30");
  });

  it("gives no verdict without VOICE-3's tokens or without VOICE-4, and no report counted is not a fit", () => {
    expect(decide([entry("US", 90_143, 1_000)], null, null).fits).toBe(false);
    expect(decide([entry("US", 90_143, 1_000)], voice3, null).reasons).toEqual(["VOICE-4 was not run."]);
    expect(decide([], voice3, { tokens: 6_000, tagged: 30, texts: 30, stopped: null })).toMatchObject({ fits: false, reasons: ["No saved full report was counted."] });
  });

  it("writes the verdict into the results, with the larger model's name when it fits and the small one's when it does not", () => {
    const entries = [entry("US", 90_143, 17_647)];
    const fits = renderTaggingDecision(entries, voice3, { tokens: 8_000, tagged: 30, texts: 30, stopped: null }, "openai/gpt-oss-120b").join("\n");
    expect(fits).toContain("**The larger model fits.**");
    expect(fits).toContain("| US | 90,143 | 17,647 | 22,066 | 94,562 | 150,000 | yes |");
    const no = renderTaggingDecision(entries, voice3, { tokens: 60_000, tagged: 30, texts: 30, stopped: null }, "openai/gpt-oss-120b").join("\n");
    expect(no).toContain("**The larger model does not fit by the rule.**");
    expect(no).toContain("the reviewer decides");
  });
});

describe("VOICE-4 (RR-08, part C)", () => {
  /** An AI that tags every text of a request as "price, negative". */
  const fakeAi = () => ({
    chat: async (request: { user: string; schema: { parse: (v: unknown) => unknown } }) => {
      const count = (request.user.match(/^\d+\. /gm) ?? []).length;
      return { data: request.schema.parse({ items: Array.from({ length: count }, (_, i) => ({ n: i + 1, topics: ["price"], sentiment: "negative", about: true })) }), model: MODEL_FOR_JOB.tagging, attempts: 1 };
    },
  }) as never;

  it("carries the reviewer's judgement of VOICE-3: 19 right, 9 weak, 2 wrong, and the same bar", () => {
    const judged = Array.from({ length: 30 }, (_, i) => judgedInVoice3(i + 1));
    expect(judged.filter((j) => j === "right")).toHaveLength(19);
    expect(judged.filter((j) => j === "weak")).toHaveLength(9);
    expect(judged.filter((j) => j === "wrong")).toHaveLength(2);
    expect([13, 19].map(judgedInVoice3)).toEqual(["wrong", "wrong"]);
    expect([2, 3, 6, 7, 14, 24, 25, 26, 27].map(judgedInVoice3)).toEqual(Array(9).fill("weak"));
    expect(VOICE4_BAR).toEqual({ right: 24, wrong: 1 });
    expect(VOICE4_CAP).toBe(20_000);
  });

  it("tags the frozen texts with the model of the tagging job and shows the tags of SAMPLES-1, VOICE-3 and now, with the reviewer's column blank", async () => {
    const frozen = freezeTexts([{ ...run(90, 0), evidence: { ...run(90, 0).evidence!, lessons: LESSONS } }]);
    const [before, now] = [await runVoice3(fakeAi(), frozen, () => 0), await runVoice3(fakeAi(), frozen, () => 0)];
    expect(MODEL_FOR_JOB.tagging).toBe("openai/gpt-oss-120b");
    const table = renderVoice4(now, before).join("\n");
    expect(table).toContain("`openai/gpt-oss-120b`");
    expect(table).toContain('"If the text names a topic, give that topic, even when the text is mostly praise."');
    expect(table).toContain("at least 24 right and at most 1 wrong");
    expect(table.split("\n").filter((l) => /^\| \d+ \|/.test(l))).toHaveLength(30);
    expect(table).toMatch(/\| right \| price; negative; about the product \| \|/);
    expect(voice4Rows(now, before)[0].voice3).toEqual(before.texts[0].now);
    // Without a VOICE-3 table the column says so.
    expect(renderVoice4(now, null).join("\n")).toContain("no tag");
  });
});

describe("lessons dropped for making the same point (RR-08, part B3), in the results", () => {
  it("counts the drops of a run, and those for making the same point apart", () => {
    const withDrops = { ...run(10, 0), evidence: { ...run(10, 0).evidence!, lessons: { ...LESSONS, written: 10, rejected: [{ text: "A.", reasons: [REPEATS_ANOTHER] }, { text: "B.", reasons: ["it cites fewer than 2 ids from the list"] }] } } } as RunRecord;
    expect(lessonsDropped(withDrops)).toEqual({ dropped: 2, repeats: 1, written: 10, kept: LESSONS.lessons.length });
    const lines = renderLessonsDropped([{ key: "k", title: "US", run: withDrops, seconds: {} }]).join("\n");
    expect(lines).toContain(`| US | 10 | ${LESSONS.lessons.length} | 2 | 1 |`);
  });
});

describe("docs/evals/SAMPLES-3.md, written before any live call", () => {
  const doc = readFileSync("docs/evals/SAMPLES-3.md", "utf8");

  it("states the caps, the bar and the rule that the code uses", () => {
    expect(doc).toContain(`**Cap ${VOICE4_CAP.toLocaleString("en-US")} tokens**`);
    expect(doc).toContain(`at least ${VOICE4_BAR.right} right and at most ${VOICE4_BAR.wrong} wrong`);
    expect(doc).toContain("Cap 150,000 tokens each");
    expect(doc).toContain("(6,398)");
    expect(doc).toContain("**150,000 tokens or fewer**");
    expect(doc).toContain("`openai/gpt-oss-120b` instead of `openai/gpt-oss-20b`");
    expect(doc).toContain("If the text names a topic, give that topic, even when the text is mostly praise.");
    expect(doc).toContain("A feature that two or more competitors list is table stakes, not a differentiator.");
  });

  it("names the commands that make each part, and the file the results go to", () => {
    for (const command of ["count-tags", "voice4", "in-gst-billing --again", "uk-mtd-bookkeeping --again", "results3"]) expect(doc).toContain(`npm run sample -- ${command}`);
    expect(doc).toContain("docs/evals/SAMPLES-3-results.md");
  });
});

describe("results files that hold the reviewer's ratings (RR-08, part A)", () => {
  it("are told apart by their own words, so that writing them again from the saved runs is refused", () => {
    for (const file of ["docs/evals/SAMPLES-1-results.md", "docs/evals/SAMPLES-2-results.md"]) expect(holdsRatings(readFileSync(file, "utf8")), file).toBe(true);
    expect(holdsRatings("The bar is 7 of 10. The builder has not rated them.")).toBe(false);
    expect(holdsRatings("**Judged by the reviewer, 2026-12-07** (RR-08): 19 right")).toBe(true);
  });

  it("hold the ratings of RR-08 part A: SAMPLES-2's lessons (free brief 5 of 6, US 7 of 9) and VOICE-3 (19 right, 9 weak, 2 wrong)", () => {
    const text = readFileSync("docs/evals/SAMPLES-2-results.md", "utf8");
    expect(text).toContain("free brief **5 of 6, PASS**");
    expect(text).toContain("US **7 of 9, PASS**");
    expect(text).toContain("**19 right, 9 weak, 2 wrong. FAIL**");
    expect(text.match(/\| right \|$/gm)).toHaveLength(19);
    expect(text.match(/\| weak \(/g)).toHaveLength(9);
    expect(text.match(/\| wrong \(/g)).toHaveLength(2);
  });
});
