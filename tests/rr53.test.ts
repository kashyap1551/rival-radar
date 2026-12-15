import { describe, expect, it } from "vitest";
import { START } from "../src/app/wording";

// RR-53: the words of the fixes of the second half of the walk. What the screens show is in e2e/rr53.e2e.ts.

describe("the start page", () => {
  it("gives an example of an idea that would itself be accepted (20 to 600 characters)", () => {
    const example = START.ideaHelp.split("For example: ")[1]?.replace(/\.$/, "");
    expect(example, "the help gives an example").toBeTruthy();
    expect(example.length).toBeGreaterThanOrEqual(20);
    expect(example.length).toBeLessThanOrEqual(600);
  });
});
