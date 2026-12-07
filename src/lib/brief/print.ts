import { BRIEF_VIEW as WORDS } from "../../app/wording";

// The printed report's pages (RR-14, part C2). Pure.
//
// The brief and the battlecards are A4 sheets with no page margin, each with its own footer in the page. The appendix flows over as many pages as it needs, so its footer, with
// the page number, is written by the browser into a page margin (a named page, "evidence"). Chromium draws its own header and footer into a margin that has room: the two margin
// boxes below take that room, and a page with no margin has none. Checked in Chromium 159 with browser headers switched on (docs/rounds/RR-14-report.md).

export const FOOTER_IDEA_CHARS = 60;

/** The idea, cut to 60 characters for the footer. */
export function footerIdea(idea: string): string {
  const clean = idea.replace(/\s+/g, " ").trim();
  const letters = [...clean];
  return letters.length <= FOOTER_IDEA_CHARS ? clean : `${letters.slice(0, FOOTER_IDEA_CHARS - 1).join("").trimEnd()}…`;
}

/** The words of the footer before the page number: "Rival Radar · {idea} · page". */
export const footerText = (idea: string) => WORDS.pageFooter(footerIdea(idea));

/** A CSS string in which every character but letters, digits and spaces is written as its number, so that no text of a report can end the string, the rule or the style. */
export function cssString(text: string): string {
  return `"${[...text].map((c) => (/^[A-Za-z0-9 ]$/.test(c) ? c : `\\${c.codePointAt(0)!.toString(16)} `)).join("")}"`;
}

export function printPageCss(idea: string): string {
  return [
    "@page { size: A4; margin: 0; }",
    "@page evidence { size: A4; margin: 14mm 12mm 16mm;",
    '  @top-center { content: ""; }',
    `  @bottom-center { content: ${cssString(`${footerText(idea)} `)} counter(page); font: 8pt Inter, system-ui, sans-serif; color: #5f6673; }`,
    "}",
  ].join("\n");
}
