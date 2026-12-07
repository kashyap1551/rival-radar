import { estimateTokens } from "../ai/groq";
import { chooseLines, cutAtWord } from "../day0/text";
import type { FactPage } from "./rules";
import { PAGE_NAME, type PageKind } from "./types";

// Numbering the lines of the saved pages, so that the AI points at lines instead of copying words (RR-02, part C2). Pure.

export type NumberedPage = { page: FactPage; lines: string[]; /** The number of its first line, counted across all the pages given. */ first: number };

/** The lines of every page, numbered from 1 and carried on from one page to the next. A line is a line of the page's saved text. */
export function numberPages(pages: readonly FactPage[]): NumberedPage[] {
  let next = 1;
  return pages.map((page) => {
    const lines = page.text.split("\n");
    const numbered = { page, lines, first: next };
    next += lines.length;
    return numbered;
  });
}

/** How much of each page is shown to the AI, in tokens. The allowance is small (8,000 tokens a minute), so pages are chosen from. */
export const SHOWN_TOKENS: Record<PageKind, number> = { home: 800, product: 700, pricing: 1_400 };

/** What the AI is shown: for each page, the lines most likely to matter, each with its number; "[...]" marks a gap. */
export function showPages(numbered: readonly NumberedPage[], budget: Record<PageKind, number> = SHOWN_TOKENS): string {
  return numbered
    .map(({ page, lines, first }) => {
      const at = lines.flatMap((line, i) => (line.trim() ? [i] : []));
      const texts = at.map((i) => lines[i].trim());
      const out: string[] = [];
      let previous = -2;
      for (const j of chooseLines(texts, budget[page.kind], 8)) {
        if (at[j] !== previous + 1) out.push("[...]");
        out.push(`[${first + at[j]}] ${cutAtWord(texts[j], 300)}`);
        previous = at[j];
      }
      return `=== ${PAGE_NAME[page.kind].toUpperCase()} (lines ${first} to ${first + lines.length - 1}) ===\n${out.join("\n")}`;
    })
    .join("\n\n");
}

/** About how many tokens `showPages` makes: for a reservation or a test. */
export const shownTokens = (numbered: readonly NumberedPage[]) => estimateTokens(showPages(numbered));

/** The page a line belongs to, or null for a number that is on none. */
/**
 * The first and last line the AI cited for a claim, as it numbered them, the smaller first (a claim that cites one line has it twice). It is kept on the record of a refused claim
 * (RR-12, part D), so that a check of why claims were refused can tell a line past the pages from two lines on two pages.
 */
export const citedRange = (first: number, last: number | undefined): [number, number] => {
  const to = last ?? first;
  return first <= to ? [first, to] : [to, first];
};

export function pageOfLine(numbered: readonly NumberedPage[], n: number): NumberedPage | null {
  return numbered.find((p) => n >= p.first && n < p.first + p.lines.length) ?? null;
}
