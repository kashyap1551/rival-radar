import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// RR-28: the owner's Vercel plan allows 100 deployments a day across all projects, so only `main` may deploy. A branch push must not make a preview.

const config = JSON.parse(readFileSync("vercel.json", "utf8")) as { git?: { deploymentEnabled?: Record<string, boolean> } };

describe("vercel.json", () => {
  it("turns deployments off for every branch and on for main only", () => {
    const enabled = config.git?.deploymentEnabled;
    expect(enabled?.["**"]).toBe(false);
    expect(enabled?.main).toBe(true);
    expect(Object.keys(enabled ?? {}).sort()).toEqual(["**", "main"]);
  });
});
