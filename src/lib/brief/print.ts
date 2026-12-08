import { BRIEF_VIEW as WORDS } from "../../app/wording";
import type { Report } from "../report/types";
import { buildBrief } from "./brief";

// The printed report's pages (RR-14, part C2). Pure.
//
// The brief and the battlecards are A4 sheets with no page margin, each with its own footer in the page. The appendix flows over as many pages as it needs, so its footer, with
// the page number, is written by the browser into a page margin (a named page, "evidence"). Chromium draws its own header and footer into a margin that has room: the two margin
// boxes below take that room, and a page with no margin has none. Checked in Chromium 159 with browser headers switched on (docs/rounds/RR-14-report.md).

export const FOOTER_IDEA_CHARS = 60;

// The printed appendix is shortened (RR-14b, part E): a quote of at most 300 characters, and a list of at most 5 items with the rest counted.

export const PRINT_QUOTE_CHARS = 300;
export const PRINT_LIST_ITEMS = 5;

/** A quote as the paper shows it: whole when it has at most 300 characters, else cut so that it has 300 with the mark that says it was cut. */
export function printQuote(quote: string): string {
  const letters = [...quote];
  return letters.length <= PRINT_QUOTE_CHARS ? quote : `${letters.slice(0, PRINT_QUOTE_CHARS - 1).join("").trimEnd()}…`;
}

/**
 * Which items of a list are printed, one answer for each item: all of them when there are at most 5. Else those that the brief or a battlecard links to, so that no link of the PDF
 * leads nowhere, and then the first others until there are 5. The order on the page does not change.
 */
export function printKept<T>(items: readonly T[], linked: (item: T) => boolean = () => false): boolean[] {
  if (items.length <= PRINT_LIST_ITEMS) return items.map(() => true);
  const kept = items.map((item) => linked(item));
  let room = PRINT_LIST_ITEMS - kept.filter(Boolean).length;
  return kept.map((keep) => keep || room-- > 0);
}

/** The ids of the claims that the brief and the battlecards link to. */
export function linkedClaims(report: Report): Set<string> {
  const brief = buildBrief(report);
  const ids = [
    ...brief.cards.flatMap((card) => card.links.map((link) => link.claimId)),
    // The rows of the brief's table are the battlecards' own profiles.
    ...brief.rows.flatMap((row) => [row.audience?.id, row.promise?.id, row.entry?.claimId, row.freePlan, row.freeTrial, row.buy?.claimId, row.change?.id, ...row.features.map((f) => f.claimId)]),
  ];
  return new Set(ids.filter((id): id is string => Boolean(id)));
}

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
