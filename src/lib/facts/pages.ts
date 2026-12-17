import type { Country } from "../report/types";
import { normalizeDomain } from "../sources/address";
import { servedInNote } from "../sources/language";
import { FAILURE_REASON } from "../sources/reasons";
import type { ArchivedPage, WaybackClient } from "../sources/wayback";
import { isNotProductPath } from "../sources/notProduct";
import { hasNoBody, looksMissing, type Page, type PageFailure, type WebsiteReader } from "../sources/website";
import type { SourceNote } from "../intake/types";
import { countryAddresses, countryPagesOn, currencyNote, isForCountry, NOT_FOUND_COUNTRY_NOTE } from "./country";
import { namedLine, namesProduct } from "./fit";
import { CUT_NOTE, MAX_PAGE_CHARS, PAGE_NAME, type PageKind, type PageRecord } from "./types";

// Reading a competitor's pages (RR-02, part C1): the home page, the product page and the pricing page, with the Day 0 adapters.
// robots.txt rule (RR-01, answer 3): a page that robots.txt asks us not to read is not read, live or from the web archive. Any other
// failure may fall back to the newest archived copy, marked as such. No AI here.

export type PagesOutput = { pages: PageRecord[]; notes: string[]; sources: SourceNote[] };

export type PagesInput = {
  domain: string;
  /** The address the check found for the product, or the home page. */
  productPage: string;
  now?: Date;
  /** The report's country: the page meant for it is looked for first (RR-03). Left out: the default pages. */
  country?: Country;
  /** The competitor's product and company, when known (RR-46): see OTHER_PRODUCT_PAGE. */
  product?: string;
  company?: string;
};

/** DRAFT (RR-61, row 389): said of a page that was read and held nothing but its title and description (a page that a script draws in the browser, or one that only sends the reader on). */
export const NO_BODY_NOTE = (what: string) => `${what}: almost no text could be read from it, so nothing on it could be quoted.`;

/** DRAFT (RR-46). */
export const OTHER_PRODUCT_PAGE = "pricing page: the one the site links to does not name this product, so it is not used.";

export type PagesDeps = { web: WebsiteReader; wayback?: Pick<WaybackClient, "latest"> | null };

/** Why a page could not be read, and so cannot be read from the archive either. A missing page has no archived copy worth reading. */
const NO_ARCHIVE: ReadonlySet<PageFailure> = new Set(["robots", "unsafe_address", "not_found", "not_html"]);

const live = (kind: PageKind, page: Page): PageRecord => ({ kind, url: page.finalUrl, capturedAt: page.fetchedAt, text: page.text, fromArchive: false, lang: page.lang });
const archived = (kind: PageKind, page: ArchivedPage): PageRecord => ({ kind, url: page.snapshotUrl, capturedAt: page.capturedAt, text: page.text, fromArchive: true, lang: page.lang });

/** A text longer than the most kept of one page is cut at a line. */
export function cutPageText(text: string, max = MAX_PAGE_CHARS): { text: string; cut: boolean } {
  if (text.length <= max) return { text, cut: false };
  const head = text.slice(0, max);
  const end = head.lastIndexOf("\n");
  return { text: end > max / 2 ? head.slice(0, end) : head, cut: true };
}

export const ARCHIVE_NOTE = (what: string, why: string) => `${what}: read from the web archive (${why}).`;
export { CUT_NOTE };

export async function readCompetitorPages(input: PagesInput, deps: PagesDeps, into: PagesOutput = { pages: [], notes: [], sources: [] }): Promise<PagesOutput> {
  const domain = normalizeDomain(input.domain);
  if (!domain) {
    into.notes.push("home page: not a usable domain.");
    return into;
  }
  const now = input.now ?? new Date();
  const { web, wayback } = deps;
  const { country } = input;

  // Whether the pages read point at pages for other countries, and for this one (RR-14, part E5).
  const countryPages = { other: false, own: false };
  function seeCountryPages(page: Page) {
    const seen = countryPagesOn(page, country!);
    countryPages.other ||= seen.other;
    countryPages.own ||= seen.own;
  }

  /** The page meant for the country, when the site has one (its hreflang entries, then the usual addresses on the same domain); else the page itself. */
  async function forCountry(page: Page): Promise<{ page: Page; found: boolean }> {
    if (!country) return { page, found: true };
    seeCountryPages(page);
    if (isForCountry(page, country)) return { page, found: true };
    for (const address of countryAddresses(page, country)) {
      const result = await web.read(address);
      if (!result.ok) continue;
      const other = result.page;
      // An address that answers with the same page, a "not found" page or a page in another language is not the country's page.
      if (other.finalUrl === page.finalUrl || other.text === page.text || looksMissing(other) || (other.lang && other.lang !== "en")) continue;
      // A page for the country that the site draws in the browser has no text to read; the page it would replace has, so the replacement is worse (RR-61: Otter's /us/pricing).
      if (hasNoBody(other) && !hasNoBody(page)) continue;
      return { page: other, found: true };
    }
    return { page, found: false };
  }
  /** Whether the page for the country was found, for the pages that show prices. */
  const countryFound: Partial<Record<PageKind, boolean>> = {};

  /** A page read live, with a note when its body is empty. */
  const addLive = (kind: PageKind, page: Page) => {
    add(live(kind, page));
    if (hasNoBody(page)) into.notes.push(NO_BODY_NOTE(PAGE_NAME[kind]));
  };

  const add = (record: PageRecord) => {
    const { text, cut } = cutPageText(record.text);
    const what = PAGE_NAME[record.kind];
    into.pages.push({ ...record, text });
    into.sources.push({ url: record.url, what: record.fromArchive ? `${what} (web archive copy)` : what });
    if (cut) into.notes.push(CUT_NOTE(what));
    const served = servedInNote(record.kind, record.lang);
    if (served) into.notes.push(`${served}.`);
  };

  /** The newest archived copy of an address, when the reason the live page was not read allows it. */
  async function fromArchive(kind: PageKind, address: string, reason: PageFailure): Promise<boolean> {
    const what = PAGE_NAME[kind];
    if (NO_ARCHIVE.has(reason) || !wayback) {
      into.notes.push(`${what}: ${FAILURE_REASON[reason]}.`);
      return false;
    }
    const got = await wayback.latest(address, now);
    if (!got.ok) {
      into.notes.push(`${what}: ${FAILURE_REASON[reason]}, and the web archive had no copy.`);
      return false;
    }
    add(archived(kind, got.page));
    into.notes.push(ARCHIVE_NOTE(what, FAILURE_REASON[reason]));
    return true;
  }

  // 1. The home page.
  const homeResult = await web.readHome(domain);
  let home: Page | null = null;
  if (homeResult.ok) {
    const chosen = await forCountry(homeResult.page);
    home = chosen.page;
    countryFound.home = chosen.found;
    addLive("home", home);
  } else await fromArchive("home", `https://${domain}/`, homeResult.reason);

  // 2. The product page, when it is not the home page.
  let productRead: Page | null = null;
  const wanted = input.productPage.trim();
  const notProduct = (address: string) => {
    try {
      return isNotProductPath(new URL(address).pathname);
    } catch {
      return false;
    }
  };
  // A partner, careers, blog or legal page is never read as the product page (RR-65), whoever named it.
  const sameAsHome = !wanted || wanted === `https://${domain}/` || wanted === home?.finalUrl || notProduct(wanted);
  if (!sameAsHome) {
    const result = await web.read(wanted);
    if (result.ok) {
      const { page } = result;
      if (page.finalUrl === home?.finalUrl || page.text === home?.text || looksMissing(page)) into.notes.push("product page: the same as the home page, so it is not read twice.");
      else {
        productRead = (await forCountry(page)).page;
        addLive("product", productRead);
      }
    } else await fromArchive("product", wanted, result.reason);
  }

  // A company's home page can link to the pricing of another of its products (RR-46: intuit.com's "pricing" is its page for accountants). For a product that is one named line of its company, a
  // pricing page on another host than the home page that does not name the product is not it.
  const subject = input.product && input.company ? { product: input.product, company: input.company, domain, idea: "" } : null;
  const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");
  const otherProducts = (page: Page, homePage: Page) =>
    subject !== null && namedLine(subject) && hostOf(page.finalUrl) !== hostOf(homePage.finalUrl) && !namesProduct(subject, { kind: "pricing", url: page.finalUrl, text: page.text });

  // 3. The pricing page: from the links of the home page, then the usual addresses.
  if (home) {
    let found = await web.find("pricing", home);
    let other = false;
    if (found.page && otherProducts(found.page, home)) {
      const own = productRead ? await web.find("pricing", productRead) : null;
      if (own?.page && !otherProducts(own.page, home)) found = own;
      else other = true;
    }
    if (other) into.notes.push(OTHER_PRODUCT_PAGE);
    else if (found.page) {
      const chosen = await forCountry(found.page);
      countryFound.pricing = chosen.found;
      addLive("pricing", chosen.page);
    } else {
      // A site that turned our reader away can still be read from the archive; one whose robots.txt forbids it cannot.
      const robots = found.tried.find((t) => t.reason === "robots");
      const turned = found.tried.find((t) => t.reason !== "not_this_page" && t.reason !== "not_found" && t.reason !== "robots");
      if (robots && !turned) into.notes.push(`pricing page: ${FAILURE_REASON.robots}.`);
      else if (turned && turned.reason !== "not_this_page") await fromArchive("pricing", turned.url, turned.reason);
      else into.notes.push("pricing page: not found.");
    }
  } else if (into.pages.some((p) => p.kind === "home")) {
    // The home page came from the archive: its pricing page may be there too.
    if (wayback) {
      const got = await wayback.latest(`https://${domain}/pricing`, now);
      if (got.ok) {
        add(archived("pricing", got.page));
        into.notes.push(ARCHIVE_NOTE(PAGE_NAME.pricing, "the home page was read from there too"));
      } else into.notes.push("pricing page: not found.");
    } else into.notes.push("pricing page: not found.");
  }

  // What the pages say about the country (RR-03, answer 3): no page meant for it, and prices in another currency.
  if (country) {
    const priced = countryFound.pricing !== undefined ? countryFound.pricing : countryFound.home;
    // Only a site that has country pages, and none for this country, is said to be missing one.
    if (priced === false && countryPages.other && !countryPages.own) into.notes.push(NOT_FOUND_COUNTRY_NOTE(country));
    for (const record of into.pages) {
      if (record.kind === "product") continue;
      const note = currencyNote(record.kind, record.text, country);
      if (note) into.notes.push(note);
    }
  }
  return into;
}
