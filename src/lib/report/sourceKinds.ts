import { PAGE_KINDS, PAGE_NAME, type PageKind } from "../facts/types";
import type { VoiceSource } from "./types";

// The kinds of source that a report reads (RR-19, part C2), in one list. The assembler words each entry of "Pages, copies and reviews read" with `SOURCE_WHAT`, and the home page's
// strip of what is read is this list (src/app/page.tsx), so that the strip cannot name something that no step reads. Pure.

export const SOURCE_KINDS = [...PAGE_KINDS, "earlier_copy", "careers", "appstore", "hn"] as const satisfies readonly (PageKind | VoiceSource | "earlier_copy" | "careers")[];
export type SourceKind = (typeof SOURCE_KINDS)[number];

const EARLIER = ", an earlier copy";
const CAREERS = "careers page";
const APPSTORE = "App Store reviews in ";
const HN = "Hacker News comments";

/** What an entry says was read, after the competitor's name and a colon. */
export const SOURCE_WHAT = {
  page: (kind: PageKind) => PAGE_NAME[kind],
  earlierCopy: (kind: PageKind) => `${PAGE_NAME[kind]}${EARLIER}`,
  careers: CAREERS,
  appstore: (country: string, app: string) => `${APPSTORE}${country} (${app})`,
  hn: HN,
};

/** The kind of an entry of a report's list; null for words that no step writes. */
export function sourceKindOf(what: string): SourceKind | null {
  const own = what.slice(what.indexOf(": ") + 2);
  if (own.startsWith(APPSTORE)) return "appstore";
  if (own === HN) return "hn";
  if (own === CAREERS) return "careers";
  const page = PAGE_KINDS.find((kind) => own === PAGE_NAME[kind]);
  if (page) return page;
  return PAGE_KINDS.some((kind) => own === SOURCE_WHAT.earlierCopy(kind)) ? "earlier_copy" : null;
}

/** The pages in an entry's sense: a page of a site as it is, an earlier copy of one, or a careers page. Lists of reviews and comments are not pages. */
export const isPage = (what: string) => {
  const kind = sourceKindOf(what);
  return kind !== null && kind !== "appstore" && kind !== "hn";
};

/**
 * What a report's list of things read is made of (RR-31): the pages (a page as it is, an earlier copy of one, a careers page) and the lists (the App Store reviews of one country, the Hacker News comments). The three numbers
 * `pages + lists + other` always add up to the entries of the list. `other` is an entry whose words no step writes: it is counted, never dropped, so that a label made from these numbers cannot be wrong.
 */
export function sourceCountsOf(used: readonly { what: string }[]): { pages: number; lists: number; other: number; total: number } {
  const pages = used.filter((s) => isPage(s.what)).length;
  const lists = used.filter((s) => {
    const kind = sourceKindOf(s.what);
    return kind === "appstore" || kind === "hn";
  }).length;
  return { pages, lists, other: used.length - pages - lists, total: used.length };
}
