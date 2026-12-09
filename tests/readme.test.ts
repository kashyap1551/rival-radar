import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// RR-10, part D2: README.md is the first page a visitor or a recruiter reads. It must have the parts the round asked for, point only at files that exist, hold no key and no value of a setting,
// say what is not finished, and never name the case study's words (the case study stays in private/ until the owner approves it).

const readme = readFileSync("README.md", "utf8");

describe("README.md", () => {
  it("has the parts of the round (RR-27): what it is, how it works, what I am proud of, what it is built with, how to run it, and its status and limits", () => {
    expect(readme.startsWith("# Rival Radar\n")).toBe(true);
    for (const heading of ["## How it works", "## What I'm proud of", "## Built with", "## Run it locally", "## Status and limits"]) expect(readme, heading).toContain(heading);
  });

  it("points only at files and folders that exist, and the three saved samples are kept in docs/HOW-IT-WORKS.md", () => {
    const links = [...readme.matchAll(/\]\(([^)#\s]+)\)/g)].map((m) => m[1]).filter((target) => !/^https?:/.test(target));
    expect(links.length).toBeGreaterThanOrEqual(8);
    for (const target of links) expect(existsSync(target), `${target} does not exist`).toBe(true);
    const how = readFileSync("docs/HOW-IT-WORKS.md", "utf8");
    for (const id of ["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]) {
      expect(how).toContain(`\`${id}\``);
      expect(existsSync(`public/samples/${id}.json`)).toBe(true);
    }
  });

  it("has no placeholder left, no key, no value of a setting and no emoji", () => {
    expect(readme).not.toMatch(/__[A-Z0-9]+__/);
    expect(readme).not.toMatch(/gsk_[A-Za-z0-9]{10,}/);
    expect(readme).not.toMatch(/(?:GROQ_API_KEY|ACCESS_CODE|TAVILY_API_KEY)\s*=\s*\S/);
    expect(readme).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("says plainly what is not perfect: the limits, and the live site (RR-26: it is no longer \"not deployed\")", () => {
    expect(readme).toContain("https://rival-radar-olive.vercel.app");
    expect(readme).toContain("22 of 30");
    expect(readme).toContain("about 4 full reports and 10 free briefs a day");
    // The case study is in private/ until the owner approves it: the README does not point at it, and docs/ does not hold it.
    expect(existsSync("docs/CASE-STUDY.md")).toBe(false);
    expect(readme).not.toMatch(/CASE-STUDY/);
  });
});
