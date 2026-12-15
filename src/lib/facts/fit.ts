import type { PairResult } from "../history/find";
import type { HistoryOutcome } from "../history/types";
import { hasAmount } from "./rules";
import { originalOf, type Dropped, type FactsOutcome } from "./types";

// Is a price for the product the report is about? (RR-45.) A company can sell several product lines on one domain, and the page read for a competitor can belong to another of them: ClearTax GST was
// read from cleartax.in, whose home page sells income tax filing, and those prices were shown as GST billing prices. A price is now kept only when its page or its plan's name names the product.
// A product named only by its company's brand ("Avoma") has no word that marks one line of a company's from another: for it the site's own pricing page is the product's.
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

/** The words that a page or a plan's name must hold one of. */
export function productTerms(subject: ProductSubject): Set<string> {
  const brand = brandOf(subject);
  const own = ownWords(subject);
  const named = own.filter((word) => !KINDS.has(word));
  const words = named.length > 0 ? named : [...own, ...meaningful(subject.idea).filter((word) => !brand.has(word))];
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

/** A competitor's facts without the prices whose page and plan name do not name the product: each is set aside and counted, with the reason. */
export function fitFacts(outcome: FactsOutcome, pages: readonly SubjectPage[], subject: ProductSubject): FactsOutcome {
  const out: Dropped[] = [];
  const claims = outcome.claims.filter((claim) => {
    if (!isPrice(claim.field, claim.text) || namesProduct(subject, pages.find((page) => page.url === claim.sourceUrl), claim.plan)) return true;
    out.push({ text: claim.text, reason: "other_product", quote: claim.quote });
    return false;
  });
  if (out.length === 0) return outcome;
  const counts = { ...outcome.counts, refusedByCode: outcome.counts.refusedByCode + out.length, kept: claims.length };
  return { ...outcome, claims, dropped: [...outcome.dropped, ...out], counts };
}

/**
 * The same rule for a price that moved, applied to the answers about each pair of copies before they are put together, so that the counts and the summary follow from what is left.
 * `pages`: the pages as they are today. A price change is judged by today's page of its kind.
 */
export function fitHistory(results: readonly PairResult[], pages: readonly SubjectPage[], subject: ProductSubject): PairResult[] {
  return results.map((result) => ({
    ...result,
    items: result.items.map((item) => {
      const judged = item.judged;
      if (judged.kind === "refused" || judged.change.kind !== "price") return item;
      const change = judged.change;
      if (namesProduct(subject, pages.find((page) => page.kind === change.page), change.plan)) return item;
      return { text: item.text, judged: { kind: "refused" as const, reason: "other_product" as const, before: change.before.quote, after: change.after.quote } };
    }),
  }));
}

/** How many prices of a competitor were left out because neither their page nor their plan's name names the product. */
export const otherProductCount = (facts: FactsOutcome | undefined, history: HistoryOutcome | undefined): number =>
  [...(facts?.dropped ?? []), ...(history?.dropped ?? [])].filter((d) => d.reason === "other_product").length;
