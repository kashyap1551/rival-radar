import { CARE_VIEW as WORDS } from "../../app/wording";
import type { Claim, Feature, Report } from "../report/types";
import { amountsOfClaim, entryPriceOf, forOtherCustomers, money } from "./money";
import type { Profile } from "./profile";

// Things a saved quote says that a figure alone leaves out (RR-75): that a price is an offer, that a free plan is only for people who look on, that two prices are billed in
// different ways, that a price is only an Enterprise plan's. And a list entry of one company that another company has under a nearby name. Code reads these from the words. Pure.

const USUAL = /\bRRP\b(?:\s+of)?:?\s*([$£€₹]\s?\d[\d,]*(?:\.\d+)?)/i;
/** The price the page gives as the usual one beside an offer, or null. */
export const usualPrice = (quote: string): string | null => USUAL.exec(quote)?.[1] ?? null;

const LOOK_ON = /\bview[- ]only\b|\bviewers?\b/i;
/** True when the free plan a claim shows is for people who only look on, not for the people who do the work. */
export const forViewersOnly = (claim: Pick<Claim, "text" | "quote"> | undefined): boolean => Boolean(claim && LOOK_ON.test(`${claim.text} ${claim.quote}`));

export const BILLED_YEARLY = /\b(?:billed|paid|charged|invoiced)\s+(?:annually|yearly)\b|\b(?:annual|yearly) billing\b|\bannual only\b/i;
export const BILLED_MONTHLY = /\bbilled monthly\b|\bmonthly billing\b/i;
export const PLUS_VAT = /(?:\+|\bplus|\bexcl(?:\.|uding)?|\bex\.?)\s*VAT\b/i;

/** The companies for whom the only plans with a price are called Enterprise: a smaller plan may exist whose price was not picked up (RR-73). */
export function enterpriseOnly(report: Report, rows: readonly Profile[]): string[] {
  const claims = new Map(report.claims.map((c) => [c.id, c]));
  return rows.flatMap((r) => {
    const priced = (report.pricing.find((p) => p.competitor === r.name)?.plans ?? []).filter((p) => entryPriceOf(claims.has(p.claimId) ? [claims.get(p.claimId)!] : []) !== null);
    return priced.length > 0 && priced.every((p) => /^enterprise\b/i.test(p.name.trim())) ? [r.name] : [];
  });
}

/**
 * A plan cheaper than the price shown for a company, left out because its own words say it is for other customers (RR-49): a reader has to be told of it (walk finding 121).
 * Prices are only compared when both name a month or a year, or neither does.
 */
export function cheaperForOthers(report: Report, row: Profile): { price: string; quote: string } | null {
  const shown = row.entry;
  if (!shown) return null;
  const claims = new Map(report.claims.map((c) => [c.id, c]));
  const left = (report.pricing.find((p) => p.competitor === row.name)?.plans ?? []).flatMap((p) => {
    const claim = claims.get(p.claimId);
    return claim && forOtherCustomers(claim) ? amountsOfClaim(claim).filter((a) => a.currency === shown.currency).map((a) => ({ ...a, quote: claim.quote })) : [];
  });
  const cheaper = left
    .filter((a) => {
      const year = a.period === "year" ? a.value : a.period === "month" ? a.value * 12 : null;
      if (year !== null && shown.perYear !== null) return year < shown.perYear;
      return year === null && shown.perYear === null && a.value < shown.value;
    })
    .sort((a, b) => a.value - b.value)[0];
  return cheaper ? { price: money(cheaper.currency, cheaper.value), quote: cheaper.quote } : null;
}

/** One sentence when the monthly prices that stand side by side are billed in different ways, or null. */
export function billedUnlike(report: Report, rows: readonly Profile[]): string | null {
  const claims = new Map(report.claims.map((c) => [c.id, c]));
  const how = rows.flatMap((r) => {
    const claim = r.entry?.fromMonthly ? claims.get(r.entry.claimId) : undefined;
    const words = claim ? `${claim.text} ${claim.quote}` : "";
    const by = BILLED_YEARLY.test(words) ? ("year" as const) : BILLED_MONTHLY.test(words) ? ("month" as const) : null;
    return by ? [{ name: r.name, by }] : [];
  });
  const year = how.filter((h) => h.by === "year").map((h) => h.name);
  const month = how.filter((h) => h.by === "month").map((h) => h.name);
  return year.length > 0 && month.length > 0 ? WORDS.billedUnlike(year.join(", "), month.join(", ")) : null;
}

/** Words that end many feature names and so say little about which thing is meant. */
const GENERIC = new Set(["integration", "integrations", "management", "analytics", "search", "access", "support", "tools", "tool", "features", "feature", "reports", "reporting", "data", "entry"]);
const SHORT = ["crm", "api", "sso", "pdf", "csv", "sms", "ocr", "erp"];
const wordsOf = (name: string) => name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** The entry of this company whose name is nearly the feature's: the same last word, or the same short name of a thing. Null when there is none. */
export function nearEntry(offer: readonly Feature[], company: string, feature: Feature): { name: string; claimId: string } | null {
  if (feature.claimIdByCompetitor[company]) return null;
  const words = wordsOf(feature.name);
  const last = words[words.length - 1];
  for (const other of offer) {
    const claimId = other.claimIdByCompetitor[company];
    if (!claimId || other.name === feature.name) continue;
    const theirs = wordsOf(other.name);
    if ((theirs[theirs.length - 1] === last && !GENERIC.has(last)) || SHORT.some((w) => words.includes(w) && theirs.includes(w))) return { name: other.name, claimId };
  }
  return null;
}

/** A company whose own list has two or more of the things a lesson calls a gap, with their names; or null. */
export function listsTheGap(report: Pick<Report, "offer" | "competitors">, text: string): { name: string; features: string[] } | null {
  const said = ` ${wordsOf(text).join(" ")} `;
  const named = report.offer.filter((f) => {
    const words = wordsOf(f.name);
    return said.includes(` ${words.join(" ")} `) || SHORT.some((w) => words.includes(w) && said.includes(` ${w} `));
  });
  for (const { name } of report.competitors) {
    const theirs = named.filter((f) => f.claimIdByCompetitor[name]).map((f) => f.name);
    if (theirs.length >= 2) return { name, features: theirs };
  }
  return null;
}

export const namesOf = (name: string): string => {
  const first = name.split(/[ .]/)[0]!;
  return [name, ...(first.length >= 4 ? [first] : [])].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
};

/** The first company that a lesson says others are "priced out" of, or whose price it calls high, while no price of it was found (RR-73). */
export function priceUnproven(rows: readonly Profile[], text: string, printed: ReadonlySet<string> = new Set()): string | null {
  for (const row of rows) {
    if (row.entry || printed.has(row.name)) continue;
    const names = namesOf(row.name);
    if (new RegExp(`\\bpriced out of (?:${names})\\b|\\b(?:${names})(?:['’]s)?\\s+(?:high|expensive|steep)\\s+(?:price|pricing)`, "i").test(text)) return row.name;
  }
  return null;
}

/**
 * The first company that a lesson says "lacks" something, when no review of that company is among what the lesson rests on. A thing not found on the pages read is not shown to be
 * missing; what a company's own users say it lacks is another matter (RR-75).
 */
export function lackUnproven(rows: readonly Profile[], text: string, reviewed: ReadonlySet<string>): string | null {
  for (const row of rows) {
    if (reviewed.has(row.name)) continue;
    if (new RegExp(`\\b(?:${namesOf(row.name)})\\b[^.;,]*?\\blacks\\b`, "i").test(text)) return row.name;
  }
  return null;
}

/** The companies of the reviews a lesson rests on. */
export const reviewedBy = (report: Pick<Report, "counted">, claimIds: readonly string[]): Set<string> =>
  new Set(report.counted.flatMap((n) => (claimIds.includes(n.id) && n.competitor && /App Store review/.test(n.text) ? [n.competitor] : [])));
