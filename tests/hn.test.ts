import { describe, expect, it } from "vitest";
import { createHnClient, hnSearchUrl, mentions, parseHits } from "@/lib/sources/hn";
import { fakeClock, fakeFetch, fixture, jsonResponse, NOW } from "./helpers/fakeNet";

const SEARCH = fixture("hn/search.json");
const NOTEWELL = { name: "Notewell", domain: "notewell.example.com" };
const from = new Date("2024-12-06T12:00:00Z");
const to = new Date(NOW);

describe("the search address", () => {
  it("asks by relevance or by date, for stories and comments, within the dates", () => {
    const url = new URL(hnSearchUrl({ query: "Notewell", from, to }));
    expect(url.origin + url.pathname).toBe("https://hn.algolia.com/api/v1/search");
    expect(url.searchParams.get("tags")).toBe("(story,comment)");
    expect(url.searchParams.get("numericFilters")).toBe(`created_at_i>${from.getTime() / 1000},created_at_i<${NOW / 1000}`);
    const byDate = new URL(hnSearchUrl({ query: "Notewell", from, to, sort: "date", kind: "comment", limit: 30 }));
    expect(byDate.pathname).toBe("/api/v1/search_by_date");
    expect(byDate.searchParams.get("tags")).toBe("comment");
    expect(byDate.searchParams.get("hitsPerPage")).toBe("30");
  });
});

describe("reading the answers", () => {
  const items = parseHits(JSON.parse(SEARCH));

  it("returns text, date and link, and no writer's name", () => {
    expect(items[0]).toEqual({
      id: "40000001",
      type: "comment",
      text: 'We tried Notewell for a month.\nThe CRM sync is "great" but it\'s slow.',
      date: "2026-08-14T12:00:00Z",
      url: "https://news.ycombinator.com/item?id=40000001",
      storyTitle: "Ask HN: Call note tools?",
    });
    expect(items[1]).toMatchObject({ type: "story", text: "Show HN: Our scheduler\nNothing to do with note tools." });
    expect(JSON.stringify(items)).not.toContain("invented_handle");
  });

  it("tells a mention from a look-alike word", () => {
    expect(mentions("see https://notewell.example.com/x", NOTEWELL)).toBe(true);
    expect(mentions("Notewell, then.", NOTEWELL)).toBe(true);
    expect(mentions("please notewell this", NOTEWELL)).toBe(false);
    expect(mentions("Notewellness is a spa", NOTEWELL)).toBe(false);
    expect(mentions("we use call buddy daily", { name: "Call Buddy", domain: "callbuddy.example.com" })).toBe(true);
    expect(mentions("it is ok", { name: "ok", domain: "ok.example.com" })).toBe(false);
  });
});

describe("finding what was said about a company", () => {
  function setUp(answer: (url: string) => Response) {
    const time = fakeClock();
    const net = fakeFetch(answer, time.clock.now);
    return { client: createHnClient({ fetcher: net.fetcher, clock: time.clock }), calls: net.calls };
  }

  it("searches the domain and the name, keeps real mentions once, newest first", async () => {
    const { client, calls } = setUp(() => jsonResponse(SEARCH));
    const found = await client.findMentions(NOTEWELL, { from, to, max: 30, kind: "comment" });
    expect(found.items.map((i) => i.id)).toEqual(["40000003", "40000001"]);
    expect(found.problems).toEqual([]);
    expect(calls.map((c) => new URL(c.url).searchParams.get("query"))).toEqual(["notewell.example.com", "Notewell", "Notewell"]);
    expect(calls[1].at - calls[0].at).toBeGreaterThanOrEqual(1000);
  });

  it("keeps no more than asked", async () => {
    const { client } = setUp(() => jsonResponse(SEARCH));
    expect((await client.findMentions(NOTEWELL, { from, to, max: 1 })).items).toHaveLength(1);
  });

  it("names the problem when the search is down", async () => {
    const { client } = setUp(() => jsonResponse("down", 500));
    const found = await client.findMentions(NOTEWELL, { from, to, max: 30 });
    expect(found.items).toEqual([]);
    expect(found.problems[0]).toBe("Hacker News search answered 500");
  });
});
