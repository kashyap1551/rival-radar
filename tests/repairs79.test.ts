import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BRIEF_VIEW, CARE_VIEW } from "@/app/wording";
import { buildBrief, type Tally } from "@/lib/brief/brief";
import { countsAgainst } from "@/lib/brief/verdict";
import type { Report } from "@/lib/report/types";

// RR-79: the two problems still rated big after their repair. The sample files are read as they are saved; the lines are written here by hand.

const sample = (name: string) => {
  const saved = JSON.parse(readFileSync(`public/samples/${name}.json`, "utf8")) as { report?: Report } & Report;
  return buildBrief(saved.report ?? saved);
};
const TALLY: Tally = { total: 5, priced: 3, freePlan: 1, trial: 0, sales: 5 };

describe("an AI's one line is held against the count (walk finding 99)", () => {
  it.each([
    ["Most competitors publish no price, so publishing one would stand out.", [CARE_VIEW.countPriced(3, 5)]],
    ["No one publishes a price.", [CARE_VIEW.countPriced(3, 5)]],
    ["All competitors publish a price.", [CARE_VIEW.countPriced(3, 5)]],
    ["Most of them offer a free plan.", [CARE_VIEW.countFreePlan(1, 5)]],
    ["Every rival offers a free trial.", [CARE_VIEW.countTrial(0, 5)]],
    ["Few competitors sell through a sales call.", [CARE_VIEW.countSales(5, 5)]],
    ["Most hide their prices, so show yours.", [CARE_VIEW.countPriced(3, 5)]],
  ])("says so under %s", (line, words) => expect(countsAgainst(line, TALLY)).toEqual(words));

  it.each([
    "Most competitors publish a price, so publish yours.",
    "Few offer a free plan, so a free plan would stand out.",
    "No competitor offers a free trial.",
    "All five sell through a sales call.",
    "Publish a clear price for every plan.",
    "Small teams want support in their own language.",
  ])("adds nothing to a line the count agrees with or does not cover: %s", (line) => expect(countsAgainst(line, TALLY)).toEqual([]));
});

describe("a cheaper plan left out as being for other customers is told of (walk finding 121)", () => {
  const india = sample("in-gst-billing");

  it("gives Busy GST's cheaper plan, with the page's own words, instead of saying only an Enterprise price was found", () => {
    const note = india.cards.find((c) => c.id === "price")!.note!;
    expect(note).toContain(CARE_VIEW.planLeftOut("Busy GST", "₹11,000", "Basic Billing, Accounting for Non-GST Business ₹11,000"));
    expect(note).toContain(CARE_VIEW.restEnterprise);
    expect(note).not.toContain(BRIEF_VIEW.enterpriseOnly("Busy GST"));
    expect(india.ladder.planNotes!.join(" ")).toContain("₹11,000");
    expect(india.otherPlans).toEqual({ "Busy GST": "₹11,000" });
  });

  it("says nothing of the kind where no plan was left out", () => {
    for (const name of ["us-meeting-notes", "uk-mtd-bookkeeping"]) expect(sample(name).otherPlans).toEqual({});
    expect(sample("us-meeting-notes").ladder.planNotes).toEqual([BRIEF_VIEW.enterpriseOnly("Avoma")]);
  });
});
