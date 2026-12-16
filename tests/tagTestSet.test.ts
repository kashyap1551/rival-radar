import { describe, expect, it } from "vitest";
import { agreement, disagreements, type Labels } from "../src/lib/tagtest/agree";
import { pickTexts, type Candidate } from "../src/lib/tagtest/pick";
import { buildSheet } from "../src/lib/tagtest/sheet";

// RR-54: the fresh tag test set. Every product, text and label here is invented. Nothing calls the network or the AI.

const words = (n: number, seed: string) => Array.from({ length: n }, (_, i) => `${seed}${i}`).join(" ");
const make = (source: "appstore" | "hn", product: string, n: number): Candidate[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${source}-${product}-${i}`, source, product, url: `https://example.invalid/${source}/${product}/${i}`, text: `${product} ${words(12, `${source}${i}x`)}` }));
const pool = [
  ...["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India1", "Juliet"].flatMap((p) => make("appstore", p, 5)),
  ...["Kilo", "Lima", "Mike", "November", "Oscar", "Papa", "Quebec", "Romeo", "Sierra", "Tango"].flatMap((p) => make("hn", p, 5)),
];
const options = { excludeIds: new Set<string>(), excludeProducts: new Set<string>(), perSource: 20, maxPerProduct: 6, minProducts: 8, seed: 1 };

describe("picking the texts", () => {
  it("takes 20 of each source, from at least 8 products, and no product more than 6 times", () => {
    const { picked } = pickTexts(pool, options);
    expect(picked).toHaveLength(40);
    expect(picked.filter((c) => c.source === "appstore")).toHaveLength(20);
    expect(picked.filter((c) => c.source === "hn")).toHaveLength(20);
    const byProduct = new Map<string, number>();
    for (const c of picked) byProduct.set(c.product, (byProduct.get(c.product) ?? 0) + 1);
    expect(byProduct.size).toBeGreaterThanOrEqual(8);
    expect(Math.max(...byProduct.values())).toBeLessThanOrEqual(6);
  });

  it("is the same for the same seed, and not for another", () => {
    const a = pickTexts(pool, options).picked.map((c) => c.id);
    expect(pickTexts(pool, options).picked.map((c) => c.id)).toEqual(a);
    expect(pickTexts(pool, { ...options, seed: 2 }).picked.map((c) => c.id)).not.toEqual(a);
  });

  it("refuses an id or a product that an earlier run used, and says why", () => {
    const { picked, refused } = pickTexts(pool, { ...options, excludeIds: new Set(["appstore-Alpha-0"]), excludeProducts: new Set(["bravo"]) });
    expect(picked.some((c) => c.id === "appstore-Alpha-0")).toBe(false);
    expect(picked.some((c) => c.product === "Bravo")).toBe(false);
    expect(refused.find((r) => r.id === "appstore-Alpha-0")?.why).toBe("used before");
    expect(refused.find((r) => r.id === "appstore-Bravo-0")?.why).toBe("product in an earlier set");
  });

  it("refuses a text under 40 or over 600 characters, and a copy of one already taken", () => {
    const odd: Candidate[] = [
      { id: "s1", source: "hn", product: "Zulu", url: "u", text: "too short" },
      { id: "l1", source: "hn", product: "Zulu", url: "u", text: "x".repeat(601) },
      { id: "c1", source: "hn", product: "Yankee", url: "u", text: "Yankee " + words(12, "same") },
      { id: "c2", source: "hn", product: "Yankee", url: "u", text: "Yankee   " + words(12, "same").toUpperCase() },
    ];
    const { picked, refused } = pickTexts(odd, { ...options, perSource: 5, minProducts: 1 });
    expect(picked.map((c) => c.id)).toEqual(["c1"]);
    expect(refused.map((r) => r.why).sort()).toEqual(["a copy", "too long", "too short"]);
  });

  it("takes out what could name a person before the text is kept", () => {
    const { picked } = pickTexts([{ id: "p1", source: "hn", product: "Xray", url: "u", text: "Mail me at someone@example.com or see https://example.com/me about Xray, it works well for everybody here." }], { ...options, perSource: 1, minProducts: 1 });
    expect(picked[0].text).not.toMatch(/someone@|https?:|example\.com/);
    expect(picked[0].text).toContain("[email removed]");
  });

  it("says when there are too few: fewer than asked, or too few products", () => {
    const few = pickTexts(make("hn", "Solo", 30), { ...options, perSource: 20, maxPerProduct: 6, minProducts: 3 });
    expect(few.picked.length).toBeLessThan(20);
    expect(few.problems.join(" ")).toMatch(/hn: 6 of 20/);
    expect(few.problems.join(" ")).toMatch(/products/);
  });
});

describe("the label sheet", () => {
  const items = [
    { key: "t01", product: "Zephyr", stars: 2, text: "The invented app keeps crashing when I open a call." },
    { key: "t02", product: "Quill", stars: null, text: 'It <b>costs</b> too much & "never" works.' },
  ];
  const html = buildSheet(items);

  it("is one file with no address to anywhere", () => {
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toMatch(/<script[^>]+src=|<link[^>]+href=|@import/);
  });

  it("shows each text, escaped, and asks about the product, the tone and the topics in the step's own words", () => {
    expect(html).toContain("The invented app keeps crashing when I open a call.");
    expect(html).toContain("&lt;b&gt;costs&lt;/b&gt; too much &amp; &quot;never&quot; works.");
    expect(html).not.toContain("<b>costs</b>");
    for (const topic of ["ease of use", "price", "bugs", "speed", "support", "missing features", "integrations", "accuracy", "other"]) expect(html).toContain(topic);
    for (const tone of ["positive", "mixed", "negative"]) expect(html).toContain(tone);
    expect(html.match(/<fieldset/g)!.length).toBeGreaterThanOrEqual(6);
  });

  it("shows what the tag step is shown, the product's name and a review's stars, and nothing else about the text", () => {
    expect(html).toContain("Zephyr");
    expect(html).toContain("2 stars");
    expect(html).toContain("Quill");
    expect(html.match(/\d stars?/g)).toEqual(["2 stars"]);
    const plain = buildSheet([{ key: "t01", product: "Zephyr", stars: null, text: "Plain words about a thing." }]).toLowerCase();
    for (const word of ["gpt", "model", "tagged by", "app store", "hacker news", "rating", "source", "stars"]) expect(plain, word).not.toContain(word);
  });

  it("shows the texts in the order given, with no number that says how many of each kind", () => {
    expect(html.indexOf("Zephyr")).toBeLessThan(html.indexOf("Quill"));
    expect(html).not.toMatch(/\b(reviews?|comments?) (of|from)\b/i);
  });

  it("has labels for every control and a way to save the answers as a file", () => {
    expect(html).toMatch(/<label[^>]*for=/);
    expect(html).toContain("Download my answers");
    expect(html).toContain("labeler");
  });
});

describe("how much two people agree", () => {
  const a: Labels = {
    t1: { about: true, sentiment: "negative", topics: ["bugs"] },
    t2: { about: true, sentiment: "positive", topics: ["price", "ease of use"] },
    t3: { about: false, sentiment: "mixed", topics: ["other"] },
    t4: { about: true, sentiment: "mixed", topics: ["speed"] },
  };

  it("is 100 percent and kappa 1 for the same answers", () => {
    const got = agreement(a, a);
    expect(got.texts).toBe(4);
    expect(got.about).toEqual({ agree: 1, kappa: 1 });
    expect(got.sentiment.agree).toBe(1);
    expect(got.topics.exact).toBe(1);
    expect(disagreements(a, a)).toEqual([]);
  });

  it("counts the differences, and gives kappa as agreement beyond chance", () => {
    const b: Labels = { ...a, t1: { ...a.t1, sentiment: "mixed" }, t3: { about: true, sentiment: "mixed", topics: ["other"] }, t2: { ...a.t2, topics: ["price"] } };
    const got = agreement(a, b);
    expect(got.about.agree).toBe(0.75);
    expect(got.sentiment.agree).toBe(0.75);
    expect(got.topics.exact).toBe(0.75);
    expect(got.topics.jaccard).toBeCloseTo((1 + 0.5 + 1 + 1) / 4, 5);
    expect(got.about.kappa).toBeLessThan(0.75);
    expect(disagreements(a, b).map((d) => [d.id, d.fields.join("+")]).sort()).toEqual([["t1", "sentiment"], ["t2", "topics"], ["t3", "about"]]);
  });

  it("only compares texts that both have answered, and says how many", () => {
    const b: Labels = { t1: a.t1, t2: a.t2 };
    expect(agreement(a, b).texts).toBe(2);
    expect(agreement(a, {}).texts).toBe(0);
  });
});
