import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as wording from "../src/app/wording";
import { visitorStrings } from "./helpers/visitorWords";

// RR-66 (UX-1): the sentence that says where the access code is, and the note under the home page's buttons. The owner's CV is named nowhere: a visitor is told to ask for the code by mail.

const strings = (value: unknown): string[] => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : []);
const CV = /\bCV\b|curriculum vitae|r[eé]sum[eé]/i;

describe("where the access code is", () => {
  it("is one sentence, as the owner wrote it, with the address after it", () => {
    expect(wording.ACCESS_CODE_WHERE).toBe("Needs an access code. Ask for one at contact@chinmaykashyap.com.");
  });

  it("is the same in the note under the home page's buttons, which also says what needs no code", () => {
    expect(wording.HOME.heroNote).toBe("A free brief (three competitors) and the sample reports need no code. A full report needs an access code. Ask for one at contact@chinmaykashyap.com.");
    expect(wording.HOME.heroNote).toContain(wording.ACCESS_CODE_WHERE.replace("Needs an", "needs an"));
  });

  it("names the header's way to the code box 'Enter access code'", () => {
    expect(wording.HOME.enterCode).toBe("Enter access code");
  });

  it("never names a CV in any wording that speaks of the access code", () => {
    const speaking = strings(wording).filter((text) => /access code/i.test(text));
    expect(speaking.length).toBeGreaterThan(5);
    expect(speaking.filter((text) => CV.test(text))).toEqual([]);
  });

  it("never names a CV in any text of the site that a visitor reads and that speaks of the code", () => {
    const bad = visitorStrings().filter(({ text }) => /access code/i.test(text) && CV.test(text));
    expect(bad).toEqual([]);
  });

  it("never names a CV beside the code in the README", () => {
    const lines = readFileSync("README.md", "utf8").split("\n");
    expect(lines.filter((line) => /access code/i.test(line) && CV.test(line))).toEqual([]);
    expect(lines.filter((line) => /\bCV\b/.test(line))).toEqual([]);
  });

  it("is a link to write to wherever the sentence stands (the address after 'at')", () => {
    expect(wording.ACCESS_CODE_WHERE).toMatch(/\S+@\S+\.$/);
    expect(wording.HOME.heroNote).toMatch(/\S+@\S+\.$/);
  });
});
