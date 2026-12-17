import { describe, expect, it } from "vitest";
import { ABSENCE_CONTRADICTED, ABSENCE_UNQUALIFIED, absenceProblem, contradictedAbsence, topicsShown, unqualifiedAbsence } from "@/lib/report/absence";
import { judgeLessons, judgeSummary, LESSONS_PROMPT } from "@/lib/report/lessons";

// RR-65, part 2: "A free plan would stand out, since none of the seven competitors offer one" was written in the first real run of the restaurant-scheduling idea, and it is false:
// Homebase has a free plan, and 7shifts lists a free version. A lesson may not turn "not found on the pages read" into "none offer". Invented evidence, no AI.

const REAL_LESSON = "A free plan would stand out, since none of the seven competitors offer one.";

/** What the AI was shown: two statements that the lesson may cite, and the counted tally of free plans. */
const shown = (tally: string) =>
  new Map<string, string>([
    ["c001", "Homebase Plans: Basic costs $0 per month for one location"],
    ["c002", "7shifts Plans: Comp costs $29.99 per location per month"],
    ["n001", tally],
  ]);
const TALLY_NONE = "0 of 6 competitors show a free plan on the pages read.";
const TALLY_SOME = "2 of 6 competitors show a free plan on the pages read: Homebase, 7shifts.";

const lesson = (text: string) => ({ kind: "gap" as const, text, claim_ids: ["c001", "c002"] });
const names = ["Homebase", "7shifts"];

describe("a lesson that says none offer something", () => {
  it("is refused: the lesson of the real run", () => {
    expect(unqualifiedAbsence(REAL_LESSON)).toBe(REAL_LESSON);
    const { accepted, rejected } = judgeLessons([lesson(REAL_LESSON)], shown(TALLY_NONE), names);
    expect(accepted).toEqual([]);
    expect(rejected[0].reasons).toContain(ABSENCE_UNQUALIFIED);
  });

  it("is refused in the other ways of saying it", () => {
    for (const text of [
      "No competitor offers a free plan, so a free plan would stand out for Homebase's customers.",
      "Nobody in this market lists a free plan on a restaurant scheduler.",
      "Not one of the competitors includes tip pooling in its cheapest plan.",
      "None of these tools has a free plan.",
      "None of the seven competitors publishes a price for a second location.",
      "There is a gap: no one offers payroll in the base plan.",
    ]) {
      expect(unqualifiedAbsence(text), text).not.toBeNull();
    }
  });

  it("may say it about the pages read", () => {
    for (const text of [
      "None of the pages read shows a free plan, so a free plan would stand out.",
      "No competitor shows a free plan on the pages read, so a free plan would stand out.",
      "None of the competitors lists a free plan on the pages that were read.",
      "No competitor's pricing page shows a price for a second location, as far as the pages we read go.",
    ]) {
      expect(unqualifiedAbsence(text), text).toBeNull();
    }
    const { accepted } = judgeLessons([lesson("None of the pages read shows a free plan, so one would stand out against Homebase's $0 start.")], shown(TALLY_NONE), names);
    expect(accepted).toHaveLength(1);
  });

  it("is not caught by sentences that are about one competitor, or that only say 'no'", () => {
    for (const text of [
      "Homebase has no phone support on its free plan.",
      "7shifts shows no price for its Entrée plan.",
      "There is no single price: Homebase starts at $0 and 7shifts at $29.99.",
      "A competitor with no free plan, such as 7shifts, loses small restaurants to Homebase.",
      "Copy the way 7shifts lists its plans: three tiers, one price each.",
    ]) {
      expect(unqualifiedAbsence(text), text).toBeNull();
    }
  });
});

describe("a lesson that says none have a free plan when the counted evidence names one", () => {
  it("is refused, even in words about the pages read", () => {
    const text = "None of the pages read shows a free plan, so one would stand out.";
    expect(unqualifiedAbsence(text)).toBeNull();
    expect(contradictedAbsence(text, [...shown(TALLY_SOME).values()])).toBe(text);
    const { accepted, rejected } = judgeLessons([lesson(text)], shown(TALLY_SOME), names);
    expect(accepted).toEqual([]);
    expect(rejected[0].reasons).toEqual([ABSENCE_CONTRADICTED]);
  });

  it("reads the topics from the tallies: a free plan, a free trial, and neither", () => {
    expect([...topicsShown([TALLY_SOME])]).toEqual(["free plan"]);
    expect([...topicsShown(["1 of 5 competitors shows a free trial on the pages read: Sling."])]).toEqual(["free trial"]);
    expect([...topicsShown([TALLY_NONE, "Something else"])]).toEqual([]);
  });

  it("is not caught when the tallies show none, or when the lesson is about something else", () => {
    expect(absenceProblem("None of the pages read shows a free plan.", [TALLY_NONE])).toBeNull();
    expect(absenceProblem("None of the pages read shows a price for tip pooling.", [TALLY_SOME])).toBeNull();
  });
});

describe("the summary", () => {
  it("drops a sentence that says none offer something", () => {
    const { kept, dropped } = judgeSummary(
      [
        { text: REAL_LESSON, claim_ids: ["c001", "c002"] },
        { text: "Homebase starts at $0 per month.", claim_ids: ["c001"] },
      ],
      shown(TALLY_NONE),
    );
    expect(kept.map((k) => k.text)).toEqual(["Homebase starts at $0 per month."]);
    expect(dropped).toBe(1);
  });
});

describe("the instruction to the AI", () => {
  it("says that a page can show what a company has and never what it has not", () => {
    expect(LESSONS_PROMPT.system).toContain("never that it has not");
  });
});
