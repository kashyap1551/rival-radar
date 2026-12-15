import { describe, expect, it } from "vitest";
import { VOICE_VIEW } from "../src/app/wording";

// RR-51: the words of three of the walk's fixes. What the screens show is in e2e/rr51.e2e.ts.

describe("the sentence about texts that code set aside", () => {
  it("says every rule that code applies, so that it is not shorter than the code (RR-49 added three)", () => {
    for (const count of [1, 2, 7]) {
      const text = VOICE_VIEW.setAside(count);
      expect(text.startsWith(`Code set aside ${count} of those without asking the AI.`)).toBe(true);
      for (const part of ["web address", "links to its site", "beside a word for what it does", "in full", "title of its thread", "another product of the same company"]) expect(text, part).toContain(part);
    }
  });
});
