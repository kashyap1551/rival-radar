import { describe, expect, it } from "vitest";
import { SETTING_NAMES } from "@/lib/config";
import { hitText, KEY_SHAPES, scanFiles, scanText, SERVER_SETTINGS } from "@/lib/build/scan";

// RR-11, part C2: no key in what a visitor can download. The scan is pure; scripts/scanBundle.ts reads the files of the real build after `npm run build` (the fifth gate of `npm run verify`, and
// a test in e2e/rr11.e2e.ts that reads the build the browser tests serve).

// Invented keys, built from pieces so that this file holds nothing that looks like a real key.
const groq = `gsk_${"a1B2".repeat(8)}`;
const tavily = `tvly-${"x9Y8".repeat(6)}`;
const openrouter = `sk-or-v1-${"c3D4".repeat(8)}`;
const anthropic = `sk-ant-api03-${"e5F6".repeat(8)}`;

describe("the scan of the served files", () => {
  it("looks for every setting name the server reads, secret or not", () => {
    expect([...SERVER_SETTINGS].sort()).toEqual([...SETTING_NAMES, "REPORTS_DAILY_CAP", "BRIEFS_DAILY_CAP", "RECHECKS_DAILY_CAP", "BATTLECARDS_DAILY_CAP", "THINKING_PROVIDER", "AI_PROVIDER"].sort());
    for (const name of SETTING_NAMES) expect(scanText("a.js", `var x = process.env.${name};`)).toEqual([{ file: "a.js", what: `the setting name ${name}`, count: 1 }]);
  });

  it("finds the shape of a Groq key and of a Tavily key, in a chunk, and counts them", () => {
    const hits = scanText("chunks/app.js", `fetch("x",{headers:{Authorization:"Bearer ${groq}"}});const t="${tavily}";const u="${groq}";`);
    expect(hits).toEqual([
      { file: "chunks/app.js", what: "the shape of a Groq key", count: 2 },
      { file: "chunks/app.js", what: "the shape of a Tavily key", count: 1 },
    ]);
  });

  it("finds the shape of an OpenRouter key (RR-15)", () => {
    expect(scanText("chunks/app.js", `const t="${openrouter}";`)).toEqual([{ file: "chunks/app.js", what: "the shape of an OpenRouter key", count: 1 }]);
  });

  it("finds the shape of an Anthropic key (RR-39)", () => {
    expect(scanText("chunks/app.js", `const t="${anthropic}";`)).toEqual([{ file: "chunks/app.js", what: "the shape of an Anthropic key", count: 1 }]);
  });

  it("does not take a word that only starts like a key for one, and finds nothing in ordinary code", () => {
    expect(scanText("a.js", "const gsk_short = 1; const tvly-short = 2; // the access code and the Groq key are kept on the server")).toEqual([]);
    expect(scanText("a.js", 'headers["x-rival-radar-access-code"] = code;')).toEqual([]);
    expect(KEY_SHAPES.length).toBe(4);
  });

  it("names the file and what was found and never the value", () => {
    const hits = scanFiles([
      { path: ".next/static/a.js", text: `x="${groq}"` },
      { path: ".next/static/b.js", text: "nothing here" },
      { path: ".next/server/app/index.html", text: "GROQ_API_KEY GROQ_API_KEY" },
    ]);
    const lines = hits.map(hitText);
    expect(lines).toEqual([".next/static/a.js: the shape of a Groq key", ".next/server/app/index.html: the setting name GROQ_API_KEY (2 times)"]);
    for (const line of lines) expect(line).not.toContain(groq.slice(4, 14));
  });
});
