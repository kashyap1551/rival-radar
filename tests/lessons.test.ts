import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCESS_HEADER } from "@/lib/access/header";
import { AiError, GROQ_URL } from "@/lib/ai/groq";
import { MODELS } from "@/lib/ai/models";
import { OPENROUTER_URL } from "@/lib/ai/providers";
import type { FactClaim, FactsOutcome } from "@/lib/facts/types";
import type { HistoryChange, HistoryOutcome } from "@/lib/history/types";
import { createRateLimiter } from "@/lib/intake/rateLimit";
import type { ServeDeps } from "@/lib/intake/serve";
import { buildEvidence, claimsOf, evidenceItems, evidenceLines, type CompetitorInput } from "@/lib/report/evidence";
import { amountsIn, CHECK_BUSY, CHECK_NO, CHECK_TOO_LATE, CHECK_UNUSABLE, dropRepeats, judgeLessons, judgePlayers, judgeSummary, LESSONS_PROMPT, LESSONS_STEP, numbersIn, numbersNotCited, periodOf, priceBetweenCited, REPEATS_ANOTHER, REPEATS_POINT, REWRITE_BUSY, REWRITE_UNUSABLE, tidyLesson, writeLessons } from "@/lib/report/lessons";
import { entryLines, LESSON_CHECK } from "@/lib/report/lessonCheck";
import { handleLessons, LESSONS_ROUTE_SECONDS } from "@/lib/report/serve";
import type { VoiceCounts } from "@/lib/report/types";
import { fakeClock, fakeFetch, jsonResponse } from "./helpers/fakeNet";

// RR-05, part C: the evidence the lessons are written from, rule 7, the checks, the step and its route, on an invented AI.

const CODE = "invented-access-code-for-tests-0000";
const GROQ_KEY = "invented-groq-key";

const fact = (over: Partial<FactClaim> = {}): FactClaim => ({
  field: "plan",
  text: "The Pro plan costs $19 a user a month.",
  plan: "Pro",
  quote: "Pro $19 per user per month",
  sourceUrl: "https://acme.example.com/pricing",
  capturedAt: "2026-12-06T10:00:00.000Z",
  page: "pricing",
  fromArchive: false,
  lines: [1, 2],
  kind: "fact",
  ...over,
});

const outcome = (claims: FactClaim[]): FactsOutcome => ({
  competitor: "Acme",
  domain: "acme.example.com",
  claims,
  notFound: [],
  dropped: [],
  counts: { aiClaims: claims.length, refusedByCode: 0, movedToNotFound: 0, support: { yes: claims.length, partly: 0, no: 0, unanswered: 0 }, kept: claims.length },
  notes: [],
});

const change = (over: Partial<HistoryChange> = {}): HistoryChange => ({
  kind: "price",
  text: "Pro went from $15 to $19 a user a month.",
  plan: "Pro",
  page: "pricing",
  before: { quote: "Pro $15 per user per month", sourceUrl: "https://web.archive.org/web/20250601000000/https://acme.example.com/pricing", capturedAt: "2025-06-01T00:00:00Z", fromArchive: true, lines: [1, 2] },
  after: { quote: "Pro $19 per user per month", sourceUrl: "https://acme.example.com/pricing", capturedAt: "2026-12-06T10:00:00Z", fromArchive: false, lines: [1, 2] },
  ...over,
});

const history = (changes: HistoryChange[]): HistoryOutcome => ({
  competitor: "Acme",
  domain: "acme.example.com",
  result: changes.length ? "changes" : "unchanged",
  summary: "",
  changes,
  held: [],
  dropped: [],
  copies: [],
  counts: { aiChanges: changes.length, refusedByCode: 0, held: 0, kept: changes.length, pairs: 2, pairsChanged: 1, pairsAsked: 1 },
  notes: [],
});

const voice: VoiceCounts = {
  source: "appstore",
  read: 100,
  tagged: 50,
  notAbout: 0,
  untagged: 0,
  notTagged: 50,
  sentiments: { positive: 20, mixed: 5, negative: 25 },
  topics: [
    { topic: "bugs", count: 16, lowStar: 15, examples: [] },
    { topic: "ease of use", count: 21, lowStar: 6, examples: [] },
    { topic: "speed", count: 6, lowStar: 4, examples: [] },
    { topic: "price", count: 3, lowStar: 2, examples: [] },
  ],
};

const PAGE = "Plans\nPro $19 per user per month\nStart a free trial\nFree plan for one user";

const acme = (over: Partial<CompetitorInput> = {}): CompetitorInput => ({
  name: "Acme",
  domain: "acme.example.com",
  pages: [{ url: "https://acme.example.com/pricing", text: PAGE }],
  facts: outcome([fact(), fact({ field: "free_tier", text: "There is a free plan for one user.", plan: undefined, quote: "Free plan for one user" }), fact({ field: "trial", text: "A free trial is offered.", plan: undefined, quote: "Start a free trial", kind: "reading" })]),
  history: history([change()]),
  voice: [voice],
  ...over,
});

const other = (): CompetitorInput => ({ name: "Bolt", domain: "bolt.example.com", facts: { ...outcome([fact({ text: "Bolt's plan costs $9 a month.", quote: "$9 per month", sourceUrl: "https://bolt.example.com/pricing" })]), competitor: "Bolt", domain: "bolt.example.com" } });

describe("the evidence", () => {
  it("gives each kept claim an id c001, c002, ... and each counted number an id n001, n002, ...", () => {
    const built = buildEvidence([acme(), other()]);
    expect(claimsOf(built).map((c) => c.id)).toEqual(["c001", "c002", "c003", "c004", "c005"]);
    expect(built.counts.map((n) => n.id)).toEqual(["n001", "n002", "n003", "n004", "n005"]);
    expect(built.facts[0].claim).toMatchObject({ competitor: "Acme", sourceUrl: "https://acme.example.com/pricing", kind: "fact" });
    expect(built.facts[2].claim.kind).toBe("reading");
  });

  it("is the same every time it is made, so that two steps agree on the ids", () => {
    expect(buildEvidence([acme(), other()])).toEqual(buildEvidence([acme(), other()]));
  });

  it("writes a change as a claim with both quotes and both dates, and a price move as a counted number with its dates", () => {
    const built = buildEvidence([acme()]);
    const claim = built.changes[0].claim;
    expect(claim).toMatchObject({ field: "price", sourceUrl: "https://acme.example.com/pricing", quote: "Pro $19 per user per month", before: { quote: "Pro $15 per user per month", capturedAt: "2025-06-01T00:00:00Z" } });
    expect(claim.text).toContain("1 June 2025");
    expect(claim.text).toContain("6 December 2026");
    expect(built.counts[0].text).toBe("Acme moved a price: Pro went from $15 to $19 a user a month. It was seen on 1 June 2025 and again on 6 December 2026.");
  });

  it("counts voice by topic (the three biggest) and the topic with the most low-star reviews, from the counts of the code", () => {
    const texts = buildEvidence([acme()]).counts.map((n) => n.text);
    expect(texts).toContain("Acme: 50 App Store reviews about the product were tagged (the newest 50 of 100 read). By topic: 21 about ease of use, 16 about bugs, 6 about speed. By tone: 25 negative, 5 mixed and 20 positive.");
    expect(texts).toContain("Acme: 15 of the 16 App Store reviews about bugs gave 1 or 2 stars.");
  });

  it("counts the competitors that show a free plan and a free trial, and says 'show', never 'have no'", () => {
    const texts = buildEvidence([acme(), other()]).counts.filter((n) => n.competitor === null).map((n) => n.text);
    expect(texts).toEqual(["1 of 2 competitors shows a free plan on the pages read: Acme.", "1 of 2 competitors shows a free trial on the pages read: Acme."]);
  });

  it("sets aside a fact whose quote is not found again in the saved page", () => {
    const built = buildEvidence([acme({ facts: outcome([fact(), fact({ text: "It is loved.", quote: "Loved by millions of teams" })]) })]);
    expect(built.facts).toHaveLength(1);
    expect(built.setAside).toEqual([{ competitor: "Acme", text: "It is loved.", reason: "its quote was not found again in the saved page" }]);
    // Without the saved pages the facts are taken as they are.
    expect(buildEvidence([acme({ pages: undefined })]).setAside).toEqual([]);
  });

  it("shows the AI a list that fits its size, with every competitor in it, and says which ids were shown", () => {
    const many = Array.from({ length: 30 }, (_, i) => fact({ text: `Acme fact number ${i} about the plan.`, quote: "Pro $19 per user per month" }));
    const items = evidenceItems(buildEvidence([acme({ facts: outcome(many) }), other()]));
    const { lines, shown } = evidenceLines(items, 1_500);
    expect(lines.join("\n").length).toBeLessThanOrEqual(1_500 + 400);
    expect(lines.some((l) => l.includes("[Bolt]"))).toBe(true);
    expect(lines.length).toBe(shown.size);
    expect(lines[0]).toMatch(/^c\d{3} \[/);
  });
});

describe("rule 7: the numbers in a lesson", () => {
  it("reads each number once, in one way", () => {
    expect(numbersIn("Price it at $19.00, under Otter's $20 (1,000 users, 12%, B2B, Q3, 14-day trial, 3.5 stars)")).toEqual(["19", "20", "1000", "12", "14", "3.5"]);
    expect(numbersIn("No digits here, and an id such as c001 is not read as a number")).toEqual([]);
    expect(numbersIn("")).toEqual([]);
  });

  it("finds the numbers that no cited entry writes", () => {
    expect(numbersNotCited("Pro costs $19 and Team costs $49.", ["The Pro plan costs $19 a user."])).toEqual(["49"]);
    expect(numbersNotCited("21 of 50 reviews", ["21 about ease of use", "50 App Store reviews"])).toEqual([]);
    expect(numbersNotCited("It is a 42% share", ["21 of 50"])).toEqual(["42"]);
    expect(numbersNotCited("A lesson with no numbers", [])).toEqual([]);
  });

  it("takes the ids out of the text and tidies it", () => {
    expect(tidyLesson("Copy Acme's trial (c001, n002) and skip the card [C003].")).toBe("Copy Acme's trial and skip the card.");
    expect(tidyLesson("Use “quotes” and **bold** c004 here")).toBe('Use "quotes" and bold here');
  });
});

describe("the checks on the lessons", () => {
  const shown = new Map([
    ["c001", "Acme The Pro plan costs $19 a user a month. Pro $19 per user per month"],
    ["c002", "Acme There is a free plan for one user. Free plan for one user"],
    ["n001", "Acme: 21 App Store reviews are about ease of use, 16 about bugs."],
  ]);
  const lesson = (text: string, ids: string[], kind: "gap" | "copy" | "avoid" | "pitch" | "price" = "gap") => ({ kind, text, claim_ids: ids });

  it("accepts a lesson that cites 2 ids it was shown and writes only numbers that those entries write", () => {
    const judged = judgeLessons([lesson("Acme's Pro plan is $19, and 16 of its reviews are about bugs: price below it and fix bugs.", ["c001", "n001"])], shown, ["Acme"]);
    expect(judged.rejected).toEqual([]);
    expect(judged.accepted).toEqual([{ kind: "gap", text: "Acme's Pro plan is $19, and 16 of its reviews are about bugs: price below it and fix bugs.", claimIds: ["c001", "n001"] }]);
  });

  it("takes an id written as C001 or [n001] as the same id", () => {
    expect(judgeLessons([lesson("Acme offers a free plan for one user.", ["C002", "[c001]"])], shown, ["Acme"]).accepted).toHaveLength(1);
  });

  it("refuses a lesson with fewer than 2 valid ids, and ids that were not shown", () => {
    const judged = judgeLessons([lesson("Acme has a free plan.", ["c002"]), lesson("Acme has a free plan.", ["c002", "c999"]), lesson("Acme has a free plan.", ["c002", "x1"])], shown, ["Acme"]);
    expect(judged.accepted).toEqual([]);
    expect(judged.rejected.map((r) => r.reasons)).toEqual(Array(3).fill(["it cites fewer than 2 ids from the list"]));
  });

  it("refuses a number that no cited entry writes, and says which", () => {
    const judged = judgeLessons([lesson("Acme's Pro plan is $19 and 42% of reviews are about bugs, up from 30.", ["c001", "n001"])], shown, ["Acme"]);
    expect(judged.accepted).toEqual([]);
    expect(judged.rejected[0].reasons).toEqual(["the numbers 42, 30 are not written in any entry it cites"]);
    // A number that stands in an entry the lesson does not cite does not count.
    expect(judgeLessons([lesson("Acme has 16 bugs reviews and a free plan.", ["c001", "c002"])], shown, ["Acme"]).rejected[0].reasons[0]).toContain("the number 16 is not written");
  });

  it("reads a number in a competitor's own name as part of what its claims say", () => {
    const named = new Map([["c001", "Tally.ERP 9 Billing is included."], ["c002", "Tally.ERP 9 Plans start at ₹750."]]);
    expect(judgeLessons([lesson("Tally.ERP 9 charges from ₹750.", ["c001", "c002"])], new Map([["c001", "Tally.ERP 9 Billing is included."], ["c002", "Tally.ERP 9 Plans start at ₹750."]]), ["Tally.ERP 9"]).accepted).toHaveLength(1);
    expect(named.size).toBe(2);
  });

  it("refuses generic advice that names no competitor and gives no number, and a lesson that repeats another", () => {
    const generic = judgeLessons([lesson("Focus on user experience and build a strong brand.", ["c001", "c002"])], shown, ["Acme"]);
    expect(generic.rejected[0].reasons[0]).toContain("generic phrase");
    const twice = judgeLessons([lesson("Acme has a free plan.", ["c002", "c001"]), lesson("acme has a free plan.", ["c001", "c002"])], shown, ["Acme"]);
    expect(twice.accepted).toHaveLength(1);
    expect(twice.rejected[0].reasons).toEqual(["it repeats another lesson"]);
  });

  it("gives a role only when the AI named one and cited an entry that was shown; otherwise 'not enough evidence' (no role)", () => {
    const players = judgePlayers(
      [
        { competitor: "acme", role: "Leader", claim_ids: ["c001"] },
        { competitor: "Bolt", role: "challenger", claim_ids: ["c999"] },
        { competitor: "Zed", role: "newcomer", claim_ids: ["c001"] },
      ],
      ["Acme", "Bolt", "Cove"],
      shown,
    );
    expect(players).toEqual([
      { competitor: "Acme", role: "leader", claimIds: ["c001"] },
      { competitor: "Bolt", role: null, claimIds: [] },
      { competitor: "Cove", role: null, claimIds: [] },
    ]);
  });

  it("keeps a summary sentence that cites a shown id and passes rule 7, and counts the others", () => {
    const summary = judgeSummary(
      [
        { text: "Acme moved to $19.", claim_ids: ["c001"] },
        { text: "Acme moved to $25.", claim_ids: ["c001"] },
        { text: "Acme grew.", claim_ids: [] },
      ],
      shown,
    );
    expect(summary).toEqual({ kept: [{ text: "Acme moved to $19.", claimIds: ["c001"] }], dropped: 2 });
  });
});

// ── The step, on an invented AI ─────────────────────────────────────────────────────────────────────────────────────────

const WORDS = ["", "first", "second", "third", "fourth", "fifth", "sixth"];
// RR-08, part B3: a lesson whose ids are all cited by another lesson of its kind is dropped, so each default lesson cites one id of its own besides c001 and n002.
const OWN_ID = ["", "c002", "c003", "c004", "c005", "n001", "n003"];
const good = (n: number, over: Record<string, unknown> = {}) => ({ kind: "gap", text: `Acme's Pro plan is $19 and 16 of its reviews are about bugs, so the ${WORDS[n]} thing is to price below it.`, claim_ids: ["c001", "n002", OWN_ID[n]], ...over });

/** `checks`: what the second check (RR-06) answers, call by call; left out, it says "yes" to every lesson. */
function fakeAi(answers: (unknown | Error)[], checks: (unknown | Error)[] = []) {
  const calls: { label: string; job: string; user: string }[] = [];
  const ai = {
    chat: async (request: { label: string; job: string; user: string; schema: { parse: (v: unknown) => unknown } }) => {
      calls.push({ label: request.label, job: request.job, user: request.user });
      if (request.label === "lessons check") {
        const given = checks.shift();
        if (given instanceof Error) throw given;
        const n = request.user.match(/^\d+\. LESSON:/gm)?.length ?? 0;
        return { data: request.schema.parse(given ?? { checks: Array.from({ length: n }, (_, i) => ({ n: i + 1, answer: "yes" })) }), model: MODELS.gptOss20b, attempts: 1 };
      }
      const next = answers.shift();
      if (next instanceof Error) throw next;
      return { data: request.schema.parse(next), model: MODELS.qwen, attempts: 1 };
    },
  };
  return { ai: ai as never, calls };
}

const input = (ai: never, over: object = {}) => ({ ai, mode: "full" as const, idea: "An invoicing app for small shops.", countryNames: "India", names: ["Acme", "Bolt"], items: evidenceItems(buildEvidence([acme(), other()])), ...over });

describe("one lesson for each complaint (RR-08, part B3)", () => {
  const l = (text: string, kind: "gap" | "copy" | "avoid" | "pitch" | "price", claimIds: string[]) => ({ kind, text, claimIds });

  it("drops a lesson whose cited ids are all among the ids another lesson of the same kind cites, and keeps the other (the US sample: n017 to n019 and n017 to n018)", () => {
    const two = l("Gong users miss commenting on mobile.", "gap", ["n017", "n018", "n019"]);
    const three = l("Gong users note that commenting is missing in the mobile app.", "gap", ["n017", "n018"]);
    const { kept, dropped } = dropRepeats([two, three]);
    expect(kept).toEqual([two]);
    expect(dropped).toEqual([three]);
    // The order does not matter for which one is dropped: the one that rests on fewer ids.
    expect(dropRepeats([three, two])).toEqual({ kept: [two], dropped: [three] });
  });

  it("keeps the earlier of two lessons that cite exactly the same ids, and never drops both", () => {
    const a = l("First.", "avoid", ["c001", "c002"]);
    const b = l("Second.", "avoid", ["c002", "c001"]);
    expect(dropRepeats([a, b])).toEqual({ kept: [a], dropped: [b] });
    expect(dropRepeats([b, a])).toEqual({ kept: [b], dropped: [a] });
  });

  it("does not drop a lesson of another kind, or one that only shares some ids", () => {
    const gap = l("A gap.", "gap", ["c001", "c002"]);
    const copy = l("A thing to copy.", "copy", ["c001", "c002", "c003"]);
    const overlap = l("Another gap.", "gap", ["c002", "c004"]);
    expect(dropRepeats([gap, copy, overlap])).toEqual({ kept: [gap, copy, overlap], dropped: [] });
  });

  it("drops a chain: a lesson inside a lesson that is itself inside a third goes, and the widest stands", () => {
    const small = l("Small.", "gap", ["c001", "c002"]);
    const middle = l("Middle.", "gap", ["c001", "c002", "c003"]);
    const wide = l("Wide.", "gap", ["c001", "c002", "c003", "c004"]);
    expect(dropRepeats([small, middle, wide])).toEqual({ kept: [wide], dropped: [small, middle] });
  });

  it("is used by the step: the repeat is not asked about in the second check, is counted with the dropped lessons, and says why", async () => {
    const w = fakeAi([{ lessons: [good(1, { claim_ids: ["c001", "n002", "n003"] }), good(2, { claim_ids: ["c001", "n002"] }), good(3), good(4, { kind: "avoid", claim_ids: ["c001", "n002"] })] }]);
    const result = await writeLessons(input(w.ai));
    expect(result.written).toBe(4);
    // Lesson 2 rests on ids that lesson 1 also cites, and is of the same kind. Lesson 4 cites the same ids but is an "avoid".
    expect(result.rejected).toEqual([{ text: expect.stringContaining("second thing"), reasons: [REPEATS_ANOTHER] }]);
    expect(result.lessons.map((x) => x.text.match(/the (\w+) thing/)?.[1])).toEqual(["first", "third", "fourth"]);
    // The second check was asked about the 3 that stand, not about the repeat.
    expect(w.calls.map((c) => c.label)).toEqual(["lessons", "lessons check"]);
    expect(w.calls[1].user.match(/^\d+\. LESSON:/gm)).toHaveLength(3);
    expect(w.calls[1].user).not.toContain("second thing");
  });

  it("refuses a lesson on the same competitor and topic as one that stands, though it cites other reviews (RR-61), and says why", async () => {
    const review = (n: number) => ({ id: `n10${n}`, competitor: "Acme", text: `Acme: a recent 2-star App Store review about bugs, 2026-01-0${n}: "Pro is $19 and 16 bugs."`, support: "", kind: "count" as const, example: true as const });
    const items = [1, 2, 3, 4].map(review);
    const w = fakeAi([{ lessons: [good(1, { claim_ids: ["n101", "n102"] }), good(2, { claim_ids: ["n103", "n104"] })] }]);
    const result = await writeLessons(input(w.ai, { items }));
    expect(result.rejected).toEqual([{ text: expect.stringContaining("second thing"), reasons: [REPEATS_POINT] }]);
    expect(result.lessons).toHaveLength(1);
    expect(w.calls[1].user).not.toContain("second thing");
  });

  it("does not ask the AI again for a repeat: the second ask is for the lessons that failed the other checks only", async () => {
    const w = fakeAi([{ lessons: [good(1, { claim_ids: ["c001", "n002", "n003"] }), good(2, { claim_ids: ["c001", "n002"] })] }]);
    const result = await writeLessons(input(w.ai));
    expect(w.calls.map((c) => c.label)).toEqual(["lessons", "lessons check"]);
    expect(result.rewritten).toBe(false);
    expect(result.lessons).toHaveLength(1);
  });

  it("is told in the instructions that a feature two or more competitors list is table stakes", () => {
    expect(LESSONS_PROMPT.system.split("\n")).toContain("A feature that two or more competitors list is table stakes, not a differentiator.");
  });
});

describe("the step that writes the lessons", () => {
  it("asks once, checks every lesson, and gives each a number and the claims it cites, in the order of the kinds", async () => {
    const w = fakeAi([
      {
        lessons: [good(1, { kind: "price" }), good(2, { kind: "gap", text: "Bolt's plan is $9 a month; Acme's Pro plan is $19 a user a month.", claim_ids: ["c001", "c005"] })],
        players: [{ competitor: "Acme", role: "leader", claim_ids: ["c001"] }],
        summary: [{ text: "Acme moved a price up.", claim_ids: ["n001"] }],
      },
    ]);
    const result = await writeLessons(input(w.ai));
    expect(w.calls.map((c) => c.label)).toEqual(["lessons", "lessons check"]);
    expect(w.calls[0]).toMatchObject({ label: "lessons", job: "lessons" });
    expect(w.calls[1]).toMatchObject({ label: "lessons check", job: "fact_support" });
    expect(w.calls[0].user).toContain("Evidence (id [competitor] statement):\nc001 [Acme]");
    expect(result.lessons.map((l) => [l.id, l.kind, l.claimIds])).toEqual([["l1", "gap", ["c001", "c005"]], ["l2", "price", ["c001", "n002", "c002"]]]);
    expect(result.players).toEqual([{ competitor: "Acme", role: "leader", claimIds: ["c001"] }, { competitor: "Bolt", role: null, claimIds: [] }]);
    expect(result.summary).toEqual([{ text: "Acme moved a price up.", claimIds: ["n001"] }]);
    expect(result.written).toBe(2);
    expect(result.rewritten).toBe(false);
  });

  it("asks once more for the lessons that failed, with the reasons, and keeps what passed", async () => {
    const w = fakeAi([
      { lessons: [good(1), good(2, { text: "Acme's Pro plan is $19 and 77% of buyers want a cheaper one." }), good(3, { claim_ids: ["c001"] })] },
      { lessons: [good(4, { text: "Acme shows a free trial; a reading says it is offered.", claim_ids: ["c001", "c003"] }), good(5)] },
    ]);
    const result = await writeLessons(input(w.ai));
    expect(w.calls.map((c) => c.label)).toEqual(["lessons", "lessons (second ask)", "lessons check"]);
    expect(w.calls[1].user).toContain("refused because: the number 77 is not written in any entry it cites");
    expect(w.calls[1].user).toContain("refused because: it cites fewer than 2 ids from the list");
    expect(w.calls[1].user).toContain("Lessons already accepted (do not repeat them)");
    expect(w.calls[1].user).toContain("Write exactly 9 new lessons");
    expect(result.rejected).toHaveLength(2);
    expect(result.written).toBe(5);
    expect(result.rewritten).toBe(true);
    expect(result.lessons).toHaveLength(3);
  });

  it("stands with the lessons that passed when the second answer cannot be used, and says so", async () => {
    const w = fakeAi([{ lessons: [good(1), good(2, { claim_ids: ["c001"] })] }, new AiError("invalid_answer", "bad")]);
    const result = await writeLessons(input(w.ai));
    expect(result.lessons).toHaveLength(1);
    expect(result.rewritten).toBe(false);
    expect(result.rewriteNote).toBe(REWRITE_UNUSABLE);
  });

  it("keeps the lessons that passed, and says so, when the second ask meets the free allowance used up for the moment", async () => {
    const w = fakeAi([{ lessons: [good(1), good(2, { claim_ids: ["c001"] })] }, new AiError("capacity", "busy", 30_000)]);
    const result = await writeLessons(input(w.ai));
    expect(result.lessons).toHaveLength(1);
    expect(result.rewriteNote).toBe(REWRITE_BUSY);
    // A first ask that meets it is passed on, so that the browser waits and asks again.
    await expect(writeLessons(input(fakeAi([new AiError("capacity", "busy", 30_000)]).ai))).rejects.toMatchObject({ kind: "capacity" });
  });

  it("does not pad: fewer lessons than the minimum are returned as they are", async () => {
    const w = fakeAi([{ lessons: [good(1)] }]);
    const result = await writeLessons(input(w.ai));
    expect(result.lessons.length).toBeLessThan(LESSONS_STEP.minimum);
    expect(w.calls.map((c) => c.label)).toEqual(["lessons", "lessons check"]);
  });

  it("keeps the lessons when the players and the summary are badly shaped", async () => {
    const w = fakeAi([{ lessons: [good(1)], players: "none", summary: [{ nope: 1 }] }]);
    const result = await writeLessons(input(w.ai));
    expect(result.lessons).toHaveLength(1);
    expect(result.players.every((p) => p.role === null)).toBe(true);
    expect(result.summary).toEqual([]);
  });

  it("stops with a clear message when the model is gone, and never switches models; and refuses evidence that is too thin", async () => {
    const gone = fakeAi([new AiError("model_gone", "The model qwen/qwen3.8-27b is no longer available on Groq. Nothing was switched to another model.")]);
    await expect(writeLessons(input(gone.ai))).rejects.toThrow("Nothing was switched to another model");
    expect(gone.calls).toHaveLength(1);
    await expect(writeLessons(input(fakeAi([]).ai, { items: [] }))).rejects.toThrow("not enough evidence");
  });

  it("uses the free brief's model for a free brief", async () => {
    const w = fakeAi([{ lessons: [good(1)] }]);
    await writeLessons(input(w.ai, { mode: "brief" }));
    expect(w.calls.map((c) => c.job)).toEqual(["free_brief", "free_brief"]);
  });
});

// ── The route ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const post = (body: unknown, code: string | null = CODE) => new Request("http://localhost/api/run/lessons", { method: "POST", headers: { "Content-Type": "application/json", ...(code ? { [ACCESS_HEADER]: code } : {}) }, body: JSON.stringify(body) });

function world(over: { groq?: () => Response; answers?: unknown[] } = {}) {
  const time = fakeClock();
  const answers = [...(over.answers ?? [{ lessons: [good(1), good(2, { text: "Bolt's plan is $9 a month; Acme's Pro plan is $19 a user a month.", claim_ids: ["c001", "c005"] })] }])];
  const net = fakeFetch((url, init) => {
    if (url !== GROQ_URL) return undefined;
    const wanted = JSON.parse(String(init?.body ?? "{}")) as { model?: string; messages?: { content?: string }[] };
    // The second check (RR-06) goes to a small model: it says "yes" to every lesson.
    const isCheck = (wanted.messages?.[1]?.content ?? "").includes("LESSON:");
    if (isCheck) {
      const n = (wanted.messages?.[1]?.content ?? "").match(/^\d+\. LESSON:/gm)?.length ?? 0;
      return over.groq?.() ?? jsonResponse({ choices: [{ message: { content: JSON.stringify({ checks: Array.from({ length: n }, (_, i) => ({ n: i + 1, answer: "yes" })) }) }, finish_reason: "stop" }], usage: { prompt_tokens: 800, completion_tokens: 60 } });
    }
    return over.groq?.() ?? jsonResponse({ choices: [{ message: { content: JSON.stringify(answers.shift() ?? { lessons: [] }) }, finish_reason: "stop" }], usage: { prompt_tokens: 3000, completion_tokens: 700 } });
  }, time.clock.now);
  const deps = { accessCode: CODE, groqKey: GROQ_KEY, tavilyKey: undefined, web: {}, clock: time.clock, fetcher: net.fetcher } as unknown as ServeDeps;
  return { deps, calls: net.calls };
}

const body = (over: object = {}) => ({ idea: "An invoicing app for small shops.", countryNames: "India", names: ["Acme", "Bolt"], items: evidenceItems(buildEvidence([acme(), other()])), usedTokens: 0, ...over });

describe("the route that writes the lessons", () => {
  it("makes one call to qwen/qwen3.8-27b and one to openai/gpt-oss-20b for the check, and answers with the checked lessons, the tokens and the usage by model", async () => {
    const w = world();
    const response = await handleLessons(post(body()), w.deps);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const answer = await response.json();
    expect(answer).toMatchObject({ ok: true, mode: "full", tokens: 3700 + 860 });
    expect(answer.result.lessons).toHaveLength(2);
    expect(answer.result.checked).toEqual({ yes: 2, partly: 0, no: 0, unanswered: 0 });
    expect(Object.keys(answer.usage).sort()).toEqual([MODELS.gptOss20b, MODELS.qwen]);
    expect(w.calls).toHaveLength(2);
    expect(JSON.parse(String(w.calls[0].init?.body)).model).toBe(MODELS.qwen);
    expect(JSON.parse(String(w.calls[1].init?.body)).model).toBe(MODELS.gptOss20b);
  });

  it("asks Qwen for the lessons with thinking off, in the first ask and in the second (RR-10, part B1)", async () => {
    // The first answer has a lesson that cites one id only, so a second ask for it follows.
    const w = world({ answers: [{ lessons: [good(1), good(2, { claim_ids: ["c001"] })] }, { lessons: [good(5)] }] });
    const response = await handleLessons(post(body()), w.deps);
    expect(response.status).toBe(200);
    const sent = w.calls.map((c) => JSON.parse(String(c.init?.body)) as Record<string, unknown>);
    expect(sent.map((r) => r.model)).toEqual([MODELS.qwen, MODELS.qwen, MODELS.gptOss20b]);
    for (const r of sent.slice(0, 2)) expect(r).toMatchObject({ reasoning_effort: "none", reasoning_format: "hidden", response_format: { type: "json_object" } });
    // The answer limits are unchanged: only the thinking is off.
    expect(sent.slice(0, 2).map((r) => r.max_completion_tokens)).toEqual([LESSONS_STEP.maxCompletionTokens, LESSONS_STEP.rewriteMaxCompletionTokens]);
    expect(LESSONS_STEP.reasoningEffort).toBe("none");
  });

  it("gives the free brief's model its smallest thinking, which is what it had before, because it has no 'none'", async () => {
    const w = world();
    await handleLessons(post(body(), null), w.deps);
    const lessons = JSON.parse(String(w.calls[0].init?.body)) as Record<string, unknown>;
    expect(lessons).toMatchObject({ model: MODELS.gptOss120b, reasoning_effort: "low", include_reasoning: false });
  });

  it("uses openai/gpt-oss-120b for a free brief, so that the public never uses up Qwen", async () => {
    const w = world();
    const response = await handleLessons(post(body(), null), w.deps);
    expect(response.status).toBe(200);
    // Both calls of a free brief, the lessons and their check, are on the one model it is allowed.
    expect(w.calls.map((c) => JSON.parse(String(c.init?.body)).model)).toEqual([MODELS.gptOss120b, MODELS.gptOss120b]);
  });

  it("wants the right code, a usable request and a key", async () => {
    const w = world();
    expect((await handleLessons(post(body(), "wrong-code"), w.deps)).status).toBe(401);
    expect((await handleLessons(post(body({ items: "none" })), w.deps)).status).toBe(400);
    expect((await handleLessons(post(body({ items: [{ id: "x1", competitor: null, text: "t", support: "", kind: "fact" }] })), w.deps)).status).toBe(400);
    expect((await handleLessons(post(body()), { ...w.deps, groqKey: undefined })).status).toBe(503);
    expect(w.calls).toHaveLength(0);
  });

  it("tells the browser when the model is gone, when the allowance is used up and when the report's cap is reached", async () => {
    const gone = await handleLessons(post(body()), world({ groq: () => jsonResponse({ error: { message: "The model `qwen/qwen3.8-27b` does not exist", code: "model_not_found" } }, 404) }).deps);
    expect(gone.status).toBe(502);
    expect(await gone.json()).toMatchObject({ ok: false, kind: "model_gone" });
    const busy = await handleLessons(post(body()), world({ groq: () => jsonResponse({ error: { message: "Rate limit reached" } }, 429, { "retry-after": "40" }) }).deps);
    expect(await busy.json()).toMatchObject({ ok: false, kind: "capacity" });
    const cap = await handleLessons(post(body({ usedTokens: 149_999 })), world().deps);
    expect(await cap.json()).toMatchObject({ ok: false, kind: "cap" });
  });

  it("asks OpenRouter for the lessons of a full report when the setting says so, keeps the check on Groq, and keeps a free brief on Groq (RR-15)", async () => {
    const run = async (code: string | null) => {
      const w = world();
      const asked: { url: string; model: string }[] = [];
      const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        asked.push({ url, model: (JSON.parse(String(init?.body)) as { model: string }).model });
        // The invented Groq answers for both providers: only where a request goes is under test here.
        return w.deps.fetcher!(GROQ_URL, init);
      }) as typeof fetch;
      const response = await handleLessons(post(body(), code), { ...w.deps, fetcher, openrouterKey: "invented-openrouter-key", thinking: "openrouter" });
      expect(response.status).toBe(200);
      return asked;
    };
    expect(await run(CODE)).toEqual([
      { url: OPENROUTER_URL, model: MODELS.sonnet },
      { url: GROQ_URL, model: MODELS.gptOss20b },
    ]);
    expect(await run(null)).toEqual([
      { url: GROQ_URL, model: MODELS.gptOss120b },
      { url: GROQ_URL, model: MODELS.gptOss120b },
    ]);
  });

  it("is turned away when a visitor asks too often, and lives as long as its route file says", async () => {
    const deps = { ...world().deps, lessonsLimiter: createRateLimiter({ limit: 1, windowMs: 60_000 }) };
    expect((await handleLessons(post(body()), deps)).status).toBe(200);
    expect((await handleLessons(post(body()), deps)).status).toBe(429);
    expect(new RegExp(`export const maxDuration = ${LESSONS_ROUTE_SECONDS};`).test(readFileSync("src/app/api/run/lessons/route.ts", "utf8"))).toBe(true);
  });
});

// ── RR-06, part B ───────────────────────────────────────────────────────────────────────────────────────────────────────

describe("the second check of each lesson (RR-06, part B3)", () => {
  const lowest = { kind: "avoid", text: "Bolt's $9 plan is the lowest paid tier among the competitors read, so do not try to undercut it.", claim_ids: ["c001", "c005"] };
  const plain = (n: number) => good(n, { claim_ids: ["c001", "n002", OWN_ID[n]] });
  const checkAnswer = (...answers: ("yes" | "partly" | "no")[]) => ({ checks: answers.map((answer, i) => ({ n: i + 1, answer })) });

  it("asks a small model about each lesson with the entries it cites and their quotes, and drops a lesson that no entry states, counted", async () => {
    // The code's checks pass this lesson: it cites 2 ids and writes only numbers that those entries write. No entry says "lowest".
    const w = fakeAi([{ lessons: [plain(1), lowest] }], [checkAnswer("yes", "no")]);
    const result = await writeLessons(input(w.ai));
    expect(w.calls.map((c) => c.label)).toEqual(["lessons", "lessons check"]);
    const check = w.calls[1];
    expect(check.job).toBe("fact_support");
    expect(check.user).toContain("2. LESSON: Bolt's $9 plan is the lowest paid tier among the competitors read");
    expect(check.user).toContain('c005 [Bolt] Bolt\'s plan costs $9 a month. (quote: "$9 per month")');
    expect(check.user).toContain("(counted by code)");
    expect(result.lessons.map((l) => l.text)).toHaveLength(1);
    expect(result.lessons[0].text).toContain("first thing");
    expect(result.rejected).toEqual([{ text: lowest.text, reasons: [CHECK_NO] }]);
    expect(result.checked).toEqual({ yes: 1, partly: 0, no: 1, unanswered: 0 });
    expect(result.checkNote).toBeNull();
  });

  it("tells the small model what a comparison and a count of a few texts need", () => {
    expect(LESSON_CHECK.system).toContain('"the lowest"');
    expect(LESSON_CHECK.system).toContain("only a few texts");
    expect(LESSON_CHECK.system).toContain("own suggestion");
  });

  it("marks a lesson as a reading when the entries only partly state it, or when the check gave no answer for it; a 'yes' stays plain", async () => {
    const w = fakeAi([{ lessons: [plain(1), plain(2), plain(3)] }], [{ checks: [{ n: 1, answer: "yes" }, { n: 2, answer: "partly" }] }]);
    const result = await writeLessons(input(w.ai));
    expect(result.lessons.map((l) => Boolean(l.reading))).toEqual([false, true, true]);
    expect(result.checked).toEqual({ yes: 1, partly: 1, no: 0, unanswered: 1 });
  });

  it("checks the lessons of the second ask as well, in one call, after the lessons are put in the order of their kinds", async () => {
    const w = fakeAi([{ lessons: [plain(1), good(2, { claim_ids: ["c001"] })] }, { lessons: [plain(3)] }], [checkAnswer("yes", "yes")]);
    const result = await writeLessons(input(w.ai));
    expect(w.calls.map((c) => c.label)).toEqual(["lessons", "lessons (second ask)", "lessons check"]);
    expect(w.calls[2].user.match(/^\d+\. LESSON:/gm)).toHaveLength(2);
    expect(result.lessons).toHaveLength(2);
  });

  it("keeps the lessons, shows each as a reading and says why, when the check cannot be made or its answer cannot be used", async () => {
    for (const [error, note] of [
      [new AiError("invalid_answer", "bad"), CHECK_UNUSABLE],
      [new AiError("capacity", "busy", 30_000), CHECK_BUSY],
      [new AiError("unavailable", "late"), CHECK_TOO_LATE],
    ] as const) {
      const result = await writeLessons(input(fakeAi([{ lessons: [plain(1), plain(2)] }], [error]).ai));
      expect(result.lessons.map((l) => l.reading)).toEqual([true, true]);
      expect(result.checkNote).toBe(note);
      expect(result.checked).toEqual({ yes: 0, partly: 0, no: 0, unanswered: 0 });
    }
  });

  it("passes on a stop that is not about the check, such as a retired model", async () => {
    const gone = new AiError("model_gone", "The model is no longer available.");
    await expect(writeLessons(input(fakeAi([{ lessons: [plain(1)] }], [gone]).ai))).rejects.toMatchObject({ kind: "model_gone" });
  });

  it("shows only the entries a lesson cites, each with the words it rests on, and 'counted by code' for a count", () => {
    const items = evidenceItems(buildEvidence([acme(), other()]));
    const lines = entryLines(["c001", "n002", "c999"], new Map(items.map((i) => [i.id, i])));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe('c001 [Acme] The Pro plan costs $19 a user a month. (quote: "Pro $19 per user per month")');
    expect(lines[1]).toMatch(/^n002 \[Acme\] .*\(counted by code\)$/);
  });
});

describe("a count built on few texts (RR-06, part B4)", () => {
  it("carries '(only n texts)' when fewer than 10 texts stand behind it, in the tagged line and in the stars line, and not otherwise", () => {
    const few: VoiceCounts = { ...voice, read: 3, tagged: 3, notTagged: 0, topics: [{ topic: "bugs", count: 3, lowStar: 3, examples: [] }] };
    const texts = buildEvidence([acme({ voice: [few] })]).counts.map((n) => n.text);
    expect(texts).toContain("Acme: 3 App Store reviews about the product were tagged (only 3 texts). By topic: 3 about bugs. By tone: 25 negative, 5 mixed and 20 positive.");
    expect(texts).toContain("Acme: 3 of the 3 App Store reviews about bugs gave 1 or 2 stars (only 3 texts).");
    const one: VoiceCounts = { ...few, read: 1, tagged: 1, topics: [{ topic: "bugs", count: 1, lowStar: 1, examples: [] }] };
    expect(buildEvidence([acme({ voice: [one] })]).counts[1].text).toContain("(only 1 text)");
    // 16 and 50 are enough.
    expect(buildEvidence([acme()]).counts.map((n) => n.text).join("\n")).not.toContain("only");
  });

  it("tells the AI never to draw a conclusion about a market from such a count", () => {
    expect(LESSONS_PROMPT.system).toContain("(only 5 texts)");
    expect(LESSONS_PROMPT.system).toContain("Never draw a conclusion about a market from such a count.");
  });
});

describe("a suggested price (RR-06, part B5)", () => {
  const cited = ["Fireflies.ai The Pro plan costs $10 per seat per month when billed annually. Pro $10 per seat per month", "Otter.ai The Business plan costs $19.99 per user per month. Business $19.99 per user per month"];
  const shown = new Map([["c001", cited[0]], ["c002", cited[1]]]);
  const price = (text: string, kind: "price" | "gap" = "price") => judgeLessons([{ kind, text, claim_ids: ["c001", "c002"] }], shown, ["Fireflies.ai", "Otter.ai"]);

  it("keeps a price lesson whose one new price lies between two cited prices of the same currency and period, and marks it as our suggestion", () => {
    const judged = price("Suggested price: $15 per seat per month, between Fireflies.ai's $10 and Otter.ai's $19.99; this is our suggestion.");
    expect(judged.rejected).toEqual([]);
    expect(judged.accepted[0]).toMatchObject({ kind: "price", ourSuggestion: true });
  });

  it("drops a price that lies outside the cited prices, below as well as above", () => {
    for (const text of ["Suggested price: $45 per seat per month, above Otter.ai's $19.99 and Fireflies.ai's $10.", "Suggested price: $5 per seat per month, under Fireflies.ai's $10 and Otter.ai's $19.99."]) {
      const judged = price(text);
      expect(judged.accepted).toEqual([]);
      expect(judged.rejected[0].reasons[0]).toMatch(/^the number (45|5) is not written in any entry it cites$/);
    }
  });

  it("is only for a price lesson: another kind with the same words is refused, rule 7 is unchanged", () => {
    const judged = price("Suggested price: $15 per seat per month, between Fireflies.ai's $10 and Otter.ai's $19.99.", "gap");
    expect(judged.accepted).toEqual([]);
    expect(judged.rejected[0].reasons[0]).toContain("the number 15 is not written");
  });

  it("allows only one new number, and wants a currency sign, the same currency and the same period", () => {
    expect(price("Suggested price: $15 per seat per month, with 20 seats, between $10 and $19.99.").accepted).toEqual([]);
    expect(price("Suggested price: 15 per seat per month, between Fireflies.ai's $10 and Otter.ai's $19.99.").accepted).toEqual([]);
    expect(price("Suggested price: £15 per seat per month, between Fireflies.ai's $10 and Otter.ai's $19.99.").accepted).toEqual([]);
    // A yearly price is not between two monthly ones.
    expect(price("Suggested price: $15 a year, between Fireflies.ai's $10 and Otter.ai's $19.99 a month.").accepted).toEqual([]);
    // Two prices in the same entry's currency but one cited price only: nothing to lie between.
    expect(judgeLessons([{ kind: "price", text: "Suggested price: $15 a month, a little above $10.", claim_ids: ["c001", "c001"] }], shown, []).accepted).toEqual([]);
  });

  it("takes the period from the cited prices when the lesson names none, if they all share one", () => {
    expect(priceBetweenCited("Suggested price: $15, between $10 and $19.99.", "15", cited)).toBe(true);
    expect(priceBetweenCited("Suggested price: $15.", "15", ["$10 per month", "$20 per year"])).toBe(false);
  });

  it("reads amounts and periods", () => {
    expect(amountsIn("₹1,500 a month, Rs. 20, $9.99, £5, €7, USD 3")).toEqual([
      { currency: "₹", value: 1500 },
      { currency: "₹", value: 20 },
      { currency: "$", value: 9.99 },
      { currency: "£", value: 5 },
      { currency: "€", value: 7 },
      { currency: "$", value: 3 },
    ]);
    expect(periodOf("$19 per seat per month when billed annually")).toBe("month");
    expect(periodOf("billed annually")).toBe("year");
    expect(periodOf("a one-time fee")).toBe("once");
    expect(periodOf("$19")).toBeNull();
  });

  it("is told to the AI in the instructions", () => {
    expect(LESSONS_PROMPT.system).toContain("between two prices of the same currency and period");
  });
});

describe("the answers of the lessons route are handed over (RR-09, part B1)", () => {
  it("passes the raw answer of every request to the caller's onAnswer, with its finish reason and Groq's numbers", async () => {
    const w = world();
    const seen: import("@/lib/ai/groq").AnswerRecord[] = [];
    const response = await handleLessons(post(body()), { ...w.deps, onAnswer: (answer) => void seen.push(answer) });
    expect(response.status).toBe(200);
    // One request for the lessons (Qwen) and one for their check (the small model).
    expect(seen.map((a) => [a.label, a.model, a.finishReason, a.usable])).toEqual([
      ["lessons", MODELS.qwen, "stop", true],
      ["lessons check", MODELS.gptOss20b, "stop", true],
    ]);
    expect(seen[0].usage).toMatchObject({ prompt: 3_000, completion: 700 });
    expect(seen[0].whole).toContain('"lessons"');
  });
});
