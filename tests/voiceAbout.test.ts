import { describe, expect, it } from "vitest";
import { countVoice } from "@/lib/day0/voice";
import type { SavedText, Tag } from "@/lib/day0/types";
import { countsOf } from "@/lib/run/executors";
import { parseHits } from "@/lib/sources/hn";
import { categoryWords, isAboutProduct } from "@/lib/voice/about";
import { readTexts, type VoiceReadDeps } from "@/lib/voice/read";
import { chooseToTag } from "@/lib/voice/tag";
import type { VoiceRead } from "@/lib/voice/types";

// RR-14, part E1: a Hacker News comment counts for a product only when it names its web address, links to its site, or names it beside a word for what it does. Every text here is
// invented, in the shape of what the first live run counted wrongly.

const CANNY = { name: "Canny", domain: "canny.example.com" };
const WORDS = categoryWords("An AI tool that turns support tickets into product insights for US startups.", "Canny is for teams that collect feature feedback.", CANNY);
const about = (text: string, links?: string[]) => isAboutProduct({ text, links }, CANNY, WORDS);

describe("which words say what the product does", () => {
  it("takes the telling words of the idea and of the audience, without the common ones and without the name", () => {
    expect([...WORDS].sort()).toEqual(["collect", "feature", "feedback", "insight", "support", "ticket"]);
  });
});

describe("whether a comment is about the product", () => {
  it("says no to a longer or another word that only holds the name", () => {
    expect(about("We fitted Canny Control to the dimmers last winter and it still works.")).toBe(false);
    expect(about("It has an un-Canny way of sorting every support ticket.")).toBe(false);
    expect(about("An uncanny amount of feedback arrived.")).toBe(false);
    expect(about("A canny investor reads the feedback first.")).toBe(false);
    expect(about("see uncanny.example.com for the story")).toBe(false);
  });

  it("says yes to the web address, a link to the site, and the name beside a word for what it does", () => {
    expect(about("Their pricing is on canny.example.com if you are curious.")).toBe(true);
    expect(about("I wrote it down here.", ["https://www.canny.example.com/blog/post"])).toBe(true);
    expect(about("I wrote it down here.", ["https://elsewhere.example.org/canny.example.com"])).toBe(false);
    expect(about("We moved our feature requests to Canny and it is fine.")).toBe(true);
    expect(about("Canny's tickets view is slow.")).toBe(true);
  });

  it("does not count a word for what it does that stands far from the name", () => {
    expect(about("Canny is a word my grandmother used for a careful shopper, and years later at work I heard people talk of feedback.")).toBe(false);
  });
});

const hit = (id: string, html: string) => ({ objectID: id, created_at: "2026-10-01T00:00:00Z", comment_text: html, story_title: "A story" });

describe("what is read from Hacker News", () => {
  it("keeps the links of a comment to tell what it is about, and never saves them", async () => {
    const items = parseHits({ hits: [hit("1", 'See <a href="https:&#x2F;&#x2F;canny.example.com&#x2F;pricing">this</a>.'), hit("2", "Canny Control is a nice name for a lamp.")] });
    expect(items[0].links).toEqual(["https://canny.example.com/pricing"]);
    expect(items[1]).not.toHaveProperty("links");

    const deps: VoiceReadDeps = { appStore: { findApp: async () => ({ status: "not_found", considered: [] }), readReviews: async () => ({ reviews: [], pagesRead: 0 }) }, hn: { findMentions: async () => ({ items, problems: [] }) } };
    const read = await readTexts({ product: "Canny", company: "Canny", domain: "canny.example.com", countries: ["US"], now: new Date("2026-12-06T00:00:00Z"), idea: "Turns support tickets into insights." }, deps);
    expect(read.comments.map((c) => [c.id, c.offTopic ?? false])).toEqual([["hn-1", false], ["hn-2", true]]);
    expect(JSON.stringify(read.comments)).not.toContain("canny.example.com/pricing");
  });
});

const text = (n: number, offTopic = false) => ({ id: `hn-${n}`, url: `https://news.ycombinator.com/item?id=${n}`, text: `Invented comment number ${n} about the support tickets view.`, body: `Invented comment number ${n} about the support tickets view.`, rating: null, date: `2026-10-${String(n).padStart(2, "0")}T00:00:00Z`, source: "hn" as const, country: null, signature: "", ...(offTopic ? { offTopic: true as const } : {}) });
const tag = (n: number): Tag => ({ textId: `hn-${n}`, topics: ["speed"], sentiment: "negative", about: true });
const read = (texts: ReturnType<typeof text>[]): VoiceRead => ({ competitor: "Canny", domain: "canny.example.com", apps: [], noApp: [], texts, notes: [] });

describe("counting the comments", () => {
  it("never sends the others to the AI, and counts them as about something else", () => {
    const texts = [text(1), text(2, true), text(3)];
    expect(chooseToTag(texts)).toMatchObject({ chosen: [{ id: "hn-1" }, { id: "hn-3" }], left: [], offTopic: [{ id: "hn-2" }] });
    const [counts] = countsOf("Canny", read([...texts, ...[4, 5, 6, 7].map((n) => text(n))]), { tags: [1, 3, 4, 5, 6, 7].map(tag) }, "2026-12-06T00:00:00Z");
    expect(counts).toMatchObject({ read: 7, tagged: 6, notAbout: 1, untagged: 0, byCode: 1, topics: [{ topic: "speed", count: 6 }] });
  });

  it("counts no topic when fewer than 5 are about the product", () => {
    const [counts] = countsOf("Canny", read([1, 2, 3, 4].map((n) => text(n))), { tags: [1, 2, 3, 4].map(tag) }, "2026-12-06T00:00:00Z");
    expect(counts).toMatchObject({ read: 4, tagged: 4, topics: [] });
  });

  it("keeps counting App Store reviews however few they are", () => {
    const review: SavedText = { id: "review-1", url: "https://apps.apple.com/us/app/id1?see-all=reviews#review-1", text: "Slow to open, every single time.", body: "Slow to open, every single time.", rating: 2, date: "2026-10-01T00:00:00Z" };
    expect(countVoice("appstore", "Canny", [review], [{ textId: "review-1", topics: ["speed"], sentiment: "negative", about: true }], "2026-12-06T00:00:00Z").topics).toHaveLength(1);
  });
});
