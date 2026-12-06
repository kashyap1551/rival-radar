import { describe, expect, it } from "vitest";
import { estimateTokens } from "@/lib/ai/groq";
import { MODEL_LIMITS, MODELS } from "@/lib/ai/models";
import { readChanges, pairsOf } from "@/lib/day0/history";
import { judge, shuffleSets, tidy, withoutModelNames } from "@/lib/day0/lessons";
import { MARKETS } from "@/lib/day0/markets";
import { FACTS, HISTORY, LESSONS, PROPOSALS, TAGGING } from "@/lib/day0/prompts";
import { redact } from "@/lib/day0/redact";
import { evidenceLines, type KeptClaim } from "@/lib/day0/results";
import { changedLines, changedRuns, condense, excerptAround, quoteFrom } from "@/lib/day0/text";
import type { SavedPage, SavedText } from "@/lib/day0/types";
import { countVoice, readTags, voiceClaims } from "@/lib/day0/voice";
import { containsQuote } from "@/lib/evidence/verify";

describe("taking people out of reviews and comments", () => {
  it.each([
    ["write to jo.bloggs+x@mail.example.co.uk today", "write to [email removed] today"],
    ["call +91 98765 43210 now", "call [number removed] now"],
    ["call (415) 555-0100 now", "call [number removed] now"],
    ["our GSTIN is 29ABCDE1234F1Z5 ok", "our GSTIN is [number removed] ok"],
    ["thanks @some_person!", "thanks [name removed]!"],
    ["see https://jo-bloggs.example.com/Jo_Bloggs/Blog, then", "see [link removed], then"],
    ["my notes (otter.example.com/u/PA9dbWFA7BgP) and www.example.org.", "my notes ([link removed]) and [link removed]."],
  ])("%s", (before, after) => expect(redact(before)).toBe(after));

  it.each(["Rated 4.5/5 and/or better, e.g. by Notewell.example.", "It costs $19 per user a month.", "Between 2024-2025 it grew to 10,000 users.", "We pay ₹1,499 a year, up from 999.", "version 12.4.1 broke it"])("leaves %s", (text) =>
    expect(redact(text)).toBe(text),
  );
});

describe("fitting pages into the allowance", () => {
  const page = [
    "Acme",
    ...Array.from({ length: 200 }, (_, i) => `A long filler line number ${i} that talks about nothing in particular at all.`),
    "Team plan: $19 per user a month, billed annually",
  ].join("\n");

  it("keeps whole lines, prices first, so that quotes can still be found", () => {
    const short = condense(page, 200);
    expect(estimateTokens(short)).toBeLessThan(300);
    expect(short).toContain("Team plan: $19 per user a month, billed annually");
    expect(short).toContain("[...]");
    const original = page.split("\n");
    expect(short.split("\n").filter((l) => l !== "[...]" && !original.includes(l))).toEqual([]);
  });

  it("leaves a short page alone", () => expect(condense("one\ntwo", 200)).toBe("one\ntwo"));

  it("finds the lines that differ, whatever their order", () => {
    expect(changedLines("A\nTeam $15\nB", "B\nA\nTeam $19\nNew line")).toEqual({ removed: ["Team $15"], added: ["Team $19", "New line"] });
  });

  it("shows changed lines only as neighbours when they are neighbours in the page", () => {
    const older = ["Pricing", "Silver", "₹ 285", "a month", "Far", "away", "lines", "between", "Gold", "₹ 900", "a year"].join("\n");
    const newer = older.replace("₹ 285", "₹ 750").replace("₹ 900", "₹ 950");
    expect(changedRuns(older, newer, 700)).toEqual({
      older: "[...]\nSilver\n₹ 285\na month\n[...]\nGold\n₹ 900\na year",
      newer: "[...]\nSilver\n₹ 750\na month\n[...]\nGold\n₹ 950\na year",
    });
    for (const run of changedRuns(older, newer, 700).older.split("[...]").filter((r) => r.trim().length > 8)) expect(containsQuote(older, run.trim())).toBe(true);
  });

  it("cuts a long comment around the product's name, and a quote at a sentence", () => {
    const long = `${"filler ".repeat(100)}Notewell lost my notes twice. ${"more ".repeat(100)}`;
    const cut = excerptAround(long, "Notewell", 120);
    expect(cut.length).toBeLessThanOrEqual(120);
    expect(cut).toContain("Notewell lost my notes");
    expect(containsQuote(long, cut)).toBe(true);
    expect(quoteFrom("It is slow. It also crashes whenever I open a long call from last week.", 30)).toBe("It is slow.");
  });
});

describe("dated changes", () => {
  const copy = (capturedAt: string, text: string): SavedPage => ({ url: `https://web.archive.org/web/${capturedAt}`, capturedAt, headline: "", text, fromArchive: true });
  const older = copy("2025-01-01T00:00:00Z", "Team\n$15 per user a month\nFree for 14 days");
  const newer = copy("2026-01-01T00:00:00Z", "Team\n$19 per user a month\nFree for 14 days");
  const change = (before_quote: string, after_quote: string) => ({ field: "price" as const, text: "t", before_quote, after_quote });

  it("takes the dates and addresses from the copies", () => {
    const [kept] = readChanges({ changes: [change("$15 per user", "$19 per user")] }, older, newer).changes;
    expect(kept).toMatchObject({ quote: "$19 per user", sourceUrl: newer.url, capturedAt: newer.capturedAt, before: { quote: "$15 per user", sourceUrl: older.url } });
  });

  it.each([
    [change("$15 per user", "$15  per user"), "both quotes say the same"],
    [change("Free for 14 days", "Free for 14 days"), "both quotes say the same"],
    [change("Free for 14 days", "per user a month"), "both quotes stand in both copies"],
  ])("sets aside what shows no change (%#)", (claimed, reason) => {
    const read = readChanges({ changes: [claimed] }, older, newer);
    expect(read.changes).toEqual([]);
    expect(read.setAside[0].reason).toBe(reason);
  });

  it("sets aside a price that only changed its currency with the visitor", () => {
    const rupees = copy("2026-01-01T00:00:00Z", "Team\n₹1,499 per user a month");
    expect(readChanges({ changes: [change("$15 per user", "₹1,499 per user")] }, older, rupees).setAside[0].reason).toBe("the two copies show different currencies");
  });

  it("compares neighbours, oldest first, ending with today", () => {
    expect(pairsOf([newer, older], copy("2026-12-01T00:00:00Z", "x")).map(([a, b]) => `${a.capturedAt.slice(0, 7)} ${b.capturedAt.slice(0, 7)}`)).toEqual(["2025-01 2026-01", "2026-01 2026-12"]);
    expect(pairsOf([], null)).toEqual([]);
  });
});

describe("customer voice", () => {
  const text = (n: number, rating: number, body: string): SavedText => ({ id: `review-${n}`, url: `https://apps.apple.com/x#review-${n}`, text: `Title ${n}\n${body}`, body, rating, date: "2026-11-01" });
  const read = [
    text(1, 1, "The price doubled and nobody told us about it."),
    text(2, 2, "Too expensive for what it does for our team."),
    text(3, 5, "Fair price and it never crashed on us once."),
    text(4, 5, "A review that is about some other product."),
  ];
  const tags = readTags(
    {
      items: [
        { n: 1, topics: ["price"], sentiment: "negative", about: true },
        { n: 1, topics: ["bugs"], sentiment: "positive", about: true },
        { n: 2, topics: ["price"], sentiment: "negative", about: true },
        { n: 3, topics: ["price"], sentiment: "positive", about: true },
        { n: 4, topics: ["other"], sentiment: "positive", about: false },
        { n: 9, topics: ["price"], sentiment: "negative", about: true },
      ],
    },
    read,
  );

  it("takes one tag per text, and none for a number that was not given", () => expect(tags.map((t) => t.textId)).toEqual(["review-1", "review-2", "review-3", "review-4"]));

  it("counts in code, only what is about the product", () => {
    const counts = countVoice("appstore", "Notewell", read, tags, "2026-12-06T00:00:00Z");
    expect(counts).toMatchObject({ read: 4, tagged: 3, sentiments: { negative: 2, mixed: 0, positive: 1 } });
    expect(counts.topics).toMatchObject([{ topic: "price", count: 3, lowStar: 2 }]);
    const [claim] = voiceClaims("Notewell", counts);
    expect(claim.text).toBe("3 of 3 tagged App Store reviews of Notewell mention price; 2 of those gave 1 or 2 stars.");
    expect(containsQuote(read.find((r) => r.url === claim.sourceUrl)!.text, claim.quote)).toBe(true);
  });

  it("makes no claim of a single mention", () => expect(voiceClaims("Notewell", countVoice("appstore", "Notewell", read.slice(0, 1), tags, "2026-12-06T00:00:00Z"))).toEqual([]));
});

describe("lessons", () => {
  const known = new Set(["us-c001", "us-c002"]);
  const lesson = (text: string, claim_ids: string[]) => ({ kind: "gap" as const, text, claim_ids });

  it("shows no claim ids and one kind of punctuation, whoever wrote it", () => {
    expect(tidy("Beat **Notewell** (us-c001, us-c002) on price [us-c003] – it’s 19 per user‑month us-c004.")).toBe("Beat Notewell on price – it's 19 per user-month.");
  });

  it("knows a claim cited without its market, and shows no trace of it", () => {
    const out = judge([lesson("Charge under Notewell's $19 (c001) as claims c001 and c002 show (claims c001, c002).", ["c001", "(c002)", "c099"])], known, ["Notewell"]);
    expect(out.accepted).toEqual([{ kind: "gap", text: "Charge under Notewell's $19 as claims and show.", claimIds: ["us-c001", "us-c002"] }]);
    expect(tidy("The Mercedes C300 costs more.")).toBe("The Mercedes C300 costs more.");
    expect(judge([lesson("Beat Notewell.", ["c001", "c002"])], new Set(["us-c001", "in-c001", "us-c002"]), ["Notewell"]).accepted).toEqual([]);
  });

  it("refuses what cites too little, says nothing, or says it again", () => {
    const out = judge(
      [
        lesson("Charge $12, under Notewell's $19.", ["us-c001", "[US-C002]"]),
        lesson("Charge $12, under Notewell's $19.", ["us-c001", "us-c002"]),
        lesson("Undercut Notewell.", ["us-c001", "us-c001", "us-c999"]),
        lesson("Focus on user experience.", ["us-c001", "us-c002"]),
      ],
      known,
      ["Notewell"],
    );
    expect(out.accepted).toEqual([{ kind: "gap", text: "Charge $12, under Notewell's $19.", claimIds: ["us-c001", "us-c002"] }]);
    expect(out.rejected.map((r) => r.reasons.length)).toEqual([1, 1, 1]);
  });

  it("gives each model either set by chance", () => {
    expect(shuffleSets(() => 0.1)).toEqual({ A: MODELS.qwen, B: MODELS.gptOss120b });
    expect(shuffleSets(() => 0.9)).toEqual({ A: MODELS.gptOss120b, B: MODELS.qwen });
  });

  it("keeps model names out of messages while the sets are written", () => {
    expect(withoutModelNames(`Groq's limit for ${MODELS.qwen} and ${MODELS.gptOss120b} is used up.`)).toBe("Groq's limit for a model and a model is used up.");
  });
});

describe("no request is larger than a model may take in a minute", () => {
  const wall = Array.from({ length: 2_000 }, (_, i) => `Plan ${i}: ₹1,499 per user a month with GST invoices and a free trial for your shop`).join("\n");
  const page: SavedPage = { url: "https://example.com/pricing", capturedAt: "2026-12-06T00:00:00Z", headline: "Pricing for everyone", text: wall, fromArchive: false };
  const market = MARKETS[1];
  const claims: KeptClaim[] = Array.from({ length: 300 }, (_, i) => ({
    id: `in-c${String(i).padStart(3, "0")}`,
    competitor: `Competitor ${i % 5}`,
    kind: "fact",
    category: "plan",
    text: `The plan costs ₹${i} a month. ${"and more ".repeat(40)}`,
    quote: "q",
    sourceUrl: page.url,
    capturedAt: page.capturedAt,
  }));
  const evidence = evidenceLines(claims, LESSONS.evidenceTokens);
  const lessons = Array.from({ length: 10 }, () => `Charge less than Competitor 1 because ${"of this and that ".repeat(12)}`);
  const size = (prompt: { system: string; maxCompletionTokens: number }, user: string) => estimateTokens(prompt.system) + estimateTokens(user) + prompt.maxCompletionTokens;
  const text: SavedText = { id: "x", url: "u", text: "words ".repeat(500), body: "words ".repeat(500), rating: 1, date: "2026-01-01" };

  it.each([
    ["proposals", size(PROPOSALS, PROPOSALS.user(market))],
    ["facts", size(FACTS, FACTS.user("Competitor", { home: page, pricing: page, pricingAddress: page.url, notes: [] }))],
    ["history", size(HISTORY, HISTORY.user("Competitor", page, { ...page, text: wall.replaceAll("1,499", "1,799") }))],
    ["tagging reviews", size(TAGGING, TAGGING.user("Competitor", "appstore", Array(TAGGING.batchSize.appstore).fill(text)))],
    ["tagging comments", size(TAGGING, TAGGING.user("Competitor", "hn", Array(TAGGING.batchSize.hn).fill(text)))],
    ["lessons", size(LESSONS, LESSONS.user(market, evidence))],
    ["lessons rewritten", estimateTokens(LESSONS.system) + estimateTokens(LESSONS.rewrite(market, evidence, [], lessons.map((t) => ({ text: t, reasons: ["it cites fewer than 2 claim ids from the list"] })), 10)) + LESSONS.rewriteMaxCompletionTokens],
  ])("%s", (_, tokens) => {
    // 60 to spare for the note added to a second try.
    expect(tokens).toBeLessThanOrEqual(MODEL_LIMITS[MODELS.qwen].tokensPerMinute - 60);
  });

  it("gives every competitor a share of the evidence", () => {
    for (let i = 0; i < 5; i++) expect(evidence).toContain(`[Competitor ${i}]`);
  });
});
