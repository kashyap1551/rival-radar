import { describe, expect, it } from "vitest";
import { ACCESS_HEADER } from "@/lib/access/header";
import { GROQ_URL } from "@/lib/ai/groq";
import { signingKey, signPage, TEXT_CHANGED, textIsAsRead } from "@/lib/facts/sign";
import type { ServeDeps } from "@/lib/intake/serve";
import { createRateLimiter } from "@/lib/intake/rateLimit";
import { batchKey, tagBatch, TAGGING_FAILED, voiceBatches } from "@/lib/voice/tag";
import { handleReviews, handleTags, sourceOfUrl, VOICE_NOT_IN_BRIEF } from "@/lib/voice/serve";
import type { VoiceText } from "@/lib/voice/types";
import { fakeClock, fakeFetch, jsonResponse } from "./helpers/fakeNet";

// RR-04, parts D2 to D4: the two routes of the voice steps, on an invented App Store, an invented Hacker News and an invented AI.

const CODE = "invented-access-code-for-tests-0000";
const GROQ_KEY = "invented-groq-key";
const REPORT = "report-0001";

const signed = (text: Omit<VoiceText, "signature">, reportId = REPORT): VoiceText => ({ ...text, signature: signPage(signingKey(GROQ_KEY), { reportId, url: text.url, text: text.text, capturedAt: text.date }) });
const review = (n: number): VoiceText => signed({ id: `review-${n}`, url: `https://apps.apple.com/us/app/id1?see-all=reviews#review-${n}`, text: `Title ${n}\nThe price went up and support never answered, review ${n}.`, body: `The price went up and support never answered, review ${n}.`, rating: 2, date: "2026-11-01T10:00:00-07:00", source: "appstore", country: "US" });
const commentText = (n: number): VoiceText => signed({ id: `hn-${n}`, url: `https://news.ycombinator.com/item?id=${n}`, text: `Notewell is slow, comment ${n}.`, body: `Notewell is slow, comment ${n}.`, rating: null, date: "2026-10-01T00:00:00Z", source: "hn", country: null });

const post = (path: string, body: unknown, code: string | null = CODE) => new Request(`http://localhost/api/run/${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...(code ? { [ACCESS_HEADER]: code } : {}) }, body: JSON.stringify(body) });

function world(over: { groq?: () => Response; answer?: unknown; findApp?: "found" | "none" } = {}) {
  const time = fakeClock();
  const net = fakeFetch((url) => {
    if (url !== GROQ_URL) return undefined;
    return over.groq?.() ?? jsonResponse({ choices: [{ message: { content: JSON.stringify(over.answer ?? { items: [] }) }, finish_reason: "stop" }], usage: { prompt_tokens: 700, completion_tokens: 200 } });
  }, time.clock.now);
  const appStore = {
    discover: async () => ({ ok: true as const, apps: [] }),
    findApp: async () =>
      over.findApp === "none"
        ? { status: "not_found" as const, considered: [] as string[] }
        : { status: "found" as const, matchedBy: "domain" as const, app: { id: 1, name: "Notewell: Call Notes", seller: "Notewell Inc.", sellerUrl: "https://notewell.example.com", bundleId: "", ratingCount: 5 } },
    readReviews: async () => ({ reviews: [{ id: "r1", rating: 2, title: "Pricey", text: "The price doubled and I am leaving.", date: "2026-11-20T10:00:00-07:00", version: "1" }], pagesRead: 1 }),
  };
  const hn = { findMentions: async () => ({ items: [{ id: "9", type: "comment" as const, text: "Notewell is slow.", date: "2026-10-01T00:00:00Z", url: "https://news.ycombinator.com/item?id=9", storyTitle: "A story" }], problems: [] }) };
  const deps = { accessCode: CODE, groqKey: GROQ_KEY, tavilyKey: undefined, web: {}, appStore, hn, clock: time.clock, fetcher: net.fetcher } as unknown as ServeDeps;
  return { deps, calls: net.calls };
}

const reviewsBody = (over: object = {}) => ({ reportId: REPORT, product: "Notewell", company: "Notewell Inc.", domain: "notewell.example.com", countries: ["US"], ...over });

describe("the route that reads reviews and comments", () => {
  it("answers with the app used, the reviews and the comments, each signed for this report", async () => {
    const w = world();
    const response = await handleReviews(post("reviews", reviewsBody()), w.deps);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const result = await response.json();
    expect(result).toMatchObject({ ok: true, mode: "full", tokens: 0 });
    expect(result.voice).toMatchObject({ competitor: "Notewell", domain: "notewell.example.com", noApp: [], apps: [{ country: "US", name: "Notewell: Call Notes", matchedBy: "domain", read: 1 }] });
    const texts = result.voice.texts as VoiceText[];
    expect(texts.map((t) => `${t.source} ${t.country}`)).toEqual(["appstore US", "hn null"]);
    for (const text of texts) expect(textIsAsRead(signingKey(GROQ_KEY), REPORT, text)).toBe(true);
    // Another report's key, or a changed word, does not match.
    expect(textIsAsRead(signingKey(GROQ_KEY), "report-0002", texts[0])).toBe(false);
    expect(textIsAsRead(signingKey(GROQ_KEY), REPORT, { ...texts[0], text: `${texts[0].text}!` })).toBe(false);
    expect(result.sources).toEqual([
      { url: "https://apps.apple.com/us/app/id1?see-all=reviews", what: "Notewell: Call Notes: App Store reviews (US)" },
      { url: "https://hn.algolia.com/api", what: "Hacker News comments about Notewell" },
    ]);
    expect(w.calls).toHaveLength(0);
  });

  it("says no app is clearly theirs, and still reads the comments", async () => {
    const result = await (await handleReviews(post("reviews", reviewsBody()), world({ findApp: "none" }).deps)).json();
    expect(result.voice.apps).toEqual([]);
    expect(result.voice.noApp).toEqual([{ country: "US", reason: "no app that is clearly theirs was found", considered: [] }]);
    expect(result.voice.texts).toHaveLength(1);
  });

  it("is part of the full report only, and wants the right code", async () => {
    const w = world();
    const brief = await handleReviews(post("reviews", reviewsBody(), null), w.deps);
    expect(brief.status).toBe(400);
    expect(await brief.json()).toMatchObject({ ok: false, kind: "invalid", message: VOICE_NOT_IN_BRIEF });
    expect((await handleReviews(post("reviews", reviewsBody(), "wrong-code"), w.deps)).status).toBe(401);
  });

  it("refuses a country that is not on the list, no countries, a bad domain and a request it cannot read", async () => {
    const w = world();
    for (const bad of [{ countries: ["FR"] }, { countries: [] }, { domain: "192.168.0.1" }, { product: "" }]) expect((await handleReviews(post("reviews", reviewsBody(bad)), w.deps)).status).toBe(400);
  });

  it("is turned away when a visitor asks too often", async () => {
    const w = world();
    const deps = { ...w.deps, reviewsLimiter: createRateLimiter({ limit: 1, windowMs: 60_000 }) };
    expect((await handleReviews(post("reviews", reviewsBody()), deps)).status).toBe(200);
    expect((await handleReviews(post("reviews", reviewsBody()), deps)).status).toBe(429);
  });
});

describe("the route that tags one group of texts", () => {
  const tagsBody = (over: object = {}) => ({ reportId: REPORT, competitor: "Notewell", source: "appstore", texts: [review(1), review(2)], usedTokens: 0, ...over });
  const answer = { items: [{ n: 1, topics: ["price"], sentiment: "negative", about: true }, { n: 2, topics: ["support", "price"], sentiment: "negative", about: true }] };

  it("makes one call to openai/gpt-oss-120b (the model of the tagging job, RR-08) and answers with a tag for each text it was given", async () => {
    const w = world({ answer });
    const response = await handleTags(post("tags", tagsBody()), w.deps);
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result).toMatchObject({ ok: true, mode: "full", failed: null, tokens: 900 });
    expect(result.tags).toEqual([
      { textId: "review-1", topics: ["price"], sentiment: "negative", about: true },
      { textId: "review-2", topics: ["support", "price"], sentiment: "negative", about: true },
    ]);
    expect(Object.keys(result.usage)).toEqual(["openai/gpt-oss-120b"]);
    expect(JSON.parse(String(w.calls[0].init?.body)).model).toBe("openai/gpt-oss-120b");
    expect(w.calls).toHaveLength(1);
    expect(JSON.parse(String(w.calls[0].init?.body)).messages[1].content).toContain("review 1");
  });

  it("refuses a text that was changed, or read for another report", async () => {
    const w = world({ answer });
    const changed = await handleTags(post("tags", tagsBody({ texts: [{ ...review(1), text: "Title\nI love it." }] })), w.deps);
    expect(changed.status).toBe(400);
    expect(await changed.json()).toMatchObject({ kind: "invalid", message: TEXT_CHANGED });
    expect((await handleTags(post("tags", tagsBody({ texts: [review(1)], reportId: "report-0002" })), w.deps)).status).toBe(400);
    expect(w.calls).toHaveLength(0);
  });

  it("refuses a group whose source is not what its addresses say", async () => {
    const w = world({ answer });
    expect((await handleTags(post("tags", tagsBody({ source: "hn" })), w.deps)).status).toBe(400);
    expect((await handleTags(post("tags", tagsBody({ texts: [review(1), commentText(2)] })), w.deps)).status).toBe(400);
    expect(sourceOfUrl("https://evil.example.com/https://apps.apple.com/")).toBeNull();
  });

  it("is part of the full report only", async () => {
    const response = await handleTags(post("tags", tagsBody(), null), world({ answer }).deps);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ message: VOICE_NOT_IN_BRIEF });
  });

  it("leaves the texts untagged, and says so, when the AI's answer cannot be used", async () => {
    const w = world({ answer: { nothing: true } });
    const result = await (await handleTags(post("tags", tagsBody()), w.deps)).json();
    expect(result).toMatchObject({ ok: true, tags: [], failed: TAGGING_FAILED });
    // The AI was asked twice, and then once more for the texts it gave nothing for (RR-05, answer 9): four requests, all counted in the tokens.
    expect(w.calls).toHaveLength(4);
    expect(result.tokens).toBe(3_600);
  });

  it("tells the browser to wait when the free allowance is busy for longer than the route may wait", async () => {
    const w = world({ groq: () => jsonResponse({ error: { message: "rate limit" } }, 429, { "retry-after": "45" }) });
    const response = await handleTags(post("tags", tagsBody()), w.deps);
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ ok: false, kind: "capacity", retryAfterMs: 45_000 });
  });
});

describe("groups of texts", () => {
  const many = (make: (n: number) => VoiceText, count: number) => Array.from({ length: count }, (_, i) => make(i + 1));
  it("puts reviews in groups of 25 and comments in groups of 15, the reviews first, and names a group by its first text", () => {
    const groups = voiceBatches([...many(review, 60), ...many(commentText, 31)]);
    expect(groups.map((g) => g.length)).toEqual([25, 25, 10, 15, 15, 1]);
    expect(groups.map((g) => g[0].source)).toEqual(["appstore", "appstore", "appstore", "hn", "hn", "hn"]);
    expect(batchKey(groups[1])).toBe("review-26");
    expect(voiceBatches([])).toEqual([]);
  });

  it("does not turn a busy answer into untagged texts: it passes it on", async () => {
    const chat = async () => {
      const { AiError } = await import("@/lib/ai/groq");
      throw new AiError("capacity", "busy", 30_000);
    };
    await expect(tagBatch({ chat } as never, { competitor: "Notewell", source: "appstore", texts: [review(1)] })).rejects.toMatchObject({ kind: "capacity" });
  });
});
