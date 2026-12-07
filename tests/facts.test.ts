import { describe, expect, it } from "vitest";
import { AiError, createGroqClient, GROQ_URL } from "@/lib/ai/groq";
import { Ledger } from "@/lib/ai/ledger";
import { containsQuote } from "@/lib/evidence/verify";
import { askSupport, findFacts, MAX_CLAIMS, SUPPORT_UNUSABLE_NOTE } from "@/lib/facts/find";
import { SUPPORT } from "@/lib/facts/prompts";
import { dateInWords, notFoundText, pagesInWords } from "@/lib/facts/words";
import { numberPages, pageOfLine, showPages } from "@/lib/facts/lines";
import { canonicalNumber, copyQuote, hasAmount, judgeClaim, MAX_QUOTE, numbersIn, planInQuote, statesAbsence } from "@/lib/facts/rules";
import type { PageRecord } from "@/lib/facts/types";
import { fakeClock, fakeFetch, jsonResponse } from "./helpers/fakeNet";

// RR-02, part C5: the facts step on invented pages and invented AI answers. No network, no AI. The cases come from the Day 0 problems
// (docs/rounds/RR-00-report.md, "Accuracy problems"): a price cut with no plan named, a "no free plan" claim, thin quotes.

const AT = "2026-12-06T10:00:00.000Z";

const home: PageRecord = {
  kind: "home",
  url: "https://acme.example.com/",
  capturedAt: AT,
  fromArchive: false,
  lang: "en",
  text: ["Acme: sales calls, recorded", "Know what your customers say", "Built for sales leaders and sales enablement teams", "Teams", "Trusted by 5,000 companies"].join("\n"),
};

const pricing: PageRecord = {
  kind: "pricing",
  url: "https://acme.example.com/pricing",
  capturedAt: "2026-12-06T10:00:05.000Z",
  fromArchive: false,
  lang: "en",
  text: [
    "Pricing", // 6
    "Starter", // 7
    "$19.99 per user per month, billed annually", // 8
    "Business", // 9
    "$30", // 10
    "Enterprise", // 11
    "Pricing depends on a few factors specific to your team. Fill out the form to get a customised proposal.", // 12
    "Always free for viewers", // 13
    "Try all features for 14 days. No credit card required.", // 14
    "Prices in rupees: ₹1,100 per month for one shop", // 15
    "$19.99", // 16
  ].join("\n"),
};

const KEY = "invented-key-never-real";

type Answer = object | ((user: string) => object) | "unusable";

/** The real Groq client on an invented network: the answers come from a list, one for each request, and every request is kept. */
function setUp(answers: Answer[]) {
  const time = fakeClock();
  let next = 0;
  const sent: { model: string; system: string; user: string }[] = [];
  const net = fakeFetch((url, init) => {
    if (url !== GROQ_URL) return undefined;
    const body = JSON.parse(String(init?.body));
    sent.push({ model: body.model, system: body.messages[0].content, user: body.messages[1].content });
    const answer = answers[Math.min(next++, answers.length - 1)];
    const content = answer === "unusable" ? "this is not json" : JSON.stringify(typeof answer === "function" ? answer(body.messages[1].content) : answer);
    return jsonResponse({ choices: [{ message: { content }, finish_reason: "stop" }], usage: { prompt_tokens: 500, completion_tokens: 100 } });
  }, time.clock.now);
  const ai = createGroqClient({ apiKey: KEY, fetcher: net.fetcher, clock: time.clock, ledger: new Ledger() });
  return { ai, sent };
}

const facts = (claims: object[], notFound: object[] = []) => ({ claims, notFound });
const supports = (...answers: string[]) => ({ checks: answers.map((answer, i) => ({ n: i + 1, answer })) });
const input = (mode: "full" | "brief" = "full", pages = [home, pricing]) => ({ competitor: "Acme", domain: "acme.example.com", mode, pages });

describe("numbering the lines of the saved pages", () => {
  it("carries the numbers on from one page to the next, and finds the page of a number", () => {
    const numbered = numberPages([home, pricing]);
    expect(numbered.map((p) => [p.page.kind, p.first, p.lines.length])).toEqual([["home", 1, 5], ["pricing", 6, 11]]);
    expect(pageOfLine(numbered, 3)?.page.kind).toBe("home");
    expect(pageOfLine(numbered, 6)?.page.kind).toBe("pricing");
    expect(pageOfLine(numbered, 16)?.page.kind).toBe("pricing");
    expect(pageOfLine(numbered, 17)).toBeNull();
    expect(pageOfLine(numbered, 0)).toBeNull();
  });

  it("shows each line with its number, and the number is the line's place in the saved text", () => {
    const shown = showPages(numberPages([home, pricing]));
    expect(shown).toContain("=== HOME PAGE (lines 1 to 5) ===");
    expect(shown).toContain("=== PRICING PAGE (lines 6 to 16) ===");
    expect(shown).toContain("[8] $19.99 per user per month, billed annually");
    expect(shown).toContain("[3] Built for sales leaders and sales enablement teams");
    for (const [, n, text] of shown.matchAll(/^\[(\d+)\] (.*)$/gm)) {
      const page = pageOfLine(numberPages([home, pricing]), Number(n))!;
      expect(page.lines[Number(n) - page.first].trim()).toBe(text);
    }
  });

  it("leaves lines out when a page is longer than its allowance, and marks the gap", () => {
    const long: PageRecord = { ...pricing, text: Array.from({ length: 400 }, (_, i) => `Line number ${i + 1} about nothing in particular at all`).join("\n") };
    const shown = showPages(numberPages([long]));
    expect(shown).toContain("[...]");
    expect(shown.split("\n").length).toBeLessThan(120);
  });
});

describe("numbers", () => {
  it("are compared as plain digits: ₹1,100 is 1100 and $19.99 is 19.99", () => {
    expect(numbersIn("costs ₹1,100 a month")).toEqual(["1100"]);
    expect(numbersIn("Rs. 1,00,000 a year")).toEqual(["100000"]);
    expect(numbersIn("$19.99 or $19.90 or 20%")).toEqual(["19.99", "19.9", "20"]);
    expect(numbersIn("10-20 users, 24/7")).toEqual(["10", "20", "24", "7"]);
    expect(canonicalNumber("1,100")).toBe("1100");
  });

  it("do not count digits stuck to letters, or the end of a sentence", () => {
    expect(numbersIn("B2B tools for GPT4 and v10.5")).toEqual([]);
    expect(numbersIn("It costs $19.")).toEqual(["19"]);
    expect(numbersIn("From 2 to 3, then 4.")).toEqual(["2", "3", "4"]);
  });
});

describe("the rules for a claim (part C3)", () => {
  const numbered = numberPages([home, pricing]);
  const judge = (text: string, first: number, last = first, over: { field?: "plan" | "audience" | "promise" | "free_tier" | "trial" | "sales_motion"; plan?: string } = {}) =>
    judgeClaim({ field: over.field ?? "plan", text, first, last, plan: over.plan }, numbered);

  it("keeps a claim whose quote holds its numbers and its plan, copying the quote from the lines given", () => {
    const judged = judge("The Starter plan costs $19.99 per user per month when billed annually.", 7, 8, { plan: "Starter" });
    expect(judged).toMatchObject({ kind: "kept", quote: "Starter $19.99 per user per month, billed annually", lines: [7, 8] });
    if (judged.kind === "kept") {
      expect(judged.page.page.kind).toBe("pricing");
      // The quote stands in the saved text of its page, word for word (the verifier's own test).
      expect(containsQuote(pricing.text, judged.quote)).toBe(true);
    }
  });

  it("copies one line when the first and last line are the same, and reads lines the wrong way round", () => {
    expect(judge("Viewers are free.", 13, 13, { field: "free_tier" })).toMatchObject({ kind: "kept", quote: "Always free for viewers" });
    expect(judge("The Starter plan is $19.99.", 8, 7, { plan: "Starter" })).toMatchObject({ kind: "kept", lines: [7, 8] });
  });

  it("refuses the Day 0 claim us-c025: two prices, '$30' and '$19.99', and no plan named", () => {
    // The quote is the lines that hold the prices; no plan is named by the claim, and a plan claim must name one.
    const unnamed = judge("The Business plan price was cut from $30 to $19.99.", 10, 16);
    expect(unnamed).toMatchObject({ kind: "refused", reason: "plan_not_named" });
    // Naming the plan does not help when the lines do not hold its name.
    const absent = judge("The Business plan price was cut from $30 to $19.99.", 10, 16, { plan: "Business" });
    expect(absent).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
    // Pointing at the line before, which holds the name, makes it a claim that stands.
    expect(judge("The Business plan costs $30.", 9, 10, { plan: "Business" })).toMatchObject({ kind: "kept", quote: "Business $30" });
  });

  it("refuses a claim with a number that its quote does not hold", () => {
    expect(judge("The Starter plan costs $29.99 per user per month.", 7, 8, { plan: "Starter" })).toMatchObject({ kind: "refused", reason: "number_not_in_quote" });
    expect(judge("There are 3 plans: Starter, Business and Enterprise.", 7, 11)).toMatchObject({ kind: "refused", reason: "number_not_in_quote" });
  });

  it("accepts a number written another way in the quote: 1100 for ₹1,100, 19.9 for 19.90", () => {
    expect(judge("One shop pays 1100 rupees a month.", 15, 15, { plan: undefined, field: "plan" })).toMatchObject({ kind: "refused", reason: "plan_not_named" });
    expect(judge("One shop pays 1100 rupees a month.", 15, 15, { field: "promise" })).toMatchObject({ kind: "kept" });
    expect(judge("The Starter plan is 19.990 dollars.", 7, 8, { plan: "Starter" })).toMatchObject({ kind: "kept" });
    expect(judge("Trusted by 5000 companies.", 5, 5, { field: "promise" })).toMatchObject({ kind: "kept" });
  });

  it("refuses a plan whose name is not in the quote, as a whole word", () => {
    expect(planInQuote("Pro", "Professional $20")).toBe(false);
    expect(planInQuote("Starter plan", "Starter $19.99")).toBe(true);
    expect(planInQuote("Business", "BUSINESS - $30")).toBe(true);
    expect(planInQuote("", "Starter")).toBe(false);
    expect(judge("The Enterprise plan costs $19.99 per user per month.", 8, 8, { plan: "Enterprise" })).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
  });

  it("refuses a quote that is too short to prove anything, and lets a short quote with a number through", () => {
    expect(judge("The product is for teams.", 4, 4, { field: "audience" })).toMatchObject({ kind: "refused", reason: "quote_too_short", quote: "Teams" });
    expect(judge("Viewers pay $5.", 16, 16, { field: "promise" })).toMatchObject({ kind: "refused", reason: "number_not_in_quote" });
    expect(judge("The price is 19.99 dollars.", 16, 16, { field: "promise" })).toMatchObject({ kind: "kept", quote: "$19.99" });
  });

  it("refuses lines that are not on the pages, or that are on two pages", () => {
    expect(judge("A claim.", 99)).toMatchObject({ kind: "refused", reason: "lines_not_found" });
    expect(judge("A claim.", 0, 2)).toMatchObject({ kind: "refused", reason: "lines_not_found" });
    expect(judge("A claim about the home page and the pricing page.", 4, 7)).toMatchObject({ kind: "refused", reason: "lines_not_found" });
  });

  it("refuses a claim that says something is absent when its quote does not say so", () => {
    expect(judge("Starter does not include phone support.", 7, 8, { field: "promise" })).toMatchObject({ kind: "refused", reason: "states_absence" });
    expect(judge("There is no pricing published for Enterprise.", 11, 12, { field: "promise" })).toMatchObject({ kind: "refused", reason: "states_absence" });
    // A page that says it itself is a fact: the quote holds the words.
    expect(judge("No credit card is required for the trial.", 14, 14, { field: "trial" })).toMatchObject({ kind: "kept" });
  });

  it("turns a 'no free plan' or 'no free trial' claim into a not-found answer, whatever the quote", () => {
    expect(judge("There is no free plan mentioned on the pricing page.", 12, 12, { field: "free_tier" })).toEqual({ kind: "not_found", what: ["a free plan"] });
    expect(judge("There is no free trial mentioned on the provided pages.", 12, 12, { field: "trial" })).toEqual({ kind: "not_found", what: ["a free trial"] });
    expect(judge("Gong has no free plan and no free trial.", 12, 12, { field: "free_tier" })).toEqual({ kind: "not_found", what: ["a free plan", "a free trial"] });
    // The words of a claim that is not about absence are not taken for it.
    expect(statesAbsence("Free for viewers, with no credit card needed")).toBe(false);
    expect(statesAbsence("The product does not offer a free plan")).toBe(true);
    expect(statesAbsence("Doesn't have a free tier")).toBe(true);
    expect(statesAbsence("A free plan is not mentioned")).toBe(true);
    expect(statesAbsence("A 14-day trial with no credit card needed")).toBe(false);
  });
});

describe("the quote of a long span of lines", () => {
  const line = (n: string, filler = 40) => `${n} ${"word ".repeat(filler)}`.trim();

  it("is the lines joined, when they fit in 300 characters", () => {
    expect(copyQuote(["Starter", "  $19.99 per user ", "", "billed annually"], "Starter $19.99")).toBe("Starter $19.99 per user billed annually");
  });

  it("is the line that holds the claim's numbers, when the lines together are longer", () => {
    const lines = [line("First line with nothing"), line("Second line says $49.50 here"), line("Third line with nothing")];
    const quote = copyQuote(lines, "The plan costs $49.50.");
    expect(quote).toBe(lines[1]);
    expect(quote.length).toBeLessThanOrEqual(MAX_QUOTE);
  });

  it("is the first line when the claim has no numbers, and a piece around the number when one line is too long", () => {
    const lines = [line("Opening words of the page"), line("More words")];
    expect(copyQuote(lines, "It has no numbers.")).toBe(lines[0]);
    const long = `${"filler ".repeat(70)}the plan is $49.50 a month${" filler".repeat(70)}`;
    const piece = copyQuote([long], "The plan costs $49.50.");
    expect(piece.length).toBeLessThanOrEqual(MAX_QUOTE);
    expect(piece).toContain("$49.50");
    expect(containsQuote(long, piece)).toBe(true);
  });
});

describe("the quote window of a long span (RR-03, part B2)", () => {
  const filler = (n: number) => Array.from({ length: n }, (_, i) => `A feature line number ${i + 1} that says little about the price`);

  // The TallyPrime Silver block of RR-02's FACTS-1, as the saved page has it: the plan's name, then its prices, with selectors before.
  const tally: PageRecord = {
    kind: "pricing",
    url: "https://tally.example.com/pricing",
    capturedAt: AT,
    fromArchive: false,
    lang: "en",
    text: [
      "Select Licence Type", "Single User", "Multi User", "India Works only in India", "International", "All Countries except North America", "North America", "Works in all countries", // 1 to 8
      "TallyPrime Silver - Suitable for businesses that need TallyPrime on a single PC", // 9
      "1 Month", // 10
      "₹ 750", // 11
      "41628", "+18% GST", "Auto-renew until cancelled", "Auto-renew until cancelled", "Add to Cart", // 12 to 16
    ].join("\n"),
  };

  it("keeps the plan's name with the price when the cited lines are longer than 300 characters (the TallyPrime Silver block)", () => {
    const numbered = numberPages([tally]);
    expect(tally.text.length).toBeGreaterThan(MAX_QUOTE);
    const judged = judgeClaim({ field: "plan", text: "The TallyPrime Silver plan costs ₹750 for a 1-month subscription.", first: 1, last: 16, plan: "TallyPrime Silver" }, numbered);
    expect(judged).toMatchObject({ kind: "kept", quote: "TallyPrime Silver - Suitable for businesses that need TallyPrime on a single PC 1 Month ₹ 750" });
    if (judged.kind === "kept") {
      expect(judged.quote.length).toBeLessThanOrEqual(MAX_QUOTE);
      expect(containsQuote(tally.text, judged.quote) || containsQuote(tally.text.replace(/\n/g, " "), judged.quote)).toBe(true);
    }
  });

  it("is the shortest run that holds the plan's name and all the numbers, when the numbers are on lines next to each other", () => {
    const lines = [...filler(4), "Standard", "$5.40 per month for the first 3 months", "Then $54 per month", ...filler(2)];
    const quote = copyQuote(lines, "The Standard plan costs $54 per month after $5.40 for the first 3 months.", "Standard");
    expect(quote).toBe("Standard $5.40 per month for the first 3 months Then $54 per month");
  });

  it("does not use a plan's name that comes after the price: it belongs to the next plan", () => {
    const lines = [...filler(5), "$19", "Per seat per month", ...filler(1), "Organization", "$29"];
    const quote = copyQuote(lines, "The Organization plan costs $19 per seat per month.", "Organization");
    expect(quote).not.toContain("Organization");
    expect(quote).toContain("$19");
    // So the plan rule refuses it, with that quote to show.
    const numbered = numberPages([{ ...tally, text: lines.join("\n") }]);
    expect(judgeClaim({ field: "plan", text: "The Organization plan costs $19 per seat per month.", first: 1, last: lines.length, plan: "Organization" }, numbered)).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
  });

  it("still refuses a price that sits under the wrong plan (the Avoma block: Team costs $19, Organization $29)", () => {
    const lines = [...filler(3), "Team", "$19", 'Per "recorder" seat per month, billed annually.', ...filler(3), "Organization", "$29", 'Per "recorder" seat per month, billed annually.'];
    const numbered = numberPages([{ ...tally, text: lines.join("\n") }]);
    const claim = (text: string, plan: string) => judgeClaim({ field: "plan", text, first: 1, last: lines.length, plan }, numbered);
    expect(claim("The Organization plan costs $19 per recorder seat per month.", "Organization")).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
    // The right pairings stand, each with its own plan's name in the quote.
    expect(claim("The Team plan costs $19 per recorder seat per month.", "Team")).toMatchObject({ kind: "kept", quote: "Team $19" });
    expect(claim("The Organization plan costs $29 per recorder seat per month.", "Organization")).toMatchObject({ kind: "kept", quote: "Organization $29" });
  });

  it("takes the shortest run that holds the numbers, when the plan's name is too far away to come with them", () => {
    const lines = ["Silver", ...filler(8), "$750 for one month"];
    const quote = copyQuote(lines, "Silver costs $750 a month.", "Silver");
    expect(quote).toBe("$750 for one month");
  });

  it("asks the AI for a plan's name on plan claims only, as the page writes it", () => {
    const { ai, sent } = setUp([facts([]), supports()]);
    return findFacts(input(), { ai }).then(() => {
      expect(sent[0].system).toContain('Give "plan" only on a "plan" claim');
      expect(sent[0].system).toContain("exactly as the page writes it");
    });
  });
});

describe("the plan's name on the line above the cited lines (RR-04, answer 1c)", () => {
  // The Avoma block as the saved page has it: each plan's name on a line of its own, then the price (twice, for the monthly and annual
  // views), then the words about the seat.
  const avoma: PageRecord = {
    kind: "pricing",
    url: "https://avoma.example.com/pricing",
    capturedAt: AT,
    fromArchive: false,
    lang: "en",
    text: [
      "Startup", "$19", 'Per "recorder" seat per month.', "Billed annually. Viewers are free.", // 1 to 4
      "Organization", "$29", 'Per "recorder" seat per month.', "Billed annually. Viewers are free.", // 5 to 8
      "Up to 100 Paid Seats", // 9
      "Enterprise", // 10
      "$39", "$39", 'Per "recorder" seat per month. Billed annually only. Viewers are free.', // 11 to 13
    ].join("\n"),
  };
  const plans = ["Startup", "Organization", "Enterprise"];
  const numbered = numberPages([avoma]);
  const claim = (text: string, plan: string, first: number, last: number, known: readonly string[] = plans) => judgeClaim({ field: "plan", text, first, last, plan }, numbered, known);

  it("keeps Avoma's Enterprise $39: the AI cited the price lines, and the heading above them joins the quote", () => {
    const judged = claim("The Enterprise plan costs $39 per recorder seat per month, billed annually only.", "Enterprise", 11, 13);
    expect(judged).toMatchObject({ kind: "kept", lines: [10, 13] });
    if (judged.kind === "kept") {
      expect(judged.quote).toBe('Enterprise $39 $39 Per "recorder" seat per month. Billed annually only. Viewers are free.');
      expect(judged.quote.length).toBeLessThanOrEqual(MAX_QUOTE);
      expect(containsQuote(avoma.text.replace(/\n/g, " "), judged.quote)).toBe(true);
    }
  });

  it("without the plan names the AI gave, the heading is not used and the claim is refused as before", () => {
    expect(claim("The Enterprise plan costs $39 per recorder seat per month.", "Enterprise", 11, 13, [])).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
  });

  it("does not take the name when it is already in the quote, and does not move the first line", () => {
    expect(claim("The Enterprise plan costs $39 per recorder seat per month.", "Enterprise", 10, 11)).toMatchObject({ kind: "kept", quote: "Enterprise $39", lines: [10, 11] });
  });

  it("does not take another plan's name: a price under the wrong heading is still refused", () => {
    // Line 10 says Enterprise; the AI says the $39 is the Startup's. The line above is not Startup's name.
    expect(claim("The Startup plan costs $39 per recorder seat per month.", "Startup", 11, 13)).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
    // Organization's price lines (6 to 8) sit under "Organization", and the Startup claim for $29 is refused.
    expect(claim("The Startup plan costs $29 per recorder seat per month.", "Startup", 6, 8)).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
  });

  it("does not take the line above when it is a sentence that mentions the plan, not a heading (more than 60 characters, RR-08 part B2)", () => {
    const text = ["Everything in Enterprise, plus the whole of the extra features that large teams ask for", "$39", "Per seat per month"].join("\n");
    const page = numberPages([{ ...avoma, text }]);
    expect(judgeClaim({ field: "plan", text: "The Enterprise plan costs $39 per seat per month.", first: 2, last: 3, plan: "Enterprise" }, page, ["Enterprise"])).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
  });

  it("takes a short line that names the plan as its heading, as the history step does (RR-08 part B2; before, only a line that was exactly the name)", () => {
    const text = ["Enterprise plan for large teams", "$39", "Per seat per month"].join("\n");
    const page = numberPages([{ ...avoma, text }]);
    expect(judgeClaim({ field: "plan", text: "The Enterprise plan costs $39 per seat per month.", first: 2, last: 3, plan: "Enterprise" }, page, ["Enterprise"])).toMatchObject({ kind: "kept", quote: "Enterprise plan for large teams $39 Per seat per month", lines: [1, 3] });
  });

  it("does not take the plan below in a layout where the name follows its price", () => {
    // "$19, Startup, $29, Organization": each name follows its price. The line above "$29" is Startup, and a line with an amount stands above that.
    const after = numberPages([{ ...avoma, text: ["$19", "Startup", "$29", "Organization"].join("\n") }]);
    const ask = (text: string, plan: string, line: number) => judgeClaim({ field: "plan", text, first: line, last: line, plan }, after, ["Startup", "Organization"]);
    expect(ask("The Startup plan costs $29 a month.", "Startup", 3)).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
    // The plan below the price is not taken either: "Organization" follows the $29 and belongs to the next price.
    expect(ask("The Organization plan costs $29 a month.", "Organization", 3)).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
    // Its own price, cited with its name on the next line, is kept: the name is in the cited lines.
    expect(judgeClaim({ field: "plan", text: "The Startup plan costs $19 a month.", first: 1, last: 2, plan: "Startup" }, after, ["Startup", "Organization"])).toMatchObject({ kind: "kept", quote: "$19 Startup" });
  });

  it("skips a blank line between the heading and the price, and keeps the quote within 300 characters", () => {
    const long = "Per recorder seat per month, with every feature of the plan before it and a great many more that are listed here at length ".repeat(2).trim();
    const text = ["Enterprise", "", "$39", long].join("\n");
    const page = numberPages([{ ...avoma, text }]);
    const judged = judgeClaim({ field: "plan", text: "The Enterprise plan costs $39 per recorder seat per month.", first: 3, last: 4, plan: "Enterprise" }, page, ["Enterprise"]);
    expect(judged.kind).toBe("kept");
    if (judged.kind === "kept") {
      expect(judged.quote.startsWith("Enterprise $39")).toBe(true);
      expect(judged.quote.length).toBeLessThanOrEqual(MAX_QUOTE);
      expect(judged.lines[0]).toBe(1);
    }
  });

  it("finds an amount in the usual ways, and not in other numbers", () => {
    expect(hasAmount("$29")).toBe(true);
    expect(hasAmount("₹ 750")).toBe(true);
    expect(hasAmount("Rs. 1,100 per month")).toBe(true);
    expect(hasAmount("19 USD")).toBe(true);
    expect(hasAmount("Up to 100 Paid Seats")).toBe(false);
  });

  it("is used by the whole step: the plan names the AI gave are the list, and the fact is kept with the heading in its quote", async () => {
    const answer = facts([{ field: "plan", text: "The Enterprise plan costs $39 per recorder seat per month, billed annually only.", first: 11, last: 13, plan: "Enterprise" }, { field: "plan", text: "The Organization plan costs $29 per recorder seat per month.", first: 6, last: 6, plan: "Organization" }]);
    const { ai } = setUp([answer, supports("yes", "yes")]);
    const outcome = await findFacts({ competitor: "Avoma", domain: "avoma.example.com", mode: "full", pages: [avoma] }, { ai });
    const enterprise = outcome.claims.find((c) => c.plan === "Enterprise");
    expect(enterprise?.quote).toBe('Enterprise $39 $39 Per "recorder" seat per month. Billed annually only. Viewers are free.');
    expect(outcome.counts.refusedByCode).toBe(0);
    expect(outcome.claims.find((c) => c.plan === "Organization")?.quote).toBe("Organization $29");
  });
});

describe("the plan's name up to 3 lines above the price, in the facts step (RR-08, part B2: the heading rule of RR-07 part B1)", () => {
  const page = (...lines: string[]): PageRecord => ({ kind: "pricing", url: "https://acme.example.com/pricing", capturedAt: AT, fromArchive: false, lang: "en", text: lines.join("\n") });
  /** The AI cites the price line (and the line under it), the way it does when it leaves out the plan's name. */
  const ask = (lines: readonly string[], plan: string, priceAt: number, known: readonly string[] = [plan], text = `The ${plan} plan costs $10 per user per month.`) =>
    judgeClaim({ field: "plan", text, first: priceAt, last: priceAt + 1, plan }, numberPages([page(...lines)]), known);

  it("lets a plan's name stand when it is a heading just above the price, even with lines between, and quotes from the name to the price", () => {
    // Directly above: as before.
    expect(ask(["Pro", "$10", "per user per month"], "Pro", 2)).toMatchObject({ kind: "kept", quote: "Pro $10 per user per month", lines: [1, 3] });
    // Two lines between the name and the price: the new rule.
    const judged = ask(["Pro", "For growing teams", "Most popular", "$10", "per user per month"], "Pro", 4);
    expect(judged).toMatchObject({ kind: "kept", quote: "Pro For growing teams Most popular $10 per user per month", lines: [1, 5] });
    if (judged.kind === "kept") expect(containsQuote(page("Pro", "For growing teams", "Most popular", "$10", "per user per month").text.replace(/\n/g, " "), judged.quote)).toBe(true);
  });

  it("looks at most 3 lines up for the name: the name 4 lines up is refused (blank lines do not count)", () => {
    expect(ask(["Pro", "a", "b", "", "$10", "per user per month"], "Pro", 5)).toMatchObject({ kind: "kept" });
    expect(ask(["Pro", "a", "b", "c", "$10", "per user per month"], "Pro", 5)).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
  });

  it("never looks past another plan's price: that price belongs to the other plan's table row", () => {
    expect(ask(["Pro", "£5 a month", "$10", "per user per month"], "Pro", 3)).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
  });

  it("never looks past another plan's name, one the common list knows and one that only the AI named", () => {
    expect(ask(["Pro", "Team", "$10", "per user per month"], "Pro", 3)).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
    // "Organization" is on no common list: it stops the search only because the AI named it for this competitor.
    expect(ask(["Pro", "Organization", "$10", "per user per month"], "Pro", 3, ["Pro"])).toMatchObject({ kind: "kept" });
    expect(ask(["Pro", "Organization", "$10", "per user per month"], "Pro", 3, ["Pro", "Organization"])).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
  });

  it("does not take a line that is a sentence or holds an amount for a heading, and a mention in the middle of a longer line is not one", () => {
    expect(ask(["Everything in Pro, plus the whole of the extra features that teams ask for", "$10", "per user per month"], "Pro", 2)).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
    expect(ask(["Pro $9", "$10", "per user per month"], "Pro", 2)).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
  });

  it("still refuses the layout where a plan's name follows its price, also with lines between (the guard of RR-04)", () => {
    expect(ask(["$19", "Startup", "Billed annually", "$29", "Organization"], "Startup", 4, ["Startup", "Organization"], "The Startup plan costs $29 a month.")).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
  });

  it("is used only for a claim that names a plan, and only when the AI named the plan for this competitor", () => {
    // A claim without a plan has no name to look for: its quote is the cited lines, as before.
    const none = judgeClaim({ field: "audience", text: "It costs $10 a month.", first: 4, last: 5 }, numberPages([page("Pro", "a", "b", "$10", "per user per month")]), ["Pro"]);
    expect(none).toMatchObject({ kind: "kept", quote: "$10 per user per month", lines: [4, 5] });
    expect(ask(["Pro", "a", "b", "$10", "per user per month"], "Pro", 4, [])).toMatchObject({ kind: "refused", reason: "plan_not_in_quote" });
  });

  it("is used by the whole step: a plan 2 lines above its price is kept, with the heading in its quote and its lines", async () => {
    const pricingPage = page("Plans", "Pro", "For growing teams", "$10", "per user per month, billed annually");
    const answer = facts([{ field: "plan", text: "The Pro plan costs $10 per user per month, billed annually.", first: 4, last: 5, plan: "Pro" }]);
    const { ai } = setUp([answer, supports("yes")]);
    const outcome = await findFacts({ competitor: "Acme", domain: "acme.example.com", mode: "full", pages: [pricingPage] }, { ai });
    expect(outcome.counts.refusedByCode).toBe(0);
    expect(outcome.claims).toHaveLength(1);
    expect(outcome.claims[0]).toMatchObject({ plan: "Pro", quote: "Pro For growing teams $10 per user per month, billed annually", lines: [2, 5] });
  });
});

describe("finding the facts (part C2 to C4)", () => {
  const claims = [
    { field: "audience", text: "It is for sales leaders and sales enablement teams.", first: 3 },
    { field: "plan", text: "The Starter plan costs $19.99 per user per month, billed annually.", first: 7, last: 8, plan: "Starter" },
    { field: "plan", text: "The Business plan was cut from $30 to $19.99.", first: 10, last: 16 },
    { field: "free_tier", text: "There is no free plan mentioned on the pricing page.", first: 12 },
    { field: "trial", text: "There is no free trial mentioned on the provided pages.", first: 12 },
    { field: "trial", text: "There is a 14-day trial with no credit card needed.", first: 14 },
  ];

  it("asks the larger model for the claims and the small one to check each quote, and files each answer where it belongs", async () => {
    const { ai, sent } = setUp([facts(claims, [{ what: "a public price for Enterprise" }]), supports("yes", "partly", "no")]);
    const outcome = await findFacts(input(), { ai });

    // Two requests: the claims on Qwen, the support check on gpt-oss-20b.
    expect(sent.map((s) => s.model)).toEqual(["qwen/qwen3.8-27b", "openai/gpt-oss-20b"]);
    // The AI was shown the numbered lines and not told to copy anything.
    expect(sent[0].user).toContain("[8] $19.99 per user per month, billed annually");
    expect(sent[0].system).toContain("Copy no words from the pages except in \"text\"");
    // The support check was given the claim and the quote that code copied, three of the six (the rest were refused or moved).
    expect(sent[1].user).toContain("1. CLAIM: It is for sales leaders and sales enablement teams.");
    expect(sent[1].user).toContain("QUOTE: Built for sales leaders and sales enablement teams");
    expect(sent[1].user).toContain("QUOTE: Starter $19.99 per user per month, billed annually");
    expect(sent[1].user).toContain("3. CLAIM: There is a 14-day trial with no credit card needed.");

    // yes: a fact. partly: kept, as a reading. no: dropped and listed.
    expect(outcome.claims.map((c) => [c.field, c.kind])).toEqual([["audience", "fact"], ["plan", "reading"]]);
    expect(outcome.claims[1]).toMatchObject({ plan: "Starter", quote: "Starter $19.99 per user per month, billed annually", sourceUrl: pricing.url, page: "pricing", lines: [7, 8] });
    expect(outcome.dropped.map((d) => [d.reason, d.text.slice(0, 24)])).toEqual([["plan_not_named", "The Business plan was cu"], ["not_supported", "There is a 14-day trial "]]);
    expect(outcome.dropped[1].quote).toBe("Try all features for 14 days. No credit card required.");

    // The two absence claims became "not found", with the AI's own "not found" answer after them.
    expect(outcome.notFound.map((n) => n.what)).toEqual(["a free plan", "a free trial", "a public price for Enterprise"]);
    expect(outcome.notFound[0].text).toBe("Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).");

    expect(outcome.counts).toEqual({ aiClaims: 6, refusedByCode: 1, movedToNotFound: 2, support: { yes: 1, partly: 1, no: 1, unanswered: 0 }, kept: 2 });
  });

  it("keeps every quote it shows in the saved page it names", async () => {
    const { ai } = setUp([facts(claims), supports("yes", "yes", "yes")]);
    const outcome = await findFacts(input(), { ai });
    expect(outcome.claims.length).toBeGreaterThan(0);
    for (const claim of outcome.claims) {
      const page = [home, pricing].find((p) => p.url === claim.sourceUrl)!;
      expect(containsQuote(page.text, claim.quote)).toBe(true);
      expect(claim.capturedAt).toBe(page.capturedAt);
    }
  });

  it("does not ask the support check when no claim stands, and says so when no page could be read", async () => {
    const { ai, sent } = setUp([facts([claims[2]])]);
    const outcome = await findFacts(input(), { ai });
    expect(sent).toHaveLength(1);
    expect(outcome.claims).toEqual([]);
    expect(outcome.counts).toMatchObject({ aiClaims: 1, refusedByCode: 1, kept: 0 });

    const none = setUp([facts([])]);
    expect(await findFacts(input("full", []), { ai: none.ai })).toMatchObject({ claims: [], notes: ["No page could be read, so no facts were looked for."] });
    expect(none.sent).toHaveLength(0);
    // A page with no text is no page.
    expect((await findFacts(input("full", [{ ...home, text: "  \n " }]), { ai: none.ai })).notes).toHaveLength(1);
  });

  it("shows a claim the support check did not answer as a reading, and counts it", async () => {
    const { ai } = setUp([facts(claims.slice(0, 2)), { checks: [{ n: 1, answer: "yes" }] }]);
    const outcome = await findFacts(input(), { ai });
    expect(outcome.claims.map((c) => c.kind)).toEqual(["fact", "reading"]);
    expect(outcome.counts.support).toEqual({ yes: 1, partly: 0, no: 0, unanswered: 1 });
  });

  it("keeps the claims as readings when the support check cannot be read, and says so", async () => {
    const { ai } = setUp([facts(claims.slice(0, 2)), "unusable"]);
    const outcome = await findFacts(input(), { ai });
    expect(outcome.claims.map((c) => c.kind)).toEqual(["reading", "reading"]);
    expect(outcome.notes).toContain(SUPPORT_UNUSABLE_NOTE);
    expect(outcome.counts.support.unanswered).toBe(2);
  });

  it("uses the free brief's model for both requests in a brief", async () => {
    const { ai, sent } = setUp([facts(claims.slice(0, 2)), supports("yes", "yes")]);
    await findFacts(input("brief"), { ai });
    expect(sent.map((s) => s.model)).toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-120b"]);
  });

  it("checks no more than 16 claims, and says so", async () => {
    const many = Array.from({ length: 20 }, () => claims[0]);
    const { ai } = setUp([facts(many), supports(...Array(16).fill("yes"))]);
    const outcome = await findFacts(input(), { ai });
    expect(outcome.counts.aiClaims).toBe(MAX_CLAIMS);
    expect(outcome.notes).toEqual(["The AI gave 20 claims; the first 16 were checked."]);
  });

  it("reads a claim without a 'last' line, and a number given as text, as the AI may write them", async () => {
    const { ai } = setUp([{ claims: [{ field: "audience", text: "It is for sales leaders.", first: "3" }], notFound: "none" }, supports("yes")]);
    const outcome = await findFacts(input(), { ai });
    expect(outcome.claims).toHaveLength(1);
    expect(outcome.claims[0].lines).toEqual([3, 3]);
    expect(outcome.notFound).toEqual([]);
  });

  it("does not set down a 'not found' twice", async () => {
    const { ai } = setUp([facts([claims[3]], [{ what: "A free plan." }, { what: "a free plan" }]), supports()]);
    const outcome = await findFacts(input(), { ai });
    expect(outcome.notFound.map((n) => n.what)).toEqual(["a free plan"]);
  });
});

describe("the support check's room and its whole answer (RR-04, part C)", () => {
  it("gives the model room for its thinking as well as for an entry for each claim, and asks for a whole answer", async () => {
    const seen: { max: number; whole: boolean | undefined }[] = [];
    const ai = { chat: async (r: { maxCompletionTokens: number; requireComplete?: boolean; schema: { parse: (v: unknown) => unknown } }) => (seen.push({ max: r.maxCompletionTokens, whole: r.requireComplete }), { data: r.schema.parse({ checks: [{ n: 1, answer: "yes" }] }), model: "m", attempts: 1 }) };
    const items = Array.from({ length: 8 }, (_, i) => ({ text: `Claim ${i}`, quote: `Quote ${i}` }));
    const answers = await askSupport(ai as never, { competitor: "Acme", mode: "full", items });
    expect(seen).toEqual([{ max: 800, whole: true }]);
    // 370 was the allowance in FACTS-2 for 8 claims: the thinking used it up.
    expect(SUPPORT.maxCompletionTokens(8)).toBeGreaterThan(370 * 2);
    expect(SUPPORT.maxCompletionTokens(1)).toBe(625);
    expect(SUPPORT.maxCompletionTokens(100)).toBe(1_500);
    expect([...answers]).toEqual([[1, "yes"]]);
  });

  it("leaves no number out of the answer: an entry for an item that does not exist, or a second entry for one item, is not used", async () => {
    const ai = { chat: async (r: { schema: { parse: (v: unknown) => unknown } }) => ({ data: r.schema.parse({ checks: [{ n: 1, answer: "yes" }, { n: 1, answer: "no" }, { n: 9, answer: "no" }, { n: 2, answer: "partly" }] }), model: "m", attempts: 1 }) };
    const answers = await askSupport(ai as never, { competitor: "Acme", mode: "full", items: [{ text: "a", quote: "a" }, { text: "b", quote: "b" }] });
    expect([...answers]).toEqual([[1, "yes"], [2, "partly"]]);
  });
});

describe("the time limits of the two AI calls (RR-03, answer 6)", () => {
  const AUDIENCE = { field: "audience", text: "It is for sales leaders and sales enablement teams.", first: 3 };

  it("are handed to each call: the claims call and the support check have their own request time and deadline", async () => {
    const seen: { label: string; timeoutMs?: number; deadlineAt?: number }[] = [];
    const answers = [facts([AUDIENCE]), supports("yes")];
    let next = 0;
    const ai = { chat: async (request: { label: string; timeoutMs?: number; deadlineAt?: number; schema: { parse: (v: unknown) => unknown } }) => (seen.push({ label: request.label, timeoutMs: request.timeoutMs, deadlineAt: request.deadlineAt }), { data: request.schema.parse(answers[next++]), model: "m", attempts: 1 }) };
    const outcome = await findFacts(input(), { ai: ai as never, limits: { factsTimeoutMs: 90_000, factsDeadlineAt: 200_000, supportTimeoutMs: 60_000, supportDeadlineAt: 270_000 } });
    expect(seen).toEqual([{ label: "facts for Acme", timeoutMs: 90_000, deadlineAt: 200_000 }, { label: "support check for Acme", timeoutMs: 60_000, deadlineAt: 270_000 }]);
    expect(outcome.claims).toHaveLength(1);
  });

  it("keep the claims as readings, with a note, when the support check runs out of time", async () => {
    const answers = [facts([AUDIENCE])];
    let next = 0;
    const ai = {
      chat: async (request: { label: string; schema: { parse: (v: unknown) => unknown } }) => {
        if (request.label.startsWith("support")) throw new AiError("unavailable", 'The AI step "support check for Acme" ran out of time before Groq answered.');
        return { data: request.schema.parse(answers[next++]), model: "m", attempts: 1 };
      },
    };
    const outcome = await findFacts(input(), { ai: ai as never });
    expect(outcome.claims.map((c) => c.kind)).toEqual(["reading"]);
    expect(outcome.notes).toEqual([SUPPORT_UNUSABLE_NOTE]);
    expect(outcome.counts.support.unanswered).toBe(1);
  });

  it("do not hide a wait that Groq asks for: the whole request goes back to the browser", async () => {
    const ai = { chat: async (request: { label: string; schema: { parse: (v: unknown) => unknown } }) => {
      if (request.label.startsWith("support")) throw new AiError("capacity", "Groq is busy", 30_000);
      return { data: request.schema.parse(facts([AUDIENCE])), model: "m", attempts: 1 };
    } };
    await expect(findFacts(input(), { ai: ai as never })).rejects.toMatchObject({ kind: "capacity", retryAfterMs: 30_000 });
  });

  it("fit in the 300 seconds that Vercel's Hobby plan allows, and the route file says that number", async () => {
    const { FACTS_AI_LIMITS, FACTS_DEADLINE_MS, FACTS_ROUTE_SECONDS, SUPPORT_DEADLINE_MS, SUPPORT_TIMEOUT_MS } = await import("@/lib/facts/serve");
    const { readFileSync } = await import("node:fs");
    expect(FACTS_ROUTE_SECONDS).toBe(300);
    expect(new RegExp(`export const maxDuration = ${FACTS_ROUTE_SECONDS};`).test(readFileSync("src/app/api/run/facts/route.ts", "utf8"))).toBe(true);
    // The claims call ends before the support check's deadline, which leaves at least 30 seconds of the route's time for the checks and the answer.
    expect(FACTS_DEADLINE_MS).toBeLessThan(SUPPORT_DEADLINE_MS);
    expect(FACTS_ROUTE_SECONDS * 1000 - SUPPORT_DEADLINE_MS).toBeGreaterThanOrEqual(30_000);
    expect(FACTS_AI_LIMITS.timeoutMs).toBeLessThanOrEqual(FACTS_DEADLINE_MS);
    expect(SUPPORT_TIMEOUT_MS).toBeLessThanOrEqual(SUPPORT_DEADLINE_MS - FACTS_DEADLINE_MS);
  });
});

describe("the words of a 'not found' line", () => {
  it("names the pages read and the day, and an archive copy says so", () => {
    expect(dateInWords("2026-12-06T10:00:00.000Z")).toBe("6 December 2026");
    expect(dateInWords("2026-01-31T23:59:59.000Z")).toBe("31 January 2026");
    expect(pagesInWords([home])).toBe("home page");
    expect(pagesInWords([home, pricing])).toBe("home page and pricing page");
    expect(pagesInWords([home, { ...home, kind: "product" }, { ...pricing, fromArchive: true }])).toBe("home page, product page and pricing page (archive copy)");
    expect(notFoundText("a free plan", [home, pricing])).toBe("Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).");
  });
});

// RR-12, part D: the lines the AI cited are kept on the record of a refused claim, so that a later check of the drops can tell a line past the pages from two lines on two pages.
describe("the lines a refused claim cited (RR-12, part D)", () => {
  it("are kept, smaller first, for a refusal by a rule and for one by the support check, and tell a line past the pages from two lines on two pages", async () => {
    const asked = [
      // 1. A line that is on no page.
      { field: "audience", text: "It is for everyone.", first: 99 },
      // 2. The lines are on two pages: the home page ends at 5 and the pricing page starts at 6.
      { field: "audience", text: "A claim about the home page and the pricing page.", first: 4, last: 7 },
      // 3. Given the wrong way round, and refused by another rule: the order is made right.
      { field: "plan", text: "The Business plan was cut from $30 to $19.99.", first: 16, last: 10 },
      // 4. Stands on its lines, and the support check says no.
      { field: "audience", text: "It is for sales leaders and sales enablement teams.", first: 3 },
    ];
    const { ai } = setUp([facts(asked), supports("no")]);
    const outcome = await findFacts(input(), { ai });
    expect(outcome.dropped.map((d) => [d.reason, d.cited])).toEqual([
      ["lines_not_found", [99, 99]],
      ["lines_not_found", [4, 7]],
      ["plan_not_named", [10, 16]],
      ["not_supported", [3, 3]],
    ]);

    // What a later check can now do from the record and the saved pages alone.
    const numbered = numberPages([home, pricing]);
    const why = (cited: [number, number]) => (pageOfLine(numbered, cited[0]) && pageOfLine(numbered, cited[1]) ? "two pages" : "past the pages");
    const lost = outcome.dropped.filter((d) => d.reason === "lines_not_found").map((d) => why(d.cited!));
    expect(lost).toEqual(["past the pages", "two pages"]);
    expect(pageOfLine(numbered, 4)).not.toBe(pageOfLine(numbered, 7));
  });

  it("are not a claim and are not shown: the record holds numbers only, beside the AI's own sentence", async () => {
    const { ai } = setUp([facts([{ field: "audience", text: "It is for everyone.", first: 99 }]), supports("yes")]);
    const outcome = await findFacts(input(), { ai });
    expect(outcome.dropped).toEqual([{ text: "It is for everyone.", reason: "lines_not_found", cited: [99, 99] }]);
    expect(outcome.claims).toEqual([]);
  });
});
