import { describe, expect, it } from "vitest";
import { createAppStoreClient, matchApp, parseApps, parseReviews, reviewsFeedUrl, reviewsPageUrl, type AppInfo } from "@/lib/sources/appstore";
import { fakeClock, fakeFetch, fixture, jsonResponse } from "./helpers/fakeNet";

const SEARCH = fixture("appstore/search.json");
const REVIEWS = fixture("appstore/reviews.json");
const NOTEWELL = { name: "Notewell", domain: "notewell.example.com" };

const app = (over: Partial<AppInfo>): AppInfo => ({ id: 1, name: "Notewell", seller: "", sellerUrl: "", bundleId: "", ratingCount: 0, ...over });

function setUp(answer: (url: string) => Response | undefined) {
  const time = fakeClock();
  const net = fakeFetch(answer, time.clock.now);
  return { client: createAppStoreClient({ fetcher: net.fetcher, clock: time.clock }), calls: net.calls };
}

const lookupOf = (id: number) => ({ resultCount: 1, results: JSON.parse(SEARCH).results.filter((r: { trackId?: number }) => r.trackId === id) });

const page = (from: number, count: number) => ({
  feed: {
    entry: Array.from({ length: count }, (_, i) => ({
      id: { label: String(from + i) },
      "im:rating": { label: "4" },
      "im:version": { label: "1.0" },
      title: { label: "ok" },
      content: { label: `invented review ${from + i}` },
      updated: { label: "2026-11-01T00:00:00-07:00" },
    })),
  },
});

describe("finding the app", () => {
  it("reads the search results and skips what has no id", () => {
    expect(parseApps(JSON.parse(SEARCH))).toHaveLength(2);
  });

  it("accepts an app that holds the product's name and points at the competitor's domain", () => {
    expect(matchApp(app({ name: "Notewell: Call Notes", sellerUrl: "https://www.notewell.example.com" }), NOTEWELL)).toBe("domain");
    expect(matchApp(app({ name: "Notewell Call Notes", bundleId: "com.example.notewell.ios" }), NOTEWELL)).toBe("domain");
  });

  it("accepts a name when the seller is the company, with or without the words of its legal form", () => {
    expect(matchApp(app({ name: "Notewell: Call Notes", seller: "Notewell Inc." }), NOTEWELL)).toBe("name");
    expect(matchApp(app({ name: "Notewell.ai - Notes", seller: "NOTEWELL.AI, INC" }), { name: "Notewell.ai", domain: "notewell.example.com" })).toBe("name");
    expect(matchApp(app({ name: "Tally Mobile", seller: "Tally Solutions Private Limited" }), { name: "Tally", domain: "tallysolutions.com" })).toBe("name");
    expect(matchApp(app({ name: "Notewell", seller: "Acme Labs" }), { name: "Notewell", domain: "notewell.example.com", company: "Acme" })).toBe("name");
  });

  it("refuses an app that is the maker's but not the product's: the name must hold the product's name (RR-04, rule 6)", () => {
    // Day 0 took these by domain alone.
    expect(matchApp(app({ name: "Accounting App - Zoho Books", seller: "Zoho Corporation", sellerUrl: "https://www.zoho.com" }), { name: "Zoho Invoice", domain: "zoho.com" })).toBeNull();
    expect(matchApp(app({ name: "TallyIra", seller: "Tally Solutions Pvt Ltd", sellerUrl: "https://tallysolutions.com" }), { name: "Tally", domain: "tallysolutions.com" })).toBeNull();
    expect(matchApp(app({ name: "ClearPro", seller: "Defmacro Software", sellerUrl: "https://cleartax.in" }), { name: "ClearTax", domain: "cleartax.in" })).toBeNull();
    expect(matchApp(app({ name: "ClearPro", seller: "Defmacro Software", sellerUrl: "https://cleartax.in" }), { name: "ClearTax GST", domain: "cleartax.in" })).toBeNull();
    // A domain alone proves nothing about the name.
    expect(matchApp(app({ name: "Call Notes", sellerUrl: "https://www.notewell.example.com" }), NOTEWELL)).toBeNull();
  });

  it("takes the product's own app, and a product written with its ending", () => {
    expect(matchApp(app({ name: "Zoho Invoice - Invoice Maker", seller: "Zoho Corporation", sellerUrl: "https://www.zoho.com" }), { name: "Zoho Invoice", domain: "zoho.com" })).toBe("domain");
    expect(matchApp(app({ name: "Tally", seller: "Tally Solutions Pvt Ltd", sellerUrl: "https://tallysolutions.com" }), { name: "Tally.ERP 9", domain: "tallysolutions.com" })).toBe("domain");
    expect(matchApp(app({ name: "Otter Transcribe Voice Notes", sellerUrl: "https://otter.ai" }), { name: "Otter.ai", domain: "otter.ai" })).toBe("domain");
  });

  it("refuses another company's app with the same name", () => {
    expect(matchApp(app({ name: "Notewell - Daily Journal", seller: "Quiet Pages Studio" }), NOTEWELL)).toBeNull();
    expect(matchApp(app({ name: "Notewell Helper for Gardens", seller: "Notewell Garden Club" }), NOTEWELL)).toBeNull();
    expect(matchApp(app({ sellerUrl: "https://badnotewell.example.com.evil.example.net" }), NOTEWELL)).toBeNull();
  });

  it("searches, picks the competitor's own app and confirms it with a lookup", async () => {
    const { client, calls } = setUp((url) => (url.includes("/search?") ? jsonResponse(SEARCH) : url.includes("/lookup?") ? jsonResponse(lookupOf(900000002)) : undefined));
    const found = await client.findApp(NOTEWELL, "US");
    expect(found).toMatchObject({ status: "found", matchedBy: "domain", app: { id: 900000002, name: "Notewell: Call Notes" } });
    const search = new URL(calls[0].url);
    expect(search.searchParams.get("term")).toBe("Notewell");
    expect(search.searchParams.get("country")).toBe("us");
    expect(search.searchParams.get("entity")).toBe("software");
    expect(new URL(calls[1].url).searchParams.get("id")).toBe("900000002");
    // Apple allows about twenty searches a minute.
    expect(calls[1].at - calls[0].at).toBeGreaterThanOrEqual(3000);
  });

  it("finds nothing when no app is the competitor's, or the lookup does not confirm it", async () => {
    const stranger = setUp(() => jsonResponse({ results: [] }));
    expect(await stranger.client.findApp(NOTEWELL, "in")).toEqual({ status: "not_found", considered: [] });
    const unconfirmed = setUp((url) => jsonResponse(url.includes("/search?") ? SEARCH : { results: [] }));
    expect(await unconfirmed.client.findApp(NOTEWELL, "us")).toMatchObject({ status: "not_found" });
  });

  it("takes no app when the search finds only another product of the same maker, and says which apps it passed over", async () => {
    const books = { trackId: 5, trackName: "Accounting App - Zoho Books", sellerName: "Zoho Corporation", sellerUrl: "https://www.zoho.com", bundleId: "com.zoho.books", userRatingCount: 900 };
    const { client, calls } = setUp(() => jsonResponse({ resultCount: 1, results: [books] }));
    expect(await client.findApp({ name: "Zoho Invoice", domain: "zoho.com" }, "in")).toEqual({ status: "not_found", considered: ["Accounting App - Zoho Books (Zoho Corporation)"] });
    // No lookup is made for an app that is not taken.
    expect(calls).toHaveLength(1);
  });

  it("says the store is unavailable instead of failing", async () => {
    const down = setUp(() => jsonResponse("down", 503));
    expect(await down.client.findApp(NOTEWELL, "us")).toEqual({ status: "unavailable", reason: "Apple answered 503" });
    const strange = setUp(() => jsonResponse({ nothing: true }));
    expect(await strange.client.findApp(NOTEWELL, "us")).toMatchObject({ status: "unavailable" });
  });
});

describe("reading reviews", () => {
  it("returns rating, title, text, date and version, and no name of any person", () => {
    const reviews = parseReviews(JSON.parse(REVIEWS));
    expect(reviews[0]).toEqual({
      id: "7000000001",
      rating: 2,
      title: "Too expensive now",
      text: "The price went up and the free plan lost most of its calls.",
      date: "2026-11-20T10:00:00-07:00",
      version: "4.2.0",
    });
    expect(reviews).toHaveLength(2);
    expect(JSON.stringify(reviews)).not.toContain("Invented");
  });

  it("copes with a single review and an empty page", () => {
    const single = { feed: { entry: JSON.parse(REVIEWS).feed.entry[1] } };
    expect(parseReviews(single)).toHaveLength(1);
    expect(parseReviews({ feed: {} })).toEqual([]);
  });

  it("builds the addresses for a country", () => {
    expect(reviewsFeedUrl("IN", 900000002, 3)).toBe("https://itunes.apple.com/in/rss/customerreviews/page=3/id=900000002/sortby=mostrecent/json");
    expect(reviewsPageUrl("US", 900000002)).toBe("https://apps.apple.com/us/app/id900000002?see-all=reviews");
  });

  const pages = (url: string) => {
    const n = Number(/page=(\d+)/.exec(url)![1]);
    return jsonResponse(page((n - 1) * 50, n === 3 ? 7 : 50));
  };

  it("reads page after page up to the number asked for", async () => {
    const { client, calls } = setUp(pages);
    const read = await client.readReviews(900000002, "us", 60);
    expect(read.reviews).toHaveLength(60);
    expect(read.pagesRead).toBe(2);
    expect(calls[1].at - calls[0].at).toBeGreaterThanOrEqual(1000);
  });

  it("stops after a short page", async () => {
    const { client } = setUp(pages);
    const read = await client.readReviews(900000002, "us", 500);
    expect(read.reviews).toHaveLength(107);
    expect(read.pagesRead).toBe(3);
  });

  it("never goes past 500 reviews or 10 pages", async () => {
    const { client, calls } = setUp((url) => jsonResponse(page(Number(/page=(\d+)/.exec(url)![1]) * 100, 50)));
    expect((await client.readReviews(900000002, "us", 5000)).reviews).toHaveLength(500);
    expect(calls).toHaveLength(10);
  });

  it("keeps what it has when a later page fails, and says what happened", async () => {
    const { client } = setUp((url) => (url.includes("page=1/") ? jsonResponse(page(0, 50)) : jsonResponse("no", 502)));
    const read = await client.readReviews(900000002, "us", 100);
    expect(read.reviews).toHaveLength(50);
    expect(read.problem).toBe("Reviews unavailable from page 2: Apple answered 502");
  });
});
