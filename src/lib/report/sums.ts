import { containsQuote } from "../evidence/verify";
import type { PageRecord } from "../facts/types";
import type { Sum } from "./types";

// Sums of money read on a company's own page that name no plan (RR-77). The AI quoted them as a plan's price and code set the claim aside because the plan's name it gave is not in the
// words (`plan_not_in_quote`). The words themselves are on the page, so they are shown as words, with no plan and no claim about one. Pure.

/** The most quotes of one company that are shown. */
export const SUMS_MAX = 4;

const SUM = /[£$€₹]\s?\d/;
/** The usual price a page prints just before an introductory one: "Regular price: £33/month". */
const USUAL = "Regular price:\\s*[£$€₹]\\s?[\\d,.]+\\s?/\\s?(?:month|year)";
const escaped = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The quote with the usual price printed right before it, when the page has one there: an introductory price alone would mislead. */
function withUsual(page: string, quote: string): string {
  const found = page.match(new RegExp(`(${USUAL})\\s+${quote.trim().split(/\s+/).map(escaped).join("\\s+")}`, "i"));
  const wider = found ? `${found[1]!.replace(/\s+/g, " ")} ${quote}` : null;
  return wider && containsQuote(page, wider) ? wider : quote;
}

export function sumsRead(competitor: string, dropped: readonly { reason: string; quote?: string }[], pages: readonly Pick<PageRecord, "kind" | "url" | "text" | "capturedAt">[]): Sum[] {
  // The pricing page first: it is where a reader would look.
  const ordered = [...pages].sort((a, b) => Number(b.kind === "pricing") - Number(a.kind === "pricing"));
  const out: Sum[] = [];
  for (const { reason, quote } of dropped) {
    if (reason !== "plan_not_in_quote" || !quote || !SUM.test(quote)) continue;
    const page = ordered.find((p) => containsQuote(p.text, quote));
    if (!page) continue;
    const words = withUsual(page.text, quote);
    if (!out.some((s) => s.quote === words)) out.push({ competitor, quote: words, sourceUrl: page.url, capturedAt: page.capturedAt });
  }
  return out.slice(0, SUMS_MAX);
}
