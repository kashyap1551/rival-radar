import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import playwright from "../playwright.config";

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

  it("runs every screen size of the browser tests, each in its own job, and lets both finish", () => {
    const sizes = /size: \[([^\]]*)\]/.exec(ci)?.[1].split(",").map((s) => s.trim());
    expect(sizes).toEqual(playwright.projects?.map((p) => p.name));
    expect(ci).toContain("npm run e2e -- --project=${{ matrix.size }}");
    expect(ci).toContain("fail-fast: false");
    // two jobs that upload under one name would fail the second upload, and its pictures would be lost
    expect(ci).toContain("name: e2e-${{ matrix.size }}");
    // a test left out by a filter would be a test lost
    expect(ci).not.toMatch(/--grep|--shard|--last-failed|--only-changed/);
  });

  it("never makes a live call", () => {
    expect(ci).not.toMatch(/npm run (day0|sample|eval)/);
  });
});
