import type { PairResult } from "../history/find";
import type { HistoryOutcome } from "../history/types";
import type { OfferOutcome } from "../offer/types";
import { hasAmount } from "./rules";
import { originalOf, type Dropped, type FactsOutcome } from "./types";

// Is a price for the product the report is about? (RR-45.) A company can sell several product lines on one domain, and the page read for a competitor can belong to another of them: ClearTax GST was
// read from cleartax.in, whose home page sells income tax filing, and those prices were shown as GST billing prices. A price is now kept only when its page or its plan's name names the product.
// A product named only by its company's brand ("Avoma") has no word that marks one line of a company's from another: for it the site's own pricing page is the product's.
// The same is asked of every other fact, change and feature (RR-46), but only of a product that is one named line of its company ("ClearTax GST", "QuickBooks Self-Employed"), and there the fact's own
// words count too. A product named only by its company has no such word, and its pages do not repeat what it does, so nothing is asked of it.
// Code, not AI. Pure.

/** The competitor the price is shown under, and the founder's idea. */
export type ProductSubject = { product: string; company: string; domain: string; idea: string };

/** What of a page is read: what kind it is, its address and its saved text, which begins with the page's title and description (src/lib/sources/html.ts). */
export type SubjectPage = { kind: string; url: string; text: string };

/** Words that say nothing about which product is meant. */
const COMMON = new Set([
  "a", "an", "the", "and", "or", "for", "of", "to", "in", "on", "at", "by", "with", "from", "as", "is", "are", "be", "it", "its", "this", "that", "these", "those", "their", "them", "they",
  "we", "us", "you", "your", "our", "not", "no", "all", "any", "more", "most", "one", "new", "best", "top", "free", "easy", "simple", "smart", "online", "cloud", "web", "mobile", "desktop",
  "app", "apps", "software", "platform", "tool", "tools", "system", "suite", "service", "services", "solution", "solutions", "product", "products", "company", "business", "businesses",
  "enterprise", "small", "medium", "large", "team", "teams", "user", "users", "customer", "customers", "shop", "shops", "owner", "owners", "trader", "traders", "sole", "people", "keep",
  "keeps", "send", "sends", "write", "writes", "make", "makes", "get", "gets", "pro", "plus", "premium", "basic", "standard", "advanced", "lite", "edition", "plan", "plans", "price",
  "prices", "pricing", "buy", "india", "indian", "uk", "britain", "british", "kingdom", "united", "states", "america", "american", "gb", "usa", "ai", "io", "inc", "ltd", "llc", "pvt", "co",
  "com", "www", "html", "htm", "php", "aspx", "en",
]);

/** Words that name a whole kind of software, not one product line. A product named only with these ("FreeAgent Accounting") is also matched by the words of the idea. */
const KINDS = new Set(["accounting", "accounts", "bookkeeping", "billing", "invoicing"]);

const split = (text: string): string[] => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 1);

/** "Billing" and "bills", "records" and "recording" are one word here. */
function stem(word: string): string {
  if (word.length <= 3) return word;
  const out = word.replace(/s$/, "").replace(/(?<=.{3})(?:ing|ed)$/, "");
  return out.length > 3 ? out.replace(/e$/, "") : out;
}

const meaningful = (text: string) => split(text).filter((word) => !COMMON.has(word));

/** The company's own name and its domain are on every page it has, so they cannot tell its products apart. */
const brandOf = (subject: ProductSubject) => new Set([...split(subject.company), ...split(subject.domain)]);

/** The words of the product's name that are not the company's. */
const ownWords = (subject: ProductSubject) => meaningful(subject.product).filter((word) => !brandOf(subject).has(word));

/** The words of the product's name that mark it as one line of its company's: its own words that do not name a whole kind of software. */
const lineWords = (subject: ProductSubject) => ownWords(subject).filter((word) => !KINDS.has(word));

/** Is the product one named line of its company? */
export const namedLine = (subject: ProductSubject): boolean => lineWords(subject).length > 0;

/**
 * Does a text name another product of the company, and not this one (RR-49)? "Zoho invoice is a good one" is about Zoho Invoice, not about Zoho Books. Asked only of a named line: its company's
 * name followed by a word that is not a common one names a product; it is another line unless the word is one of this product's own ("Zoho Books"), and a text that names this product
 * is about it, whatever else it names. Code, not AI. Pure.
 */
export function namesAnotherLine(text: string, subject: ProductSubject): boolean {
  if (!namedLine(subject)) return false;
  const brand = split(subject.company)[0];
  if (!brand) return false;
  const own = new Set(lineWords(subject).map(stem));
  const next = [...text.toLowerCase().matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+([\\p{L}][\\p{L}-]*)`, "gu"))].map((m) => m[1]);
  const products = next.filter((word) => !COMMON.has(word));
  if (products.length === 0) return false;
  return !products.some((word) => own.has(stem(word)));
}

/** The words that a page or a plan's name must hold one of. */
export function productTerms(subject: ProductSubject): Set<string> {
  const brand = brandOf(subject);
  const named = lineWords(subject);
  const words = named.length > 0 ? named : [...ownWords(subject), ...meaningful(subject.idea).filter((word) => !brand.has(word))];
  return new Set(words.map(stem));
}

/** The address a page had (a web archive copy: the address it was a copy of), or null. */
function addressOf(url: string): URL | null {
  try {
    return new URL(originalOf(url) ?? url);
  } catch {
    return null;
  }
}

const onSite = (address: URL, domain: string) => address.hostname === domain || address.hostname.endsWith(`.${domain}`);

/** The words of a page's address, without the domain itself ("quickbooks" of quickbooks.intuit.com counts, "intuit" does not). */
function addressWords(url: string, domain: string): string[] {
  const address = addressOf(url);
  if (!address) return [];
  const host = onSite(address, domain) ? address.hostname.slice(0, -domain.length) : address.hostname;
  return meaningful(`${host} ${address.pathname}`);
}

/** Is it the site's pricing page, read for a product whose name is only the company's? */
function brandPricingPage(subject: ProductSubject, page: SubjectPage | undefined): boolean {
  const address = page?.kind === "pricing" ? addressOf(page.url) : null;
  return address !== null && onSite(address, subject.domain) && ownWords(subject).length === 0;
}

/** Do the page's address, title or description, or the plan's name, name the product? */
export function namesProduct(subject: ProductSubject, page: SubjectPage | undefined, plan?: string): boolean {
  if (brandPricingPage(subject, page)) return true;
  const terms = productTerms(subject);
  const head = (page?.text ?? "").split("\n").filter((line) => line.trim()).slice(0, 2);
  const words = [...(page ? addressWords(page.url, subject.domain) : []), ...meaningful(head.join(" ")), ...meaningful(plan ?? "")];
  return words.some((word) => terms.has(stem(word)));
}

/** Is a fact a price: a plan, or a free plan or trial that states an amount? */
export const isPrice = (field: string, text: string): boolean => field === "plan" || ((field === "free_tier" || field === "trial") && hasAmount(text));

/**
 * The rule for a fact, a change or a feature that is not a price (RR-46): asked only of a named line, and met by its page, its plan's name or its own words.
 */
export function factNamesProduct(subject: ProductSubject, page: SubjectPage | undefined, words: readonly string[]): boolean {
  if (!namedLine(subject) || namesProduct(subject, page)) return true;
  const terms = productTerms(subject);
  return words.flatMap(meaningful).some((word) => terms.has(stem(word)));
}

/** A competitor's facts without those that may be for another of the company's products: each is set aside and counted, with the reason. */
export function fitFacts(outcome: FactsOutcome, pages: readonly SubjectPage[], subject: ProductSubject): FactsOutcome {
  const out: Dropped[] = [];
  const claims = outcome.claims.filter((claim) => {
    const page = pages.find((p) => p.url === claim.sourceUrl);
    const price = isPrice(claim.field, claim.text);
    if (price ? namesProduct(subject, page, claim.plan) : factNamesProduct(subject, page, [claim.quote, claim.plan ?? ""])) return true;
    out.push({ text: claim.text, reason: price ? "other_product" : "other_line", quote: claim.quote });
    return false;
  });
  if (out.length === 0) return outcome;
  const counts = { ...outcome.counts, refusedByCode: outcome.counts.refusedByCode + out.length, kept: claims.length };
  return { ...outcome, claims, dropped: [...outcome.dropped, ...out], counts };
}

/**
 * The same rule for what changed, applied to the answers about each pair of copies before they are put together, so that the counts and the summary follow from what is left.
 * `pages`: the pages as they are today. A change is judged by today's page of its kind.
 */
export function fitHistory(results: readonly PairResult[], pages: readonly SubjectPage[], subject: ProductSubject): PairResult[] {
  return results.map((result) => ({
    ...result,
    items: result.items.map((item) => {
      const judged = item.judged;
      if (judged.kind === "refused") return item;
      const change = judged.change;
      const page = pages.find((p) => p.kind === change.page);
      const price = change.kind === "price";
      if (price ? namesProduct(subject, page, change.plan) : factNamesProduct(subject, page, [change.before.quote, change.after.quote, change.plan ?? ""])) return item;
      return { text: item.text, judged: { kind: "refused" as const, reason: price ? ("other_product" as const) : ("other_line" as const), before: change.before.quote, after: change.after.quote } };
    }),
  }));
}

/** The same rule for the features a competitor's pages list. */
export function fitOffer(outcome: OfferOutcome, pages: readonly SubjectPage[], subject: ProductSubject): OfferOutcome {
  const out: Dropped[] = [];
  const claims = outcome.claims.filter((claim) => {
    if (factNamesProduct(subject, pages.find((p) => p.url === claim.sourceUrl), [claim.quote, claim.name])) return true;
    out.push({ text: claim.text, reason: "other_line", quote: claim.quote });
    return false;
  });
  if (out.length === 0) return outcome;
  const counts = { ...outcome.counts, refusedByCode: outcome.counts.refusedByCode + out.length, kept: claims.length };
  return { ...outcome, claims, dropped: [...outcome.dropped, ...out], counts };
}

type Left = { dropped: readonly { reason: string }[] } | undefined;

const leftOut = (reason: "other_product" | "other_line", outcomes: readonly Left[]): number => outcomes.flatMap((o) => o?.dropped ?? []).filter((d) => d.reason === reason).length;

/** How many prices of a competitor were left out because neither their page nor their plan's name names the product. */
export const otherProductCount = (facts: FactsOutcome | undefined, history: HistoryOutcome | undefined): number => leftOut("other_product", [facts, history]);

/** How many facts, changes and features were left out because neither their page nor their words name the product. */
export const otherLineCount = (facts: FactsOutcome | undefined, history: HistoryOutcome | undefined, offer: OfferOutcome | undefined): number => leftOut("other_line", [facts, history, offer]);

// ── A product named only by its company (RR-55) ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// "Gong", "Avoma", "ClearTax": the product's name is its company's name, so no word in it marks one product of the company from another. If the company sells one product, whatever price its site shows is that product's.
// If it sells several, a price on a page that does not say what it is for may be for any of them, and the report says so instead of showing it as the product's. Code, not AI. Pure.

/** Is the product named only by its company's name? */
export const namedByCompany = (subject: ProductSubject): boolean => ownWords(subject).length === 0;

const escapeRe = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Words that follow a brand in a site's menus and footers ("Gong Academy", "Xero Central", "Intuit Careers"): a page of the site, not a product. */
const SITE_WORDS = new Set([
  "academy", "community", "blog", "careers", "career", "jobs", "job", "partner", "partners", "central", "help", "support", "docs", "documentation", "labs", "login", "terms", "privacy", "investor", "investors", "corp",
  "corporation", "limited", "connect", "experts", "expert", "tips", "reasons", "api", "apis", "news", "press", "events", "event", "about", "contact", "security", "status", "legal", "cookies", "stories", "story", "guide", "guides",
  "learn", "resources", "resource", "webinars", "webinar", "education", "evangelists", "together", "startup", "reviews", "review", "portal", "dome", "brings", "expands", "reaches", "ecosystem", "portfolio", "middle", "grow",
]);

/**
 * The products of a company that its pages name: its brand followed by a capitalised word that is not a common one ("Gong Engage", "ClearTax Income"). Written as the page writes them, one of each.
 */
export function productsNamed(subject: ProductSubject, texts: readonly string[]): string[] {
  const first = subject.company.trim().split(/\s+/)[0];
  if (!first) return [];
  const found = new Map<string, string>();
  // A look-ahead, so that "Acme Acme Engage" still gives "Acme Engage"; the words are on one line.
  const brand = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(first)}(?=[ \\t]+(\\p{Lu}[\\p{L}-]*))`, "gu");
  for (const text of texts) {
    for (const m of text.matchAll(brand)) {
      const word = m[1];
      if (COMMON.has(word.toLowerCase()) || SITE_WORDS.has(word.toLowerCase()) || split(subject.product).includes(word.toLowerCase())) continue;
      if (!found.has(stem(word.toLowerCase()))) found.set(stem(word.toLowerCase()), `${first} ${word}`);
    }
  }
  return [...found.values()];
}

/** Does the company sell more than one product? Its pages name two or more. */
export const sellsSeveral = (subject: ProductSubject, texts: readonly string[]): boolean => productsNamed(subject, texts).length >= 2;

/** Do the page's address, title or description, or the plan's name, name the product? As `namesProduct`, without taking the site's pricing page to be the product's. */
function pageNamesProduct(subject: ProductSubject, page: SubjectPage | undefined, plan?: string): boolean {
  const terms = productTerms(subject);
  const head = (page?.text ?? "").split("\n").filter((line) => line.trim()).slice(0, 2);
  const words = [...(page ? addressWords(page.url, subject.domain) : []), ...meaningful(head.join(" ")), ...meaningful(plan ?? "")];
  return words.some((word) => terms.has(stem(word)));
}

/**
 * May this price be for any of several products? Only for a product named by its company, whose company sells more than one, and only when the page and the plan's name do not name the product.
 * `pages` are all the pages read for the competitor: they tell whether the company sells several.
 */
export function mayCoverSeveral(subject: ProductSubject, pages: readonly SubjectPage[], page: SubjectPage | undefined, plan?: string): boolean {
  if (!namedByCompany(subject)) return false;
  if (!sellsSeveral(subject, pages.map((p) => p.text))) return false;
  return !pageNamesProduct(subject, page, plan);
}
