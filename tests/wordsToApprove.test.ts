import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { holds, plain, siteFiles, visitorStrings } from "./helpers/visitorWords";

// RR-22, part B: docs/WORDS-TO-APPROVE.md lists every DRAFT sentence on the site. tests/fixtures/words-in-code.json says, for every piece of text in the code that a visitor could read, which row
// of that document it is, or that it is approved, or why no visitor reads it. A new or changed sentence has no entry there, so this fails until the sentence is listed.
//
// A new DRAFT sentence: add a row to the document, and the code's string with the row's number to the record. Approved by the owner: take the row out, and write "approved" for its strings.

type Row = { words: string; where: string; round: string };

const rows = new Map<number, Row>(
  readFileSync("docs/WORDS-TO-APPROVE.md", "utf8")
    .split("\n")
    .filter((line) => /^\| \d+ \|/.test(line))
    .map((line) => {
      const [no, words, where, round] = line.slice(1, -1).split(/(?<!\\)\|/).map((cell) => cell.trim().replaceAll("\\|", "|"));
      return [Number(no), { words, where, round }];
    }),
);
const record = JSON.parse(readFileSync("tests/fixtures/words-in-code.json", "utf8")) as Record<string, Record<string, number | string>>;
const inCode = visitorStrings();

describe("docs/WORDS-TO-APPROVE.md", () => {
  it("has every piece of text in the code that a visitor could read, unless the record says it is approved or never read", () => {
    const missing = inCode.filter(({ file, text }) => record[file]?.[text] === undefined).map(({ file, text }) => `${file}: ${JSON.stringify(text)}`);
    expect(missing, "Add each to docs/WORDS-TO-APPROVE.md (and to tests/fixtures/words-in-code.json with its row's number)").toEqual([]);
  });

  it("holds the words of every string that the record gives a row, exactly", () => {
    const wrong = Object.entries(record).flatMap(([file, strings]) =>
      Object.entries(strings)
        .filter(([text, row]) => typeof row === "number" && !(rows.has(row) && holds(rows.get(row)!.words, text)))
        .map(([text, row]) => `${file}: ${JSON.stringify(text)} is not in row ${row}`),
    );
    expect(wrong).toEqual([]);
  });

  it("keeps nothing that is gone: no record without its string, and no row without a string in the code", () => {
    const now = new Set(inCode.map(({ file, text }) => `${file}\n${text}`));
    const gone = Object.entries(record).flatMap(([file, strings]) => Object.keys(strings).filter((text) => !now.has(`${file}\n${text}`)).map((text) => `${file}: ${JSON.stringify(text)}`));
    expect(gone).toEqual([]);
    const used = new Set(Object.values(record).flatMap((strings) => Object.values(strings)));
    expect([...rows.keys()].filter((no) => !used.has(no))).toEqual([]);
  });

  it("says for each row where it shows and which round added it, and numbers the rows in order", () => {
    expect([...rows.keys()]).toEqual([...rows.keys()].map((_, i) => i + 1));
    for (const [no, row] of rows) {
      expect(row.words, `row ${no}`).not.toBe("");
      expect(row.where, `row ${no}`).not.toBe("");
      expect(row.round, `row ${no}`).toMatch(/^RR-\d\d[a-z]?$/);
      expect(row.words, `row ${no}`).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it("has the words the round names: RR-16's leftovers, RR-18's words 1 and 14 to 16, RR-19's and RR-20's", () => {
    const listed = (words: string, round: string) => [...rows.values()].some((row) => row.round === round && plain(row.words).includes(plain(words)));
    for (const [words, round] of [["Prices that changed", "RR-16"], ["Menu", "RR-16"], ["Theme", "RR-18"], ["{topics}: {n} each", "RR-18"], ["Of {n} tagged reviews", "RR-18"], ["No App Store reviews were counted", "RR-18"], ["Competitor intelligence", "RR-19"], ["See who you are up against", "RR-19"], ["Re-check now", "RR-20"], ["Today's re-checks are used up.", "RR-20"]]) expect(listed(words, round), words).toBe(true);
  });

  it("reads the files it should: the pages and what they import, and not the scripts' own", () => {
    const files = siteFiles();
    for (const file of ["src/app/wording.ts", "src/lib/recheck/words.ts", "src/lib/report/evidence.ts", "src/lib/ai/groq.ts"]) expect(files).toContain(file);
    expect(files.some((file) => file.startsWith("src/lib/eval/"))).toBe(false);
  });
});
