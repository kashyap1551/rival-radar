import { describe, expect, it } from "vitest";
import { namesTopic } from "@/lib/brief/topicWords";
import { countVoice } from "@/lib/day0/voice";
import { voiceWithoutCountedTexts } from "@/lib/report/publish";
import type { SavedText, Tag } from "@/lib/day0/types";

const AT = "2026-01-05T00:00:00.000Z";
const text = (id: string, body: string, date: string): SavedText => ({ id, url: `https://example.com/review/${id}`, body, text: body, date, rating: 2 });
const tag = (textId: string): Tag => ({ textId, about: true, sentiment: "negative", topics: ["speed"] });

describe("a count of reviews can be checked", () => {
  const read = [
    text("a", "Great on the go, I listen to my calls while walking.", "2026-01-04"),
    text("b", "Awful playback speed controls, I cannot find them anywhere.", "2026-01-03"),
    text("c", "Very slow to load every single time I open a call.", "2026-01-02"),
    text("d", "The reports load so slowly that I gave up on them.", "2026-01-01"),
  ];
  const counted = countVoice("appstore", "Example Co", read, read.map((t) => tag(t.id)), AT);
  const speed = counted.topics.find((t) => t.topic === "speed")!;

  it("keeps the words and address of every review it counts, the poorest and then the newest first", () => {
    expect(speed.count).toBe(4);
    expect(speed.each!.map((one) => one.url)).toEqual(read.map((t) => t.url));
    expect(speed.each![1]).toEqual({ url: read[1]!.url, rating: 2, quote: read[1]!.body });
  });

  it("takes those words out of anything published", () => {
    const published = voiceWithoutCountedTexts([{ counts: [counted] }]);
    expect(JSON.stringify(published)).not.toContain('"each"');
    expect(JSON.stringify(published)).not.toContain("I cannot find them anywhere");
  });

  it("gives as examples the reviews whose own words name the topic", () => {
    expect(speed.examples.map((e) => e.sourceUrl)).toEqual([read[2]!.url, read[3]!.url]);
  });

  it("says which words do not name their topic", () => {
    expect(namesTopic("speed", "Great UI for adjusting playback speed.")).toBe(false);
    expect(namesTopic("ease of use", "All of the functionality that I need!")).toBe(false);
    expect(namesTopic("support", "Chorus helps with coaching everyone on the team.")).toBe(false);
    expect(namesTopic("support", "HIDDEN SUPPORT option!")).toBe(true);
    expect(namesTopic("other", "Anything at all.")).toBe(true);
  });
});
