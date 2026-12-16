import { describe, expect, it } from "vitest";
import { FRAME, HOME, MAP_VIEW, REPORT_VIEW, SAMPLES_VIEW, START, VOICE_VIEW } from "../src/app/wording";

// RR-53: the words of the fixes of the second half of the walk. What the screens show is in e2e/rr53.e2e.ts.

describe("the start page", () => {
  it("gives an example of an idea that would itself be accepted (20 to 600 characters)", () => {
    const example = START.ideaHelp.split("For example: ")[1]?.replace(/\.$/, "");
    expect(example, "the help gives an example").toBeTruthy();
    expect(example.length).toBeGreaterThanOrEqual(20);
    expect(example.length).toBeLessThanOrEqual(600);
  });
});

describe("the names for starting", () => {
  it("call what is made a report, and keep the word brief for the free one", () => {
    // The side menu and the start page say the same word: "New report" leads to "Start a report".
    expect(FRAME.newReport).toBe("New report");
    expect(START.title).toBe("Start a report");
    // "Brief" is in a name for starting only as "free brief": the free product (plans), not the thing made.
    for (const name of [HOME.freeBrief, SAMPLES_VIEW.start]) expect(name).toMatch(/free brief$/);
    for (const name of [FRAME.newReport, START.title, HOME.fullSubmit]) expect(name.toLowerCase()).not.toContain("brief");
  });
});

describe("the names of the report's parts", () => {
  it("do not read as the same thing: the map does not begin with the word of the first section", () => {
    const names = [MAP_VIEW.title, ...Object.values(REPORT_VIEW.sections)];
    const firstWords = names.map((name) => name.split(" ")[0].toLowerCase());
    expect(new Set(firstWords).size, "each part begins with a word of its own").toBe(names.length);
  });
});

describe("the line about the app that was used", () => {
  it("ends in one full stop, also when the seller's name ends in one", () => {
    expect(VOICE_VIEW.appUsed("US", "Gong.io", "Gong.io Ltd.")).toBe("US App Store: Gong.io, sold by Gong.io Ltd.");
    expect(VOICE_VIEW.appUsed("US", "Chorus", "Zoom Information, Inc.")).toBe("US App Store: Chorus, sold by Zoom Information, Inc.");
    expect(VOICE_VIEW.appUsed("UK", "Xero", "Xero Limited")).toBe("UK App Store: Xero, sold by Xero Limited.");
    expect(VOICE_VIEW.appUsed("UK", "Xero", "")).toBe("UK App Store: Xero, sold by an unnamed seller.");
  });
});

describe("the sentence of a change, before its dates", () => {
  it("ends in a full stop, and a closing quote mark or an exclamation mark is a way to end", async () => {
    const { endSentence } = await import("../src/lib/report/evidence");
    expect(endSentence("The free tier now includes viewers")).toBe("The free tier now includes viewers.");
    expect(endSentence("The headline changed from “a” to “b”")).toBe("The headline changed from “a” to “b”.");
    expect(endSentence("It said “Don’t worry!”")).toBe("It said “Don’t worry!”");
    expect(endSentence("The price rose to $10.")).toBe("The price rose to $10.");
    expect(endSentence("  Was it free?  ")).toBe("Was it free?");
  });

  it("is so in the saved samples: no change is followed by its dates without a stop", async () => {
    const { readFileSync } = await import("node:fs");
    for (const id of ["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]) {
      const text = readFileSync(`public/samples/${id}.json`, "utf8");
      const bad = [...text.matchAll(/([^\s]) Seen on \d/g)].filter((m) => !/[.!?…”"')]/.test(m[1]));
      expect(bad.map((m) => m.index), id).toEqual([]);
    }
  });
});
