import { describe, expect, it } from "vitest";
import { qualifyDenominator, qualifyDenominators, WHOSE_PAGES_READ } from "@/lib/report/denominator";

// RR-62: "Three of four competitors offer a free plan" says which four, when the report lists five.
const counted = [
  { id: "n015", text: "3 of 4 competitors show a free plan on the pages read: Fireflies AI, Otter Business, Avoma." },
  { id: "n016", text: "2 of 4 competitors show a free trial on the pages read: Otter Business, Avoma." },
  { id: "n020", text: "Gong.io: 50 App Store reviews about the product were tagged." },
];
const US_LESSON =
  "Three of four competitors offer a free plan and two offer a free trial, so a free tier alone won't set you apart; the gap is in clear, self-serve action items pushed to the CRM for small teams.";

describe("qualifyDenominator", () => {
  it("says which four in the US sample's lesson, and changes nothing else", () => {
    const out = qualifyDenominator(US_LESSON, ["n015", "n016"], counted, 5);
    expect(out).toBe(US_LESSON.replace("Three of four competitors", `Three of the four competitors ${WHOSE_PAGES_READ}`));
  });

  it("reads digits, and \"the\" already there", () => {
    expect(qualifyDenominator("3 of the 4 competitors show a free plan.", ["n015"], counted, 5)).toBe(`3 of the 4 competitors ${WHOSE_PAGES_READ} show a free plan.`);
  });

  it("leaves the sentence alone when the tally counts every competitor listed", () => {
    expect(qualifyDenominator(US_LESSON, ["n015"], counted, 4)).toBe(US_LESSON);
  });

  it("leaves it alone when the sentence does not cite the tally, or the numbers are not the tally's", () => {
    expect(qualifyDenominator(US_LESSON, ["n020"], counted, 5)).toBe(US_LESSON);
    expect(qualifyDenominator("Two of four competitors offer a free plan.", ["n015"], counted, 5)).toBe("Two of four competitors offer a free plan.");
  });

  it("does not add the words twice", () => {
    const once = qualifyDenominator(US_LESSON, ["n015"], counted, 5);
    expect(qualifyDenominator(once, ["n015"], counted, 5)).toBe(once);
  });

  it("keeps the other fields of each sentence, and the sentences it does not change", () => {
    const lessons = [
      { id: "l2", kind: "gap" as const, text: US_LESSON, claimIds: ["n015", "n016"], reading: true },
      { id: "l3", kind: "copy" as const, text: "Copy Fireflies' free plan.", claimIds: ["c016"] },
    ];
    const out = qualifyDenominators(lessons, counted, 5);
    expect(out[0]).toMatchObject({ id: "l2", kind: "gap", claimIds: ["n015", "n016"], reading: true });
    expect(out[0].text).toContain(WHOSE_PAGES_READ);
    expect(out[1]).toBe(lessons[1]);
  });
});
