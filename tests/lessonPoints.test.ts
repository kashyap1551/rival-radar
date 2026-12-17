import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dropRepeatedPoints, dropRepeats, pointOf, REPEATS_POINT } from "@/lib/report/lessons";
import { parseReportFile } from "@/lib/report/file";

// RR-61, part (b): a lesson that makes the same point as one that stands (the same competitor, the same topic of its reviews or comments) is refused by code, even when it cites other texts.

const review = (id: string, name: string, stars: number, topic: string, date: string) => ({ id, competitor: name, text: `${name}: a recent ${stars}-star App Store review about ${topic}, ${date}: "Invented words."` });
const lesson = (text: string, claimIds: string[], kind: "gap" | "copy" = "gap") => ({ kind, text, claimIds });

describe("the point an entry makes", () => {
  it("is the competitor and the topic for a recent review or comment, and for the count of its low-star reviews", () => {
    expect(pointOf(review("n017", "Gong.io", 3, "missing features", "2026-07-09"))).toBe("Gong.io|missing features");
    expect(pointOf({ id: "n030", competitor: "Acme", text: "Acme: a recent Hacker News comment about pricing, 2025-01-02: \"Invented.\"" })).toBe("Acme|pricing");
    expect(pointOf({ id: "n002", competitor: "Gong.io", text: "Gong.io: 6 of the 7 App Store reviews about bugs gave 1 or 2 stars (only 7 texts)." })).toBe("Gong.io|bugs");
  });

  it("is the entry itself for a fact, a count of tone and a review of no topic", () => {
    expect(pointOf({ id: "c001", competitor: "Acme", text: "Acme costs $10." })).toBe("c001");
    expect(pointOf({ id: "n001", competitor: "Acme", text: "Acme: 50 App Store reviews about the product were tagged. By topic: 21 about other. By tone: 14 negative." })).toBe("n001");
  });
});

describe("one lesson for each point", () => {
  // The US sample's two Gong lessons: the first cites n017 to n019, the second n017 and n018.
  const items = [
    review("n017", "Gong.io", 3, "missing features", "2026-07-09"),
    review("n018", "Gong.io", 2, "missing features", "2025-11-14"),
    review("n019", "Gong.io", 2, "ease of use", "2024-12-12"),
    review("n024", "Gong.io", 1, "ease of use", "2024-05-05"),
    review("n021", "Gong.io", 2, "missing features", "2025-01-03"),
    review("n022", "Chorus", 1, "missing features", "2025-02-02"),
    review("n023", "Chorus", 1, "missing features", "2025-03-03"),
  ];
  const byId = new Map(items.map((i) => [i.id, pointOf(i)]));
  const point = (id: string) => byId.get(id) ?? id;
  const copyPaste = lesson("Gong users report that the mobile app lacks copy and paste and commenting on calls, which work on desktop. Make both work on mobile.", ["n017", "n018", "n019"]);
  const commenting = lesson("Gong users note missing features like the inability to add comments on calls in the mobile app. Include mobile commenting.", ["n017", "n018"]);

  it("refuses the second Gong lesson and keeps the first (the two of the US sample)", () => {
    expect(dropRepeatedPoints([copyPaste, commenting], point)).toEqual({ kept: [copyPaste], dropped: [commenting] });
    // Whichever comes first, the one that makes fewer points goes.
    expect(dropRepeatedPoints([commenting, copyPaste], point)).toEqual({ kept: [copyPaste], dropped: [commenting] });
    // The older rule, which reads the same entries, refuses it too.
    expect(dropRepeats([copyPaste, commenting]).dropped).toEqual([commenting]);
  });

  it("refuses a lesson on other texts of the same competitor and topic, which the entry rule cannot see", () => {
    const again = lesson("Gong's mobile app lacks features that its desktop has. Build parity.", ["n021", "n018"]);
    const first = lesson("Gong users miss commenting on mobile. Add it.", ["n017", "n018"]);
    expect(dropRepeats([first, again]).dropped).toEqual([]);
    expect(dropRepeatedPoints([first, again], point)).toEqual({ kept: [first], dropped: [again] });
  });

  it("keeps a lesson about another competitor, another topic, or another kind", () => {
    const first = lesson("Gong users miss commenting on mobile. Add it.", ["n017", "n018"]);
    const other = lesson("Chorus users miss features on mobile. Add them.", ["n022", "n023"]);
    const topic = lesson("Gong's app is hard to use. Make it simple.", ["n019", "n024"]);
    const kind = lesson("Gong shows copy and commenting on mobile. Copy it.", ["n017", "n018"], "copy");
    expect(dropRepeatedPoints([first, other, topic, kind], point)).toEqual({ kept: [first, other, topic, kind], dropped: [] });
  });

  it("does not let a lesson that cites one review of a topic beside other entries cover a lesson that rests on two reviews of it", () => {
    const bugs = lesson("Gong's app crashes on search. Make it stable.", ["n019", "n024"]);
    const mixed = lesson("Gong's app lacks features and is slow. Fix both.", ["n017", "n019", "c001"]);
    expect(dropRepeatedPoints([bugs, mixed], point)).toEqual({ kept: [bugs, mixed], dropped: [] });
  });

  it("keeps the earlier of two lessons that make exactly the same points, and never drops both", () => {
    const a = lesson("First.", ["n017", "n018"]);
    const b = lesson("Second.", ["n021", "n018"]);
    expect(dropRepeatedPoints([a, b], point)).toEqual({ kept: [a], dropped: [b] });
    expect(dropRepeatedPoints([b, a], point)).toEqual({ kept: [b], dropped: [a] });
  });

  it("gives its own reason", () => {
    expect(REPEATS_POINT).toBe("it repeats a lesson that was kept: same competitor, same topic of reviews or comments");
  });
});

describe("the saved lessons of the three samples under the rule (nothing is rewritten here)", () => {
  const dropsOf = (id: string) => {
    const opened = parseReportFile(readFileSync(`public/samples/${id}.json`, "utf8"));
    if (!opened.ok) throw new Error(id);
    const { report } = opened;
    const byId = new Map(report.counted.map((c) => [c.id, pointOf(c)]));
    const point = (x: string) => byId.get(x) ?? x;
    const lessons = report.lessons.map((l) => ({ kind: l.kind, text: l.text, claimIds: l.claimIds }));
    const entry = dropRepeats(lessons).dropped.map((l) => l.text);
    const samePoint = dropRepeatedPoints(dropRepeats(lessons).kept, point).dropped.map((l) => l.text);
    return { entry, samePoint };
  };

  // RR-62: the US sample was made again with the rule, so it holds one Gong lesson and no repeat (the sample of 6 December had two, and the older rule alone would have dropped the second).
  it("would drop nothing from the US sample, made again in RR-62 with the rules", () => {
    expect(dropsOf("us-meeting-notes")).toEqual({ entry: [], samePoint: [] });
  });

  it("would drop nothing from the India and UK samples", () => {
    expect(dropsOf("in-gst-billing")).toEqual({ entry: [], samePoint: [] });
    expect(dropsOf("uk-mtd-bookkeeping")).toEqual({ entry: [], samePoint: [] });
  });
});
