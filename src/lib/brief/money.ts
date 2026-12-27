import type { Claim, Report } from "../report/types";

// A published price, read from a plan claim by code (RR-14, part B3): the amount, its currency as the page shows it, and what it is for (a month or a year). Nothing is converted
// between currencies, and a period is never guessed: an amount whose words name no month and no year stays "period not stated". Pure.

export type Period = "month" | "year" | "other" | null;

export type Amount = { currency: string; value: number; /** The digits as written, to find the amount again in the quote. */ written: string; period: Period; perSeat: boolean };

/** One yearly price of one competitor. `perYear` is null when the page gives the amount without a month or a year. */
export type EntryPrice = { currency: string; perYear: number | null; value: number; perSeat: boolean; claimId: string; /** True when a monthly price was multiplied by 12. */ fromMonthly: boolean; reading: boolean };

const SIGNS: Record<string, string> = { $: "$", "US$": "$", USD: "$", "£": "£", GBP: "£", "€": "€", EUR: "€", "₹": "₹", INR: "₹", RS: "₹", "RS.": "₹", "C$": "C$", "CA$": "C$", "A$": "A$", "AU$": "A$" };

const NUMBER = String.raw`\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?`;
const AMOUNT = new RegExp(String.raw`(?:(US\$|CA\$|AU\$|C\$|A\$|\$|£|€|₹|\bRs\.?|\bINR\b|\bUSD\b|\bGBP\b|\bEUR\b)\s?(${NUMBER})([kK]\b)?)|(?:\b(${NUMBER})\s?(INR|USD|GBP|EUR)\b)`, "g");

/** An amount after these words is a reference price, a saving or a discount, not what a customer pays. */
const NOT_THE_PRICE_BEFORE = /(?:\bRRP\b(?:\s+of)?:?|\bwas|\bregular(?:ly)?(?:\s+price(?:\s+of)?)?|\blist price(?:\s+of)?|\boriginally|\binstead of|\bdown from|\bnormally|\bsaves?|\bsavings? of|\bdiscount of|\bworth)\s*$/i;
const NOT_THE_PRICE_AFTER = /^\s*(?:off\b|discount\b|(?:in )?credits?\b|(?:million|billion|crore)\b|[MB]\b|(?:for|during) (?:the |your )?first\b)/;

/** "billed annually" and its kind say how a price is charged, not what period the amount is for: "$10 per month, billed annually" is a monthly amount. */
const BILLING = /\b(?:when\s+)?(?:billed|paid|charged|invoiced)\s+(?:annually|yearly)\b|\b(?:annual|yearly) (?:billing|payment|commitment)\b|\bon an? (?:annual|yearly) (?:plan|basis) billing\b/gi;

const MONTH = /\bper\b[^.;,$£€₹]{0,40}?\bmonth\b|\/\s?(?:user\s?\/\s?|seat\s?\/\s?)?mo(?:nth)?\b|\ba month\b|\bmonthly\b|\beach month\b|\bfor (?:one|1|a) month\b|\bbilled monthly\b|\bp\.m\./i;
const YEAR = /\bper\b[^.;,$£€₹]{0,40}?\b(?:year|annum)\b|\/\s?(?:user\s?\/\s?|seat\s?\/\s?)?(?:yr|year|annum)\b|\ba year\b|\byearly\b|\bannually\b|\beach year\b|\bfor (?:one|1|a) year\b|\bfor 12 months\b|\bp\.a\./i;
/** Periods that are neither: such a price is not turned into a yearly one. */
const OTHER = /\bfor (?:two|three|five|six|2|3|5|6) (?:months|years)\b|\bper (?:quarter|week|day)\b|\bquarterly\b|\bweekly\b|\bone[- ]time\b|\blifetime\b|\bperpetual\b/i;

const PER_SEAT = /(?:\bper\b|\/)\s*(?:"?[a-z]+"?\s+)?"?(?:user|seat|member|licen[cs]e|agent|host|recorder|editor|person)\b/i;

/** The period the words after an amount give: whichever is named first. */
function periodIn(words: string): Period {
  const text = words.replace(BILLING, " ");
  const found = ([["month", MONTH], ["year", YEAR], ["other", OTHER]] as const)
    .flatMap(([period, pattern]) => {
      const at = pattern.exec(text);
      return at ? [{ period, index: at.index }] : [];
    })
    .sort((a, b) => a.index - b.index);
  return found[0]?.period ?? null;
}

/** Every amount of money in a sentence that a customer pays, with the period its own words give. */
export function amountsOf(text: string): Amount[] {
  const matches = [...text.matchAll(AMOUNT)];
  return matches.flatMap((match, i): Amount[] => {
    const sign = (match[1] ?? match[5] ?? "").toUpperCase();
    const written = match[2] ?? match[4] ?? "";
    const value = Number(written.replace(/,/g, "")) * (match[3] ? 1_000 : 1);
    const start = match.index;
    const end = start + match[0].length;
    const before = text.slice(i > 0 ? matches[i - 1].index + matches[i - 1][0].length : 0, start);
    const after = text.slice(end, matches[i + 1]?.index ?? text.length);
    if (!(value > 0) || NOT_THE_PRICE_BEFORE.test(before) || NOT_THE_PRICE_AFTER.test(after)) return [];
    const sentence = after.split(/\.(?:\s|$)|;/)[0];
    // "The annual Starter plan costs £97": the words before name the period when the words after name none.
    const lead = before.replace(BILLING, " ").split(/\.(?:\s|$)|;/).at(-1) ?? "";
    const period = periodIn(sentence) ?? (/\bmonthly\b/i.test(lead) ? "month" : /\b(?:annual|yearly)\b/i.test(lead) ? "year" : null);
    return [{ currency: SIGNS[sign] ?? sign, value, written, period, perSeat: PER_SEAT.test(sentence) }];
  });
}

/** The amounts of one plan claim: its sentence, and where the sentence gives no period, the same amount in the page's own words (the quote). */
export function amountsOfClaim(claim: Pick<Claim, "text" | "quote">): Amount[] {
  const plain = (text: string) => text.replace(/,/g, "");
  const quoted = amountsOf(claim.quote);
  return amountsOf(claim.text)
    .filter((a) => plain(claim.quote).includes(plain(a.written)))
    .map((a) => {
      if (a.period !== null) return a;
      const same = quoted.find((q) => q.value === a.value && q.currency === a.currency && q.period !== null);
      return same ? { ...a, period: same.period, perSeat: a.perSeat || same.perSeat } : a;
    });
}

/** The cents of a multiplied price are kept to two places: 12 times 9.99 is 119.88. */
const round = (value: number) => Math.round(value * 100) / 100;

/** What one plan claim costs for a year: a stated yearly amount when there is one, else the lowest monthly amount times 12. */
function perYearOf(claim: Claim): EntryPrice[] {
  const amounts = amountsOfClaim(claim);
  const currencies = [...new Set(amounts.map((a) => a.currency))];
  return currencies.flatMap((currency): EntryPrice[] => {
    const own = amounts.filter((a) => a.currency === currency);
    const lowest = (list: Amount[]) => [...list].sort((a, b) => a.value - b.value)[0];
    const year = lowest(own.filter((a) => a.period === "year"));
    const month = lowest(own.filter((a) => a.period === "month"));
    const unknown = lowest(own.filter((a) => a.period === null || a.period === "other"));
    const chosen = year ?? month ?? unknown;
    if (!chosen) return [];
    const perYear = year ? year.value : month ? round(month.value * 12) : null;
    return [{ currency, perYear, value: chosen.value, perSeat: chosen.perSeat, claimId: claim.id, fromMonthly: !year && Boolean(month), reading: claim.kind === "reading" }];
  });
}

/**
 * Does the plan's own quote say it is for another kind of customer ("Basic ... for Non-GST Business")? Such a plan is a true price but not the entry price of a report about a product
 * for the others (RR-49): the entry price is the lowest of the plans that are not. Only the words "for non" and "not for" count, so that no plan is dropped on a guess.
 */
export const forOtherCustomers = (claim: Pick<Claim, "quote">): boolean => /\bfor\s+non[-\s]?[\p{L}\p{N}]|\bnot\s+for\b/iu.test(claim.quote);

/**
 * A competitor's entry price: the lowest yearly price of its plan claims. Where its pages show more than one currency, the one asked for (the report's country) is taken, else the
 * first one. With no yearly price at all, the lowest amount whose period is not stated. Null when no plan claim holds an amount above zero, or every plan says it is for other customers.
 */
export function entryPriceOf(plans: readonly Claim[], prefer?: string): EntryPrice | null {
  const all = plans.filter((plan) => !forOtherCustomers(plan)).flatMap(perYearOf);
  if (all.length === 0) return null;
  const currency = all.some((p) => p.currency === prefer) ? prefer : all[0].currency;
  const own = all.filter((p) => p.currency === currency);
  const yearly = own.filter((p) => p.perYear !== null).sort((a, b) => a.perYear! - b.perYear!);
  return yearly[0] ?? [...own].sort((a, b) => a.value - b.value)[0];
}

export type PriceConflict = { competitor: string; plan: string; prices: string[] };

const billing = (claim: Claim) => (claim.quote.match(BILLING) || claim.text.match(BILLING) ? "billed" : "");

/**
 * One plan name with two different prices for the same thing: the same currency, the same period, the same "per seat" and the same words about billing. A monthly and a yearly
 * price of one plan are not a conflict. Code cannot tell which of the two is right, so both are shown and the reader is asked to check.
 */
export function priceConflicts(report: Pick<Report, "claims" | "pricing">): PriceConflict[] {
  const claims = new Map(report.claims.map((c) => [c.id, c]));
  return report.pricing.flatMap((row) => {
    const seen = new Map<string, { plan: string; values: Set<string> }>();
    for (const plan of row.plans) {
      const claim = claims.get(plan.claimId);
      if (!claim || forOtherCustomers(claim)) continue;
      for (const amount of amountsOfClaim(claim)) {
        if (amount.period === null || amount.period === "other") continue;
        const key = [plan.name.trim().toLowerCase(), amount.currency, amount.period, amount.perSeat, billing(claim)].join("|");
        const entry = seen.get(key) ?? { plan: plan.name, values: new Set<string>() };
        // Two amounts in one sentence are two options the page itself sets side by side; only two claims can disagree.
        if (![...entry.values].some((v) => v.startsWith(`${claim.id}:`))) entry.values.add(`${claim.id}:${money(amount.currency, amount.value)}`);
        seen.set(key, entry);
      }
    }
    return [...seen.values()].flatMap(({ plan, values }) => {
      const prices = [...new Set([...values].map((v) => v.slice(v.indexOf(":") + 1)))];
      return prices.length > 1 ? [{ competitor: row.competitor, plan, prices }] : [];
    });
  });
}

/** "$1,200", "£119.88", "₹3,490". The sign is the page's own; nothing is converted. */
export function money(currency: string, value: number): string {
  const digits = Number.isInteger(value) ? 0 : 2;
  return `${currency}${value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}
