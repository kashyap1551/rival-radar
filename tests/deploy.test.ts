import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BRIEFS_USED_UP, DEFAULT_BRIEFS_DAILY_CAP, DEFAULT_RECHECKS_DAILY_CAP, DEFAULT_REPORTS_DAILY_CAP, RECHECKS_USED_UP, REPORTS_USED_UP } from "@/lib/intake/dailyCap";
import { TOO_MANY_WRONG_CODES } from "@/lib/access/lockout";

// RR-08, part D: docs/DEPLOY.md is a checklist for the owner. Its table of function time limits must say what the routes say, and it must hold no key, no code and no value of any setting.

const doc = readFileSync("docs/DEPLOY.md", "utf8");
const ROUTES_DIR = "src/app/api/run";

const limits = (): Record<string, number> =>
  Object.fromEntries(
    readdirSync(ROUTES_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => {
        const source = readFileSync(`${ROUTES_DIR}/${entry.name}/route.ts`, "utf8");
        return [entry.name, Number(/export const maxDuration = (\d+);/.exec(source)?.[1])];
      }),
  );

describe("docs/DEPLOY.md", () => {
  it("lists every route with the maxDuration it sets, and none is over Hobby's 300 seconds", () => {
    const routes = limits();
    expect(Object.keys(routes).length).toBeGreaterThanOrEqual(11);
    for (const [name, seconds] of Object.entries(routes)) {
      expect(Number.isFinite(seconds), `${name} sets no maxDuration`).toBe(true);
      expect(seconds, `${name} is over Hobby's limit`).toBeLessThanOrEqual(300);
      expect(doc, `${name} is missing or wrong in the table`).toContain(`| \`${name}\` | ${seconds} |`);
    }
    // The table has no row for a route that is not there.
    const rows = [...doc.matchAll(/^\| `([a-z]+)` \| (\d+) \|/gm)].map((m) => m[1]);
    expect(rows.sort()).toEqual(Object.keys(routes).sort());
  });

  it("names the three settings, and no value of any", () => {
    for (const name of ["GROQ_API_KEY", "ACCESS_CODE", "TAVILY_API_KEY"]) expect(doc).toContain(`\`${name}\``);
    expect(doc).toContain("at least 24 characters");
    // No assignment of a value to a setting, and nothing that looks like a Groq key.
    expect(doc).not.toMatch(/(?:GROQ_API_KEY|ACCESS_CODE|TAVILY_API_KEY)\s*=\s*\S/);
    expect(doc).not.toMatch(/gsk_[A-Za-z0-9]{10,}/);
  });

  it("names the paid AI's two settings, says when to switch, and holds no value of the key (RR-15)", () => {
    expect(doc).toContain("| `OPENROUTER_API_KEY` |");
    expect(doc).toContain("| `THINKING_PROVIDER` |");
    expect(doc).toContain("**Set it to `openrouter` only after the test of [docs/evals/THINKING-1.md](evals/THINKING-1.md) has passed**");
    expect(doc).toContain("**with a credit limit**");
    expect(doc).not.toMatch(/OPENROUTER_API_KEY\s*=\s*\S/);
    expect(doc).not.toMatch(/sk-or-[A-Za-z0-9_-]{10,}/);
  });

  it("gives the owner's part as steps to do one at a time, each with what to tell the reviewer, and no value of a setting (RR-10)", () => {
    const part = doc.slice(doc.indexOf("## Your steps, one at a time"), doc.indexOf("## 0. Before you start"));
    expect(part.length).toBeGreaterThan(500);
    const rows = [...part.matchAll(/^\| (\d+) \| (.+) \| (.+) \| (.+) \|$/gm)];
    expect(rows.map((r) => Number(r[1]))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // Every step says when it is done and what to tell the reviewer, and no step asks for a key or the code to be sent.
    for (const row of rows) {
      expect(row[3].trim().length, `step ${row[1]} has no "done when"`).toBeGreaterThan(5);
      expect(row[4].trim().length, `step ${row[1]} has no "tell the reviewer"`).toBeGreaterThan(5);
    }
    expect(part).toContain("(never the code itself)");
    expect(part).toContain("**do not press Deploy yet**");
  });

  it("quotes Vercel with a link and the date it was read, and marks what it could not confirm", () => {
    expect(doc).toContain("read on **2026-12-07**");
    expect(doc).toContain("https://vercel.com/docs/functions/limitations");
    expect(doc).toContain("https://vercel.com/docs/functions/configuring-functions/region");
    expect(doc).toContain("## 8. What could not be confirmed");
    expect(doc).toContain("**NOT CONFIRMED**");
  });

  it("says what the site does when it is public: the daily cap and its default, the lock, the stop for now, the key check, and that the counts are in memory (RR-11, part C)", () => {
    expect(doc).toContain("| `REPORTS_DAILY_CAP` | No |");
    expect(doc).toContain(`it is **${DEFAULT_REPORTS_DAILY_CAP}**`);
    expect(doc).toContain("**The count is kept in the server's memory**");
    expect(doc).toContain(TOO_MANY_WRONG_CODES);
    expect(doc).toContain(REPORTS_USED_UP.split(" Try again")[0]);
    expect(doc).toContain("Try again later");
    expect(doc).toContain("`npm run verify` builds the site and looks in everything a visitor can download");
    // What it cannot confirm is listed, and no value of the new setting is written.
    expect(doc).toContain("x-forwarded-for");
    expect(doc).not.toMatch(/REPORTS_DAILY_CAP\s*=\s*\S/);
  });

  it("says what the daily number of re-checks is, what the page says over it, and what it does not guard (RR-20)", () => {
    expect(doc).toContain("| `RECHECKS_DAILY_CAP` | No |");
    const row = doc.slice(doc.indexOf("| `RECHECKS_DAILY_CAP` | No |"), doc.indexOf("\n", doc.indexOf("| `RECHECKS_DAILY_CAP` | No |")));
    expect(row).toContain(`it is **${DEFAULT_RECHECKS_DAILY_CAP}**`);
    expect(row).toContain(RECHECKS_USED_UP);
    expect(row).toContain("kept in the server's memory");
    expect(row).toContain("guard the button, not the pages route");
    expect(doc).not.toMatch(/RECHECKS_DAILY_CAP\s*=\s*\S/);
  });

  it("says what the free brief's own daily number is, and that the address question is answered (RR-12)", () => {
    expect(doc).toContain("| `BRIEFS_DAILY_CAP` | No |");
    const row = doc.slice(doc.indexOf("| `BRIEFS_DAILY_CAP` | No |"), doc.indexOf("\n", doc.indexOf("| `BRIEFS_DAILY_CAP` | No |")));
    expect(row).toContain(`it is **${DEFAULT_BRIEFS_DAILY_CAP}**`);
    expect(row).toContain(BRIEFS_USED_UP);
    expect(row).toContain("kept in the server's memory");
    expect(doc).not.toMatch(/BRIEFS_DAILY_CAP\s*=\s*\S/);
    // Item 10 of section 8 is confirmed, with the words of Vercel's page and the date, and says who read it.
    const item = doc.slice(doc.indexOf("10. **CONFIRMED"), doc.indexOf("## Sources, read 2026-12-07"));
    expect(item).toContain("\"to prevent IP spoofing\"");
    expect(item).toContain("https://vercel.com/docs/headers/request-headers");
    expect(item).toContain("read on 2026-12-07 by the reviewer");
    expect(item).toContain("`x-real-ip` is identical");
    // The counts in memory are a known limit, written plainly, and the access code is the guard.
    expect(doc).toContain("**they are not exact**");
    expect(doc).toContain("**The access code is the guard**");
    // The button that waits, when Groq's wait is known (RR-12, part C).
    expect(doc).toContain("Try again in {n} minutes");
  });
});
