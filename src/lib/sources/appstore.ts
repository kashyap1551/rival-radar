import { z } from "zod";
import { isOnDomain } from "./address";
import { createThrottle, fetchRaw, isRedirect, realClock, type Clock, type Fetcher, type Throttle } from "./http";

// The App Store: find a competitor's app with iTunes Search, confirm it with Lookup
// (https://performance-partners.apple.com/search-api: about 20 searches a minute), and read Apple's public customer-reviews feed
// (JSON, 50 reviews a page, 10 pages at most). Reviewers' names are never kept.

export type AppInfo = {
  id: number;
  name: string;
  seller: string;
  sellerUrl: string;
  bundleId: string;
  ratingCount: number;
};

export type Review = { id: string; rating: number; title: string; text: string; date: string; version: string };

export type MatchedBy = "domain" | "name";

export const MAX_REVIEWS = 500;
export const REVIEWS_PER_PAGE = 50;
const HOST = "itunes.apple.com";

const appSchema = z.object({
  trackId: z.number(),
  trackName: z.string(),
  sellerName: z.string().default(""),
  sellerUrl: z.string().default(""),
  bundleId: z.string().default(""),
  userRatingCount: z.number().default(0),
});

export function parseApps(json: unknown): AppInfo[] {
  const { results } = z.object({ results: z.array(z.unknown()) }).parse(json);
  return results.flatMap((result) => {
    const app = appSchema.safeParse(result);
    if (!app.success) return [];
    const { trackId, trackName, sellerName, sellerUrl, bundleId, userRatingCount } = app.data;
    return [{ id: trackId, name: trackName, seller: sellerName, sellerUrl, bundleId, ratingCount: userRatingCount }];
  });
}

const squash = (text: string) => text.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** The words of a name, lower case, without accents or marks: "Tally.ERP 9" is tally, erp, 9. */
const wordsOf = (text: string): string[] =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/**
 * The ways a product's name may be written, as lists of words (RR-04, rule 6): "Notewell.ai" is also "Notewell", and "Tally.ERP 9" is also
 * "Tally". The maker's domain is NOT a way of writing the name: "zoho" would also be "Zoho Books".
 */
function productForms(product: string): string[][] {
  const forms = [product, product.replace(/\s*\.(ai|io|com|in|app|co)\b/i, ""), product.replace(/\s+(app|ai|software)$/i, ""), product.split(".")[0]];
  const seen = new Set<string>();
  return forms
    .map(wordsOf)
    .filter((words) => squash(words.join("")).length >= 3)
    .filter((words) => !seen.has(words.join(" ")) && !!seen.add(words.join(" ")));
}

/** Does the list of words hold the other list, whole words next to each other? "TallyIra" does not hold "tally"; "Zoho Books" does not hold "zoho invoice". */
const holds = (words: readonly string[], wanted: readonly string[]): boolean => wanted.length > 0 && words.some((_, at) => wanted.every((word, i) => words[at + i] === word));

/** The words that a legal name adds to a company's name. */
const LEGAL = ["inc", "llc", "ltd", "limited", "pvt", "private", "corp", "corporation", "co", "company", "gmbh", "plc", "sa", "ag", "llp", "lp", "technologies", "technology", "software", "labs"];

/** Is this seller the company? Its name, without the words of its legal form, is the company's name: "Notewell Inc." is, "Notewell Garden Club" is not. */
function sellerIsCompany(seller: string, names: readonly string[]): boolean {
  let rest = squash(seller);
  const wanted = new Set(names.map(squash).filter((name) => name.length >= 3));
  for (let more = true; more; ) {
    if (wanted.has(rest)) return true;
    const word = LEGAL.find((legal) => rest.length > legal.length && rest.endsWith(legal));
    more = word !== undefined;
    if (word) rest = rest.slice(0, -word.length);
  }
  return false;
}

/**
 * Is this app the competitor's product? Strict on purpose: another product's reviews under a competitor's name would be a false claim
 * (RR-04, rule 6). Both must hold: the app's NAME holds the product's name, and its SELLER is the competitor, shown by its address or its
 * bundle id being on the competitor's domain, or by its name being the company's. A product of the same maker with another name is not it
 * ("Zoho Books" is not "Zoho Invoice"), and a name inside a longer word is not it ("TallyIra" is not "Tally").
 * The answer says how the seller was matched.
 */
export function matchApp(app: AppInfo, competitor: { name: string; domain: string; company?: string }): MatchedBy | null {
  const title = wordsOf(app.name);
  if (!productForms(competitor.name).some((form) => holds(title, form))) return null;

  if (app.sellerUrl) {
    try {
      if (isOnDomain(new URL(app.sellerUrl).hostname, competitor.domain)) return "domain";
    } catch {
      // An unreadable seller address proves nothing.
    }
  }
  const reversed = competitor.domain.split(".").reverse().join(".").toLowerCase();
  const bundle = app.bundleId.toLowerCase();
  if (bundle === reversed || bundle.startsWith(`${reversed}.`)) return "domain";

  // The company's own name: what was proposed, the name of the product without its ending, and the domain's first label.
  const names = [competitor.company ?? "", ...productForms(competitor.name).map((words) => words.join("")), competitor.domain.split(".")[0], competitor.domain.replace(/^www\./, "")];
  return sellerIsCompany(app.seller, names) ? "name" : null;
}

const labelled = z.object({ label: z.string() });
const entrySchema = z.object({
  id: labelled,
  "im:rating": labelled,
  "im:version": labelled.optional(),
  title: labelled.optional(),
  content: labelled,
  updated: labelled,
});

/** One page of the reviews feed. A page with one review holds an object instead of a list; a page past the end holds nothing. */
export function parseReviews(json: unknown): Review[] {
  const { feed } = z.object({ feed: z.object({ entry: z.unknown().optional() }) }).parse(json);
  const entries = feed.entry === undefined ? [] : Array.isArray(feed.entry) ? feed.entry : [feed.entry];
  return entries.flatMap((raw) => {
    // Anything without a star rating (the feed has described the app itself that way) is not a review.
    const entry = entrySchema.safeParse(raw);
    if (!entry.success) return [];
    const rating = Number(entry.data["im:rating"].label);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return [];
    return [
      {
        id: entry.data.id.label,
        rating,
        title: entry.data.title?.label.trim() ?? "",
        text: entry.data.content.label.trim(),
        date: entry.data.updated.label,
        version: entry.data["im:version"]?.label ?? "",
      },
    ];
  });
}

export const searchUrl = (name: string, country: string) =>
  `https://${HOST}/search?${new URLSearchParams({ term: name, country: country.toLowerCase(), media: "software", entity: "software", limit: "10" })}`;
/** A search for products by what they do, not by name: more results than a search for one name. */
export const discoverUrl = (term: string, country: string) =>
  `https://${HOST}/search?${new URLSearchParams({ term, country: country.toLowerCase(), media: "software", entity: "software", limit: "25" })}`;
export const lookupUrl = (id: number, country: string) => `https://${HOST}/lookup?${new URLSearchParams({ id: String(id), country: country.toLowerCase() })}`;
export const reviewsFeedUrl = (country: string, appId: number, page: number) =>
  `https://${HOST}/${country.toLowerCase()}/rss/customerreviews/page=${page}/id=${appId}/sortby=mostrecent/json`;
export const reviewsPageUrl = (country: string, appId: number) => `https://apps.apple.com/${country.toLowerCase()}/app/id${appId}?see-all=reviews`;

export type AppSearch =
  | { status: "found"; app: AppInfo; matchedBy: MatchedBy }
  /** `considered`: the apps the search found and passed over, as "name (seller)", so that a reader can see why none was taken. */
  | { status: "not_found"; considered: string[] }
  | { status: "unavailable"; reason: string };

export function createAppStoreClient(
  options: { fetcher?: Fetcher; clock?: Clock; throttle?: Throttle; timeoutMs?: number; searchIntervalMs?: number; feedIntervalMs?: number } = {},
) {
  const fetcher: Fetcher = options.fetcher ?? ((input, init) => fetch(input, init));
  const throttle = options.throttle ?? createThrottle(options.clock ?? realClock);
  const timeoutMs = options.timeoutMs ?? 15_000;
  const searchIntervalMs = options.searchIntervalMs ?? 3_100;
  const feedIntervalMs = options.feedIntervalMs ?? 1_000;

  async function getJson(url: string, intervalMs: number): Promise<{ ok: true; json: unknown } | { ok: false; reason: string }> {
    let address = url;
    for (let hop = 0; hop <= 3; hop++) {
      const response = await throttle(HOST, intervalMs, () => fetchRaw(fetcher, address, { timeoutMs, accept: "application/json" }));
      if (!response.ok) return { ok: false, reason: response.failure };
      if (isRedirect(response.status)) {
        const next = new URL(response.headers.get("location") ?? "", address);
        if (next.hostname !== HOST || next.protocol !== "https:") return { ok: false, reason: "redirected elsewhere" };
        address = next.toString();
        continue;
      }
      if (response.status < 200 || response.status >= 300) return { ok: false, reason: `Apple answered ${response.status}` };
      try {
        return { ok: true, json: JSON.parse(response.body) };
      } catch {
        return { ok: false, reason: "Apple's answer was not JSON" };
      }
    }
    return { ok: false, reason: "too many redirects" };
  }

  async function apps(url: string): Promise<{ ok: true; apps: AppInfo[] } | { ok: false; reason: string }> {
    const got = await getJson(url, searchIntervalMs);
    if (!got.ok) return got;
    try {
      return { ok: true, apps: parseApps(got.json) };
    } catch {
      return { ok: false, reason: "Apple's answer had an unknown shape" };
    }
  }

  async function findApp(competitor: { name: string; domain: string }, country: string): Promise<AppSearch> {
    const searched = await apps(searchUrl(competitor.name, country));
    if (!searched.ok) return { status: "unavailable", reason: searched.reason };
    const candidates = searched.apps
      .map((app) => ({ app, matchedBy: matchApp(app, competitor) }))
      .filter((c): c is { app: AppInfo; matchedBy: MatchedBy } => c.matchedBy !== null)
      // A domain match beats a name match; among equals the most rated app is the main one.
      .sort((a, b) => (a.matchedBy === b.matchedBy ? b.app.ratingCount - a.app.ratingCount : a.matchedBy === "domain" ? -1 : 1));
    const considered = searched.apps.slice(0, 10).map((app) => `${app.name} (${app.seller || "no seller named"})`);
    if (candidates.length === 0) return { status: "not_found", considered };

    const confirmed = await apps(lookupUrl(candidates[0].app.id, country));
    if (!confirmed.ok) return { status: "unavailable", reason: confirmed.reason };
    const app = confirmed.apps.find((a) => a.id === candidates[0].app.id);
    const matchedBy = app ? matchApp(app, competitor) : null;
    return app && matchedBy ? { status: "found", app, matchedBy } : { status: "not_found", considered };
  }

  /** The newest reviews, up to `max` (500 at most). If a later page fails, what was read so far is kept and the problem named. */
  async function readReviews(appId: number, country: string, max: number): Promise<{ reviews: Review[]; pagesRead: number; problem?: string }> {
    const wanted = Math.min(Math.max(0, Math.floor(max)), MAX_REVIEWS);
    const reviews = new Map<string, Review>();
    let pagesRead = 0;
    for (let page = 1; page <= MAX_REVIEWS / REVIEWS_PER_PAGE && reviews.size < wanted; page++) {
      const got = await getJson(reviewsFeedUrl(country, appId, page), feedIntervalMs);
      let found: Review[];
      try {
        if (!got.ok) throw new Error(got.reason);
        found = parseReviews(got.json);
      } catch (error) {
        const reason = got.ok ? "Apple's answer had an unknown shape" : (error as Error).message;
        return { reviews: [...reviews.values()].slice(0, wanted), pagesRead, problem: `Reviews unavailable from page ${page}: ${reason}` };
      }
      pagesRead++;
      const before = reviews.size;
      for (const review of found) reviews.set(review.id, review);
      if (found.length < REVIEWS_PER_PAGE || reviews.size === before) break;
    }
    return { reviews: [...reviews.values()].slice(0, wanted), pagesRead };
  }

  /** The apps that a search term finds in one country's store (RR-02). Never throws: a search that fails says why. */
  const discover = (term: string, country: string) => apps(discoverUrl(term, country));

  return { findApp, readReviews, discover };
}

export type AppStoreClient = ReturnType<typeof createAppStoreClient>;
