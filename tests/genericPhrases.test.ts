import { describe, expect, it } from "vitest";
import { checkLesson, citesNumber, GENERIC_PHRASES, genericPhrasesIn, namesCompetitor } from "@/lib/generic-phrases";

const COMPETITORS = ["Notewell", "Callbird.ai"];

describe("the list of generic phrases", () => {
  it("holds at least 25 different phrases, among them the PRD's three", () => {
    expect(GENERIC_PHRASES.length).toBeGreaterThanOrEqual(25);
    expect(new Set(GENERIC_PHRASES.map((p) => p.toLowerCase())).size).toBe(GENERIC_PHRASES.length);
    expect(GENERIC_PHRASES).toEqual(expect.arrayContaining(["focus on user experience", "leverage social media", "build a strong brand"]));
  });

  it("finds a phrase however it is dressed", () => {
    expect(genericPhrasesIn("You should FOCUS on the User Experience.")).toContain("focus on user experience");
    expect(genericPhrasesIn("Build your strong brand early")).toContain("build a strong brand");
    expect(genericPhrasesIn("Ship a user friendly interface")).toContain("user-friendly interface");
    expect(genericPhrasesIn("Charge shops by the invoice, not by the seat.")).toEqual([]);
  });
});

describe("judging a lesson", () => {
  it("fails generic advice with nothing to hold it", () => {
    const check = checkLesson("Build a strong brand and leverage social media.", COMPETITORS);
    expect(check).toEqual({ passes: false, phrases: ["leverage social media", "build a strong brand"] });
  });

  it("lets the phrase through when the lesson names a competitor", () => {
    expect(checkLesson("Offer competitive pricing: Notewell hides its price.", COMPETITORS).passes).toBe(true);
    expect(checkLesson("Offer competitive pricing against callbird.", COMPETITORS).passes).toBe(true);
  });

  it("or cites a number", () => {
    expect(checkLesson("Offer competitive pricing, under $12 a user.", COMPETITORS).passes).toBe(true);
    expect(checkLesson("Build trust with a 30-day refund.", COMPETITORS).passes).toBe(true);
  });

  it("is not satisfied by a look-alike of a name or a number", () => {
    expect(checkLesson("Build trust with B2B buyers (us-c12, c4).", COMPETITORS).passes).toBe(false);
    expect(namesCompetitor("Notewellness matters", COMPETITORS)).toBe(false);
    expect(citesNumber("the v2 release")).toBe(false);
    expect(citesNumber("3 of them")).toBe(true);
  });

  it("passes any lesson without such a phrase", () => {
    expect(checkLesson("Let a shop owner send an invoice from a photo of a handwritten bill.", COMPETITORS).passes).toBe(true);
  });
});
