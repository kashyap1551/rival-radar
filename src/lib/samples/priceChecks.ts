import { amountsOf, amountsOfClaim } from "../brief/money";
import { OWN_CURRENCY } from "../map/map";
import type { Claim, Report } from "../report/types";

// Two more ways a price can be wrong, checked over a saved report by code (RR-46): it is in another currency than the report's country, or it is shown for another period than its own
// words give. Pure.

/** The claims that stand as a competitor's prices: its plans, and the free plan when its words give an amount. */
function priceClaims(report: Report): Claim[] {
  const ids = new Set(report.pricing.flatMap((row) => [...row.plans.map((p) => p.claimId), ...(row.freeTierClaimId ? [row.freeTierClaimId] : [])]));
  return report.claims.filter((c) => ids.has(c.id));
}

export type CurrencyProblem = { id: string; competitor: string; currency: string };

export function otherCurrencies(report: Report): CurrencyProblem[] {
  const own = OWN_CURRENCY[report.countries[0]];
  return priceClaims(report).flatMap((claim) => [...new Set(amountsOfClaim(claim).map((a) => a.currency))].filter((c) => c !== own).map((currency) => ({ id: claim.id, competitor: claim.competitor!, currency })));
}

/** `contradicted`: the quote gives the same amount another period. `not_quoted`: the sentence gives a period and the quote gives none, so the period rests on the page around it. */
export type PeriodProblem = { id: string; competitor: string; value: number; period: "month" | "year"; problem: "contradicted" | "not_quoted" };

/** A period that stands just before an amount ("1 Month ₹750"), which the reading of a price does not take: it looks after the amount. */
const BEFORE: Record<"month" | "year", RegExp> = { month: /\b(?:1|one) month\W{0,5}$/i, year: /\b(?:1 year|one year|12 months)\W{0,5}$/i };

const statedBefore = (quote: string, written: string, period: "month" | "year") =>
  [...quote.matchAll(/[$€£₹]\s?(?=\d)/g)].some((sign) => quote.slice(sign.index + sign[0].length).startsWith(written) && BEFORE[period].test(quote.slice(0, sign.index)));

export function periodProblems(report: Report): PeriodProblem[] {
  return priceClaims(report).flatMap((claim) => {
    const quoted = amountsOf(claim.quote);
    return amountsOfClaim(claim).flatMap((amount): PeriodProblem[] => {
      const { period, value, currency, written } = amount;
      if ((period !== "month" && period !== "year") || value === 0) return [];
      const same = quoted.filter((q) => q.value === value && q.currency === currency);
      if (same.some((q) => q.period === period) || statedBefore(claim.quote, written, period)) return [];
      return [{ id: claim.id, competitor: claim.competitor!, value, period, problem: same.some((q) => q.period !== null) ? "contradicted" : "not_quoted" }];
    });
  });
}
