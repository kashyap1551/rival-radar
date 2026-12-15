import type { Report } from "../report/types";
import { agree, count, noun } from "../text/count";

// A saved report whose counted sentences read right in the singular (RR-50, src/lib/text/count.ts). The samples were made when three of those sentences were written for the plural only: "1 Hacker News
// comments ... were tagged", "1 of 4 competitors show a free plan", "1 of the 1 App Store reviews ... gave". Each is written again from its own numbers. Nothing is read or asked again. Pure.

const SOURCE = "(App Store review|Hacker News comment)s?";

export function countedWordsRight(text: string): string {
  return text
    .replace(new RegExp(`^(.*?): (\\d+) ${SOURCE} about the product (?:was|were) tagged`), (_all, name: string, n: string, what: string) => `${name}: ${count(Number(n), what)} about the product ${agree(Number(n), "was", "were")} tagged`)
    .replace(/^(\d+) of (\d+) competitors? shows? a free (plan|trial)/, (_all, n: string, m: string, what: string) => `${n} of ${m} ${noun(Number(m), "competitor")} ${agree(Number(n), "shows", "show")} a free ${what}`)
    .replace(new RegExp(`^(.*?): (\\d+) of the (\\d+) ${SOURCE} about `), (_all, name: string, low: string, n: string, what: string) => `${name}: ${low} of the ${count(Number(n), what)} about `);
}

export type CountWordsRight = { report: Report; changed: { id: string; before: string; after: string }[] };

export function withCountWordsRight(report: Report): CountWordsRight {
  const changed: CountWordsRight["changed"] = [];
  const counted = report.counted.map((n) => {
    const text = countedWordsRight(n.text);
    if (text === n.text) return n;
    changed.push({ id: n.id, before: n.text, after: text });
    return { ...n, text };
  });
  return changed.length === 0 ? { report, changed } : { report: { ...report, counted }, changed };
}
