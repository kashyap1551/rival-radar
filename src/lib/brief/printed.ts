import { CARE_VIEW as WORDS } from "../../app/wording";
import type { Report, Sum } from "../report/types";
import { PLUS_VAT } from "./care";
import { amountsOf, money, type Amount } from "./money";
import { profilesOf } from "./profile";
import { unmatchedSums } from "./sums";

// Prices a company's own page prints that could not be tied to a plan (RR-84). Such a company asks money, and every screen says so in the same words: "prints £33 a month, plan not
// named". The words come from the sums saved with the report (RR-77); no page is read again. Pure.

export type Printed = {
  name: string;
  /** "£33 a month, plan not named" or "£18 to £70 a month, plus VAT (less at first, as an offer), plan not named". */
  price: string;
  /** The same as a sentence that names the company, without a full stop. */
  sentence: string;
  currency: string;
  /** The usual prices printed, each for a year, lowest first. Empty when the words name no month and no year. */
  perYear: number[];
  /** The saved words that show the lowest of them. */
  sum: Sum;
};

/** Words that show that one of two sums in a sentence is an offer and the other the usual price. */
const OFFER = /\bintroductory\b|\bregular price\b|\bfor the first\b|\bRRP\b/i;

type Read = Amount & { offered: boolean; sum: Sum };

/** The usual sums of one saved sentence: of an offer and the price after it, the higher for each period. */
function usualOf(sum: Sum): Read[] {
  const amounts = amountsOf(sum.quote);
  const offered = OFFER.test(sum.quote);
  if (!offered) return amounts.map((a) => ({ ...a, offered, sum }));
  return [...new Set(amounts.map((a) => `${a.currency}|${a.period}`))].map((key) => {
    const same = amounts.filter((a) => `${a.currency}|${a.period}` === key);
    return { ...same.reduce((x, y) => (y.value > x.value ? y : x)), offered: same.length > 1, sum };
  });
}

/** The companies with no price tied to a plan whose page prints one, in the report's order. A company whose sums hold no sum above zero is not among them. */
export function printedPrices(report: Report): Printed[] {
  return unmatchedSums(report).flatMap(({ name, sums }): Printed[] => {
    const read = sums.flatMap(usualOf);
    if (read.length === 0) return [];
    const currency = read[0].currency;
    const own = read.filter((a) => a.currency === currency);
    // A month's prices where the page gives any, else a year's, else what names neither.
    const period = (["month", "year"] as const).find((p) => own.some((a) => a.period === p)) ?? null;
    const shown = own.filter((a) => (period ? a.period === period : true)).sort((a, b) => a.value - b.value);
    const [low, high] = [shown[0], shown[shown.length - 1]];
    const range = low.value === high.value ? money(currency, low.value) : WORDS.fromTo(money(currency, low.value), money(currency, high.value));
    const counted = period === "month" ? WORDS.printedMonth(range) : period === "year" ? WORDS.printedYear(range) : WORDS.printedNoPeriod(range);
    const extra = `${shown.every((a) => a.perSeat) ? ` ${WORDS.printedPerSeat}` : ""}${shown.some((a) => PLUS_VAT.test(a.sum.quote)) ? WORDS.printedVat : ""}${shown.some((a) => a.offered) ? WORDS.printedOffer : ""}`;
    const price = WORDS.planNotNamed(`${counted}${extra}`);
    const times = period === "month" ? 12 : 1;
    return [{ name, price, sentence: WORDS.prints(name, price), currency, perYear: period ? shown.map((a) => Math.round(a.value * times * 100) / 100) : [], sum: low.sum }];
  });
}

/**
 * Every company whose own pages print a price for the product, tied to a plan or not, in the report's order. Every screen that says who asks money, or for whom no price was found,
 * agrees with this list.
 */
export function companiesAsking(report: Report): string[] {
  const printed = new Set(printedPrices(report).map((p) => p.name));
  return profilesOf(report).flatMap((r) => ((r.entry && r.entry.value > 0) || printed.has(r.name) ? [r.name] : []));
}
