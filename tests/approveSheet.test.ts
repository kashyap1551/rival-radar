import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildSheet, draftRows, parseQuestions, place } from "../scripts/approveSheet";

// RR-34: npm run approve-sheet writes private/approve.html, the owner's one-page sheet for the new words. The functions that run in the browser are loaded from the file as it is.
const client = new Function(`${readFileSync("scripts/approveSheetClient.js", "utf8")}\nreturn { hash, ranges, copyText, restore };`)() as {
  hash: (text: string) => string;
  ranges: (numbers: number[]) => string;
  copyText: (state: Record<string, { s: string; t?: string }>, answers?: Record<string, string>) => { text: string; missing: number[] };
  restore: (saved: unknown, rows: { n: number; h: string }[]) => { state: Record<string, { s: string; t?: string }>; dropped: number };
};

const list = readFileSync("docs/WORDS-TO-APPROVE.md", "utf8");
const drafts = draftRows(list);
const idsIn = (html: string) => [...html.matchAll(/data-row="(\d+)"/g)].map((m) => Number(m[1]));

describe("the sheet's rows", () => {
  it("shows every DRAFT row of the word list once, and nothing else", () => {
    const { html, rows } = buildSheet(list, []);
    expect(drafts.length).toBeGreaterThan(0);
    expect(idsIn(html)).toEqual(drafts.map((row) => row.n));
    expect(rows.map((row) => row.n)).toEqual(drafts.map((row) => row.n));
    expect(new Set(idsIn(html)).size).toBe(idsIn(html).length);
  });

  it("shows no approved row: a row taken out of the list is not on the sheet, and no number up to 282 is", () => {
    const taken = drafts[2].n;
    const without = list.split("\n").filter((line) => !line.startsWith(`| ${taken} |`)).join("\n");
    const { html } = buildSheet(without, []);
    expect(idsIn(html)).not.toContain(taken);
    expect(idsIn(html)).toHaveLength(drafts.length - 1);
    expect(idsIn(buildSheet(list, []).html).filter((n) => n <= 282)).toEqual([]);
  });

  it("puts each sentence with the one before and the one after it, in the parts the list has", () => {
    const rows = place(list);
    expect(rows.every((row) => row.where !== "" && row.round !== "" && row.group !== "")).toBe(true);
    expect(rows.some((row) => row.before !== "")).toBe(true);
    expect(rows.some((row) => row.after !== "")).toBe(true);
    // A row's own sentence is never given as its own neighbour.
    expect(rows.filter((row) => row.before === row.text || row.after === row.text)).toEqual([]);
    expect(new Set(rows.map((row) => row.group)).size).toBeGreaterThan(1);
  });

  it("stops, and says which row, when a DRAFT row is on no string in the code", () => {
    const extra = `${list}\n| 9999 | A sentence that is nowhere | Nowhere | RR-34 |`;
    expect(() => buildSheet(extra, [])).toThrow(/row 9999/);
  });
});

describe("the sheet's page", () => {
  const { html } = buildSheet(list, [{ n: 1, ask: "Did you talk to a founder? yes (how many) / no.", changes: "Changes: the last sentence." }]);

  it("is one file that asks for nothing outside itself", () => {
    expect(html).not.toMatch(/<link|<img|<iframe|@import|url\(|\ssrc=|\shref=|https?:\/\//);
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(html).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("has the buttons and the bar the owner needs, in light and dark", () => {
    for (const words of ["Approve", "Change", "Approve all", "on this page", "Copy for the reviewer", "Start over", "approved,", "to change,", "left"]) expect(html).toContain(words);
    expect(html).toContain("prefers-color-scheme:dark");
    expect(html).toContain("position:fixed");
    expect(html).toMatch(/<textarea rows="3"><\/textarea>/);
  });

  it("ends with the questions, each with a box for the answer", () => {
    expect(html.lastIndexOf("Questions (1)")).toBeGreaterThan(html.lastIndexOf('data-row="'));
    expect(html).toContain('data-question="1"');
    expect(html).toContain("Your answer to Q1");
    expect(buildSheet(list, []).html).not.toContain("Questions (");
  });
});

describe("the questions at the top of a document", () => {
  it("reads each numbered, bold question and what it changes, and stops at the first rule", () => {
    const text = "DRAFT for the owner.\n\n1. **Did you talk to a founder? yes / no.** Changes: the last sentence of `The problem`.\n2. **May the page name the tools? name / no.** Changes: one sentence.\n\n---\n\n3. **Not a question of the top.** Changes: none.\n";
    expect(parseQuestions(text)).toEqual([
      { n: 1, ask: "Did you talk to a founder? yes / no.", changes: "Changes: the last sentence of The problem." },
      { n: 2, ask: "May the page name the tools? name / no.", changes: "Changes: one sentence." },
    ]);
  });
});

describe("the line for the reviewer", () => {
  const a = (...n: number[]) => Object.fromEntries(n.map((x) => [x, { s: "a" }]));

  it("gives numbers that follow each other as a range, and the changed words in quotes", () => {
    const state = { ...a(...Array.from({ length: 40 }, (_, i) => i + 1), 42), 41: { s: "c", t: "new words" } };
    expect(client.copyText(state).text).toBe('RIVAL RADAR approved: 1-40, 42. Change: 41 "new words".');
  });

  it("gives each answer as Q1: ..., and leaves out a question with no answer", () => {
    expect(client.copyText(a(1, 2), { 1: "yes, 3", 2: "  ", 3: "samples" }).text).toBe("RIVAL RADAR approved: 1-2. Q1: yes, 3 Q3: samples");
    expect(client.copyText({}, { 2: "home" }).text).toBe("RIVAL RADAR Q2: home");
    expect(client.copyText({}, {}).text).toBe("");
  });

  it("gives no line while a change has no words, and names it", () => {
    expect(client.copyText({ 5: { s: "c", t: " " }, 6: { s: "a" } })).toEqual({ text: "", missing: [5] });
  });

  it("keeps the owner's quotes and breaks safe in the line", () => {
    expect(client.copyText({ 7: { s: "c", t: 'a "b"\n c' } }).text).toBe('RIVAL RADAR Change: 7 "a \\"b\\" c".');
  });

  it("lists numbers out of order, and singly", () => {
    expect(client.ranges([1, 3, 4, 5, 9])).toBe("1, 3-5, 9");
    expect(client.copyText(a(5, 3, 4, 9)).text).toBe("RIVAL RADAR approved: 3-5, 9.");
  });

  it("keeps a saved tick only for a sentence that has not changed", () => {
    const rows = [{ n: 1, h: client.hash("Same") }, { n: 2, h: client.hash("New") }];
    const saved = { 1: { s: "a", h: client.hash("Same") }, 2: { s: "a", h: client.hash("Old") }, 3: { s: "a", h: "x" } };
    expect(client.restore(saved, rows)).toEqual({ state: { 1: { s: "a" } }, dropped: 2 });
    expect(client.restore("nonsense", rows)).toEqual({ state: {}, dropped: 0 });
  });
});
