import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BRIEF_VIEW, PLAYCARD_VIEW, RECHECK_VIEW, VOICE_VIEW } from "@/app/wording";
import { voiceCountText } from "@/lib/report/evidence";
import { countedWordsRight, withCountWordsRight } from "@/lib/samples/countWords";
import { agree, count, noun } from "@/lib/text/count";
import { parseReportFile } from "@/lib/report/file";
import { SAMPLES, sampleFile } from "@/lib/samples/list";
import type { Report, VoiceCounts } from "@/lib/report/types";

// RR-50: a count reads right in the singular and the plural, by one rule (src/lib/text/count.ts): tests for 0, 1 and 2.

describe("the rule", () => {
  it("writes the count with its noun, and zero as a plural", () => {
    expect([0, 1, 2].map((n) => count(n, "comment"))).toEqual(["0 comments", "1 comment", "2 comments"]);
    expect([0, 1, 2].map((n) => count(n, "copy", "copies"))).toEqual(["0 copies", "1 copy", "2 copies"]);
  });

  it("writes the noun alone, and the verb that agrees", () => {
    expect([0, 1, 2].map((n) => noun(n, "competitor"))).toEqual(["competitors", "competitor", "competitors"]);
    expect([0, 1, 2].map((n) => agree(n, "was", "were"))).toEqual(["were", "was", "were"]);
  });
});

const counts = (tagged: number, source: VoiceCounts["source"]): VoiceCounts => ({ source, read: tagged, tagged, notAbout: 0, untagged: 0, sentiments: { positive: tagged, mixed: 0, negative: 0 }, topics: [] });

describe("the counted sentence of what customers say", () => {
  it("reads right for 0, 1 and 2, for each source", () => {
    expect([0, 1, 2].map((n) => voiceCountText("Acme", counts(n, "hn")).split(" (only")[0].split(".")[0])).toEqual([
      "Acme: 0 Hacker News comments about the product were tagged",
      "Acme: 1 Hacker News comment about the product was tagged",
      "Acme: 2 Hacker News comments about the product were tagged",
    ]);
    expect(voiceCountText("Acme", counts(1, "appstore"))).toContain("1 App Store review about the product was tagged");
    expect(voiceCountText("Acme", counts(2, "appstore"))).toContain("2 App Store reviews about the product were tagged");
  });
});

describe("the sentences of the pages", () => {
  it("read right for 0, 1 and 2", () => {
    expect([0, 1, 2].map((n) => BRIEF_VIEW.headlineTrial(n, 2))).toEqual(["0 of 2 competitors offer a free trial.", "1 of 2 competitors offers a free trial.", "2 of 2 competitors offer a free trial."]);
    expect(BRIEF_VIEW.headlineFreePlan(1, 1)).toBe("1 of 1 competitor offers a free plan.");
    expect(BRIEF_VIEW.headlineSales(1, 1)).toBe("1 of 1 competitor sells through a sales call or a demo.");
    expect([0, 1, 2].map((n) => PLAYCARD_VIEW.openCount(n, "bugs"))).toEqual(["0 reviews with 1 or 2 stars mention bugs.", "1 review with 1 or 2 stars mentions bugs.", "2 reviews with 1 or 2 stars mention bugs."]);
    expect(VOICE_VIEW.newestOnly(1, 5, "hn")).toBe("The newest 1 of 5 comments was tagged.");
    expect(VOICE_VIEW.newestOnly(50, 100, "appstore")).toBe("The newest 50 of 100 reviews were tagged.");
    expect(VOICE_VIEW.newestOnly(1, 1, "appstore")).toBe("The newest 1 of 1 review was tagged.");
    expect(RECHECK_VIEW.working(0, 1)).toBe("Reading the pages again: 0 of 1 competitor done.");
    expect(RECHECK_VIEW.working(1, 2)).toBe("Reading the pages again: 1 of 2 competitors done.");
    expect(PLAYCARD_VIEW.working(0, 1)).toBe("Writing battlecards: 0 of 1 competitor done.");
  });
});

describe("a saved report's counted sentences", () => {
  it("are written again from their own numbers, and only when they were wrong", () => {
    expect(countedWordsRight("Chorus: 1 Hacker News comments about the product were tagged (only 1 text). By tone: 0 negative, 1 mixed and 0 positive.")).toBe("Chorus: 1 Hacker News comment about the product was tagged (only 1 text). By tone: 0 negative, 1 mixed and 0 positive.");
    expect(countedWordsRight("Acme: 7 Hacker News comments about the product were tagged (only 7 texts).")).toBe("Acme: 7 Hacker News comments about the product were tagged (only 7 texts).");
    expect(countedWordsRight("1 of 4 competitors show a free plan on the pages read: A.")).toBe("1 of 4 competitors shows a free plan on the pages read: A.");
    expect(countedWordsRight("2 of 4 competitors show a free plan on the pages read: A, B.")).toBe("2 of 4 competitors show a free plan on the pages read: A, B.");
    expect(countedWordsRight("Acme: 1 of the 1 App Store reviews about bugs gave 1 or 2 stars (only 1 text).")).toBe("Acme: 1 of the 1 App Store review about bugs gave 1 or 2 stars (only 1 text).");
    expect(countedWordsRight("Acme: 14 of the 15 App Store reviews about bugs gave 1 or 2 stars.")).toBe("Acme: 14 of the 15 App Store reviews about bugs gave 1 or 2 stars.");
  });

  it("change nothing, and the report itself, when nothing was wrong", () => {
    const report = { counted: [{ id: "n001", competitor: null, text: "2 of 4 competitors show a free trial on the pages read: A, B." }] } as unknown as Report;
    expect(withCountWordsRight(report).report).toBe(report);
  });
});

describe("the saved samples", () => {
  it.each(SAMPLES.map((s) => s.id))("hold no counted sentence that is wrong for one: %s", (id) => {
    const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
    if (!opened.ok) throw new Error(opened.message);
    expect(withCountWordsRight(opened.report).changed).toEqual([]);
  });
});
