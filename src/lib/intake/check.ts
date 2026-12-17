import { domainToUnicode } from "node:url";
import { aiName, registeredLabel, shownNameOf } from "./siteName";
import { checkAddress, isOnDomain, normalizeDomain } from "../sources/address";
import { realClock, type Clock } from "../sources/http";
import { isNotProductPath } from "../sources/notProduct";
import { FAILURE_REASON, NOT_A_USABLE_DOMAIN } from "../sources/reasons";
import { looksMissing, type Page, type PageResult, type WebsiteReader } from "../sources/website";
import type { PageCheck, Proposal, SourceNote } from "./types";

// The code's own checks of one competitor (RR-01, part D): the domain is an ordinary public one, the home page and the product page
// answer, and robots.txt allows both. Nothing here trusts the AI: the domain and the product page are made plain and tested again.

export const NO_PRODUCT_PAGE = "no product page on its own domain";
export const TURNED_AWAY_NOTE = "The site turned our reader away. We will try its archived copy.";
/** The AI's product page was not found, so the home page stands in for it (RR-02, part B3). Approved by the owner, 2026-12-09 (RR-23). */
export const HOME_USED_NOTE = "Product page not found; the home page is used.";
export const FOUND_BY_LINK_NOTE = "The product page was found from a link on the home page.";

export type RawCompetitor = { company: string; product: string; domain: string; productPage: string; reason: string; origin: Proposal["origin"] };

/** The product page as an address on the domain, or null: the AI may give a path, a bare address, another site, or nothing. */
export function productPageOf(raw: string, domain: string): URL | null {
  const text = raw.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(text.startsWith("/") ? `https://${domain}${text}` : /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const checked = checkAddress(url.toString());
  if (!checked || !isOnDomain(checked.hostname, domain)) return null;
  checked.hash = "";
  return checked;
}

/** A page "answers" if we got it, or if the site turned our reader away (its archived copy is read later). A robots.txt refusal is not an answer. */
const answered = (result: PageResult) => result.ok || result.reason === "blocked";

const whyNot = (result: PageResult) => (result.ok ? FAILURE_REASON.network : FAILURE_REASON[result.reason]);

const sameAddress = (a: string, b: string) => a.replace(/\/$/, "") === b.replace(/\/$/, "");

/** A page of its own below the site's root: it has a path, is not the home page, and is not the site's "not found" page (RR-14b, part C). */
const isProductPage = (page: Page, homeAddress: string) => new URL(page.finalUrl).pathname.replace(/\/+$/, "") !== "" && !sameAddress(page.finalUrl, homeAddress) && !looksMissing(page);

/**
 * "Notewell – AI notes for sales" → "Notewell". Looks for the part of the title that holds a label of the domain (the registered name
 * first), and falls back to that label with a capital letter. A name in punycode is shown as people write it.
 */
export function companyNameFrom(title: string, domain: string): string {
  const labels = domainToUnicode(domain).split(".");
  const registered = registeredLabel(domain);
  const own = labels.slice(0, labels.lastIndexOf(registered) + 1).filter((label) => label !== "www");
  const squash = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const parts = title.split(/\s+[|\u2013\u2014\-:·•]\s+|\s*\|\s*/).map((part) => part.trim()).filter(Boolean);
  for (const label of [registered, ...own.slice(0, -1).reverse()]) {
    const part = parts.find((candidate) => squash(candidate).includes(squash(label)));
    if (part && part.length <= 40) return part;
  }
  return `${registered.charAt(0).toUpperCase()}${registered.slice(1)}`;
}

const squash = (text: string) => text.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

// Sections of a site that are about something else than the product, even when the product's name is in the address: src/lib/sources/notProduct.ts.

/**
 * Links of the home page whose text or address holds the product's name, best first (RR-02, part B3). Pure. Looks for the whole name, and
 * for the name without the company's name in front of it ("Zoho Books" by Zoho is also "Books"); a name shorter than 4 letters is too
 * common to find anything with.
 */
/** "de-de" in "/de-de/books/": the part of an address that names a language other than English, or null. Two letters alone are taken only for the common languages ("/uk/" is a country, "/ai/" a product). */
export function otherLanguageSegment(pathname: string): string | null {
  const first = pathname.split("/")[1]?.toLowerCase() ?? "";
  if (/^en([-_][a-z]{2})?$/.test(first)) return null;
  return /^(de|fr|es|it|pt|nl|ja|ko|zh|ru|pl|tr|sv|da|fi|nb|cs|ar|he|id|th|vi|hu|ro|el)([-_][a-z]{2,4})?$/.test(first) || /^[a-z]{2}-[a-z]{2}$/.test(first) ? first : null;
}

export function linksForProduct(home: Page, product: string, company: string): string[] {
  const homeUrl = new URL(home.finalUrl);
  const names = new Set([squash(product)]);
  const own = squash(company);
  if (own.length >= 3 && squash(product).startsWith(own)) names.add(squash(product).slice(own.length));
  const wanted = [...names].filter((name) => name.length >= 4);
  if (wanted.length === 0) return [];

  const scored = new Map<string, number>();
  for (const link of home.links) {
    let url: URL;
    try {
      url = new URL(link.url);
    } catch {
      continue;
    }
    if (!isOnDomain(url.hostname, homeUrl.hostname) || isNotProductPath(url.pathname)) continue;
    if (url.pathname === homeUrl.pathname && url.search === "") continue;
    // A page of another language than the home page's own ("/de-de/") is the same product in a language the report would quote in.
    const language = otherLanguageSegment(url.pathname);
    if (language && language !== otherLanguageSegment(homeUrl.pathname)) continue;
    let path = url.pathname;
    try {
      path = decodeURIComponent(path);
    } catch {
      // An address that is not valid UTF-8 is searched as it is.
    }
    const text = squash(link.text);
    const where = squash(path);
    const inText = wanted.some((name) => text.includes(name));
    const inPath = wanted.some((name) => where.includes(name));
    if (!inText && !inPath) continue;
    const depth = url.pathname.split("/").filter(Boolean).length;
    scored.set(link.url, Math.max(scored.get(link.url) ?? -Infinity, (inText ? 2 : 0) + (inPath ? 2 : 0) - depth * 0.1 - (url.search ? 0.5 : 0)));
  }
  return [...scored].sort((a, b) => b[1] - a[1]).map(([url]) => url);
}

/** A link that leads to a page in another language than the home page (a German version of an English site) is not the product page. Unknown languages pass. */
export function sameLanguage(a: string, b: string): boolean {
  const primary = (code: string) => code.trim().toLowerCase().split(/[-_]/)[0];
  return !primary(a) || !primary(b) || primary(a) === primary(b);
}

/** How many links of the home page are tried as the product page. Each is one more request, so only the best few. */
const LINKS_TRIED = 2;

/** How long to wait before the home page is asked for once more, after "no answer within 10 seconds" (RR-07, part B5). */
export const HOME_RETRY_AFTER_MS = 5_000;

/**
 * Checks one competitor and returns it with the result. A product page is not asked for twice when it is the home page. A home page that gave "no answer within 10 seconds"
 * is asked for once more after 5 seconds, for everyone (RR-07, part B5): in the first live run of the US sample 7 of 8 home pages failed that way in a slow minute.
 * Any other failure is final.
 */
export async function checkCompetitor(raw: RawCompetitor, web: WebsiteReader, clock: Pick<Clock, "sleep"> = realClock): Promise<{ proposal: Proposal; homeTitle: string }> {
  const domain = normalizeDomain(raw.domain);
  // What is shown until the site has said its own name: the AI's, without a suffix of its own. A name the user typed stands.
  const typed = raw.origin === "added" ? raw.product.trim() : "";
  const base = { company: raw.company.trim(), product: typed || aiName(raw.company, raw.product), reason: raw.reason.trim(), origin: raw.origin, ticked: false };
  const failed = (domainText: string, productPage: string, check: PageCheck, homeTitle = ""): { proposal: Proposal; homeTitle: string } => ({
    proposal: { ...base, domain: domainText, productPage, check, ticked: false },
    homeTitle,
  });

  if (!domain) return failed(raw.domain.trim().toLowerCase(), raw.productPage.trim(), { ok: false, reason: NOT_A_USABLE_DOMAIN, where: "domain" });
  const page = productPageOf(raw.productPage, domain);
  if (!page) return failed(domain, raw.productPage.trim(), { ok: false, reason: NO_PRODUCT_PAGE, where: "product page" });
  const productPage = page.toString();

  let home = await web.readHome(domain);
  if (!home.ok && home.reason === "timeout") {
    await clock.sleep(HOME_RETRY_AFTER_MS);
    home = await web.readHomeAgain(domain);
  }
  const homeTitle = home.ok ? home.page.title : "";
  const nameFrom = (productPage?: Page) => (typed ? null : shownNameOf({ product: productPage, home: home.ok ? home.page : undefined }, domain, raw));
  const own = nameFrom();
  if (own) base.product = own;
  if (!answered(home)) return failed(domain, productPage, { ok: false, reason: whyNot(home), where: "home page" }, homeTitle);

  const sources: SourceNote[] = home.ok ? [{ url: home.page.finalUrl, what: "home page" }] : [];
  let turnedAway = !home.ok;

  const homeAddress = home.ok ? home.page.finalUrl : `https://${domain}/`;
  let fallback: "link" | "home" | undefined;
  let chosenPage = productPage;
  let read: Page | undefined; // the product page, when it was read
  /** The AI's address is not there, or is not a product page: a link of the home page whose text or address holds the product's name, else the home page. */
  const findByLink = async () => {
    fallback = "home";
    chosenPage = `https://${domain}/`;
    if (!home.ok) return;
    // The link is looked for under the AI's own product name, which is the one the site's link is likely to use ("Books").
    for (const address of linksForProduct(home.page, raw.product.trim() || base.product, base.company).slice(0, LINKS_TRIED)) {
      const found = await web.read(address);
      if (found.ok && found.page.finalUrl !== home.page.finalUrl && !looksMissing(found.page) && !isNotProductPath(new URL(found.page.finalUrl).pathname) && sameLanguage(home.page.lang, found.page.lang)) {
        fallback = "link";
        read = found.page;
        chosenPage = found.page.finalUrl;
        sources.push({ url: found.page.finalUrl, what: "product page" });
        break;
      }
    }
  };
  if (isNotProductPath(page.pathname)) {
    // A partner, careers, blog or legal page named as the product page (RR-65) is not asked for at all.
    await findByLink();
  } else if (!sameAddress(productPage, homeAddress) && !sameAddress(productPage, `https://${domain}/`)) {
    const product = await web.read(productPage);
    if (answered(product)) {
      if (product.ok && isNotProductPath(new URL(product.page.finalUrl).pathname)) {
        // The address leads on to such a page (RR-65): the same as naming it.
        await findByLink();
      } else if (product.ok) {
        read = product.page;
        sources.push({ url: product.page.finalUrl, what: "product page" });
      } else turnedAway = true;
    } else if (!product.ok && product.reason === "not_found") await findByLink();
    else return failed(domain, productPage, { ok: false, reason: whyNot(product), where: "product page" }, homeTitle);
  }

  const fromProductPage = read && isProductPage(read, homeAddress) ? nameFrom(read) : null;
  if (fromProductPage) base.product = fromProductPage;

  const note = [turnedAway ? TURNED_AWAY_NOTE : "", fallback === "home" ? HOME_USED_NOTE : fallback === "link" ? FOUND_BY_LINK_NOTE : ""].filter(Boolean).join(" ");
  return { proposal: { ...base, domain, productPage: chosenPage, check: { ok: true, sources, ...(note ? { note } : {}), ...(fallback ? { fallback } : {}) } }, homeTitle };
}
