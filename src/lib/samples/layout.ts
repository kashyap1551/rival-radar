// Where a plan's name stands in a saved page, relative to the price a claim cites (RR-09, part C). Counts and layout only: nothing here returns a word of the page. Pure; no network, no AI.

export const AMOUNT = /(?:₹|rs\.?|inr|\$|£|€)\s?\d|\d[\d,]*\s?(?:\/|per)\s?(?:year|month|\d+ days)/i;
const norm = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type PlanLayout = {
  /** The lines of the page, and how many hold an amount of money. */
  lines: number;
  amountLines: number;
  /** The lines of the quote (1-based, first and last) in the page. */
  quoteAt: [number, number];
  /** On how many lines of the page the plan's name stands, in any case. */
  nameLines: number;
  /** The plan's name stands in the quote itself. */
  inQuote: boolean;
  /** Lines from the quote's first line up to the nearest line that holds the name (1 = the line directly above); null when none is above. */
  nearestAbove: number | null;
  /** Lines from the quote's last line down to the nearest line that holds the name; null when none is below. */
  nearestBelow: number | null;
  /** Lines with an amount of money between the nearest name above and the quote: another plan's price in the way. Null when no name stands above. */
  amountsBetween: number | null;
  /** The line directly above the quote: its length and whether it holds an amount. */
  lineAbove: { chars: number; amount: boolean } | null;
};

/** The first window of up to 5 lines that holds the quote and starts where the quote starts; null when the page does not hold it. */
export function findQuote(lines: readonly string[], quote: string): [number, number] | null {
  const want = norm(quote);
  if (!want) return null;
  const clean = lines.map(norm);
  for (let size = 1; size <= 5; size++) {
    for (let i = 0; i + size <= clean.length; i++) {
      if (clean[i] === "" || !want.startsWith(clean[i].slice(0, Math.min(clean[i].length, 12)))) continue;
      if (clean.slice(i, i + size).join(" ").replace(/\s+/g, " ").includes(want)) return [i, i + size - 1];
    }
  }
  return null;
}

/** The layout around a quote, for a plan's name; null when the page does not hold the quote. */
export function planLayout(pageText: string, quote: string, plan: string): PlanLayout | null {
  const lines = pageText.split("\n");
  const at = findQuote(lines, quote);
  if (!at || !plan.trim()) return null;
  const name = new RegExp(escape(plan.trim()), "i");
  const [first, last] = at;
  const nonBlank = lines.map((line, i) => (line.trim() ? i : -1)).filter((i) => i >= 0);
  const pos = nonBlank.indexOf(first);
  let nearestAbove: number | null = null;
  for (let k = pos - 1; k >= 0; k--) {
    if (name.test(lines[nonBlank[k]])) {
      nearestAbove = pos - k;
      break;
    }
  }
  let nearestBelow: number | null = null;
  const lastPos = nonBlank.indexOf(last) >= 0 ? nonBlank.indexOf(last) : pos;
  for (let k = lastPos + 1; k < nonBlank.length; k++) {
    if (name.test(lines[nonBlank[k]])) {
      nearestBelow = k - lastPos;
      break;
    }
  }
  let amountsBetween: number | null = null;
  if (nearestAbove !== null) {
    amountsBetween = 0;
    for (let k = pos - nearestAbove + 1; k < pos; k++) if (AMOUNT.test(lines[nonBlank[k]])) amountsBetween++;
  }
  const above = pos > 0 ? lines[nonBlank[pos - 1]] : null;
  return {
    lines: lines.length,
    amountLines: lines.filter((line) => AMOUNT.test(line)).length,
    quoteAt: [first + 1, last + 1],
    nameLines: lines.filter((line) => name.test(line)).length,
    inQuote: lines.slice(first, last + 1).some((line) => name.test(line)),
    nearestAbove,
    nearestBelow,
    amountsBetween,
    lineAbove: above === null ? null : { chars: above.trim().length, amount: AMOUNT.test(above) },
  };
}

/** The layout in one sentence of counts, for a results file. */
export function describeLayout(layout: PlanLayout | null): string {
  if (!layout) return "the quote is not found on the saved pages";
  if (layout.inQuote) return "the plan's name stands in the quote";
  if (layout.nameLines === 0) return "the plan's name is not on the page";
  const where = [
    layout.nearestAbove === null ? null : `nearest above: ${layout.nearestAbove} lines up${layout.amountsBetween ? `, with ${layout.amountsBetween} other ${layout.amountsBetween === 1 ? "amount" : "amounts"} between it and the quote` : ""}`,
    layout.nearestBelow === null ? null : `nearest below: ${layout.nearestBelow} lines down`,
  ].filter(Boolean);
  return `the name stands on ${layout.nameLines} ${layout.nameLines === 1 ? "line" : "lines"} of the page's ${layout.lines} (${where.join("; ")})`;
}
