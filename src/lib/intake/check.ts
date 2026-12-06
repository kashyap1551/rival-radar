import { domainToUnicode } from "node:url";
import { checkAddress, isOnDomain, normalizeDomain } from "../sources/address";
import { FAILURE_REASON, NOT_A_USABLE_DOMAIN } from "../sources/reasons";
import type { PageResult, WebsiteReader } from "../sources/website";
import type { PageCheck, Proposal, SourceNote } from "./types";

// The code's own checks of one competitor (RR-01, part D): the domain is an ordinary public one, the home page and the product page
// answer, and robots.txt allows both. Nothing here trusts the AI: the domain and the product page are made plain and tested again.

export const NO_PRODUCT_PAGE = "no product page on its own domain";
export const TURNED_AWAY_NOTE = "The site turned our reader away. We will try its archived copy.";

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

/**
 * "Notewell – AI notes for sales" → "Notewell". Looks for the part of the title that holds a label of the domain (the registered name
 * first), and falls back to that label with a capital letter. A name in punycode is shown as people write it.
 */
export function companyNameFrom(title: string, domain: string): string {
  const labels = domainToUnicode(domain).split(".");
  // "co.uk" and its kind are one ending, not two.
  const ending = labels.length > 2 && labels[labels.length - 2].length <= 3 && labels[labels.length - 1].length === 2 ? 2 : 1;
  const own = labels.slice(0, labels.length - ending).filter((label) => label !== "www");
  const registered = own[own.length - 1] ?? labels[0];
  const squash = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const parts = title.split(/\s+[|\u2013\u2014\-:·•]\s+|\s*\|\s*/).map((part) => part.trim()).filter(Boolean);
  for (const label of [registered, ...own.slice(0, -1).reverse()]) {
    const part = parts.find((candidate) => squash(candidate).includes(squash(label)));
    if (part && part.length <= 40) return part;
  }
  return `${registered.charAt(0).toUpperCase()}${registered.slice(1)}`;
}

/** Checks one competitor and returns it with the result. A product page is not asked for twice when it is the home page. */
export async function checkCompetitor(raw: RawCompetitor, web: WebsiteReader): Promise<{ proposal: Proposal; homeTitle: string }> {
  const domain = normalizeDomain(raw.domain);
  const base = { company: raw.company.trim(), product: raw.product.trim() || raw.company.trim(), reason: raw.reason.trim(), origin: raw.origin, ticked: false };
  const failed = (domainText: string, productPage: string, check: PageCheck, homeTitle = ""): { proposal: Proposal; homeTitle: string } => ({
    proposal: { ...base, domain: domainText, productPage, check, ticked: false },
    homeTitle,
  });

  if (!domain) return failed(raw.domain.trim().toLowerCase(), raw.productPage.trim(), { ok: false, reason: NOT_A_USABLE_DOMAIN, where: "domain" });
  const page = productPageOf(raw.productPage, domain);
  if (!page) return failed(domain, raw.productPage.trim(), { ok: false, reason: NO_PRODUCT_PAGE, where: "product page" });
  const productPage = page.toString();

  const home = await web.readHome(domain);
  const homeTitle = home.ok ? home.page.title : "";
  if (!answered(home)) return failed(domain, productPage, { ok: false, reason: whyNot(home), where: "home page" }, homeTitle);

  const sources: SourceNote[] = home.ok ? [{ url: home.page.finalUrl, what: "home page" }] : [];
  let turnedAway = !home.ok;

  const homeAddress = home.ok ? home.page.finalUrl : `https://${domain}/`;
  if (!sameAddress(productPage, homeAddress) && !sameAddress(productPage, `https://${domain}/`)) {
    const product = await web.read(productPage);
    if (!answered(product)) return failed(domain, productPage, { ok: false, reason: whyNot(product), where: "product page" }, homeTitle);
    if (product.ok) sources.push({ url: product.page.finalUrl, what: "product page" });
    else turnedAway = true;
  }

  return { proposal: { ...base, domain, productPage, check: { ok: true, sources, ...(turnedAway ? { note: TURNED_AWAY_NOTE } : {}) } }, homeTitle };
}
