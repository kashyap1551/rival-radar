import { describe, expect, it } from "vitest";
import { GATES, lastLines, lintGate, plainGate, testGate } from "../scripts/verifySummary";

describe("npm run verify: reading the tools", () => {
  it("runs tsc, lint, test and build in that order", () => {
    expect(GATES.map((g) => g.name)).toEqual(["tsc", "lint", "test", "build"]);
  });

  it("reads tsc and build from the exit code", () => {
    expect(plainGate("tsc", 0)).toEqual({ ok: true, line: "tsc OK" });
    expect(plainGate("build", 1)).toEqual({ ok: false, line: "build FAILED" });
  });

  it("passes a silent lint", () => {
    expect(lintGate("\n> eslint\n", 0)).toEqual({ ok: true, line: "lint OK 0 errors 0 warnings" });
  });

  it("passes warnings but says how many", () => {
    expect(lintGate("✖ 2 problems (0 errors, 2 warnings)", 0)).toEqual({ ok: true, line: "lint OK 0 errors 2 warnings" });
  });

  it("fails a lint error", () => {
    expect(lintGate("✖ 1 problem (1 error, 0 warnings)", 1)).toEqual({ ok: false, line: "lint FAILED 1 errors 0 warnings" });
  });

  it("fails a lint that died without a summary", () => {
    expect(lintGate("Oops", 2).ok).toBe(false);
  });

  it("reads the vitest summary", () => {
    const out = " Test Files  3 passed (3)\n      Tests  12 passed | 1 skipped (13)\n";
    expect(testGate(out, 0)).toEqual({ ok: true, line: "test OK 3 files 12 passed 1 skipped" });
  });

  it("fails a red vitest run and a run with no summary", () => {
    expect(testGate(" Test Files  1 failed | 2 passed (3)\n      Tests  1 failed | 11 passed (12)\n", 1)).toEqual({
      ok: false,
      line: "test FAILED 1 failed files, 1 failed tests, 11 passed",
    });
    expect(testGate("nothing", 0).ok).toBe(false);
  });

  it("shows only the end of a long output", () => {
    expect(lastLines("a\nb\nc\n\n", 2)).toBe("b\nc");
  });
});
