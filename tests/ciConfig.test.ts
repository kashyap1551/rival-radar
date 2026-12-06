import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ci = readFileSync(".github/workflows/ci.yml", "utf8");

describe("the CI workflow", () => {
  it("is given no secret", () => {
    expect(ci).not.toMatch(/secrets\./);
    expect(ci).not.toMatch(/API_KEY|ACCESS_CODE/);
  });

  it("runs the verify checks and the browser tests", () => {
    expect(ci).toContain("npm run verify");
    expect(ci).toContain("npm run e2e");
  });

  it("never makes a live call", () => {
    expect(ci).not.toMatch(/npm run (day0|sample|eval)/);
  });
});
