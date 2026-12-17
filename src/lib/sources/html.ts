import { load } from "cheerio";
import { languageOf } from "./language";

// HTML in, clean text and links out. Pure. The text this makes is the "saved text" of a source: the AI quotes from it and the
// verifier looks each quote up in it (src/lib/evidence/verify.ts).

export type Link = { url: string; text: string };

/** `<link rel="alternate" hreflang="en-gb" href="...">`: another version of the page, for a language or a country. `hreflang` is in lower case. */
export type Alternate = { hreflang: string; url: string };

/**
 * `lang`: the language the page says it is in ("de"), or "" when it does not say. `locale`: the whole `lang` value in lower case
 * ("en-gb"), or "". `alternates`: the other versions of the page that it points at.
 */
export type PageContent = { title: string; description: string; headline: string; text: string; links: Link[]; lang: string; locale: string; alternates: Alternate[]; siteName?: string };

type Node = { type: string; name?: string; data?: string; attribs?: Record<string, string>; children?: Node[] };

const SKIPPED = new Set(["script", "style", "noscript", "template", "svg", "iframe", "canvas", "head", "object", "embed", "video", "audio", "select"]);

const BLOCKS = new Set(
  "address article aside blockquote br button caption dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr label li main nav ol p pre section summary table tbody tfoot thead tr ul".split(" "),
);

const MAX_LINKS = 400;
const MAX_ALTERNATES = 80;

/** The text under a node, with its spaces made one. */
function plainText(node: Node): string {
  const own = node.type === "text" ? (node.data ?? "") : node.name && SKIPPED.has(node.name) ? "" : (node.children ?? []).map(plainText).join("");
  return own.replace(/\s+/g, " ").trim();
}

/**
 * The cents of a price that a site sets as a small raised number after the dollars (RR-65: ZoomShift's `$2<span class="super">50</span>`, which was read as "$2 50", so that the
 * report showed "$2 $2 50" for $2.50). Two digits, in a `sup` or a span or other element whose class says superscript, cents or decimals, straight after an amount.
 */
const CENTS_CLASS = /\b(super|sup|superscript|cents?|decimals?|fraction|price-cents)\b/i;
const AMOUNT_BEFORE = /[$£€₹]\s?\d[\d,]*$/;
const isCents = (node: Node) => node.name === "sup" || (!!node.name && CENTS_CLASS.test(node.attribs?.class ?? ""));

function textOf(nodes: Node[]): string {
  let out = "";
  // Set at every element edge: two words that only a tag keeps apart ("<span>Pro</span><span>$10</span>") get a space.
  let edge = false;

  const add = (piece: string) => {
    if (!piece) return;
    if (edge && /[\p{L}\p{N}]$/u.test(out) && /^[\p{L}\p{N}\p{Sc}]/u.test(piece)) out += " ";
    out += piece;
    edge = false;
  };

  const walk = (node: Node) => {
    if (node.type === "text") return add((node.data ?? "").replace(/\s+/g, " "));
    if (node.type === "comment" || node.type === "directive") return;
    if (node.name && SKIPPED.has(node.name)) return;
    if (isCents(node) && AMOUNT_BEFORE.test(out)) {
      const cents = plainText(node);
      if (/^\d{2}$/.test(cents)) {
        out += `.${cents}`;
        edge = true;
        return;
      }
    }
    const block = !!node.name && (BLOCKS.has(node.name) || node.name === "body");
    if (block) out += "\n";
    else if (node.name === "td" || node.name === "th") out += " ";
    edge = true;
    node.children?.forEach(walk);
    if (block) out += "\n";
    edge = true;
  };

  nodes.forEach(walk);
  return out
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** The text of a piece of HTML, such as a forum comment. */
export function htmlToText(fragment: string): string {
  const $ = load(fragment, null, false);
  return textOf($.root().contents().toArray() as unknown as Node[]);
}

/** The addresses a piece of HTML links to, as written. */
export function htmlLinks(fragment: string): string[] {
  const $ = load(fragment, null, false);
  return $("a[href]")
    .toArray()
    .map((anchor) => $(anchor).attr("href")!.trim())
    .filter((href) => /^https?:\/\//i.test(href));
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

export function readHtml(html: string, pageUrl: string): PageContent {
  const $ = load(html);
  const title = oneLine($("title").first().text());
  const description = oneLine($('meta[name="description"]').attr("content") ?? $('meta[property="og:description"]').attr("content") ?? "");
  const headline = oneLine(textOf($("h1").first().toArray() as unknown as Node[]));
  const siteName = oneLine($('meta[property="og:site_name"]').attr("content") ?? "");

  let base = pageUrl;
  const declared = $("base[href]").attr("href");
  if (declared) {
    try {
      base = new URL(declared, pageUrl).toString();
    } catch {
      // An unreadable <base> is ignored.
    }
  }

  const links: Link[] = [];
  const seen = new Set<string>();
  for (const anchor of $("a[href]").toArray()) {
    if (links.length >= MAX_LINKS) break;
    const element = $(anchor);
    let url: URL;
    try {
      url = new URL(element.attr("href")!.trim(), base);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") continue;
    url.hash = "";
    const address = url.toString();
    const text = oneLine(textOf([anchor] as unknown as Node[]) || element.attr("aria-label") || element.attr("title") || "").slice(0, 120);
    const key = `${address}\n${text.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({ url: address, text });
  }

  const alternates: Alternate[] = [];
  for (const element of $("link[hreflang][href]").toArray()) {
    if (alternates.length >= MAX_ALTERNATES) break;
    const tag = $(element);
    if (!/\balternate\b/i.test(tag.attr("rel") ?? "")) continue;
    const hreflang = (tag.attr("hreflang") ?? "").trim().toLowerCase().replace(/_/g, "-");
    if (!hreflang) continue;
    try {
      const url = new URL(tag.attr("href")!.trim(), base);
      if (url.protocol !== "https:" && url.protocol !== "http:") continue;
      url.hash = "";
      alternates.push({ hreflang, url: url.toString() });
    } catch {
      // An unreadable address is ignored.
    }
  }

  const body = textOf($("body").toArray() as unknown as Node[]);
  const text = [title, description === title ? "" : description, body].filter(Boolean).join("\n");
  const locale = ($("html").attr("lang") ?? "").trim().toLowerCase().replace(/_/g, "-");
  return { title, ...(siteName ? { siteName } : {}), description, headline, text, links, lang: languageOf($("html").attr("lang")), locale: /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(locale) ? locale : "", alternates };
}
