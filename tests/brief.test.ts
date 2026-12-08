import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildBrief, ladderOf, mapOf } from "@/lib/brief/brief";
import { amountsOf, amountsOfClaim, entryPriceOf, money } from "@/lib/brief/money";
import { cssString, footerIdea, footerText, linkedClaims, printKept, printPageCss, printQuote } from "@/lib/brief/print";
import { featuresOf, levelOf, newestChange, profilesOf, shortAudience, type Profile } from "@/lib/brief/profile";
import { motionOf } from "@/lib/report/assemble";
import { parseReportFile } from "@/lib/report/file";
import type { Change, Claim, Report } from "@/lib/report/types";
import { BRIEF_VIEW, REPORT_VIEW } from "@/app/wording";

// RR-14, part B: the brief is counted and chosen by code from the report. Every name, price and sentence here is invented.

const claim = (id: string, text: string, quote = text, over: Partial<Claim> = {}): Claim => ({ id, text, competitor: "Alpha", sourceUrl: "https://alpha.example.com/pricing", quote, capturedAt: "2026-12-06T10:00:00.000Z", kind: "fact", ...over });

const read = (text: string) => amountsOf(text).map((a) => [a.currency, a.value, a.period, a.perSeat]);

describe("a published price", () => {
  it("reads the amount, the currency and the period its words give", () => {
    expect(read("The Pro plan costs $10 per seat per month when billed annually.")).toEqual([["$", 10, "month", true]]);
    expect(read("Plus costs ₹291 per month or ₹3,490 per year when billed annually.")).toEqual([["₹", 291, "month", false], ["₹", 3490, "year", false]]);
    expect(read("Starter is £97/year + VAT, with an RRP of £162.")).toEqual([["£", 97, "year", false]]);
    expect(read("The annual Starter plan costs £97.")).toEqual([["£", 97, "year", false]]);
    expect(read("Silver costs ₹750 for one month.")).toEqual([["₹", 750, "month", false]]);
    expect(read('It is $39 per "recorder" seat per month with annual billing.')).toEqual([["$", 39, "month", true]]);
    expect(read("Teams pay US$1.2k a year.")).toEqual([["$", 1200, "year", false]]);
    expect(read("It costs 499 INR a month.")).toEqual([["₹", 499, "month", false]]);
  });

  it("leaves out what a customer does not pay, and never guesses a period", () => {
    expect(read("Free forever at $0.")).toEqual([]);
    expect(read("Was $29, save $10 today.")).toEqual([]);
    expect(read("Get $50 off your first year.")).toEqual([]);
    expect(read("They raised $5 million.")).toEqual([]);
    expect(read("Basic is priced at ₹2,499.")).toEqual([["₹", 2499, null, false]]);
    expect(read("It is $90 per quarter.")).toEqual([["$", 90, "other", false]]);
  });

  it("takes only amounts that the quote shows, and a period that the quote shows for the same amount", () => {
    expect(amountsOfClaim({ text: "Pro costs $12 a month.", quote: "Pro $15" })).toEqual([]);
    expect(amountsOfClaim({ text: "Pro costs $12.", quote: "Pro $12 per user per month" })).toMatchObject([{ value: 12, period: "month", perSeat: true }]);
  });

  it("gives one yearly price for a competitor: a stated year, else a month times 12, in the report's currency", () => {
    const monthly = claim("c1", "Pro costs $9.99 a month.");
    const yearly = claim("c2", "Team costs $100 a year.");
    expect(entryPriceOf([monthly])).toMatchObject({ perYear: 119.88, fromMonthly: true, claimId: "c1" });
    expect(entryPriceOf([monthly, yearly])).toMatchObject({ perYear: 100, fromMonthly: false, claimId: "c2" });
    expect(entryPriceOf([claim("c3", "Basic is ₹2,499.")])).toMatchObject({ perYear: null, value: 2499 });
    expect(entryPriceOf([claim("c4", "Pro is $10 a month."), claim("c5", "Pro is £8 a month.")], "£")).toMatchObject({ currency: "£", perYear: 96 });
    expect(entryPriceOf([claim("c6", "Talk to us for a price.")])).toBeNull();
    expect(money("$", 14400)).toBe("$14,400");
    expect(money("£", 119.88)).toBe("£119.88");
  });
});

describe("who it says it is for, and how you buy", () => {
  it("puts an audience on one line and on one of three levels", () => {
    expect(shortAudience("The software is designed for small businesses in India.")).toBe("Small businesses in India");
    expect(shortAudience("It is for flatmates.")).toBe("Flatmates");
    expect(shortAudience("Teams who build things.")).toBe("Teams who build things");
    expect(shortAudience("It is designed for very small teams that sell many different things in a great many places at once.", 30)).toMatch(/^Very small teams that sell…$/);
    expect(levelOf("It is for enterprises.")).toBe("large");
    expect(levelOf("It is for start-ups and freelancers.")).toBe("small");
    expect(levelOf("It is for individuals and large enterprises.")).toBe("middle");
    expect(levelOf("It is for flatmates.")).toBe("middle");
  });

  it("reads 'talk-to-sales' as talk to sales", () => {
    expect(motionOf("It offers a talk-to-sales path.")).toBe("talk to sales");
  });
});

// A report of invented competitors, built row by row.
type Row = { name: string; audience?: string; price?: string; trial?: boolean; freePlan?: boolean; motion?: "self-serve" | "talk to sales" | "both"; demo?: boolean };

function reportOf(rows: Row[], over: Partial<Report> = {}): Report {
  const claims: Claim[] = [];
  const add = (text: string, competitor: string) => {
    const made = claim(`c${claims.length + 1}`, text, text, { competitor });
    claims.push(made);
    return made;
  };
  const made = rows.map((row) => {
    const audience = row.audience ? add(row.audience, row.name) : null;
    const plan = row.price ? add(row.price, row.name) : null;
    const free = row.freePlan ? add("There is a free plan.", row.name) : null;
    const trial = row.trial ? add("There is a free trial.", row.name) : null;
    const motion = row.motion ? add(`How to buy: ${row.motion}.`, row.name) : null;
    const demo = row.demo ? add("Book a demo.", row.name) : null;
    return {
      competitor: { name: row.name, domain: `${row.name.toLowerCase()}.example.com`, reason: "" },
      positioning: { competitor: row.name, audience, promise: null, changes: [], notFound: [] },
      pricing: { competitor: row.name, plans: plan ? [{ name: "Pro", claimId: plan.id }] : [], freeTier: free ? ("yes" as const) : ("unknown" as const), freeTierClaimId: free?.id ?? null, trial: trial ? ("yes" as const) : ("unknown" as const), trialClaimId: trial?.id ?? null, priceMoves: [], notFound: [] },
      selling: { competitor: row.name, motion: row.motion ?? ("unknown" as const), motionClaimId: motion?.id ?? null, freeTrial: "unknown" as const, demoCall: demo ? ("yes" as const) : ("unknown" as const), demoClaimId: demo?.id ?? null, openRoles: [] },
    };
  });
  return {
    mode: "full",
    idea: "An invented tool for invented teams.",
    countries: ["US"],
    createdAt: "2026-12-06T12:00:00.000Z",
    competitors: made.map((m) => m.competitor),
    claims,
    counted: [],
    market: { players: [], summary: [] },
    positioning: made.map((m) => m.positioning),
    pricing: made.map((m) => m.pricing),
    offer: [],
    selling: made.map((m) => m.selling),
    voice: [],
    lessons: [],
    sources: { used: [], couldNotRead: [], claimsDropped: 0, lessonsDropped: [], tokens: {} },
    ...over,
  };
}

const change = (id: string, competitor: string, from: string, to: string, text = "The price went up. Seen on 1 May 2026, then on 1 June 2026."): Change => ({ ...claim(id, text, "new words", { competitor, capturedAt: to }), field: "price", before: { quote: "old words", sourceUrl: "https://web.archive.org/web/1/x", capturedAt: from } });

describe("the headline and the grey line", () => {
  const sellers: Row[] = [
    { name: "Alpha", motion: "talk to sales", price: "Pro costs $200 a month." },
    { name: "Bravo", demo: true },
    { name: "Gamma", motion: "both", price: "Pro costs $500 a month." },
    { name: "Delta", trial: true },
  ];

  it("says the widest share of at least half, and the open place it points to", () => {
    const brief = buildBrief(reportOf(sellers));
    expect(brief.headlineRule).toBe("sales");
    expect(brief.headline).toBe("3 of 4 competitors sell through a sales call or a demo.");
    expect(brief.secondRule).toBe("self_serve");
    expect(brief.second).toBe("A self-serve tool at a low price is open.");
  });

  it("says nothing under the headline when no rule fits", () => {
    const brief = buildBrief(reportOf([{ name: "Alpha", trial: true, freePlan: true }, { name: "Bravo", trial: true }, { name: "Gamma" }]));
    expect(brief.headlineRule).toBe("trial");
    expect(brief.second).toBeNull();
  });

  it("falls back to the price range, then to a change, then to a small share, then to one price", () => {
    const two = reportOf([{ name: "Alpha", price: "Pro costs $10 a month." }, { name: "Bravo", price: "Pro costs $100 a month." }, { name: "Gamma" }]);
    expect(buildBrief(two)).toMatchObject({ headlineRule: "prices", headline: "Published entry prices run from $120 to $1,200 a year.", secondRule: "price_gap" });

    const changed = reportOf([{ name: "Alpha" }, { name: "Bravo" }, { name: "Gamma" }]);
    changed.pricing[1].priceMoves = [change("h1", "Bravo", "2025-05-01T00:00:00Z", "2026-06-01T00:00:00Z")];
    expect(buildBrief(changed).headline).toBe("Bravo changed its price between 1 May 2025 and 1 June 2026.");

    expect(buildBrief(reportOf([{ name: "Alpha", freePlan: true }, { name: "Bravo" }, { name: "Gamma" }])).headlineRule).toBe("free_plan");
    expect(buildBrief(reportOf([{ name: "Alpha", price: "Pro costs $10 a month." }, { name: "Bravo" }, { name: "Gamma" }])).headlineRule).toBe("one_price");
    expect(buildBrief(reportOf([{ name: "Alpha" }, { name: "Bravo" }])).headline).toBe("Too little was found to count a market fact.");
  });

  it("has the other two rules: no price at all, and no free plan", () => {
    expect(buildBrief(reportOf([{ name: "Alpha", demo: true }, { name: "Bravo", demo: true }, { name: "Gamma" }])).secondRule).toBe("no_price");
    expect(buildBrief(reportOf([{ name: "Alpha", trial: true }, { name: "Bravo", trial: true }, { name: "Gamma" }])).secondRule).toBe("no_free_plan");
  });
});

describe("the four cards", () => {
  it("counts each one and keeps the claims behind it", () => {
    const report = reportOf([
      { name: "Alpha", motion: "talk to sales", price: "Pro costs $100 a month.", trial: true },
      { name: "Bravo", motion: "self-serve", price: "Pro costs $5 a month.", freePlan: true },
      { name: "Gamma" },
    ]);
    report.positioning[0].changes = [change("h1", "Alpha", "2025-01-01T00:00:00Z", "2025-03-01T00:00:00Z", "The older change. Seen on 1 January 2025, then on 1 March 2025.")];
    report.pricing[1].priceMoves = [change("h2", "Bravo", "2025-05-01T00:00:00Z", "2026-06-01T00:00:00Z", "The newer change. Seen on 1 May 2025, then on 1 June 2026.")];
    const cards = Object.fromEntries(buildBrief(report).cards.map((c) => [c.id, c]));
    expect(cards.buy).toMatchObject({ value: "1 of 3", note: "For 1 of 3, the pages do not say how you buy." });
    expect(cards.price).toMatchObject({ value: "$60 to $1,200", source: "2 of 3 publish a price for a month or a year:" });
    expect(cards.price.links.map((l) => l.label)).toEqual(["Bravo", "Alpha"]);
    expect(cards.free).toMatchObject({ value: "1 of 3", caption: "offers a free trial, 1 a free plan" });
    expect(cards.change).toMatchObject({ value: "Bravo", caption: "The newer change.", source: "Seen on 1 May 2025, then on 1 June 2026:" });
    for (const card of Object.values(cards)) for (const link of card.links) expect(report.claims.some((c) => c.id === link.claimId) || ["h1", "h2"].includes(link.claimId)).toBe(true);
  });

  it("leaves an empty card out, and says so when the currencies differ", () => {
    expect(buildBrief(reportOf([{ name: "Alpha" }, { name: "Bravo" }])).cards).toEqual([]);
    const mixed = buildBrief(reportOf([{ name: "Alpha", price: "Pro costs $10 a month." }, { name: "Bravo", price: "Pro costs £10 a month." }]));
    expect(mixed.cards).toMatchObject([{ id: "price", value: "Not compared", caption: "published prices are in $ and £, and nothing is converted" }]);
    expect(mixed.ladder.points).toEqual([]);
    expect(mixed.ladder.note).toBe("Published prices are in $ and £, so they are not put on one scale.");
  });
});

describe("the price ladder and the market map", () => {
  const rows = (list: Row[]): Profile[] => profilesOf(reportOf(list));

  it("places prices on a log scale and marks the widest step of 5 times or more", () => {
    const ladder = ladderOf(rows([{ name: "Alpha", price: "Pro costs $100 a year." }, { name: "Bravo", price: "Pro costs $200 a year." }, { name: "Gamma", price: "Pro costs $4,000 a year." }, { name: "Delta" }, { name: "Echo", price: "Pro costs $50." }]));
    expect(ladder.points.map((p) => p.value)).toEqual([100, 200, 4000]);
    expect(ladder.points[0].left).toBeLessThan(ladder.points[1].left);
    expect(ladder.gap).toMatchObject({ low: 200, high: 4000 });
    expect(ladder.onRequest).toEqual(["Delta"]);
    expect(ladder.noPeriod).toMatchObject([{ name: "Echo", shown: "$50" }]);
    expect(ladderOf(rows([{ name: "Alpha", price: "Pro costs $100 a year." }, { name: "Bravo", price: "Pro costs $499 a year." }])).gap).toBeNull();
  });

  it("places each competitor from the two facts, names those with neither, and outlines the emptiest corner", () => {
    const map = mapOf(
      rows([
        { name: "Alpha", audience: "It is for enterprises.", motion: "talk to sales" },
        { name: "Bravo", audience: "It is for freelancers.", motion: "self-serve" },
        { name: "Gamma", motion: "self-serve" },
        { name: "Delta" },
      ]),
    );
    expect(map.points).toEqual([
      { name: "Alpha", x: 2, y: 0, hollow: false },
      { name: "Bravo", x: 0, y: 2, hollow: false },
      { name: "Gamma", x: 0, y: 1, hollow: true },
    ]);
    expect(map.unplaced).toEqual(["Delta"]);
    expect(map.opening).toBe("large-self");
  });

  it("outlines nothing when fewer than three are placed, or none stands in a corner", () => {
    expect(mapOf(rows([{ name: "Alpha", motion: "self-serve", audience: "It is for freelancers." }])).opening).toBeNull();
    expect(mapOf(rows([{ name: "Alpha", motion: "both" }, { name: "Bravo", motion: "both" }, { name: "Gamma", motion: "both" }])).opening).toBeNull();
  });
});

describe("the lessons, the changes and the features", () => {
  it("takes the gap and avoid lessons for what to do, and one of gap, copy and avoid for page 2", () => {
    const lessons = (["copy", "gap", "pitch", "avoid", "gap", "avoid"] as const).map((kind, i) => ({ id: `l${i}`, kind, text: `Lesson ${i}`, claimIds: i === 1 ? ["c1"] : [] }));
    const report = reportOf([{ name: "Alpha", audience: "It is for teams." }], { lessons });
    report.claims[0].kind = "reading";
    const brief = buildBrief(report);
    expect(brief.todo.map((l) => l.lesson.id)).toEqual(["l1", "l3", "l4"]);
    expect(brief.todo.map((l) => l.reading)).toEqual([true, false, false]);
    expect(brief.lessons.map((l) => l.lesson.id)).toEqual(["l1", "l0", "l3"]);
    expect(brief.hasReading).toBe(true);
  });

  it("takes the newest change, and the features that two list and two others do not", () => {
    expect(newestChange([change("a", "Alpha", "2025-01-01", "2025-02-01"), change("b", "Bravo", "2025-01-01", "2026-02-01")])?.id).toBe("b");
    const report = reportOf([{ name: "Alpha" }, { name: "Bravo" }, { name: "Gamma" }, { name: "Delta" }], {
      offer: [
        { name: "exports", claimIdByCompetitor: { Alpha: "f1", Bravo: "f2" }, onlyOne: null },
        { name: "only mine", claimIdByCompetitor: { Alpha: "f3" }, onlyOne: "Alpha" },
        { name: "everyone", claimIdByCompetitor: { Alpha: "f4", Bravo: "f5", Gamma: "f6" }, onlyOne: null },
      ],
    });
    expect(featuresOf(report, "Alpha")).toEqual([{ name: "exports", claimId: "f1" }]);
    expect(featuresOf(report, "Gamma")).toEqual([]);
  });
});

describe("the ladder's sentence (RR-14b, part D)", () => {
  it("speaks only of the published prices that were counted", () => {
    expect(BRIEF_VIEW.ladderGap("$200", "$4,000")).toBe("No published entry price between $200 and $4,000 a year");
  });
});

describe("the printed pages", () => {
  it("cuts the idea of the footer to 60 characters", () => {
    expect(footerIdea("A  short\nidea.")).toBe("A short idea.");
    const long = footerIdea("An invented tool that does a great many invented things for invented teams everywhere.");
    expect([...long].length).toBeLessThanOrEqual(60);
    expect(long.endsWith("…")).toBe(true);
    expect(footerText("A short idea.")).toBe("Rival Radar · A short idea. · page");
  });

  it("writes the footer into the style so that no words of an idea can end it", () => {
    expect(cssString('a "b" </style>')).not.toMatch(/[<>]|[^\\]"b/);
    const css = printPageCss('"; } body { display: none } </style><script>');
    expect(css).not.toContain("<");
    expect(css).not.toContain("display: none");
    expect(css).toContain("@page { size: A4; margin: 0; }");
    expect(css).toContain("counter(page)");
  });
});

describe("the shorter printed appendix (RR-14b, part E)", () => {
  it("keeps a quote of up to 300 characters whole, and cuts a longer one to 300 with a mark", () => {
    expect(printQuote("a".repeat(300))).toBe("a".repeat(300));
    const cut = printQuote("b".repeat(301));
    expect([...cut]).toHaveLength(300);
    expect(cut.endsWith("…")).toBe(true);
    // Characters, not halves of one.
    expect([...printQuote("😀".repeat(400))]).toHaveLength(300);
  });

  it("prints a list of up to 5 items whole, and 5 of a longer one", () => {
    expect(printKept([1, 2, 3, 4, 5])).toEqual([true, true, true, true, true]);
    expect(printKept([1, 2, 3, 4, 5, 6, 7])).toEqual([true, true, true, true, true, false, false]);
    expect(printKept([])).toEqual([]);
  });

  it("keeps among the 5 what the brief or a battlecard links to, in the order of the page", () => {
    expect(printKept([1, 2, 3, 4, 5, 6, 7, 8], (n) => n === 8)).toEqual([true, true, true, true, false, false, false, true]);
    // More than 5 linked items are all printed: no link may lead nowhere.
    expect(printKept([1, 2, 3, 4, 5, 6, 7], (n) => n > 1)).toEqual([false, true, true, true, true, true, true]);
  });

  it("knows which claims the brief and the battlecards link to", () => {
    for (const sample of ["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]) {
      const opened = parseReportFile(readFileSync(`public/samples/${sample}.json`, "utf8"));
      if (!opened.ok) throw new Error(opened.message);
      const linked = linkedClaims(opened.report);
      const brief = buildBrief(opened.report);
      for (const link of brief.cards.flatMap((card) => card.links)) expect(linked.has(link.claimId), link.claimId).toBe(true);
      for (const id of brief.ladder.points.flatMap((point) => point.claimIds)) expect(linked.has(id), id).toBe(true);
      expect(linked.size).toBeGreaterThan(0);
    }
  });

  it("says how many more there are", () => {
    expect(REPORT_VIEW.printMore(7)).toBe("and 7 more in the report on screen");
  });
});
