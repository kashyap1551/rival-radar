import { describe, expect, it } from "vitest";
import type { Tag } from "@/lib/day0/types";
import type { Confirmed } from "@/lib/intake/types";
import type { Api } from "@/lib/run/api";
import { countsOf, createExecutors, reviewsSummary, tagsSummary } from "@/lib/run/executors";
import { createRunner, newRun, StepError, type Executors } from "@/lib/run/runner";
import { createMemoryStore } from "@/lib/run/store";
import type { RunRecord } from "@/lib/run/types";
import type { VoiceRead, VoiceTagged, VoiceText } from "@/lib/voice/types";

// RR-04, parts D2 to D5: the steps "Read reviews and comments" and "Tag reviews and comments" in the browser, with an invented api and a memory store.

const confirmed = (n: number): Confirmed => ({ company: `Company ${n}`, product: `Product ${n}`, domain: `p${n}.example.com`, productPage: `https://p${n}.example.com/product`, reason: "Competes." });
const unused = async (): Promise<never> => {
  throw new Error("unused");
};

const review = (domain: string, n: number, rating: number, body: string): VoiceText => ({
  id: `review-${domain}-${n}`,
  url: `https://apps.apple.com/us/app/id1?see-all=reviews#review-${domain}-${n}`,
  text: `Title ${n}\n${body}`,
  body,
  rating,
  date: `2026-11-${String(10 + n).padStart(2, "0")}T10:00:00-07:00`,
  source: "appstore",
  country: "US",
  signature: "sig",
});
const comment = (domain: string, n: number, body: string): VoiceText => ({ id: `hn-${domain}-${n}`, url: `https://news.ycombinator.com/item?id=${domain}${n}`, text: body, body, rating: null, date: "2026-10-01T00:00:00Z", source: "hn", country: null, signature: "sig" });

function readOf(domain: string, product: string, texts: VoiceText[], apps = true): VoiceRead {
  return {
    competitor: product,
    domain,
    apps: apps ? [{ country: "US", id: 1, name: `${product} app`, seller: "Seller", matchedBy: "domain", reviewsUrl: "https://apps.apple.com/us/app/id1?see-all=reviews", read: texts.filter((t) => t.source === "appstore").length }] : [],
    noApp: apps ? [] : [{ country: "US", reason: "no app that is clearly theirs was found" }],
    texts,
    notes: [],
  };
}

/** 30 reviews (two groups of 25 and 5) and 4 comments (one group) for Product 1; nothing for Product 2. */
const textsOf = (domain: string): VoiceText[] =>
  domain === "p1.example.com"
    ? [...Array.from({ length: 30 }, (_, i) => review(domain, i + 1, i % 3 === 0 ? 1 : 5, i % 2 === 0 ? `The price is far too high for what it does, number ${i}.` : `It is easy to use and never crashed, number ${i}.`)), ...[1, 2, 3, 4].map((n) => comment(domain, n, `Product 1 is slow and the support is poor, comment ${n}.`))]
    : [];

const tagFor = (text: VoiceText): Tag => ({ textId: text.id, topics: text.body.includes("price") ? ["price"] : ["ease of use"], sentiment: text.body.includes("price") ? "negative" : "positive", about: true });

function apiWith(over: Partial<Api> = {}, log: { reviews: number; tags: string[] } = { reviews: 0, tags: [] }): Api {
  return {
    propose: unused,
    check: unused,
    pages: unused,
    facts: unused,
    history: unused,
    historyPair: unused,
    confirm: unused,
    verdict: unused,
    lessons: unused,
    offer: unused,
    selling: unused,
    reviews: async (body) => {
      log.reviews++;
      const texts = textsOf(body.domain);
      return { ok: true, mode: "full", voice: readOf(body.domain, body.product, texts, texts.length > 0), sources: [{ url: "https://apps.apple.com/us/app/id1?see-all=reviews", what: "App Store reviews" }], tokens: 0 };
    },
    tags: async (body) => {
      log.tags.push(`${body.source}:${body.texts.length}`);
      return { ok: true, mode: "full", tags: body.texts.map(tagFor), failed: null, tokens: 1_000 };
    },
    ...over,
  };
}

function setUp(api: Api, options: { sleep?: (ms: number) => Promise<void> } = {}) {
  const store = createMemoryStore();
  let time = 1_000_000;
  const executors: Executors = createExecutors(api, { now: () => Date.parse("2026-12-06T12:00:00Z"), ...options });
  // Only the two steps under test run; the earlier ones are marked done.
  const runner = createRunner({ store, executors: { reviews: executors.reviews, tags: executors.tags }, now: () => (time += 1000) });
  const base = newRun({ id: "r", idea: "x".repeat(30), countries: ["US"], mode: "full", now: 0 });
  const done = (id: keyof RunRecord["steps"]) => [id, { ...base.steps[id], status: "done" as const }] as const;
  const run: RunRecord = { ...base, steps: { ...base.steps, ...Object.fromEntries((["propose", "confirm", "pages", "history", "facts"] as const).map(done)) }, confirmed: [confirmed(1), confirmed(2)] };
  return { runner, store, run };
}

describe("the step that reads reviews and comments", () => {
  it("asks once for each competitor with its company, domain and the report's countries, and saves what was read", async () => {
    const log = { reviews: 0, tags: [] as string[] };
    const seen: object[] = [];
    const api = apiWith({}, log);
    const original = api.reviews;
    api.reviews = async (body) => (seen.push(body), original(body));
    const { runner, run } = setUp(api);
    const ended = await runner.advance({ ...run, countries: ["US", "IN"] });
    expect(seen).toEqual([
      { reportId: "r", product: "Product 1", company: "Company 1", domain: "p1.example.com", countries: ["US", "IN"], idea: run.idea, audience: "" },
      { reportId: "r", product: "Product 2", company: "Company 2", domain: "p2.example.com", countries: ["US", "IN"], idea: run.idea, audience: "" },
    ]);
    expect(ended.steps.reviews).toMatchObject({ status: "done", message: "Read 30 reviews and 4 comments for 2 competitors. 1 competitor with an app that is clearly theirs." });
    expect(ended.evidence?.reviews?.["p1.example.com"].texts).toHaveLength(34);
    expect(ended.evidence?.reviews?.["p2.example.com"]).toMatchObject({ apps: [], noApp: [{ country: "US" }], texts: [] });
  });

  it("goes on from the competitors that are read when the step is tried again", async () => {
    const log = { reviews: 0, tags: [] as string[] };
    let fail = true;
    const { runner, run } = setUp(
      apiWith(
        {
          reviews: async (body) => {
            if (body.domain === "p2.example.com" && fail) throw new StepError("The server could not be reached. Check your connection and try again.", { refused: false, tokens: 0 });
            log.reviews++;
            return { ok: true, mode: "full", voice: readOf(body.domain, body.product, textsOf(body.domain)), sources: [], tokens: 0 };
          },
        },
        log,
      ),
    );
    const stopped = await runner.advance(run);
    expect(stopped.steps.reviews.status).toBe("failed");
    expect(Object.keys(stopped.evidence?.reviews ?? {})).toEqual(["p1.example.com"]);
    fail = false;
    const ended = await runner.retry(stopped, "reviews");
    expect(ended.steps.reviews.status).toBe("done");
    expect(log.reviews).toBe(2);
  });
});

describe("the step that tags reviews and comments", () => {
  it("tags one group at a time, then counts by code, and saves the counts with the tags", async () => {
    const log = { reviews: 0, tags: [] as string[] };
    const { runner, run } = setUp(apiWith({}, log));
    const ended = await runner.advance(run);
    expect(log.tags).toEqual(["appstore:25", "appstore:5", "hn:4"]);
    expect(ended.steps.tags).toMatchObject({ status: "done", tokens: 3_000, message: "Tagged 34 of 34 texts for 1 competitor with counts." });
    const voice = ended.evidence!.voice!["p1.example.com"];
    expect(voice).toMatchObject({ competitor: "Product 1", done: true, batches: { failed: [] } });
    expect(voice.batches.tried).toEqual(["review-p1.example.com-1", "review-p1.example.com-26", "hn-p1.example.com-1"]);
    const [reviews, comments] = voice.counts;
    expect(reviews).toMatchObject({ source: "appstore", read: 30, tagged: 30, notAbout: 0, untagged: 0 });
    // Counted in code: 15 reviews speak of price (the even numbers), and those of 1 star are the numbers divisible by 3 (0, 6, 12, 18, 24).
    const price = reviews.topics.find((t) => t.topic === "price")!;
    expect(price).toMatchObject({ count: 15, lowStar: 5 });
    expect(price.examples).toHaveLength(2);
    expect(price.examples.every((e) => e.sourceUrl.startsWith("https://apps.apple.com/us/app/id1?see-all=reviews#review-"))).toBe(true);
    expect(comments).toMatchObject({ source: "hn", read: 4, tagged: 4 });
    // The competitor that had nothing to read has an empty, finished record.
    expect(ended.evidence!.voice!["p2.example.com"]).toMatchObject({ done: true, counts: [], tags: [] });
  });

  it("counts a group whose answer could not be used as untagged, and says so", async () => {
    const { runner, run } = setUp(
      apiWith({
        tags: async (body) => (body.texts.length === 5 ? { ok: true, mode: "full", tags: [], failed: "The AI's answer for a group of texts could not be used, so those texts were left untagged.", tokens: 1_800 } : { ok: true, mode: "full", tags: body.texts.map(tagFor), failed: null, tokens: 1_000 }),
      }),
    );
    const ended = await runner.advance(run);
    const voice = ended.evidence!.voice!["p1.example.com"];
    expect(voice.batches.failed).toEqual(["review-p1.example.com-26"]);
    expect(voice.notes).toEqual(["The AI's answer for a group of texts could not be used, so those texts were left untagged."]);
    expect(voice.counts[0]).toMatchObject({ read: 30, tagged: 25, untagged: 5 });
    expect(ended.steps.tags.message).toBe("Tagged 29 of 34 texts for 1 competitor with counts. 5 texts could not be tagged.");
  });

  it("counts a text the AI gave no tag for as untagged, and a text it says is about something else apart", async () => {
    const { runner, run } = setUp(
      apiWith({
        tags: async (body) => ({
          ok: true,
          mode: "full",
          tags: body.texts.flatMap((t, i): Tag[] => (i === 0 ? [] : i === 1 ? [{ textId: t.id, topics: ["other"], sentiment: "mixed", about: false }] : [tagFor(t)])),
          failed: null,
          tokens: 500,
        }),
      }),
    );
    const voice = (await runner.advance(run)).evidence!.voice!["p1.example.com"];
    expect(voice.counts[0]).toMatchObject({ read: 30, untagged: 2, notAbout: 2, tagged: 26 });
    expect(voice.counts[0].read).toBe(voice.counts[0].tagged + voice.counts[0].notAbout + voice.counts[0].untagged);
    expect(voice.counts[1]).toMatchObject({ read: 4, untagged: 1, notAbout: 1, tagged: 2 });
  });

  it("keeps the groups it tagged when it stops, and does not ask for them again", async () => {
    const log = { reviews: 0, tags: [] as string[] };
    let stop = true;
    const { runner, run } = setUp(
      apiWith(
        {
          tags: async (body) => {
            if (body.source === "hn" && stop) throw new StepError("Today's free capacity is used up. Read a sample report, or come back tomorrow.", { refused: true, tokens: 0 });
            log.tags.push(`${body.source}:${body.texts.length}`);
            return { ok: true, mode: "full", tags: body.texts.map(tagFor), failed: null, tokens: 1_000 };
          },
        },
        log,
      ),
    );
    const stopped = await runner.advance(run);
    expect(stopped.steps.tags).toMatchObject({ status: "refused", tokens: 2_000 });
    expect(stopped.evidence!.voice!["p1.example.com"]).toMatchObject({ done: false, batches: { tried: ["review-p1.example.com-1", "review-p1.example.com-26"] } });
    stop = false;
    const ended = await runner.retry(stopped, "tags");
    expect(log.tags).toEqual(["appstore:25", "appstore:5", "hn:4"]);
    expect(ended.steps.tags).toMatchObject({ status: "done", tokens: 3_000 });
  });

  it("waits out a short busy answer for the group and asks again", async () => {
    const sleeps: number[] = [];
    let first = true;
    const { runner, run } = setUp(
      apiWith({
        tags: async (body) => {
          if (first) {
            first = false;
            throw new StepError("busy", { refused: true, tokens: 0, retryAfterMs: 30_000 });
          }
          return { ok: true, mode: "full", tags: body.texts.map(tagFor), failed: null, tokens: 1_000 };
        },
      }),
      { sleep: async (ms) => void sleeps.push(ms) },
    );
    const ended = await runner.advance(run);
    expect(sleeps).toEqual([31_000]);
    expect(ended.steps.tags.status).toBe("done");
  });
});

describe("the lines under the steps and the counting", () => {
  it("counts each source that has texts, and none for one that has none", () => {
    const read = readOf("p1.example.com", "Product 1", [review("p1.example.com", 1, 1, "The price is far too high for what it does.")]);
    const counts = countsOf("Product 1", read, { tags: [tagFor(read.texts[0])] }, "2026-12-06T00:00:00.000Z");
    expect(counts.map((c) => c.source)).toEqual(["appstore"]);
    expect(counts[0]).toMatchObject({ read: 1, tagged: 1, topics: [{ topic: "price", count: 1, lowStar: 1 }] });
  });

  it("sums what was read and tagged", () => {
    expect(reviewsSummary([readOf("a.example.com", "A", [review("a", 1, 1, "x"), comment("a", 1, "y")]), readOf("b.example.com", "B", [], false)])).toBe("Read 1 review and 1 comment for 2 competitors. 1 competitor with an app that is clearly theirs.");
    const voice = (read: number, untagged: number, tagged: number): VoiceTagged => ({ competitor: "A", domain: "a", tags: [], batches: { tried: [], failed: [] }, done: true, notes: [], counts: [{ source: "appstore", read, tagged, notAbout: read - tagged - untagged, untagged, sentiments: { positive: 0, mixed: 0, negative: 0 }, topics: [] }] });
    expect(tagsSummary([voice(10, 0, 9), voice(20, 2, 18)])).toBe("Tagged 28 of 30 texts for 2 competitors with counts. 2 texts could not be tagged.");
  });
});
