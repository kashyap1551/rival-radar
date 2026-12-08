import type { Country } from "../report/types";
import { tellingWords } from "../text/words";
import { checkAddress, isOnDomain, normalizeDomain } from "../sources/address";
import type { AppInfo, AppStoreClient } from "../sources/appstore";
import type { AppStoreNote, SourceNote } from "./types";
import type { RawCompetitor } from "./check";

// Real candidates from evidence (RR-02, part B1): the App Store is searched, for each chosen country, with the short search terms the
// AI wrote in its propose answer. The apps whose seller gives a domain become candidates, in the order the store's search gives them
// (its own relevance, RR-03 answer 1: rating count is not a sign of a competitor), and are merged with the AI's proposals by domain.
// Nothing here calls the AI.

/** The most searches one propose step makes: Apple allows about 20 a minute, and each is spaced 3 seconds apart. */
export const MAX_SEARCHES = 6;
/** The most candidates kept, the store's most relevant first. */
export const KEEP_CANDIDATES = 15;

export type AppCandidate = {
  appId: number;
  /** The product's name as the store shows it, without its tagline: "Vyapar: Invoice Maker" is "Vyapar". */
  name: string;
  seller: string;
  domain: string;
  /** The seller's address when it is a page on its own domain, else the home page. */
  productPage: string;
  ratingCount: number;
  country: Country;
  /** The app's page in the store. */
  url: string;
};

export type Found = { country: Country; app: AppInfo };

/** The terms the AI gave, tidied: at most 3, each 2 to 40 characters, no repeats. */
export function tidyTerms(terms: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of terms) {
    const term = raw.replace(/\s+/g, " ").trim();
    const key = term.toLowerCase();
    if (term.length < 2 || term.length > 40 || seen.has(key)) continue;
    seen.add(key);
    out.push(term);
    if (out.length === 3) break;
  }
  return out;
}

/** Which searches to make: each term in each country, the first terms first, at most MAX_SEARCHES. */
export function searchPlan(terms: readonly string[], countries: readonly Country[]): { term: string; country: Country }[] {
  return terms.flatMap((term) => countries.map((country) => ({ term, country }))).slice(0, MAX_SEARCHES);
}

/** "Vyapar: Invoice Maker & GST Billing" → "Vyapar". */
export const appName = (app: Pick<AppInfo, "name">): string => app.name.split(/:|\||\(| [-–—] |[–—]/)[0].trim() || app.name.trim();

/** The stores' own addresses: a seller who gives one has not given a website of their own. */
const STORE_DOMAINS = new Set(["apps.apple.com", "itunes.apple.com"]);

function domainOf(sellerUrl: string): { domain: string; page: string } | null {
  if (!sellerUrl.trim()) return null;
  const address = checkAddress(/^[a-z][a-z0-9+.-]*:\/\//i.test(sellerUrl.trim()) ? sellerUrl.trim() : `https://${sellerUrl.trim()}`);
  if (!address) return null;
  const domain = normalizeDomain(address.hostname);
  if (!domain || STORE_DOMAINS.has(domain)) return null;
  address.hash = "";
  // Sellers add campaign tags to the address they give the store; they say nothing about the page.
  for (const key of [...address.searchParams.keys()]) if (key.toLowerCase().startsWith("utm_")) address.searchParams.delete(key);
  return { domain, page: address.toString() };
}

/**
 * The apps found, as candidates, in the order given (the store's own order): one for each domain, its first app, at most `keep`. A rating
 * count is carried to be shown, never to rank. Pure.
 */
export function candidatesFrom(found: readonly Found[], keep = KEEP_CANDIDATES): AppCandidate[] {
  const byDomain = new Map<string, AppCandidate>();
  for (const { country, app } of found) {
    const where = domainOf(app.sellerUrl);
    if (!where) continue;
    const page = isOnDomain(new URL(where.page).hostname, where.domain) ? where.page : `https://${where.domain}/`;
    const candidate: AppCandidate = {
      appId: app.id,
      name: appName(app),
      seller: app.seller.trim(),
      domain: where.domain,
      productPage: page,
      ratingCount: app.ratingCount,
      country,
      url: `https://apps.apple.com/${country.toLowerCase()}/app/id${app.id}`,
    };
    if (!byDomain.has(where.domain)) byDomain.set(where.domain, candidate);
  }
  return [...byDomain.values()].slice(0, keep);
}

/** The results of several searches in one list: the first result of every search, then the second of every search, and so on. Pure. */
export function interleave<T>(lists: readonly (readonly T[])[]): T[] {
  const out: T[] = [];
  for (let rank = 0; lists.some((list) => rank < list.length); rank++) for (const list of lists) if (rank < list.length) out.push(list[rank]);
  return out;
}

export type CandidateSearch = { candidates: AppCandidate[]; problems: string[] };

/** Searches the App Store one search after another (the client spaces them) and keeps the store's most relevant candidates. Never throws. */
export async function findCandidates(appStore: Pick<AppStoreClient, "discover">, terms: readonly string[], countries: readonly Country[]): Promise<CandidateSearch> {
  const lists: Found[][] = [];
  const problems = new Set<string>();
  for (const { term, country } of searchPlan(tidyTerms(terms), countries)) {
    const result = await appStore.discover(term, country);
    if (!result.ok) problems.add(`The App Store search did not answer: ${result.reason}.`);
    else lists.push(result.apps.map((app) => ({ country, app })));
  }
  return { candidates: candidatesFrom(interleave(lists)), problems: [...problems] };
}

export const appStoreNote = (candidate: AppCandidate): AppStoreNote => ({ name: candidate.name, ratingCount: candidate.ratingCount, url: candidate.url });

/** How a listing is named among a step's sources. */
export const APP_STORE_LISTING = "App Store listing";

export const appStoreSource = (note: AppStoreNote): SourceNote => ({ url: note.url, what: APP_STORE_LISTING });

/**
 * Words that many unrelated apps carry in their names, so that sharing one with the idea says nothing (RR-14, part E4): "tickets" is a concert app as much as a help desk. The
 * small words and the words that fit any product are left out already (src/lib/text/words.ts: app, pro, free, mobile and the like).
 */
export const STORE_COMMON_WORDS: ReadonlySet<string> = new Set(
  "ticket tickets event events card cards pay payment payments money shop shopping store market book books call calls chat mail note notes list lists time day daily home work office order orders manage manager management maker hub desk go live now plus lite premium inc ltd llc gmbh pvt limited technologies technology tech labs studio studios solutions group global".split(" "),
);

/** Whether an app's name or seller shares a telling word with the idea. */
export function sharesAWord(candidate: Pick<AppCandidate, "name" | "seller">, idea: string): boolean {
  const wanted = tellingWords(idea, STORE_COMMON_WORDS);
  return [...tellingWords(`${candidate.name} ${candidate.seller}`, STORE_COMMON_WORDS)].some((word) => wanted.has(word));
}

export type Merged = {
  /** The AI's competitors, then the products only the App Store found, each as the code will check it. */
  raws: RawCompetitor[];
  /** The App Store note for each domain the App Store found, whoever named it first. */
  notes: Map<string, AppStoreNote>;
};

/**
 * Merges the candidates with the AI's competitors by domain. A candidate the AI also named only adds its App Store note; one that only
 * the App Store found becomes a competitor of its own (origin "app_store"). At most `room` of those are added. When the idea is given, one that only the store found is added only
 * when its name or seller shares a telling word with it (RR-14, part E4). Pure.
 */
export function mergeCandidates(ai: readonly RawCompetitor[], candidates: readonly AppCandidate[], room: number, idea?: string): Merged {
  const have = new Set(ai.map((raw) => normalizeDomain(raw.domain) ?? raw.domain.trim().toLowerCase()));
  const notes = new Map<string, AppStoreNote>();
  const added: RawCompetitor[] = [];
  for (const candidate of candidates) {
    notes.set(candidate.domain, appStoreNote(candidate));
    if (have.has(candidate.domain) || added.length >= room || (idea !== undefined && !sharesAWord(candidate, idea))) continue;
    added.push({
      company: candidate.seller || candidate.name,
      product: candidate.name,
      domain: candidate.domain,
      productPage: candidate.productPage,
      reason: `Found in the App Store (${candidate.ratingCount.toLocaleString("en-US")} ratings).`,
      origin: "app_store",
    });
  }
  return { raws: [...ai, ...added], notes };
}
