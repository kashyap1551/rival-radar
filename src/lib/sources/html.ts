import { load } from "cheerio";
import { languageOf } from "./language";

// HTML in, clean text and links out. Pure. The text this makes is the "saved text" of a source: the AI quotes from it and the
// verifier looks each quote up in it (src/lib/evidence/verify.ts).

export type Link = { url: string; text: string };

/** `lang`: the language the page says it is in ("de"), or "" when it does not say. */
export type PageContent = { title: string; description: string; headline: string; text: string; links: Link[]; lang: string };

type Node = { type: string; name?: string; data?: string; children?: Node[] };

const SKIPPED = new Set(["script", "style", "noscript", "template", "svg", "iframe", "canvas", "head", "object", "embed", "video", "audio", "select"]);

const BLOCKS = new Set(
  "address article aside blockquote br button caption dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr label li main nav ol p pre section summary table tbody tfoot thead tr ul".split(" "),
);

const MAX_LINKS = 400;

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

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

export function readHtml(html: string, pageUrl: string): PageContent {
  const $ = load(html);
  const title = oneLine($("title").first().text());
  const description = oneLine($('meta[name="description"]').attr("content") ?? $('meta[property="og:description"]').attr("content") ?? "");
  const headline = oneLine(textOf($("h1").first().toArray() as unknown as Node[]));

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

  const body = textOf($("body").toArray() as unknown as Node[]);
  const text = [title, description === title ? "" : description, body].filter(Boolean).join("\n");
  return { title, description, headline, text, links, lang: languageOf($("html").attr("lang")) };
}
