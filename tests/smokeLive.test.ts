import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// RR-38: `npm run smoke:live` looks for sentences on the live home page. A sentence that the home page no longer shows makes it report a healthy site as broken, as it did after
// RR-33 took the small label above the headline away. This reads the two source files (no network) and says every sentence it looks for is one that the home page uses.
const smoke = readFileSync("scripts/smokeLive.ts", "utf8");
const home = readFileSync("src/app/page.tsx", "utf8").replaceAll("LOOK.", "HOME_LOOK.");
const actions = readFileSync("src/app/HomeActions.tsx", "utf8");

describe("the live smoke check of the home page", () => {
  it("looks only for sentences that the home page shows", () => {
    const line = smoke.split("\n").find((l) => l.includes('await page("/", ['))!;
    const wanted = [...line.matchAll(/\b(HOME(?:_LOOK)?)\.(\w+)/g)].map((m) => `${m[1]}.${m[2]}`);
    expect(wanted.length).toBeGreaterThan(4);
    const shown = (name: string) => new RegExp(`${name.replace(".", "\\.")}\\b`).test(`${home}\n${actions}`);
    expect(wanted.filter((name) => !shown(name))).toEqual([]);
  });
});
