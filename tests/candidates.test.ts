import { describe, expect, it } from "vitest";
import { appName, candidatesFrom, findCandidates, interleave, KEEP_CANDIDATES, MAX_SEARCHES, mergeCandidates, searchPlan, sharesAWord, tidyTerms, type Found } from "@/lib/intake/candidates";
import type { RawCompetitor } from "@/lib/intake/check";
import type { AppInfo } from "@/lib/sources/appstore";

// RR-02, part B1 and B5: App Store candidates, on invented search results. No network.

const app = (id: number, name: string, sellerUrl: string, ratingCount: number, over: Partial<AppInfo> = {}): AppInfo => ({ id, name, seller: `${name} Inc`, sellerUrl, bundleId: `com.example.${id}`, ratingCount, ...over });

describe("the search terms the AI gave", () => {
  it("are tidied: at most 3, 2 to 40 characters, no repeats", () => {
    expect(tidyTerms(["  split   rent ", "Split Rent", "x", "a".repeat(41), "bill splitting", "shared groceries", "a fifth one"])).toEqual(["split rent", "bill splitting", "shared groceries"]);
    expect(tidyTerms([])).toEqual([]);
  });
});

describe("which searches are made", () => {
  it("each term in each country, the first terms first, at most 6", () => {
    expect(searchPlan(["a", "b"], ["US", "IN"])).toEqual([
      { term: "a", country: "US" },
      { term: "a", country: "IN" },
      { term: "b", country: "US" },
      { term: "b", country: "IN" },
    ]);
    const all = searchPlan(["a", "b", "c"], ["US", "IN", "GB"]);
    expect(all).toHaveLength(MAX_SEARCHES);
    // Every country is searched with the first two terms before the third term is tried.
    expect(all.map((p) => `${p.term}${p.country}`)).toEqual(["aUS", "aIN", "aGB", "bUS", "bIN", "bGB"]);
    expect(searchPlan([], ["US"])).toEqual([]);
  });
});

describe("the apps found, as candidates", () => {
  it("drops the tagline from a name", () => {
    expect(appName({ name: "Vyapar: Invoice Maker & GST Billing" })).toBe("Vyapar");
    expect(appName({ name: "myBillBook - GST Invoice App" })).toBe("myBillBook");
    expect(appName({ name: "Splitwise" })).toBe("Splitwise");
  });

  it("keep the store's own order (its relevance), not the number of ratings", () => {
    const found: Found[] = [
      { country: "US", app: app(1, "Small", "https://small.example.com/", 30) },
      { country: "US", app: app(2, "Big", "https://big.example.com/", 90_000) },
      { country: "IN", app: app(3, "Middle", "https://middle.example.com/", 4_000) },
    ];
    // The rating count is carried, to be shown.
    expect(candidatesFrom(found).map((c) => [c.name, c.ratingCount])).toEqual([["Small", 30], ["Big", 90_000], ["Middle", 4_000]]);
  });

  it("are one for each domain: the first app the store gave for it, whatever country or search found it", () => {
    const found: Found[] = [
      { country: "IN", app: app(2, "Splitwise: Split Expenses", "https://splitwise.com/about", 2_500) },
      { country: "US", app: app(1, "Splitwise", "https://www.splitwise.com/", 500) },
      { country: "US", app: app(3, "Splitwise Lite", "https://SPLITWISE.com", 10) },
    ];
    const got = candidatesFrom(found);
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ appId: 2, name: "Splitwise", domain: "splitwise.com", ratingCount: 2_500, country: "IN", url: "https://apps.apple.com/in/app/id2" });
    // The seller's own page is the product page when it is on the domain.
    expect(got[0].productPage).toBe("https://splitwise.com/about");
  });

  it("use the home page when the seller's address is not a page of the same domain", () => {
    const got = candidatesFrom([{ country: "US", app: app(1, "A", "https://a.example.com/", 5) }]);
    expect(got[0].productPage).toBe("https://a.example.com/");
  });

  it("leave out an app whose seller gives no usable domain", () => {
    const found: Found[] = [
      { country: "US", app: app(1, "NoSeller", "", 100) },
      { country: "US", app: app(2, "Ip", "http://127.0.0.1/", 100) },
      { country: "US", app: app(3, "Local", "https://printer.local/", 100) },
      { country: "US", app: app(4, "Port", "https://a.example.com:8443/", 100) },
      { country: "US", app: app(5, "Fine", "fine.example.com", 100) },
    ];
    expect(candidatesFrom(found).map((c) => c.name)).toEqual(["Fine"]);
  });

  it("leave out a seller whose address is the store's own page (PROPOSE-2 first run: Sage Accounting gave apps.apple.com)", () => {
    const found: Found[] = [
      { country: "GB", app: app(1, "Sage Accounting", "https://apps.apple.com/gb/app/sage-accounting/id1341612411", 900) },
      { country: "GB", app: app(2, "Old link", "https://itunes.apple.com/gb/app/id2", 800) },
      { country: "GB", app: app(3, "Own site", "https://own.example.com/", 700) },
    ];
    expect(candidatesFrom(found).map((c) => c.name)).toEqual(["Own site"]);
  });

  it("take the campaign tags (utm_) off the seller's address and keep any other part of it", () => {
    const got = candidatesFrom([
      { country: "GB", app: app(1, "Tagged", "http://tagged.example.com/?utm_source=app%20store&utm_medium=organic&utm_campaign=App%20launch", 100) },
      { country: "GB", app: app(2, "Kept", "https://kept.example.com/start?plan=free&UTM_term=x#top", 90) },
    ]);
    expect(got.map((c) => c.productPage)).toEqual(["http://tagged.example.com/", "https://kept.example.com/start?plan=free"]);
  });

  it("are kept to the first 15 the store gave", () => {
    const found: Found[] = Array.from({ length: 22 }, (_, i) => ({ country: "US" as const, app: app(i + 1, `App${i + 1}`, `https://app${i + 1}.example.com/`, (i + 1) * 10) }));
    const got = candidatesFrom(found);
    expect(got).toHaveLength(KEEP_CANDIDATES);
    expect(got[0].name).toBe("App1");
    expect(got[14].name).toBe("App15");
  });
});

describe("several searches in one list", () => {
  it("takes the first result of every search, then the second of every search, and so on", () => {
    expect(interleave([["a1", "a2", "a3"], ["b1"], ["c1", "c2"]])).toEqual(["a1", "b1", "c1", "a2", "c2", "a3"]);
    expect(interleave([])).toEqual([]);
    expect(interleave([[], []])).toEqual([]);
  });
});

describe("searching the App Store", () => {
  const discoverFrom = (table: Record<string, AppInfo[] | string>) => {
    const asked: string[] = [];
    return { asked, discover: async (term: string, country: string) => (asked.push(`${term}|${country}`), typeof table[`${term}|${country}`] === "string" ? { ok: false as const, reason: table[`${term}|${country}`] as string } : { ok: true as const, apps: (table[`${term}|${country}`] as AppInfo[] | undefined) ?? [] }) };
  };

  it("asks each country for each term, one after the other, and gathers what they find", async () => {
    const store = discoverFrom({
      "split rent|US": [app(1, "Alpha", "https://alpha.example.com/", 50)],
      "split rent|IN": [app(2, "Bravo", "https://bravo.example.com/", 500)],
      "bills|IN": [app(3, "Charlie", "https://charlie.example.com/", 5)],
    });
    const result = await findCandidates(store, ["split rent", "bills"], ["US", "IN"]);
    expect(store.asked).toEqual(["split rent|US", "split rent|IN", "bills|US", "bills|IN"]);
    // The first result of each search first (the store's own relevance), not the most rated first.
    expect(result.candidates.map((c) => c.name)).toEqual(["Alpha", "Bravo", "Charlie"]);
    expect(result.problems).toEqual([]);
  });

  it("goes on with what it has when a country has no results at all, and says nothing about it", async () => {
    const result = await findCandidates(discoverFrom({ "split rent|IN": [app(2, "Bravo", "https://bravo.example.com/", 500)] }), ["split rent"], ["GB", "IN"]);
    expect(result.candidates.map((c) => c.name)).toEqual(["Bravo"]);
    expect(result.problems).toEqual([]);
    expect((await findCandidates(discoverFrom({}), ["split rent"], ["GB"]))).toEqual({ candidates: [], problems: [] });
  });

  it("says once when Apple does not answer, and still uses the searches that did", async () => {
    const result = await findCandidates(discoverFrom({ "aa|US": "Apple answered 503", "aa|IN": "Apple answered 503", "bb|US": [app(1, "Alpha", "https://alpha.example.com/", 5)] }), ["aa", "bb"], ["US", "IN"]);
    expect(result.problems).toEqual(["The App Store search did not answer: Apple answered 503."]);
    expect(result.candidates.map((c) => c.name)).toEqual(["Alpha"]);
  });
});

describe("merging with the AI's proposals", () => {
  const raw = (domain: string, over: Partial<RawCompetitor> = {}): RawCompetitor => ({ company: "C", product: "P", domain, productPage: `https://${domain}/product`, reason: "Competes.", origin: "ai", ...over });
  const found: Found[] = [
    { country: "US", app: app(1, "Alpha", "https://alpha.example.com/", 900) },
    { country: "US", app: app(2, "Delta", "https://delta.example.com/", 800) },
    { country: "US", app: app(3, "Echo", "https://echo.example.com/", 700) },
  ];

  it("matches by domain: a product both named gets the App Store note, a product only the App Store found is added after the AI's", () => {
    const merged = mergeCandidates([raw("alpha.example.com"), raw("bravo.example.com")], candidatesFrom(found), 10);
    expect(merged.raws.map((r) => [r.domain, r.origin])).toEqual([["alpha.example.com", "ai"], ["bravo.example.com", "ai"], ["delta.example.com", "app_store"], ["echo.example.com", "app_store"]]);
    expect([...merged.notes.keys()]).toEqual(["alpha.example.com", "delta.example.com", "echo.example.com"]);
    expect(merged.notes.get("alpha.example.com")).toEqual({ name: "Alpha", ratingCount: 900, url: "https://apps.apple.com/us/app/id1" });
  });

  it("marks an App Store find with its rating count, in the words of the page", () => {
    const added = mergeCandidates([], candidatesFrom([{ country: "US", app: app(2, "Delta", "https://delta.example.com/", 12_345, { seller: "Delta Labs" }) }]), 5).raws[0];
    expect(added).toMatchObject({ company: "Delta Labs", product: "Delta", domain: "delta.example.com", productPage: "https://delta.example.com/", origin: "app_store", reason: "Found in the App Store (12,345 ratings)." });
  });

  it("recognises the AI's domain however it is written", () => {
    const merged = mergeCandidates([raw("https://www.ALPHA.example.com/")], candidatesFrom(found), 10);
    expect(merged.raws.map((r) => r.domain)).toEqual(["https://www.ALPHA.example.com/", "delta.example.com", "echo.example.com"]);
  });

  it("adds no more than there is room for, the most rated first", () => {
    expect(mergeCandidates([raw("bravo.example.com")], candidatesFrom(found), 1).raws.map((r) => r.domain)).toEqual(["bravo.example.com", "alpha.example.com"]);
    expect(mergeCandidates([raw("bravo.example.com")], candidatesFrom(found), 0).raws.map((r) => r.domain)).toEqual(["bravo.example.com"]);
  });
});

describe("an app that only the store found, and the idea (RR-14, part E4)", () => {
  const idea = "A help desk where small shops answer support tickets.";

  it("shares a word with the idea only when the word says what it is for", () => {
    expect(sharesAWord({ name: "Concert Tickets Pro", seller: "Gig Mobile" }, idea)).toBe(false);
    expect(sharesAWord({ name: "Free Support App", seller: "Zed" }, idea)).toBe(true);
    expect(sharesAWord({ name: "Zed", seller: "Shop Helpers Ltd" }, idea)).toBe(false); // "shop" is in too many names
    expect(sharesAWord({ name: "Zed", seller: "Answer Labs" }, idea)).toBe(true);
  });

  it("is left out of the merge, while an app the AI also named keeps its note", () => {
    const candidates = candidatesFrom([
      { country: "US", app: app(1, "Alpha", "https://alpha.example.com/", 900) },
      { country: "US", app: app(2, "Concert Tickets", "https://delta.example.com/", 800) },
      { country: "US", app: app(3, "Support Desk", "https://echo.example.com/", 50) },
    ]);
    const ai: RawCompetitor[] = [{ company: "Alpha Inc", product: "Alpha", domain: "alpha.example.com", productPage: "https://alpha.example.com/", reason: "It competes.", origin: "ai" }];
    const merged = mergeCandidates(ai, candidates, 5, idea);
    expect(merged.raws.map((r) => r.domain)).toEqual(["alpha.example.com", "echo.example.com"]);
    // The note is kept for every app found, so that a product the AI names when it is asked again still shows its ratings.
    expect(merged.notes.get("alpha.example.com")?.ratingCount).toBe(900);
  });
});
