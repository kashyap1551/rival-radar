import { describe, expect, it } from "vitest";
import type { FactsOutcome } from "@/lib/facts/types";
import type { HistoryOutcome } from "@/lib/history/types";
import type { OfferOutcome } from "@/lib/offer/types";
import type { RunRecord } from "@/lib/run/types";
import { candidateWouldStand, countDrops, dropsOf, facts1Index, groupOf, headingAboveQuote, isFacts1WrongPlan, layoutOf, planNamedIn, renderDrops1, type DropsInput } from "@/lib/samples/drops";
import { PLAN_RULES, planRefusedCount, statsOf } from "@/lib/samples/stats";
import { assembleReport } from "@/lib/report/assemble";
import { LESSONS, page, readRunWithOfferAndSelling } from "./helpers/reportRun";

// RR-11, part B: why a saved run dropped the claims it dropped. An invented run and invented pages: nothing here reads a saved run of the builder's, calls the network or calls the AI.

const acme = "acme.example.com";
const bolt = "bolt.example.com";

/** A pricing page where each plan's name stands on a line above its price, and one name is far from its price. */
const PRICING = ["Plans", "Grow", "£3.90 per month", "for the first 6 months", "Then £39 per month", "Features of the plans", "More features", "Pro", "Billed monthly", "Regular price: £33/month", "Introductory price £16.50 /month", "50% off", "Gold", "Silver"].join("\n");

const withDrops = (): RunRecord => {
  const base = readRunWithOfferAndSelling();
  const facts: FactsOutcome = {
    ...base.evidence!.facts[acme],
    dropped: [
      { text: "The Starter plan costs £39 per month.", reason: "plan_not_in_quote", quote: "£3.90 per month for the first 6 months Then £39 per month" },
      { text: "The introductory price for the monthly plan is £16.50 per month.", reason: "plan_not_in_quote", quote: "Introductory price £16.50 /month" },
      { text: "It offers both self-serve and talk to sales.", reason: "not_supported", quote: "Talk to sales" },
      { text: "A button.", reason: "quote_too_short", quote: "Buy now" },
      { text: "Both options.", reason: "lines_not_found" },
    ],
    counts: { aiClaims: 20, refusedByCode: 4, movedToNotFound: 0, support: { yes: 10, partly: 0, no: 1, unanswered: 0 }, kept: 10 },
  };
  const history: HistoryOutcome = {
    ...base.evidence!.history![acme],
    dropped: [{ text: "The label changed.", reason: "no_change_shown", before: "For Small Business", after: "For Large Business" }],
    counts: { ...base.evidence!.history![acme].counts, aiChanges: 5, refusedByCode: 1 },
  };
  const offer: OfferOutcome = { ...base.evidence!.offer![acme], dropped: [{ text: "A vague feature.", reason: "not_supported", quote: "Features" }], counts: { ...base.evidence!.offer![acme].counts, aiClaims: 10, refusedByCode: 0, support: { yes: 9, partly: 0, no: 1, unanswered: 0 } } };
  // Bolt: nothing dropped.
  const evidence = {
    ...base.evidence!,
    pages: { ...base.evidence!.pages, [acme]: { domain: acme, pages: [page(acme, { text: PRICING })], notes: [] } },
    facts: { ...base.evidence!.facts, [acme]: facts, [bolt]: { ...base.evidence!.facts[bolt], counts: { ...base.evidence!.facts[bolt].counts, aiClaims: 0, refusedByCode: 0, support: { yes: 0, partly: 0, no: 0, unanswered: 0 } } } },
    history: { ...base.evidence!.history, [acme]: history, [bolt]: { ...base.evidence!.history![bolt], counts: { ...base.evidence!.history![bolt].counts, aiChanges: 0, refusedByCode: 0 } } },
    offer: { ...base.evidence!.offer, [acme]: offer },
    selling: { ...base.evidence!.selling, [acme]: { ...base.evidence!.selling![acme], dropped: [{ title: "Intern", reason: "line not found" }], counts: { ...base.evidence!.selling![acme].counts, aiRoles: 4, refusedByCode: 1 } } },
    lessons: LESSONS,
  };
  const made = { ...base, evidence };
  return { ...made, report: assembleReport(made) };
};

describe("naming the plan from a claim's sentence", () => {
  it("takes the words just before 'plan', after the last 'the'", () => {
    expect(planNamedIn("The Starter plan costs £39 per month.")).toBe("Starter");
    expect(planNamedIn("The introductory price for the monthly plan is £16.50 per month.")).toBe("monthly");
    expect(planNamedIn("The Mobile Accounting plan for non-GST business costs ₹5,000.")).toBe("Mobile Accounting");
    expect(planNamedIn("It offers both self-serve and talk to sales.")).toBe("");
    expect(planNamedIn("Plan prices are shown.")).toBe("");
  });
});

describe("a heading directly above a quote", () => {
  it("finds a short line without an amount directly above, and a price above that heading", () => {
    expect(headingAboveQuote(PRICING, "£3.90 per month for the first 6 months Then £39 per month")).toEqual({ heading: true, priceAboveHeading: false });
    // The line above "Introductory price" is an amount, so no heading stands there.
    expect(headingAboveQuote(PRICING, "Introductory price £16.50 /month")?.heading).toBe(false);
    // The layout where a name follows its price: a price, a name, then the quote.
    const follows = ["$19", "Startup", "$29 per seat"].join("\n");
    expect(headingAboveQuote(follows, "$29 per seat")).toEqual({ heading: true, priceAboveHeading: true });
    expect(headingAboveQuote(PRICING, "A line the page does not hold")).toBeNull();
  });
});

describe("the drops of a saved run", () => {
  it("gives each drop an id (report, step, number in the competitors' order) and a cause", () => {
    const records = dropsOf(withDrops(), "uk");
    expect(records.map((r) => [r.id, r.cause, r.reason])).toEqual([
      ["uk-F1", "code", "plan_not_in_quote"],
      ["uk-F2", "code", "plan_not_in_quote"],
      ["uk-F3", "support", "not_supported"],
      ["uk-F4", "code", "quote_too_short"],
      ["uk-F5", "lines", "lines_not_found"],
      ["uk-H1", "code", "no_change_shown"],
      ["uk-O1", "support", "not_supported"],
      ["uk-R1", "code", "line not found"],
    ]);
    expect(records[0].rule).toBe("the plan's name is not in the quote");
    expect(records[2].rule).toBe("the quote does not state it");
    expect(records[5].rule).toBe("the two quotes do not show a change");
  });

  it("counts the layout of a plan drop, with no word of the page", () => {
    const [grow, monthly] = dropsOf(withDrops(), "uk");
    expect(grow).toMatchObject({ plan: "Starter", layout: { nameLines: 0 }, heading: { heading: true, priceAboveHeading: false } });
    expect(monthly).toMatchObject({ plan: "monthly", heading: { heading: false } });
    expect(layoutOf(grow)).toBe("the AI's name is on no line of the page; the line directly above the quote has 4 characters and no amount; a heading directly above: yes");
    for (const record of [grow, monthly]) {
      const shown = `${layoutOf(record)} ${groupOf(record)}`;
      for (const word of ["Grow", "Regular", "Introductory", "Starter"]) expect(shown).not.toContain(word);
    }
  });

  it("says whether both quotes of a change that shows no change stand on the saved page", () => {
    const records = dropsOf(withDrops(), "uk");
    const same = records.find((r) => r.id === "uk-H1")!;
    expect(same).toMatchObject({ olderChars: 18, quoteChars: 18, bothOnPageToday: false });
    // The page holds both labels once the invented page has them.
    const run = withDrops();
    const both = { ...run, evidence: { ...run.evidence!, pages: { ...run.evidence!.pages, [acme]: { domain: acme, pages: [page(acme, { text: `${PRICING}\nFor Small Business\nFor Large Business` })], notes: [] } } } };
    expect(dropsOf(both, "uk").find((r) => r.id === "uk-H1")?.bothOnPageToday).toBe(true);
  });

  it("groups the drops by cause in the words of DROPS-1", () => {
    const groups = dropsOf(withDrops(), "uk").map(groupOf);
    expect(groups[0]).toContain("on no line of the page; a heading stands directly above the price");
    expect(groups[1]).toContain("a billing period");
    expect(groups[2]).toContain("support check");
    expect(groups[3]).toContain("too short");
    expect(groups[4]).toContain("not on one page");
  });
});

describe("the six prices of FACTS-1", () => {
  it("knows a wrong-plan price by its competitor, its plan's name and its amount", () => {
    const busy = { competitor: "Busy GST", plan: "Smart", text: "The Smart plan costs ₹16,500." };
    expect(isFacts1WrongPlan(busy)).toBe(true);
    expect(facts1Index(busy)).toBe(0);
    expect(isFacts1WrongPlan({ competitor: "Busy GST", plan: "Mobile Accounting", text: "The Mobile Accounting plan for complete GST costs ₹8,000 for 360 days." })).toBe(true);
    expect(isFacts1WrongPlan({ competitor: "Busy GST", plan: "Smart", text: "The Smart plan costs ₹99." })).toBe(false);
    expect(isFacts1WrongPlan({ competitor: "Xero", plan: "Starter", text: "The Starter plan costs £39." })).toBe(false);
  });

  it("makes the change stand only where a heading is directly above and no price is above that heading", () => {
    const [, monthly] = dropsOf(withDrops(), "uk");
    expect(candidateWouldStand(dropsOf(withDrops(), "uk")[0])).toBe(true);
    expect(candidateWouldStand(monthly)).toBe(false);
    expect(candidateWouldStand({ reason: "plan_not_in_quote", heading: { heading: true, priceAboveHeading: true } })).toBe(false);
    expect(candidateWouldStand({ reason: "not_supported", heading: { heading: true, priceAboveHeading: false } })).toBe(false);
  });
});

describe("the counts and the file", () => {
  it("lists exactly the drops that bar 2 counts", () => {
    const run = withDrops();
    const records = dropsOf(run, "uk");
    const counts = countDrops(run, records);
    expect(counts.dropped).toBe(records.length + counts.setAside);
    expect(counts).toMatchObject({ code: 5, support: 2, lines: 1 });
    expect(counts.share).toBeCloseTo(counts.dropped / counts.written, 10);
  });

  const inputs = (run: RunRecord): DropsInput[] => [{ key: "uk", title: "Making Tax Digital bookkeeping (United Kingdom)", label: "newest run", prefix: "uk", run, listed: true }];

  it("writes counts and layout, the rule before any change, and bar 2 before and after", () => {
    const text = renderDrops1(inputs(withDrops()), "2026-12-07");
    expect(text).toContain("## The rule for changing a rule, written before any change");
    expect(text).toContain("at least 3 drops");
    expect(text).toContain("| uk-F1 | Acme | Facts | refused by the code | the plan's name is not in the quote |");
    expect(text).toContain("## Bar 2, before and after, for every saved full report");
    expect(text).toContain("No rule was changed, so the bar after is the bar before.");
    expect(text).toContain("0 tokens");
  });

  it("copies no claim sentence and no word of a page or of a quote", () => {
    const text = renderDrops1(inputs(withDrops()), "2026-12-07");
    for (const copied of ["The Starter plan costs", "introductory price for the monthly", "Talk to sales", "Buy now", "Regular price", "Introductory price £16.50", "Intern", "A vague feature"]) expect(text).not.toContain(copied);
  });

  it("refuses to write a table that does not match what bar 2 counts", () => {
    const run = withDrops();
    const wrong = { ...run, evidence: { ...run.evidence!, facts: { ...run.evidence!.facts, [acme]: { ...run.evidence!.facts[acme], counts: { ...run.evidence!.facts[acme].counts, refusedByCode: 9 } } } } };
    expect(() => renderDrops1(inputs(wrong), "2026-12-07")).toThrow(/are not the \d+ that bar 2 counts/);
  });

  it("leaves out a run that has no report", () => {
    const run = withDrops();
    expect(renderDrops1(inputs({ ...run, report: undefined }), "2026-12-07")).not.toContain("uk-F1");
  });
});

// RR-12: bar 2 as two numbers, the claims the plan rules refused and every other drop. Counted by code from the saved run.
describe("bar 2 as two numbers", () => {
  it("counts the claims the plan rules refused, in the facts step, the history step and the offer step, and the rest is everything else the bar counts", () => {
    const run = withDrops();
    // withDrops: two facts refused for a plan's name; a support "no", a short quote, a line not found, a change with no change shown, a feature support "no", an open role.
    expect(PLAN_RULES).toEqual(["plan_not_in_quote", "plan_not_named"]);
    expect(planRefusedCount(run)).toBe(2);
    const stats = statsOf(run).dropped;
    expect(stats.planRefused).toBe(2);
    expect(stats.rest).toBe(stats.dropped - 2);
    expect(stats.planRefusedShare).toBeCloseTo(2 / stats.written, 10);
    expect(stats.restShare).toBeCloseTo((stats.dropped - 2) / stats.written, 10);
    // The bar itself is the share of all of them and has not changed.
    expect(stats.share).toBeCloseTo(stats.dropped / stats.written, 10);
    // A change refused for a plan's name, and a claim that names no plan, count too.
    const base = run.evidence!.history![acme];
    const more = { ...run, evidence: { ...run.evidence!, history: { ...run.evidence!.history, [acme]: { ...base, dropped: [...base.dropped, { text: "Pro went up.", reason: "plan_not_in_quote" as const }, { text: "A price.", reason: "plan_not_named" as const }] } } } };
    expect(planRefusedCount(more)).toBe(4);
  });

  it("is counted the same way from the run and from the list of drops, and the file says both numbers and the reading beside them", () => {
    const run = withDrops();
    const input: DropsInput = { key: "uk", title: "Making Tax Digital bookkeeping (United Kingdom)", label: "newest run", prefix: "uk", run, listed: true };
    expect(dropsOf(run, "uk").filter((r) => PLAN_RULES.includes(r.reason)).length).toBe(planRefusedCount(run));
    const text = renderDrops1([input], "2026-12-07");
    expect(text).toContain("## Bar 2 as two numbers, for every saved full report (RR-12)");
    expect(text).toContain("| Report | Written | Refused by the plan rules | Share | Every other drop | Share | All dropped | Share | Bar 2 |");
    const stats = statsOf(run).dropped;
    const pct = (v: number | null) => `${((v ?? 0) * 100).toFixed(1)}%`;
    expect(text).toContain(`| Making Tax Digital bookkeeping (United Kingdom) (newest run) | ${stats.written} | 2 | ${pct(stats.planRefusedShare)} | ${stats.rest} | ${pct(stats.restShare)} | ${stats.dropped} | ${pct(stats.share)} |`);
    expect(text).toContain("the plan rules refused 2 of the 8 drops listed above");
    expect(text).toContain("The count by code is the first number; the reading is the builder's.");
  });

  it("is in the results file's bar 2 line, beside the share of all of them", async () => {
    const { renderSamplesResults } = await import("@/lib/samples/results");
    const run = withDrops();
    const text = renderSamplesResults([{ key: "uk", title: "Making Tax Digital bookkeeping (United Kingdom)", run, seconds: {} }], new Date("2026-12-07T10:00:00Z"));
    expect(text).toMatch(/As two numbers: refused by the plan rules 2 \(\d+\.\d%\), every other drop \d+ \(\d+\.\d%\)/);
  });
});
