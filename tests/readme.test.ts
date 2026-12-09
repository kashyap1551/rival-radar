import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// RR-10, part D2: README.md is the first page a visitor or a recruiter reads. It must have the parts the round asked for, point only at files that exist, hold no key and no value of a setting,
// say what is not finished, and never name the case study's words (the case study stays in private/ until the owner approves it).

const readme = readFileSync("README.md", "utf8");

describe("README.md", () => {
  it("has the parts of the round: what it is, the samples, how a report is made, how quality is kept, the limits, the stack, and where the case study will be", () => {
    for (const heading of ["## Read a sample report", "## How a report is made", "## How quality is kept", "## The honest limits", "## The stack", "## The case study"]) expect(readme, heading).toContain(`\n${heading}\n`);
    expect(readme.startsWith("# Rival Radar\n")).toBe(true);
  });

  it("points only at files and folders that exist, and names the three samples that are saved", () => {
    const links = [...readme.matchAll(/\]\(([^)#\s]+)\)/g)].map((m) => m[1]).filter((target) => !/^https?:/.test(target));
    expect(links.length).toBeGreaterThanOrEqual(8);
    for (const target of links) expect(existsSync(target), `${target} does not exist`).toBe(true);
    for (const id of ["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]) {
      expect(readme).toContain(`\`${id}\``);
      expect(existsSync(`public/samples/${id}.json`)).toBe(true);
    }
  });

  it("has no placeholder left, no key, no value of a setting and no emoji", () => {
    expect(readme).not.toMatch(/__[A-Z0-9]+__/);
    expect(readme).not.toMatch(/gsk_[A-Za-z0-9]{10,}/);
    expect(readme).not.toMatch(/(?:GROQ_API_KEY|ACCESS_CODE|TAVILY_API_KEY)\s*=\s*\S/);
    expect(readme).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("says plainly what is not done: nothing can be bought, the limits, and that the case study waits for approval (RR-26: the site is live, so it is no longer \"not deployed\")", () => {
    expect(readme).toContain("https://rival-radar-olive.vercel.app");
    expect(readme).toContain("Nothing can be bought");
    expect(readme).toContain("22 of 30");
    expect(readme).toContain("About 4 full reports and 10 free briefs a day on the free plan");
    expect(readme).toContain("waits for the owner's approval");
    // It points at where the case study will be, and does not hold it.
    expect(existsSync("docs/CASE-STUDY.md")).toBe(false);
  });
});
