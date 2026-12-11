import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildSheet, draftRows, parseQuestions, place, type Question } from "../scripts/approveSheet";

// RR-34: npm run approve-sheet writes private/approve.html, the owner's one-page sheet for the new words. The functions that run in the browser are loaded from the file as it is.
const client = new Function(`${readFileSync("scripts/approveSheetClient.js", "utf8")}\nreturn { hash, ranges, copyText, restore };`)() as {
  hash: (text: string) => string;
  ranges: (numbers: number[]) => string;
  copyText: (state: Record<string, { s: string; t?: string }>, answers?: Record<string, string>) => { text: string; missing: number[] };
  restore: (saved: unknown, rows: { n: number; h: string }[]) => { state: Record<string, { s: string; t?: string }>; dropped: number };
};

// The real list changes from round to round, so the sheet's rows are tested on a list of their own: eight invented rows under two headings, and the strings of an invented file that they stand beside.
const TEXTS = ["First sentence", "Close", "Back to the report", "Open the source", "Second heading's one", "Another one", "A last one", "Never shown on a page"];
const list = `# Words to approve

## A first part

| No. | Words | Where it shows | Added |
|---|---|---|---|
${TEXTS.slice(0, 4).map((t, i) => `| ${1001 + i} | ${t} | Somewhere ${i} | RR-34 |`).join("\n")}

## A second part

| No. | Words | Where it shows | Added |
|---|---|---|---|
${TEXTS.slice(4).map((t, i) => `| ${1005 + i} | ${t} | Elsewhere ${i} | RR-35 |`).join("\n")}
`;
const strings = [{ file: "a.ts", text: "Lead-in text that is already approved" }, ...TEXTS.map((text) => ({ file: "a.ts", text })), { file: "a.ts", text: "Closing text that is already approved" }];
const known = { "a.ts": Object.fromEntries([["Lead-in text that is already approved", "approved"], ...TEXTS.map((t, i) => [t, 1001 + i]), ["Closing text that is already approved", "approved"]]) } as Record<string, Record<string, number | string>>;
const drafts = draftRows(list);
const build = (text = list, questions: Question[] = []) => buildSheet(text, questions, place(text, known, strings));
const idsIn = (html: string) => [...html.matchAll(/data-row="(\d+)"/g)].map((m) => Number(m[1]));

describe("the sheet's rows", () => {
  it("shows every DRAFT row of the word list once, and nothing else", () => {
    const { html, rows } = build();
    expect(drafts).toHaveLength(8);
    expect(idsIn(html)).toEqual(drafts.map((row) => row.n));
    expect(rows.map((row) => row.n)).toEqual(drafts.map((row) => row.n));
    expect(new Set(idsIn(html)).size).toBe(idsIn(html).length);
  });

  it("shows no approved row: a row taken out of the list is not on the sheet", () => {
    const taken = drafts[2].n;
    const without = list.split("\n").filter((line) => !line.startsWith(`| ${taken} |`)).join("\n");
    const { html } = build(without);
    expect(idsIn(html)).not.toContain(taken);
    expect(idsIn(html)).toHaveLength(drafts.length - 1);
  });

  it("shows what is waiting in the real word list, each row on a string of the code", () => {
    const real = readFileSync("docs/WORDS-TO-APPROVE.md", "utf8");
    expect(idsIn(buildSheet(real, []).html)).toEqual(draftRows(real).map((row) => row.n));
  });

  it("is empty when the word list has no DRAFT row, and says so", () => {
    const empty = readFileSync("docs/WORDS-TO-APPROVE.md", "utf8").split("\n").filter((line) => !/^\| \d+ \|/.test(line)).join("\n");
    expect(draftRows(empty)).toEqual([]);
    const sheet = buildSheet(empty, [], []);
    expect(sheet.rows).toEqual([]);
    expect(idsIn(sheet.html)).toEqual([]);
    expect(sheet.html).toContain("No sentence is waiting for approval.");
    expect(sheet.html).toContain("0 approved, 0 to change, 0 left");
  });

  it("puts each sentence with the one before and the one after it, in the parts the list has", () => {
    const rows = place(list, known, strings);
    expect(rows.every((row) => row.where !== "" && row.round !== "" && row.group !== "")).toBe(true);
    // The first has an approved sentence before it, the last one after it; none is its own neighbour.
    expect(rows[0].before).toBe("Lead-in text that is already approved");
    expect(rows[0].after).toBe("Close");
    expect(rows[7].after).toBe("Closing text that is already approved");
    expect(rows[3].before).toBe("Back to the report");
    expect(rows.filter((row) => row.before === row.text || row.after === row.text)).toEqual([]);
    expect(rows.map((row) => row.group)).toEqual([...Array(4).fill("A first part"), ...Array(4).fill("A second part")]);
  });

  it("stops, and says which row, when a DRAFT row is on no string in the code", () => {
    const extra = `${list}\n| 9999 | A sentence that is nowhere | Nowhere | RR-34 |`;
    expect(() => place(extra, known, strings)).toThrow(/row 9999/);
  });
});

describe("the sheet's page", () => {
  const { html } = build(list, [{ n: 1, ask: "Did you talk to a founder? yes (how many) / no.", changes: "Changes: the last sentence." }]);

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
    expect(build().html).not.toContain("Questions (");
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

describe("a document whose questions are answered", () => {
  it("gives no question when it has no top block, even if its own text has numbered, bold lines", () => {
    expect(parseQuestions("# A title\n\n1. **Feedback.** Have three founders rate it.\n2. **Monitoring.** Time it.\n")).toEqual([]);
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
