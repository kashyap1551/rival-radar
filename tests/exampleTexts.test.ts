import { describe, expect, it } from "vitest";
import { buildEvidence, EXAMPLE_CHARS, evidenceItems, exampleTexts, featureCounts, type TaggedText } from "@/lib/report/evidence";
import type { VoiceCounts } from "@/lib/report/types";
import { LESSONS_PROMPT } from "@/lib/report/lessons";
import { entryLines } from "@/lib/report/lessonCheck";
import { reportToMarkdown } from "@/lib/report/markdown";
import { assembleReport } from "@/lib/report/assemble";
import { LESSONS, readRunWithOfferAndSelling } from "./helpers/reportRun";

// RR-07, part B2: the lessons are given the two most recent texts of each counted topic that has at least 5 texts, so that a lesson can say what the complaint is.
// Pure: invented texts, no network, no AI.

const counts = (topics: [string, number][], source: VoiceCounts["source"] = "appstore"): VoiceCounts => ({
  source,
  read: 60,
  tagged: 50,
  notAbout: 0,
  untagged: 0,
  sentiments: { positive: 10, mixed: 10, negative: 30 },
  topics: topics.map(([topic, count]) => ({ topic: topic as VoiceCounts["topics"][number]["topic"], count, lowStar: source === "appstore" ? 1 : null, examples: [] })),
});

const text = (id: string, date: string, topics: string[], body = `Review ${id} says the thing.`, source: TaggedText["source"] = "appstore", over: Partial<TaggedText> = {}): TaggedText => ({ id, source, date, rating: 1, text: body, topics, about: true, ...over });

describe("the most recent texts of a counted topic, as entries for the lessons", () => {
  const texts = [
    text("a", "2026-01-10T00:00:00Z", ["bugs"], "Crashes when I open a recording."),
    text("b", "2026-03-02T00:00:00Z", ["bugs"], "Syncing stops after the update."),
    text("c", "2025-12-01T00:00:00Z", ["bugs"], "An older one that is not shown."),
    text("d", "2026-02-01T00:00:00Z", ["speed"], "Slow to load."),
    text("e", "2026-02-02T00:00:00Z", ["speed"], "Also slow."),
  ];

  it("gives the 2 newest texts of each topic with at least 5 texts, and none for a topic with fewer", () => {
    const out = exampleTexts("Acme", [counts([["bugs", 16], ["speed", 4]])], texts);
    expect(out).toEqual([
      'Acme: a recent 1-star App Store review about bugs, 2026-03-02: "Syncing stops after the update."',
      'Acme: a recent 1-star App Store review about bugs, 2026-01-10: "Crashes when I open a recording."',
    ]);
  });

  it("does not give texts for the topic 'other', for a text that is not about the product, or one of another source", () => {
    const more = [...texts, text("f", "2026-04-01T00:00:00Z", ["other"]), text("g", "2026-04-02T00:00:00Z", ["bugs"], "Not about the product.", "appstore", { about: false }), text("h", "2026-04-03T00:00:00Z", ["bugs"], "A comment.", "hn", { rating: null })];
    const out = exampleTexts("Acme", [counts([["other", 9], ["bugs", 16]])], more);
    expect(out).toHaveLength(2);
    expect(out.join(" ")).not.toContain("Not about the product");
    expect(out.join(" ")).not.toContain("A comment");
    const hn = exampleTexts("Acme", [counts([["bugs", 7]], "hn")], more);
    expect(hn).toEqual(['Acme: a recent Hacker News comment about bugs, 2026-04-03: "A comment."']);
  });

  it("uses a text once: a text with two counted topics is not listed twice", () => {
    const two = [text("a", "2026-03-01T00:00:00Z", ["bugs", "speed"], "Crashes and is slow."), text("b", "2026-02-01T00:00:00Z", ["bugs"], "Crashes."), text("c", "2026-01-01T00:00:00Z", ["speed"], "Slow."), text("d", "2025-12-01T00:00:00Z", ["speed"], "Slow again.")];
    const out = exampleTexts("Acme", [counts([["bugs", 8], ["speed", 8]])], two);
    expect(out).toHaveLength(4);
    expect(new Set(out).size).toBe(4);
    expect(out.filter((line) => line.includes("Crashes and is slow."))).toHaveLength(1);
  });

  it("cuts a text at 200 characters, at a word, and keeps only its own words", () => {
    const long = Array.from({ length: 80 }, (_, i) => `word${i}`).join(" ");
    const [line] = exampleTexts("Acme", [counts([["bugs", 9]])], [text("a", "2026-03-02T00:00:00Z", ["bugs"], long)]);
    const quoted = line.slice(line.indexOf('"') + 1, line.lastIndexOf('"'));
    expect(quoted.length).toBeLessThanOrEqual(EXAMPLE_CHARS);
    expect(long.startsWith(quoted)).toBe(true);
    expect(long.charAt(quoted.length)).toBe(" ");
  });

  it("puts the entries in the evidence after every count that was there before, so that those ids do not move, and marks them as examples", () => {
    const input = { name: "Acme", domain: "acme.example.com", voice: [counts([["bugs", 16]])], recentTexts: texts };
    const without = buildEvidence([{ ...input, recentTexts: [] }]);
    const built = buildEvidence([input]);
    expect(built.counts.slice(0, without.counts.length)).toEqual(without.counts);
    const added = built.counts.slice(without.counts.length);
    expect(added.map((n) => [n.id, n.example])).toEqual([[`n${String(without.counts.length + 1).padStart(3, "0")}`, true], [`n${String(without.counts.length + 2).padStart(3, "0")}`, true]]);
    expect(added[0].text).toContain("Syncing stops after the update.");
    // The lessons are shown them, as entries with ids.
    const items = evidenceItems(built);
    expect(items.find((i) => i.id === added[0].id)).toMatchObject({ kind: "count", example: true, competitor: "Acme" });
    // The check that a lesson is stated by what it cites says what kind of entry it is.
    const byId = new Map(items.map((i) => [i.id, i]));
    expect(entryLines([added[0].id], byId)[0]).toContain("(a recent text picked by code)");
    expect(entryLines([without.counts[0].id], byId)[0]).toContain("(counted by code)");
  });

  it("gives the lessons no count of the features that only one competitor lists, and the instructions say what a lesson built on reviews must do", () => {
    const features = (name: string, who: string) => ({ claim: { id: "c001", text: name, competitor: who, sourceUrl: "https://x.example.com", quote: name, capturedAt: "2026-12-06T00:00:00Z", kind: "fact" as const }, name, key: name.toLowerCase(), domain: `${who}.example.com` });
    const out = featureCounts([features("call recording", "Acme"), features("call recording", "Bolt"), features("team folders", "Acme"), features("payment links", "Bolt")], ["Acme", "Bolt"]);
    expect(out).toHaveLength(1);
    expect(out.join(" ")).not.toMatch(/one competitor only|team folders|payment links/);
    expect(LESSONS_PROMPT.system).toContain("A lesson built on reviews or comments names what they complain about, citing a text, and one product decision. 'Be reliable', 'fix bugs', 'be accurate' and 'do not ship with known gaps' are not lessons.");
  });

  it("shows a picked text in the Markdown file as picked, not counted", () => {
    const run = readRunWithOfferAndSelling();
    const report = assembleReport({ ...run, evidence: { ...run.evidence!, lessons: LESSONS } });
    const withExample = { ...report, counted: [...report.counted, { id: "n099", competitor: "Acme", text: 'Acme: a recent 1-star App Store review about bugs, 2026-03-02: "Crashes."', example: true as const }], lessons: [{ id: "L99", kind: "avoid" as const, text: "Acme's recent complaint is that it crashes.", claimIds: ["n099", report.claims[0].id] }] };
    const markdown = reportToMarkdown(withExample);
    expect(markdown).toContain("(picked by code)");
  });
});
