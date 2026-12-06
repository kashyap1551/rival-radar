import { describe, expect, it } from "vitest";
import { TokenCapError } from "@/lib/ai/budget";
import { AiError } from "@/lib/ai/groq";
import { Ledger } from "@/lib/ai/ledger";
import { exampleIsFound, renderVoiceResults, runVoiceEval, voiceBarsOf, VOICE_CAP, type VoiceEvalMarket } from "@/lib/eval/voice";
import type { AppInfo, AppSearch, Review } from "@/lib/sources/appstore";
import type { HnItem } from "@/lib/sources/hn";

// RR-04, part D6: the customer voice check on an invented App Store, an invented Hacker News and an invented AI. No network, no AI.

const NOW = Date.parse("2026-12-06T12:00:00Z");
const IDS: Record<string, number> = { Alpha: 1, Beta: 2, Gamma: 3 };
const app = (id: number, name: string): AppInfo => ({ id, name, seller: `${name} Inc.`, sellerUrl: `https://${name.toLowerCase()}.example.com`, bundleId: "", ratingCount: 1 });
const review = (id: string, rating: number, text: string, day: number): Review => ({ id, rating, title: "Title", text, date: `2026-11-${String(day).padStart(2, "0")}T10:00:00Z`, version: "1" });
const comment = (id: string, text: string): HnItem => ({ id, type: "comment", text, date: "2026-10-01T00:00:00Z", url: `https://news.ycombinator.com/item?id=${id}`, storyTitle: "x" });

const MARKET: VoiceEvalMarket = {
  id: "us",
  name: "US",
  countries: ["US"],
  competitors: ["Alpha", "Beta", "Gamma", "Delta"].map((name) => ({ name, company: `${name} Inc.`, domain: `${name.toLowerCase()}.example.com` })),
};

const REVIEWS: Record<string, Review[]> = {
  Alpha: [review("a1", 1, "The price doubled and nobody told us about it, so we left.", 3), review("a2", 5, "It is easy to use and my whole team understood it quickly.", 2)],
  Beta: [review("b1", 2, "Too expensive for a small team like mine, it is not worth it.", 3)],
  Gamma: [review("c1", 1, "It crashes every time I open the settings screen on my phone.", 3)],
};

function world(over: { tag?: (n: number, text: string, user: string) => unknown; stopAfter?: number; fail?: number[] } = {}) {
  const ledger = new Ledger();
  let calls = 0;
  const appStore = {
    findApp: async (competitor: { name: string }): Promise<AppSearch> =>
      competitor.name in REVIEWS ? { status: "found", app: app(IDS[competitor.name], competitor.name), matchedBy: "domain" } : { status: "not_found", considered: ["Another Thing (Some Seller)"] },
    readReviews: async (id: number) => ({ reviews: REVIEWS[Object.keys(IDS).find((n) => IDS[n] === id)!] ?? [], pagesRead: 1 }),
  };
  const hn = { findMentions: async (c: { name: string }) => ({ items: c.name === "Delta" ? [comment("d1", "Delta is the only one that handled the invoices well for us.")] : [], problems: [] }) };
  const ai = {
    chat: async (request: { user: string; schema: { parse: (v: unknown) => unknown } }) => {
      calls++;
      if (over.stopAfter !== undefined && calls > over.stopAfter) throw new TokenCapError("the voice check", VOICE_CAP, VOICE_CAP);
      if (over.fail?.includes(calls)) throw new AiError("invalid_answer", "not json");
      ledger.record("openai/gpt-oss-20b", 800, 150);
      const lines = request.user.split("\n").filter((l) => /^\d+\. /.test(l));
      const items = lines.map((line) => {
        const n = Number(/^(\d+)\./.exec(line)![1]);
        const price = /price|expensive/.test(line);
        const crash = /crash/.test(line);
        return { n, topics: [price ? "price" : crash ? "bugs" : "ease of use"], sentiment: price || crash ? "negative" : "positive", about: true };
      });
      return { data: request.schema.parse({ items: over.tag ? over.tag(calls, request.user, request.user) : items }), model: "openai/gpt-oss-20b" as const, attempts: 1 };
    },
  };
  return { ledger, deps: { ai: ai as never, ledger, appStore, hn, now: () => NOW } };
}

describe("the customer voice check", () => {
  it("reads each competitor, tags one group at a time, and counts by code", async () => {
    const w = world();
    const run = await runVoiceEval(w.deps, [MARKET]);
    const [market] = run.markets;
    expect(market.runs.map((r) => [r.name, r.read.apps.length, r.read.texts.length, r.groups.total])).toEqual([["Alpha", 1, 2, 1], ["Beta", 1, 1, 1], ["Gamma", 1, 1, 1], ["Delta", 0, 1, 1]]);
    expect(market.runs[3].read.noApp).toEqual([{ country: "US", reason: "no app that is clearly theirs was found", considered: ["Another Thing (Some Seller)"] }]);
    // The groups are asked one competitor after another; each is one call of 950 tokens.
    expect(market.calls.map((c) => [c.competitor, c.source, c.texts, c.tokens])).toEqual([["Alpha", "appstore", 2, 950], ["Beta", "appstore", 1, 950], ["Gamma", "appstore", 1, 950], ["Delta", "hn", 1, 950]]);
    const alpha = market.runs[0].counts[0];
    expect(alpha).toMatchObject({ source: "appstore", read: 2, tagged: 2, untagged: 0 });
    expect(alpha.topics.map((t) => [t.topic, t.count, t.lowStar])).toEqual(expect.arrayContaining([["price", 1, 1], ["ease of use", 1, 0]]));
    expect(run.ledger["openai/gpt-oss-20b"]).toMatchObject({ calls: 4 });
  });

  it("passes the bars when 3 competitors have counts, every example is in its text and nothing is left untagged", async () => {
    const run = await runVoiceEval(world().deps, [MARKET]);
    const b = voiceBarsOf(run.markets[0]);
    expect(b).toMatchObject({ appsUsed: 3, withCounts: 4, bar2: true, examplesNotFound: 0, bar3: true, read: 5, untagged: 0, untaggedRate: 0, bar4: true });
    expect(b.examples).toBeGreaterThanOrEqual(4);
    const alpha = run.markets[0].runs[0];
    const example = alpha.counts[0].topics[0].examples[0];
    expect(exampleIsFound(alpha, example)).toBe(true);
    expect(exampleIsFound(alpha, { ...example, quote: "words that are in no review at all" })).toBe(false);
    expect(exampleIsFound(alpha, { ...example, sourceUrl: "https://apps.apple.com/us/app/id9?see-all=reviews#review-none" })).toBe(false);
  });

  it("fails bar 4 when groups are left untagged, because an answer could not be used or the cap was reached", async () => {
    const unusable = await runVoiceEval(world({ fail: [1, 2] }).deps, [MARKET]);
    const a = voiceBarsOf(unusable.markets[0]);
    expect(a).toMatchObject({ read: 5, untagged: 3, bar4: false });
    expect(unusable.markets[0].runs[0].groups).toEqual({ total: 1, tried: 1, failed: 1 });
    expect(unusable.stopped).toBeNull();

    const capped = await runVoiceEval(world({ stopAfter: 2 }).deps, [MARKET]);
    expect(capped.stopped).toContain("voice check");
    expect(voiceBarsOf(capped.markets[0])).toMatchObject({ withCounts: 2, bar2: false, untagged: 2, bar4: false });
    expect(capped.markets[0].calls).toHaveLength(2);
  });

  it("counts a text the AI gave no tag for as untagged", async () => {
    const run = await runVoiceEval(world({ tag: () => [{ n: 1, topics: ["price"], sentiment: "negative", about: true }] }).deps, [MARKET]);
    expect(run.markets[0].runs[0].counts[0]).toMatchObject({ read: 2, tagged: 1, untagged: 1 });
  });

  it("does not test a bar it has nothing to test with", async () => {
    const empty = await runVoiceEval(world().deps, [{ ...MARKET, competitors: [] }]);
    expect(voiceBarsOf(empty.markets[0])).toMatchObject({ examples: 0, bar3: null, read: 0, bar4: null, bar2: false });
    expect(renderVoiceResults(empty)).toContain("FAIL (not tested)");
  });

  it("writes the bars, the apps used, what the search passed over, the counts and the calls, and no review or comment text", async () => {
    const run = await runVoiceEval(world().deps, [MARKET]);
    const text = renderVoiceResults(run);
    expect(text).toContain("| US | judged below (3 apps used) | 4 of 4 | PASS |");
    expect(text).toContain("| US | Alpha | US | Alpha | Alpha Inc. | its web address | 2 |");
    expect(text).toContain("- US, Delta, US: no app that is clearly theirs was found. The search found: Another Thing (Some Seller).");
    expect(text).toContain("- Alpha, App Store reviews: read 2, about the product 2, about something else 0, untagged 0.");
    expect(text).toContain("In all: 3800 of 50000 allowed.");
    for (const secret of ["nobody told us", "handled the invoices", "crashes every time"]) expect(text).not.toContain(secret);
  });
});
