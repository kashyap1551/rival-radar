import { domainToUnicode } from "node:url";
import { wordsOf } from "../text/words";
import { titleNamesAPage } from "../sources/notProduct";

// A competitor's shown name is its site's own name (RR-14, part E3): the `og:site_name` of its home page, else the title before its first separator, else the AI's. The product name
// the AI writes is never shown when it only adds words of its own to the company's name ("Acme Product Insights" for acme.com). A competitor whose address is a product page takes
// the name from that page's title first (RR-14b, part C): a company with several products calls its site by the company's name. Pure.

/** The most characters of a name taken from a page: longer is a sentence about the product. */
export const NAME_MAX = 40;

const squash = (text: string) => text.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** The registered name of a domain: "acme" of "www.acme.co.uk". */
export function registeredLabel(domain: string): string {
  const labels = domainToUnicode(domain).split(".");
  // "co.uk" and its kind are one ending, not two.
  const ending = labels.length > 2 && labels[labels.length - 2].length <= 3 && labels[labels.length - 1].length === 2 ? 2 : 1;
  const own = labels.slice(0, labels.length - ending).filter((label) => label !== "www");
  return own[own.length - 1] ?? labels[0];
}

const firstPart = (text: string) => text.split(/\s+[|–—\-·•]\s+|\s*\|\s*|\s*:\s+/)[0].replace(/\s+/g, " ").trim();

/** The AI's name without a suffix of its own: a product name that begins with the company's name is the company's name. */
export function aiName(company: string, product: string): string {
  const [c, p] = [company.trim(), product.trim()];
  if (!c || !p) return p || c;
  const words = wordsOf(c);
  return words.length > 0 && wordsOf(p).slice(0, words.length).join(" ") === words.join(" ") ? c : p;
}

type Said = { company: string; product: string };

/**
 * The name a page's title begins with, or null. A title that begins with a slogan is not a name: the part before the first separator is taken only when it holds the domain's name
 * or is what the AI calls the company or the product.
 */
export function titleNameOf(pageTitle: string, domain: string, ai: Said): string | null {
  const title = firstPart(pageTitle);
  if (!title || title.length > NAME_MAX) return null;
  // "7shifts Partner Program" is the name of a page, not of the product (RR-65): a title that says what kind of page it is names nothing.
  if (titleNamesAPage(title)) return null;
  const own = squash(registeredLabel(domain));
  const said = [ai.company, ai.product].map(squash).filter(Boolean);
  return (own && squash(title).includes(own)) || said.includes(squash(title)) ? title : null;
}

/** The name the site gives itself on its home page, or null. */
export function siteNameOf(page: { siteName?: string; title: string }, domain: string, ai: Said): string | null {
  const declared = firstPart(page.siteName ?? "");
  if (declared && declared.length <= NAME_MAX) return declared;
  return titleNameOf(page.title, domain, ai);
}

/** The name a competitor is shown under, or null: the product page's title first, when the competitor has a product page, else the home page's own name. */
export function shownNameOf(pages: { product?: { title: string }; home?: { siteName?: string; title: string } }, domain: string, ai: Said): string | null {
  return (pages.product ? titleNameOf(pages.product.title, domain, ai) : null) ?? (pages.home ? siteNameOf(pages.home, domain, ai) : null);
}
