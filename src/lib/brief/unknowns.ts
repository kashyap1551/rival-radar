import { printedPrices } from "./printed";
import { unmatchedSums } from "./sums";
import { CARE_VIEW, UNKNOWN_VIEW as WORDS } from "../../app/wording";
import { COUNTRY_NAMES } from "../intake/types";
import { isPage } from "../report/sourceKinds";
import type { Country, Report } from "../report/types";
import { amountsOfClaim, entryPriceOf } from "./money";
import { CURRENCY_OF } from "./profile";

// What a report could not find out (RR-71), worked out by code from its own saved data: the claims kept, what was read and what could not be read. No AI, no network. Pure.

/** "A", "A and B", "A, B and C". */
export const joinNames = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")}${WORDS.and}${names[names.length - 1]}`);

/** "Pages of Acme: Acme: pricing page: not found" says the name twice: the reason without it, when what was missed already names the company (RR-71). */
export function reasonAfter(miss: { what: string; reason: string }): string {
  const at = miss.reason.indexOf(": ");
  return at > 0 && miss.what.endsWith(` ${miss.reason.slice(0, at)}`) ? miss.reason.slice(at + 2) : miss.reason;
}

/** The competitors about whom no claim was kept at all. */
export const nothingAbout = (report: Pick<Report, "competitors" | "claims">): Set<string> =>
  new Set(report.competitors.map((c) => c.name).filter((name) => !report.claims.some((claim) => claim.competitor === name)));

const usedBy = (report: Report, name: string) => report.sources.used.filter((source) => source.what.startsWith(`${name}: `));
/** The pages and earlier copies of one competitor that were read. */
export const pagesReadOf = (report: Report, name: string): number => usedBy(report, name).filter((source) => isPage(source.what)).length;
/** True when at least one earlier copy of a page of this competitor was read, so that a change could have been seen. */
export const hasEarlierCopy = (report: Report, name: string): boolean => usedBy(report, name).some((source) => source.readFromArchive);

/** The oldest and the newest of a list of days, or null when the list is empty. */
function span(days: readonly string[]): { from: string; to: string } | null {
  const sorted = [...days].sort((a, b) => Date.parse(a) - Date.parse(b));
  return sorted.length > 0 ? { from: sorted[0], to: sorted[sorted.length - 1] } : null;
}

/** When the earlier copies that were read are from, and when the pages as they are were read. */
export const copiesSpan = (report: Report) => span(report.sources.used.filter((s) => s.readFromArchive && isPage(s.what)).map((s) => s.capturedAt));
export const pagesSpan = (report: Report) => span(report.sources.used.filter((s) => !s.readFromArchive).map((s) => s.capturedAt));

const hasPriceSide = (report: Report, name: string): { price: boolean; free: boolean } => {
  const row = report.pricing.find((p) => p.competitor === name);
  const claims = new Map(report.claims.map((c) => [c.id, c]));
  const price = entryPriceOf((row?.plans ?? []).flatMap((p) => claims.get(p.claimId) ?? [])) !== null;
  return { price, free: row?.freeTier === "yes" || row?.trial === "yes" };
};

/** For a competitor with no price, tied to a plan or only printed, no free plan and no free trial: how much of it was read, and what to do by hand. Null for every other one. */
export function thinSentence(report: Report, name: string): string | null {
  const competitor = report.competitors.find((c) => c.name === name);
  const { price, free } = hasPriceSide(report, name);
  if (!competitor || price || free || printedPrices(report).some((p) => p.name === name)) return null;
  const pages = pagesReadOf(report, name);
  return pages === 0 ? WORDS.noneRead(name, competitor.domain) : WORDS.thin(name, pages, competitor.domain);
}

/** A page of the report's country was not found, or the page's prices are in another country's money. */
const ELSEWHERE = /page for .+ not found; prices may be for another country|its prices are in .+, not /i;

/** Why nothing is known about a company, in the report's own words: what of its pages, prices and facts could not be used (RR-75). Empty when something is known. */
export function whyNothing(report: Report, name: string): string[] {
  if (!nothingAbout(report).has(name)) return [];
  return report.sources.couldNotRead
    .filter((miss) => [`Pages of ${name}`, `Prices of ${name}`, `Facts of ${name}`].includes(miss.what) && !ELSEWHERE.test(miss.reason))
    .slice(0, 3)
    .map((miss) => `${miss.what.slice(0, miss.what.indexOf(" "))}: ${reasonAfter(miss)}`);
}

export type Unknown = { id: "nothing" | "price" | "sums" | "country" | "history" | "reviews" | "lessons"; text: string };

/** An address of the country's own: its domain ending, or a part of the path that names it. */
const OWN_ADDRESS: Record<Country, RegExp> = { US: /\/(?:us|en-us)(?:\/|$)/i, IN: /\.in(?:\/|$)|\/(?:in|en-in)(?:\/|$)/i, GB: /\.uk(?:\/|$)|\/(?:uk|gb|en-gb)(?:\/|$)/i };

/**
 * A competitor whose saved evidence is already the country's own (RR-73): every price found for it is in rupees in an Indian report or in pounds in a British one, or one of its
 * pages was read at an address of that country. Saying that its prices may be for another country would then be wrong or idle.
 */
function ofTheCountry(report: Report, name: string): boolean {
  const claims = new Map(report.claims.map((c) => [c.id, c]));
  const plans = report.pricing.find((p) => p.competitor === name)?.plans ?? [];
  // A price printed with no plan named is in a currency too (RR-86): pounds on a page say as much there as beside a plan.
  const printed = printedPrices(report).filter((p) => p.name === name);
  const amounts = [...plans.flatMap((p) => (claims.has(p.claimId) ? amountsOfClaim(claims.get(p.claimId)!) : [])), ...printed];
  // The dollar is many countries' money, so it says nothing about which country a price is for. The rupee and the pound do.
  if (amounts.length > 0 && amounts.every((a) => report.countries.some((code) => code !== "US" && CURRENCY_OF[code] === a.currency))) return true;
  return usedBy(report, name).some((source) => isPage(source.what) && !source.readFromArchive && report.countries.some((code) => OWN_ADDRESS[code].test(source.url)));
}

export function unknownsOf(report: Report): Unknown[] {
  const names = report.competitors.map((c) => c.name);
  const nothing = nothingAbout(report);
  const known = names.filter((name) => !nothing.has(name));
  const missed = report.sources.couldNotRead;
  const out: Unknown[] = [];
  const add = (id: Unknown["id"], list: readonly string[], say: (joined: string, n: number) => string) => {
    if (list.length > 0) out.push({ id, text: say(joinNames(list), list.length) });
  };

  // Each of these has its own line: how much of it was read, and where to look by hand.
  const spokenOf = (name: string) => report.voice.some((row) => row.competitor === name && row.counts.some((c) => c.tagged > 0));
  for (const { name, domain } of report.competitors)
    if (nothing.has(name)) out.push({ id: "nothing", text: spokenOf(name) ? `${WORDS.nothing(name, pagesReadOf(report, name), domain)} ${WORDS.butSaid}` : WORDS.nothing(name, pagesReadOf(report, name), domain) });
  // RR-77: where a page showed sums that name no plan, it is not the same as finding nothing.
  const seen = new Set(unmatchedSums(report).map((s) => s.name));
  add("price", known.filter((name) => !hasPriceSide(report, name).price && !seen.has(name)), WORDS.noPrice);
  add("sums", names.filter((name) => seen.has(name)), CARE_VIEW.noMatched);
  add(
    "country",
    // Only of a company whose price was found: there is no price to doubt where none was (RR-89).
    known.filter((name) => (hasPriceSide(report, name).price || seen.has(name)) && missed.some((m) => m.what.endsWith(` ${name}`) && ELSEWHERE.test(m.reason)) && !ofTheCountry(report, name)),
    (joined, n) => WORDS.country(joined, n, report.countries.map((code) => COUNTRY_NAMES[code]).join(WORDS.and)),
  );
  add("history", known.filter((name) => !hasEarlierCopy(report, name)), WORDS.noHistory);
  add("reviews", names.filter((name) => missed.some((m) => m.what.startsWith(`${name}: App Store reviews`))), WORDS.noReviews);
  if (report.lessons.length === 0) out.push({ id: "lessons", text: WORDS.noLessons });
  return out;
}
