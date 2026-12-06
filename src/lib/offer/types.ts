import type { Dropped, FactsCounts, PageKind } from "../facts/types";

// The offer (RR-06, part C1; docs/PRD.md section 5.4): the features a competitor's own product and pricing pages list, each one a claim with the words it rests on. Plain data,
// so that the browser can keep it (IndexedDB) like the facts.

/** One feature a page lists. `name` is short and lower case ("call recording"); `text` is the sentence about it; the quote was copied by code from the lines the AI cited. */
export type FeatureClaim = {
  name: string;
  text: string;
  quote: string;
  sourceUrl: string;
  capturedAt: string;
  page: PageKind;
  fromArchive: boolean;
  lines: [number, number];
  /** "fact": the support check said the quote states it. "reading": it says only part of it, or the check gave no answer. */
  kind: "fact" | "reading";
};

export type OfferOutcome = {
  competitor: string;
  domain: string;
  claims: FeatureClaim[];
  dropped: Dropped[];
  /** The same counts as the facts step; `movedToNotFound` is always 0 here. */
  counts: FactsCounts;
  notes: string[];
};
