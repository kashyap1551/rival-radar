import { describe, expect, it } from "vitest";
import { assignSides, buildKit, leaks, renderText, reportSections, tally, type KitAnswers } from "@/lib/blindkit/kit";
import { buildBlindSheet } from "@/lib/blindkit/sheet";
import { assembleReport } from "@/lib/report/assemble";
import { LESSONS, readRun } from "./helpers/reportRun";

// RR-56: the blind comparison kit. Invented texts and answers; the report is the helper's invented Acme and Bolt.

const QUESTION = "I am starting an app that does X. Who are my competitors, what do they charge, what do their customers say, and what should I learn?";
const REPORT_TEXT = "## 1. Market on one page\n\n- **Acme:** Leader. It rests on: [Acme sells invoices.](https://acme.example.com/)\n\n## 3. Pricing ladder\n\n- Pro $19 a month";
const CHAT_TEXT = "Here is a short answer.\n\n# Competitors\n\n- **Acme** charges about $20.\n- Bolt is cheaper.";

describe("which side the report is on", () => {
  it("is balanced across the sheets, for any seed", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const sides = assignSides(3, seed);
      expect(sides).toHaveLength(3);
      const a = sides.filter((s) => s === "A").length;
      expect([1, 2]).toContain(a);
    }
    expect(assignSides(4, 7).filter((s) => s === "A")).toHaveLength(2);
  });

  it("is the same for the same seed and differs between seeds", () => {
    expect(assignSides(3, 5)).toEqual(assignSides(3, 5));
    expect(new Set(Array.from({ length: 30 }, (_, i) => assignSides(3, i + 1).join(""))).size).toBeGreaterThan(2);
  });
});

describe("a text that would give the side away", () => {
  it("is named, whichever the words", () => {
    expect(leaks("Made by Rival Radar")).toEqual(["Rival Radar"]);
    expect(leaks("As an AI language model, I cannot")).not.toEqual([]);
    expect(leaks("Ask ChatGPT or Gemini")).toEqual(["ChatGPT", "Gemini"]);
    expect(leaks("Acme Copilot helps with notes")).toEqual([]);
  });

  it("stops the build, and says in which text it is", () => {
    expect(() => buildKit({ question: QUESTION, reportText: "Rival Radar says hello", chatText: CHAT_TEXT, seed: 1, sheets: 3 })).toThrow(/report text.*Rival Radar/s);
    expect(() => buildKit({ question: QUESTION, reportText: REPORT_TEXT, chatText: "I am ChatGPT", seed: 1, sheets: 3 })).toThrow(/chat answer.*ChatGPT/s);
    expect(() => buildKit({ question: "Ask Claude", reportText: REPORT_TEXT, chatText: CHAT_TEXT, seed: 1, sheets: 3 })).toThrow(/question.*Claude/s);
  });

  it("lets the report quote a review that names an assistant, but not the tool's own name", () => {
    expect(leaks("A review: I asked ChatGPT first", true)).toEqual([]);
    expect(leaks("Rival Radar", true)).toEqual(["Rival Radar"]);
    expect(() => buildKit({ question: QUESTION, reportText: `${REPORT_TEXT}\n\n- A reviewer said "I asked ChatGPT first".`, chatText: CHAT_TEXT, seed: 1, sheets: 3 })).not.toThrow();
  });

  it("stops, and writes nothing, when there is no chat answer", () => {
    expect(() => buildKit({ question: QUESTION, reportText: REPORT_TEXT, chatText: "  \n", seed: 1, sheets: 3 })).toThrow(/chat answer is empty/);
  });
});

describe("one renderer for both texts", () => {
  it("escapes, makes headings and bullets, and does not make a link", () => {
    const html = renderText("# Title\n\n- **bold** <b>x</b>\n- [a link](https://x.example.com/p)\n\nPlain & simple");
    expect(html).toContain("<h3>Title</h3>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).toContain("a link (https://x.example.com/p)");
    expect(html).toContain("Plain &amp; simple");
    expect(html).not.toMatch(/<a\b|href=|src=/);
  });

  it("gives a heading of any depth the same size in both texts", () => {
    expect(renderText("## Two")).toBe(renderText("# Two"));
    expect(renderText("### Three")).toContain("<h4>Three</h4>");
  });
});

describe("the report side", () => {
  it("keeps the sections asked for, and no title, contents, tool wording or token table", () => {
    const md = "# Rival Radar: idea\n\nFull report\n\n## Contents\n\n1. x\n\n## 1. Market on one page\n\nOne\n\n## 2. Positioning\n\nTwo\n\n## 3. Pricing ladder\n\nThree\n\n## 8. Sources and limits\n\n### Tokens used by each model\n\n- x";
    const kept = reportSections(md, [1, 3]);
    expect(kept).toContain("## 1. Market on one page");
    expect(kept).toContain("## 3. Pricing ladder");
    expect(kept).not.toMatch(/Positioning|Contents|Rival Radar|Tokens/);
  });

  it("is made from a report object and leaves it as it was", () => {
    const report = assembleReport({ ...readRun(), evidence: { ...readRun().evidence!, lessons: LESSONS } });
    const before = JSON.stringify(report);
    expect(reportSections("## 1. A\n\nx", [1])).toContain("## 1. A");
    expect(JSON.stringify(report)).toBe(before);
  });
});

describe("the sheets", () => {
  const kit = buildKit({ question: QUESTION, reportText: REPORT_TEXT, chatText: CHAT_TEXT, seed: 3, sheets: 3 });

  it("are three, each with both texts as A and B, in the order the key says", () => {
    expect(kit.sheets).toHaveLength(3);
    expect(kit.key.sheets).toHaveLength(3);
    kit.sheets.forEach((html, i) => {
      const side = kit.key.sheets[i].report;
      const a = html.indexOf('id="text-a"');
      const b = html.indexOf('id="text-b"');
      expect(a).toBeGreaterThan(0);
      expect(b).toBeGreaterThan(a);
      const aBlock = html.slice(a, b);
      expect(aBlock.includes("Acme sells invoices") || aBlock.includes("Pro $19")).toBe(side === "A");
      expect(aBlock.includes("Bolt is cheaper")).toBe(side === "B");
    });
  });

  it("hold no tool or product word, no link and no outside address", () => {
    for (const html of kit.sheets) {
      expect(leaks(html)).toEqual([]);
      expect(html).not.toMatch(/<a\b|<link\b|<img\b|<iframe\b|<script[^>]*\bsrc=|@import|(?<![A-Za-z])url\(|\bhref=/i);
      expect(html.replace(/https?:\/\/(acme|x)\.example\.com\/?/g, "")).not.toMatch(/https?:\/\//);
    }
  });

  it("ask the three questions, and the fourth after them, each answerable with the keyboard", () => {
    const html = kit.sheets[0];
    for (const q of ["trust", "found", "time", "guess"]) expect(html).toContain(`name="${q}"`);
    expect(html.indexOf('name="trust"')).toBeLessThan(html.indexOf('name="found"'));
    expect(html.indexOf('name="time"')).toBeLessThan(html.indexOf('name="guess"'));
    expect((html.match(/<fieldset/g) ?? []).length).toBe(4);
    expect((html.match(/<input type="radio"/g) ?? []).length).toBe(12);
    expect(html).toMatch(/min-height:44px/);
    expect(html).toContain('for="who"');
  });

  it("save an answer file that names the sheet and not the side", () => {
    const html = buildBlindSheet({ question: QUESTION, a: "x", b: "y", sheet: 2, total: 3 });
    expect(html).toContain('"sheet":2');
    expect(html).not.toMatch(/report side|"report"/);
  });

  it("put the same question above both texts", () => {
    for (const html of kit.sheets) expect(html).toContain(QUESTION);
  });
});

describe("the tally", () => {
  const key = { seed: 3, sheets: [{ sheet: 1, report: "A" as const }, { sheet: 2, report: "B" as const }, { sheet: 3, report: "A" as const }] };
  const answer = (sheet: number, trust: string, found: string, time: string, guess: string | null): KitAnswers => ({ version: 1, sheet, who: `F${sheet}`, trust, found, time, guess, why: {} }) as KitAnswers;

  it("counts, for each question, the report, the chat answer and about the same, and right guesses", () => {
    const result = tally(key, [answer(1, "A", "A", "same", "A"), answer(2, "A", "B", "B", "A"), answer(3, "B", "A", "A", "B")]);
    // Sheet 1: A is the report. Sheet 2: B is the report. Sheet 3: A is the report.
    expect(result.trust).toEqual({ report: 1, chat: 2, same: 0 });
    expect(result.found).toEqual({ report: 3, chat: 0, same: 0 });
    expect(result.time).toEqual({ report: 2, chat: 0, same: 1 });
    expect(result.guessedRight).toBe(1);
    expect(result.guessed).toBe(3);
  });

  it("does not count a guess that was not given", () => {
    const result = tally(key, [answer(1, "A", "A", "A", null), answer(2, "B", "B", "B", null), answer(3, "A", "A", "A", "A")]);
    expect(result.guessed).toBe(1);
    expect(result.guessedRight).toBe(1);
  });

  it("refuses fewer than three sheets, a sheet it does not know, and a sheet answered twice", () => {
    expect(() => tally(key, [answer(1, "A", "A", "A", null), answer(2, "A", "A", "A", null)])).toThrow(/three/);
    expect(() => tally(key, [answer(1, "A", "A", "A", null), answer(2, "A", "A", "A", null), answer(9, "A", "A", "A", null)])).toThrow(/sheet 9/);
    expect(() => tally(key, [answer(1, "A", "A", "A", null), answer(1, "B", "A", "A", null), answer(3, "A", "A", "A", null)])).toThrow(/twice/);
  });
});
