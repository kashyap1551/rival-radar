import { describe, expect, it } from "vitest";
import type { AppInfo, Review } from "@/lib/sources/appstore";
import type { HnItem } from "@/lib/sources/hn";
import { COMMENT_YEARS, MAX_COMMENTS, MAX_REVIEWS, MAX_TEXT_CHARS, readTexts, type VoiceReadDeps } from "@/lib/voice/read";
import { NO_APP_TEXT } from "@/lib/voice/types";

// RR-04, parts D2 and D3: the reviews and comments read for one competitor, on an invented App Store and an invented Hacker News.

const NOW = new Date("2026-12-06T12:00:00Z");
const TARGET = { product: "Notewell", company: "Notewell Inc.", domain: "notewell.example.com" };

const appOf = (id: number, name = "Notewell: Call Notes"): AppInfo => ({ id, name, seller: "Notewell Inc.", sellerUrl: "https://notewell.example.com", bundleId: "", ratingCount: 10 });
const review = (id: string, day: number, over: Partial<Review> = {}): Review => ({ id, rating: 3, title: "Fine", text: `Invented review ${id}.`, date: `2026-11-${String(day).padStart(2, "0")}T10:00:00-07:00`, version: "1", ...over });

type World = {
  apps?: Record<string, "none" | "down" | AppInfo>;
  reviews?: Record<string, Review[]>;
  comments?: HnItem[];
  problems?: string[];
};

function world(w: World = {}) {
  const asked: { findApp: { name: string; domain: string; company?: string; country: string }[]; reviews: { appId: number; country: string; max: number }[]; hn: unknown[] } = { findApp: [], reviews: [], hn: [] };
  const deps: VoiceReadDeps = {
    appStore: {
      findApp: async (competitor, country) => {
        asked.findApp.push({ ...competitor, country });
        const found = w.apps?.[country] ?? "none";
        if (found === "none") return { status: "not_found", considered: ["Notewell Garden (Quiet Pages Studio)"] };
        if (found === "down") return { status: "unavailable", reason: "Apple answered 503" };
        return { status: "found", app: found, matchedBy: "domain" };
      },
      readReviews: async (appId, country, max) => {
        asked.reviews.push({ appId, country, max });
        return { reviews: (w.reviews?.[country] ?? []).slice(0, max), pagesRead: 1 };
      },
    },
    hn: {
      findMentions: async (competitor, choice) => {
        asked.hn.push({ competitor, choice });
        return { items: w.comments ?? [], problems: w.problems ?? [] };
      },
    },
  };
  return { deps, asked };
}

const comment = (id: string, text: string, date = "2026-10-01T00:00:00Z"): HnItem => ({ id, type: "comment", text, date, url: `https://news.ycombinator.com/item?id=${id}`, storyTitle: "A story" });

describe("reading the reviews of a competitor's own app", () => {
  it("searches each chosen country with the product's name and names the app that was used", async () => {
    const w = world({ apps: { US: appOf(1), IN: appOf(2, "Notewell India") }, reviews: { US: [review("a", 20), review("b", 10)], IN: [review("c", 15)] } });
    const read = await readTexts({ ...TARGET, countries: ["US", "IN"], now: NOW }, w.deps);
    expect(w.asked.findApp).toEqual([
      { name: "Notewell", domain: "notewell.example.com", company: "Notewell Inc.", country: "US" },
      { name: "Notewell", domain: "notewell.example.com", company: "Notewell Inc.", country: "IN" },
    ]);
    expect(read.apps).toEqual([
      { country: "US", id: 1, name: "Notewell: Call Notes", seller: "Notewell Inc.", matchedBy: "domain", reviewsUrl: "https://apps.apple.com/us/app/id1?see-all=reviews", read: 2 },
      { country: "IN", id: 2, name: "Notewell India", seller: "Notewell Inc.", matchedBy: "domain", reviewsUrl: "https://apps.apple.com/in/app/id2?see-all=reviews", read: 1 },
    ]);
    // Newest first across both countries, and each review keeps the address of its own country's page.
    expect(read.reviews.map((r) => r.id)).toEqual(["review-a", "review-c", "review-b"]);
    expect(read.reviews.map((r) => r.country)).toEqual(["US", "IN", "US"]);
    expect(read.reviews[1].url).toBe("https://apps.apple.com/in/app/id2?see-all=reviews#review-c");
  });

  it("takes at most 100 reviews in all, the newest, whatever the number of countries", async () => {
    const many = (prefix: string, from: number) => Array.from({ length: 80 }, (_, i) => review(`${prefix}${i}`, 1, { date: new Date(Date.UTC(2026, 10, 30, 12, 0, 0) - (from + i) * 3_600_000).toISOString() }));
    const w = world({ apps: { US: appOf(1), IN: appOf(2) }, reviews: { US: many("u", 0), IN: many("i", 1) } });
    const read = await readTexts({ ...TARGET, countries: ["US", "IN"], now: NOW }, w.deps);
    expect(w.asked.reviews).toEqual([
      { appId: 1, country: "US", max: MAX_REVIEWS },
      { appId: 2, country: "IN", max: MAX_REVIEWS },
    ]);
    expect(read.reviews).toHaveLength(MAX_REVIEWS);
    const dates = read.reviews.map((r) => Date.parse(r.date));
    expect([...dates].sort((a, b) => b - a)).toEqual(dates);
    // The newest 100 of 160: the 80 of the US app are at hours 0, 2, 3... and the India ones at 1, 2, 3...
    expect(read.apps.reduce((n, app) => n + app.read, 0)).toBe(MAX_REVIEWS);
  });

  it("says when no app is clearly theirs, and when the store did not answer, and goes on with the other countries", async () => {
    const w = world({ apps: { US: "none", IN: "down", GB: appOf(3) }, reviews: { GB: [review("g", 5)] } });
    const read = await readTexts({ ...TARGET, countries: ["US", "IN", "GB"], now: NOW }, w.deps);
    expect(read.noApp).toEqual([{ country: "US", reason: NO_APP_TEXT, considered: ["Notewell Garden (Quiet Pages Studio)"] }]);
    expect(read.notes).toContain("The App Store search did not answer for IN: Apple answered 503.");
    expect(read.apps.map((a) => a.country)).toEqual(["GB"]);
    expect(read.reviews).toHaveLength(1);
  });

  it("keeps the reviews it has and names the problem when a later page fails", async () => {
    const w = world({ apps: { US: appOf(1) } });
    w.deps.appStore.readReviews = async () => ({ reviews: [review("a", 2)], pagesRead: 1, problem: "Reviews unavailable from page 2: Apple answered 502" });
    const read = await readTexts({ ...TARGET, countries: ["US"], now: NOW }, w.deps);
    expect(read.reviews).toHaveLength(1);
    expect(read.notes).toEqual(["Notewell: Call Notes (US): Reviews unavailable from page 2: Apple answered 502."]);
  });

  it("takes out links, addresses and numbers before saving, and never keeps a name", async () => {
    const w = world({ apps: { US: appOf(1) }, reviews: { US: [review("a", 2, { title: "Mail me at jo@example.com", text: "See https://example.org/jo or call 415 555 0100 now." })] } });
    const [saved] = (await readTexts({ ...TARGET, countries: ["US"], now: NOW }, w.deps)).reviews;
    expect(saved.text).toBe("Mail me at [email removed]\nSee [link removed] or call [number removed] now.");
    expect(JSON.stringify(saved)).not.toContain("jo@example.com");
  });
});

describe("reading Hacker News comments", () => {
  it("asks for up to 50 comments of the last two years that name the product or its domain", async () => {
    const w = world({ comments: [comment("1", "Notewell is great for calls.")] });
    const read = await readTexts({ ...TARGET, countries: ["US"], now: NOW }, w.deps);
    const asked = w.asked.hn[0] as { competitor: unknown; choice: { from: Date; to: Date; max: number; kind: string } };
    expect(asked.competitor).toEqual({ name: "Notewell", domain: "notewell.example.com" });
    expect(asked.choice).toMatchObject({ max: MAX_COMMENTS, kind: "comment", to: NOW });
    expect(asked.choice.from.toISOString()).toBe(`${NOW.getUTCFullYear() - COMMENT_YEARS}-12-06T12:00:00.000Z`);
    expect(read.comments).toMatchObject([{ id: "hn-1", url: "https://news.ycombinator.com/item?id=1", rating: null }]);
  });

  it("notes what Hacker News could not do and keeps the comments it found", async () => {
    const w = world({ comments: [comment("1", "Notewell is fine.")], problems: ["Hacker News search answered 503"] });
    const read = await readTexts({ ...TARGET, countries: ["US"], now: NOW }, w.deps);
    expect(read.notes).toEqual(["Hacker News: Hacker News search answered 503."]);
    expect(read.comments).toHaveLength(1);
  });

  it("cuts a long text at a word, so that what is signed and tagged is one and the same text", async () => {
    const long = `${"Notewell word ".repeat(300)}end`;
    const w = world({ comments: [comment("1", long)] });
    const [saved] = (await readTexts({ ...TARGET, countries: ["US"], now: NOW }, w.deps)).comments;
    expect(saved.text.length).toBeLessThanOrEqual(MAX_TEXT_CHARS);
    expect(long.startsWith(saved.text)).toBe(true);
    expect(saved.body).toBe(saved.text);
  });
});
