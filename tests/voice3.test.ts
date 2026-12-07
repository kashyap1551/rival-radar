import { describe, expect, it } from "vitest";
import { AiError } from "@/lib/ai/groq";
import type { RunRecord } from "@/lib/run/types";
import { renderSamplesResults } from "@/lib/samples/results";
import { sampleTags } from "@/lib/samples/stats";
import { freezeTexts, judgedInSamples1, renderVoice3, runVoice3, VOICE3_BAR, VOICE3_CAP } from "@/lib/samples/voice3";
import type { VoiceText } from "@/lib/voice/types";
import { LESSONS, readRunWithOfferAndSelling } from "./helpers/reportRun";
import { assembleReport } from "@/lib/report/assemble";

// RR-07, part C: VOICE-3 (the 30 texts of SAMPLES-1 tagged again) and the layout of the results file of SAMPLES-2. Invented texts and an invented AI: no network, no AI.

const text = (n: number): VoiceText =>
  ({ id: `t${n}`, url: `https://apps.apple.com/us/app/id1?see-all=reviews#review-${n}`, text: `Review number ${n}. The app is slow and the price is high.`, body: "x", rating: 1 + (n % 5), date: `2026-11-${10 + (n % 10)}T10:00:00-07:00`, source: "appstore", country: "US", signature: "invented" }) as VoiceText;

const run = (count = 90): RunRecord => {
  const base = readRunWithOfferAndSelling();
  const domain = "acme.example.com";
  const texts = Array.from({ length: count }, (_, i) => text(i));
  const made = {
    ...base,
    evidence: {
      ...base.evidence!,
      lessons: LESSONS,
      reviews: { ...base.evidence!.reviews, [domain]: { ...base.evidence!.reviews![domain], texts } },
      voice: { ...base.evidence!.voice, [domain]: { ...base.evidence!.voice![domain], tags: texts.map((t) => ({ textId: t.id, topics: ["price"], sentiment: "negative", about: true })) as never } },
    },
  };
  return { ...made, report: assembleReport(made) };
};

describe("the 30 texts of VOICE-3", () => {
  it("are the same texts, in the same order, as the 30 that the reviewer judged for SAMPLES-1, and keep the tags they got then", () => {
    const frozen = freezeTexts([run()]);
    const listed = sampleTags([run()]);
    expect(frozen).toHaveLength(30);
    expect(frozen.map((f) => f.n)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(frozen.map((f) => f.text.url)).toEqual(listed.map((l) => l.url));
    expect(frozen[0].before).toEqual({ topics: ["price"], sentiment: "negative", about: true });
    expect(freezeTexts([run()])).toEqual(frozen);
  });

  it("carry the reviewer's judgement of each text in SAMPLES-1: 16 right, 11 weak, 3 wrong", () => {
    const judged = Array.from({ length: 30 }, (_, i) => judgedInSamples1(i + 1));
    expect(judged.filter((j) => j === "right")).toHaveLength(16);
    expect(judged.filter((j) => j === "weak")).toHaveLength(11);
    expect(judged.filter((j) => j === "wrong")).toHaveLength(3);
    expect([6, 23, 30].map(judgedInSamples1)).toEqual(["wrong", "wrong", "wrong"]);
    expect(judgedInSamples1(1)).toBe("right");
    expect(VOICE3_BAR).toEqual({ right: 24, wrong: 1 });
    expect(VOICE3_CAP).toBe(20_000);
  });
});

/** An AI that tags every text of a request as "other, positive". */
const fakeAi = (fail?: Error) => {
  const asked: string[] = [];
  return {
    asked,
    ai: {
      chat: async (request: { user: string; schema: { parse: (v: unknown) => unknown } }) => {
        asked.push(request.user);
        if (fail && asked.length === 2) throw fail;
        const count = (request.user.match(/^\d+\. /gm) ?? []).length;
        const items = Array.from({ length: count }, (_, i) => ({ n: i + 1, topics: ["other"], sentiment: "positive", about: true }));
        return { data: request.schema.parse({ items }), model: "openai/gpt-oss-20b" as const, attempts: 1 };
      },
    } as never,
  };
};

describe("tagging them again", () => {
  it("asks once for each competitor and source, with the same instructions as the step, and keeps the old tags beside the new", async () => {
    const frozen = freezeTexts([run()]);
    const { ai, asked } = fakeAi();
    const result = await runVoice3(ai, frozen, () => 0);
    expect(asked).toHaveLength(1);
    expect(result.stopped).toBeNull();
    expect(result.texts.every((t) => t.now?.topics[0] === "other" && t.before.topics[0] === "price")).toBe(true);
    const table = renderVoice3(result).join("\n");
    expect(table).toContain(`at least ${VOICE3_BAR.right} right and at most ${VOICE3_BAR.wrong} wrong`);
    expect(table).toContain("30 of 30 texts got a tag; 30 of them differ from their SAMPLES-1 tags");
    expect(table.split("\n").filter((l) => /^\| \d+ \|/.test(l))).toHaveLength(30);
    // The reviewer's column for now is blank; the judgement of then is shown.
    expect(table).toMatch(/\| right \| other; positive; about the product \| \|/);
  });

  it("stops cleanly when the AI stops, and keeps the texts it had tagged", async () => {
    const two = freezeTexts([run()]).map((f, i) => (i < 15 ? f : { ...f, competitor: "Bolt" }));
    const { ai } = fakeAi(new AiError("capacity", "the allowance is used up"));
    const result = await runVoice3(ai, two, () => 0);
    expect(result.stopped).toContain("allowance");
    expect(result.texts.filter((t) => t.now).length).toBe(15);
    expect(renderVoice3(result).join("\n")).toContain("STOPPED");
  });
});

describe("the results file of SAMPLES-2", () => {
  it("has no table of tagged texts of its own when VOICE-3 has one, and ends with the sections it is given", () => {
    const file = renderSamplesResults([{ key: "us", title: "Meeting notes", run: run(), seconds: {}, attempts: [{ tokens: 78_383, seconds: 621, note: "x", competitors: 5, finished: true }] }], new Date("2026-12-07T00:00:00Z"), [], { title: "# Again", intro: "The intro.", tags: false, extra: ["## Last section", ""] });
    expect(file.startsWith("# Again\n\nThe intro.")).toBe(true);
    expect(file).not.toContain("tagged texts for the reviewer to judge");
    expect(file).toContain("## The lessons, for the reviewer to rate");
    expect(file.trimEnd().endsWith("## Last section")).toBe(true);
    expect(file).toContain("Earlier attempts, kept when the run was started again: 1");
    expect(file).toContain("The earlier run, which made its report");
  });
});
