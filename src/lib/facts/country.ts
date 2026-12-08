import type { Country } from "../report/types";
import { COUNTRY_NAMES } from "../intake/types";
import { isOnDomain } from "../sources/address";
import type { Page } from "../sources/website";
import { PAGE_NAME, type PageKind } from "./types";

// The page meant for the report's country (RR-03, answer 3). A site often shows prices in the currency of the country its reader seems
// to be in, so a report about the UK can end up with dollar prices. Code first looks for the page the site itself points at for the
// country (its hreflang entries), then for the usual country addresses on the same domain; if there is none it keeps the default page and
// says so. No network here: the addresses are chosen, and the reader reads them. Pure.

type Currency = "USD" | "GBP" | "EUR" | "INR";

type CountryInfo = {
  /** `hreflang` values that mean this country in English. */
  hreflang: string[];
  /** The first part of an address that a site uses for the country: "/uk/". */
  segments: string[];
  currency: Currency;
};

const INFO: Record<Country, CountryInfo> = {
  US: { hreflang: ["en-us"], segments: ["us", "en-us"], currency: "USD" },
  IN: { hreflang: ["en-in"], segments: ["in", "en-in"], currency: "INR" },
  GB: { hreflang: ["en-gb"], segments: ["uk", "en-gb"], currency: "GBP" },
};

/** The most addresses tried for one page. Each is a request, one a second for a site. */
export const MAX_COUNTRY_TRIES = 2;

const LOCALE_SEGMENT = /^[a-z]{2}(?:[-_][a-z]{2})?$/i;

const firstSegment = (url: string): string => new URL(url).pathname.split("/").filter(Boolean)[0]?.toLowerCase() ?? "";

/** Is this page already the one meant for the country: its own `lang` names the country, or its address starts with the country's part? */
export function isForCountry(page: Pick<Page, "finalUrl" | "locale">, country: Country): boolean {
  const info = INFO[country];
  return info.hreflang.includes(page.locale) || info.segments.includes(firstSegment(page.finalUrl));
}

/** The addresses to try for the country's version of a page, best first: what the page points at, then the usual addresses. Same domain only. */
export function countryAddresses(page: Pick<Page, "finalUrl" | "alternates">, country: Country): string[] {
  const info = INFO[country];
  const here = new URL(page.finalUrl);
  const found: string[] = [];
  const add = (address: string) => {
    try {
      const url = new URL(address);
      if (!isOnDomain(url.hostname, here.hostname)) return;
      url.hash = "";
      const text = url.toString();
      if (text !== here.toString() && !found.includes(text)) found.push(text);
    } catch {
      // An address that cannot be read is not tried.
    }
  };

  for (const wanted of info.hreflang) for (const alternate of page.alternates) if (alternate.hreflang === wanted) add(alternate.url);
  // The usual addresses are put in front of a page that is not already in a part of the site for another language or country.
  const first = firstSegment(page.finalUrl);
  if (!LOCALE_SEGMENT.test(first)) for (const segment of info.segments) add(`${here.origin}/${segment}${here.pathname === "/" ? "/" : here.pathname}`);
  return found.slice(0, MAX_COUNTRY_TRIES);
}

// ── Whether the site has pages for countries at all (RR-14, part E5) ──────────────────────────────────────────────────

/** Parts of an address that stand for a country and not only for a language ("/de/" and "/fr/" may be either, so they are not counted). */
const COUNTRY_SEGMENTS = new Set(["us", "uk", "in", "au", "ca", "nz", "ie", "sg", "za", "ae"]);

const regionOfSegment = (segment: string): string | null => {
  const code = /^[a-z]{2}-([a-z]{2})$/.exec(segment)?.[1] ?? (COUNTRY_SEGMENTS.has(segment) ? segment : null);
  return code === "uk" ? "gb" : code;
};

/**
 * What a page says about the site's country pages: whether it points at one for another country, and whether it points at one for this country. It reads the page's `hreflang` entries, its
 * own address and its links on the same domain. A site with no country pages at all has nothing that could have been missed.
 */
export function countryPagesOn(page: Pick<Page, "finalUrl" | "alternates" | "links">, country: Country): { other: boolean; own: boolean } {
  const here = new URL(page.finalUrl).hostname;
  const own = country.toLowerCase();
  const regions = new Set<string>();
  for (const alternate of page.alternates) {
    const region = /^[a-z]{2,3}(?:-[a-z]{4})?-([a-z]{2})$/.exec(alternate.hreflang)?.[1];
    if (region) regions.add(region);
  }
  for (const address of [page.finalUrl, ...page.links.map((link) => link.url)]) {
    try {
      const url = new URL(address);
      if (!isOnDomain(url.hostname, here)) continue;
      const region = regionOfSegment(firstSegment(url.toString()));
      if (region) regions.add(region);
    } catch {
      // An address that cannot be read says nothing.
    }
  }
  return { own: regions.has(own), other: [...regions].some((region) => region !== own) };
}

// ── Currency ────────────────────────────────────────────────────────────────────────────────────────────────────────

const WORDS: Record<Currency, string> = { USD: "dollars", GBP: "pounds", EUR: "euros", INR: "rupees" };

/** The currencies a text shows prices in: a sign before a number ("$19", "£9.99", "₹1,100") or a code ("USD", "GBP"). */
export function currenciesIn(text: string): Currency[] {
  const out = new Set<Currency>();
  if (/\$\s?\d|\bUSD\b|\bUS\$/.test(text)) out.add("USD");
  if (/£\s?\d|\bGBP\b/.test(text)) out.add("GBP");
  if (/€\s?\d|\bEUR\b/.test(text)) out.add("EUR");
  if (/₹\s?\d|\bINR\b|\bRs\.?\s?\d/.test(text)) out.add("INR");
  return [...out];
}

export const NOT_FOUND_COUNTRY_NOTE = (country: Country) => `page for ${COUNTRY_NAMES[country]} not found; prices may be for another country.`;

/** A sentence when a page shows prices, none of them in the country's currency: "prices are in dollars, not pounds (the currency of the United Kingdom)". */
export function currencyNote(kind: PageKind, text: string, country: Country): string | null {
  const own = INFO[country].currency;
  const shown = currenciesIn(text);
  if (shown.length === 0 || shown.includes(own)) return null;
  return `${PAGE_NAME[kind]}: its prices are in ${shown.map((c) => WORDS[c]).join(" and ")}, not ${WORDS[own]} (the currency of ${COUNTRY_NAMES[country]}).`;
}
