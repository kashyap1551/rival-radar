import { checkAddress, isOnDomain, siteKey } from "./address";
import { readHtml, type PageContent } from "./html";
import { createThrottle, fetchRaw, isRedirect, realClock, type Clock, type Fetcher, type Throttle } from "./http";
import { pathAllowed, rulesFor, type RobotsRule } from "./robots";
import { realResolver, resolvePublic, type Resolver } from "./resolve";
import { createSafeFetcher } from "./safeFetch";
import { isNotProductPath } from "./notProduct";

// A competitor's own website, read politely: robots.txt is obeyed, one request a second per site, 10 seconds each.

export type Page = PageContent & { url: string; finalUrl: string; status: number; fetchedAt: string; truncated: boolean };

export type PageFailure =
  | "unsafe_address"
  | "robots"
  | "blocked"
  | "not_found"
  | "http_error"
  | "timeout"
  | "network"
  | "not_html"
  | "too_many_redirects";

export type PageResult = { ok: true; page: Page } | { ok: false; url: string; reason: PageFailure; status?: number };

export type PageKind = "pricing" | "features" | "careers" | "updates";

export type Found = { page: Page | null; tried: { url: string; reason: PageFailure | "not_this_page" }[] };

const MAX_REDIRECTS = 5;

const KINDS: Record<PageKind, { text: RegExp; path: RegExp; common: string[]; mayBeElsewhere?: boolean }> = {
  pricing: { text: /\b(pricing|plans|prices?)\b/i, path: /\/(pricing|plans|price|prices)(\/|\.|$)/i, common: ["/pricing", "/plans", "/price"] },
  features: { text: /\b(features?|product|how it works)\b/i, path: /\/(features?|product|products|how-it-works)(\/|\.|$)/i, common: ["/features", "/product", "/products"] },
  careers: {
    text: /\b(careers?|jobs|we(['’]| a)re hiring|join (us|our team))\b/i,
    path: /\/(careers?|jobs|join-us)(\/|\.|$)/i,
    common: ["/careers", "/jobs", "/about/careers"],
    // Open roles are often listed on a hiring service's own address.
    mayBeElsewhere: true,
  },
  updates: {
    text: /\b(change ?log|what(['’])?s new|release notes|product updates|blog)\b/i,
    path: /\/(changelog|whats-new|what-s-new|release-notes|updates|blog)(\/|\.|$)/i,
    common: ["/changelog", "/whats-new", "/blog"],
  },
};

/** The links of the home page that look like the wanted page, best first. Pure. */
export function pageCandidates(kind: PageKind, home: Page): string[] {
  const rules = KINDS[kind];
  const homeUrl = new URL(home.finalUrl);
  const scored = new Map<string, number>();

  for (const link of home.links) {
    const url = new URL(link.url);
    const textMatches = rules.text.test(link.text);
    const here = isOnDomain(url.hostname, homeUrl.hostname);
    if (!here && !(rules.mayBeElsewhere && textMatches)) continue;
    if (here && url.pathname === homeUrl.pathname && siteKey(url.hostname) === siteKey(homeUrl.hostname)) continue;
    // A partner, careers, blog or legal page is never the pricing page or the features page, whatever its link says (RR-65). The careers and updates kinds look for such pages.
    if (here && (kind === "pricing" || kind === "features") && isNotProductPath(url.pathname)) continue;
    const pathMatches = rules.path.test(url.pathname);
    if (!pathMatches && !textMatches) continue;

    const depth = url.pathname.split("/").filter(Boolean).length;
    let score = (pathMatches ? 30 : 0) + (textMatches ? 20 : 0) - depth - (url.search ? 2 : 0);
    if (kind === "updates" && /changelog|new|release/i.test(url.pathname)) score += 5;
    scored.set(link.url, Math.max(score, scored.get(link.url) ?? -Infinity));
  }
  return [...scored].sort((a, b) => b[1] - a[1]).map(([url]) => url);
}

/**
 * A page whose text holds nothing but its title and its description (RR-61). The site draws such a page in the browser with a script, so the saved page has a body that is empty:
 * Otter's pages under /us/ were 490 kilobytes of script and 189 characters of text. Nothing on it can be quoted.
 */
export function hasNoBody(page: Pick<Page, "text" | "title" | "description" | "siteName">): boolean {
  const norm = (line: string) => line.replace(/\s+/g, " ").trim();
  const head = new Set([page.title, page.description, page.siteName ?? ""].map(norm));
  return page.text.split("\n").map(norm).filter(Boolean).every((line) => head.has(line));
}

export const looksMissing = (page: Page) => /\b(404|page not found|not found)\b/i.test(`${page.title}\n${page.headline}`);

type Robots = { kind: "rules"; rules: RobotsRule[] } | { kind: "unreachable"; reason: "timeout" | "network" | "http_error"; status?: number };

type Options = {
  /** Left out: the safe fetcher (src/lib/sources/safeFetch.ts), which connects only to public addresses. */
  fetcher?: Fetcher;
  /**
   * Where names point. Left out: the real lookup. With a fetcher handed in (tests) and no resolver, names are not looked up at all,
   * because that fetcher stands in for the whole network. `null` switches the look-up before each request off.
   */
  resolver?: Resolver | null;
  clock?: Clock;
  throttle?: Throttle;
  timeoutMs?: number;
  minIntervalMs?: number;
};

export function createWebsiteReader(options: Options = {}) {
  const resolver: Resolver | null = options.resolver !== undefined ? options.resolver : options.fetcher ? null : realResolver;
  const fetcher: Fetcher = options.fetcher ?? createSafeFetcher({ resolver: resolver ?? realResolver });
  const clock = options.clock ?? realClock;
  const throttle = options.throttle ?? createThrottle(clock);
  const timeoutMs = options.timeoutMs ?? 10_000;
  const minIntervalMs = options.minIntervalMs ?? 1_000;
  const robotsByOrigin = new Map<string, Promise<Robots>>();

  const request = (url: URL, accept: string, maxBytes?: number) =>
    // Every request to a website asks for English, so that a site that serves by language does not pick one for us (RR-01).
    throttle(siteKey(url.hostname), minIntervalMs, () => fetchRaw(fetcher, url.toString(), { timeoutMs, accept, acceptLanguage: "en", maxBytes }));

  /** Every address a name points to must be public, before each request (the connection checks again while connecting). */
  async function pointsAtPublic(hostname: string): Promise<"ok" | "unsafe_address" | "network"> {
    if (!resolver) return "ok";
    const resolved = await resolvePublic(resolver, hostname);
    return resolved.ok ? "ok" : resolved.reason;
  }

  async function loadRobots(origin: string): Promise<Robots> {
    let url = new URL("/robots.txt", origin);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const where = await pointsAtPublic(url.hostname);
      if (where === "network") return { kind: "unreachable", reason: "network" };
      if (where !== "ok") break;
      const response = await request(url, "text/plain,*/*", 500 * 1024);
      if (!response.ok) {
        if (response.unsafe) break;
        return { kind: "unreachable", reason: response.failure };
      }
      if (isRedirect(response.status)) {
        const next = checkAddress(new URL(response.headers.get("location") ?? "", url).toString());
        if (!next) break;
        url = next;
        continue;
      }
      if (response.status >= 200 && response.status < 300) return { kind: "rules", rules: rulesFor(response.body) };
      if (response.status >= 500) return { kind: "unreachable", reason: "http_error", status: response.status };
      break;
    }
    // 4xx, or redirects that lead nowhere: there is no robots.txt, so nothing is forbidden (RFC 9309, "unavailable").
    return { kind: "rules", rules: [] };
  }

  function robotsFor(origin: string): Promise<Robots> {
    let known = robotsByOrigin.get(origin);
    if (!known) {
      known = loadRobots(origin);
      robotsByOrigin.set(origin, known);
    }
    return known;
  }

  async function read(address: string): Promise<PageResult> {
    const fail = (reason: PageFailure, status?: number): PageResult => ({ ok: false, url: address, reason, status });
    let url = checkAddress(address);
    if (!url) return fail("unsafe_address");

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const where = await pointsAtPublic(url.hostname);
      if (where !== "ok") return fail(where);
      const robots = await robotsFor(url.origin);
      if (robots.kind === "unreachable") return fail(robots.reason, robots.status);
      if (!pathAllowed(robots.rules, `${url.pathname}${url.search}`)) return fail("robots");

      const response = await request(url, "text/html,application/xhtml+xml;q=0.9,text/plain;q=0.5");
      if (!response.ok) return fail(response.unsafe ? "unsafe_address" : response.failure);
      const { status } = response;
      if (isRedirect(status)) {
        let next: URL | null;
        try {
          next = checkAddress(new URL(response.headers.get("location") ?? "", url).toString());
        } catch {
          next = null;
        }
        if (!next) return fail("unsafe_address", status);
        url = next;
        continue;
      }
      if (status === 401 || status === 403 || status === 429 || status === 451) return fail("blocked", status);
      if (status === 404 || status === 410) return fail("not_found", status);
      if (status < 200 || status >= 300) return fail("http_error", status);

      const type = response.headers.get("content-type") ?? "";
      if (type && !/text\/html|application\/xhtml|text\/plain/i.test(type)) return fail("not_html", status);

      const content = readHtml(response.body, url.toString());
      return {
        ok: true,
        page: { ...content, url: address, finalUrl: url.toString(), status, fetchedAt: new Date(clock.now()).toISOString(), truncated: response.truncated },
      };
    }
    return fail("too_many_redirects");
  }

  /**
   * Does the site's robots.txt let our reader read this address? Used before the web archive is asked for the address too (RR-01, answer 3).
   * A robots.txt that cannot be reached forbids nothing here: the same rule as for a page that fails in another way.
   */
  async function allowed(address: string): Promise<boolean> {
    const url = checkAddress(address);
    if (!url) return false;
    const robots = await robotsFor(url.origin);
    return robots.kind === "unreachable" ? true : pathAllowed(robots.rules, `${url.pathname}${url.search}`);
  }

  /** Looks for the page of one kind: first the best links of the home page, then the usual paths. */
  async function find(kind: PageKind, home: Page): Promise<Found> {
    const origin = new URL(home.finalUrl).origin;
    const fromLinks = pageCandidates(kind, home).slice(0, 3);
    const guesses = KINDS[kind].common.map((path) => new URL(path, origin).toString());
    const addresses = [...new Set([...fromLinks, ...guesses])];
    const tried: Found["tried"] = [];

    for (const address of addresses) {
      const result = await read(address);
      if (!result.ok) {
        tried.push({ url: address, reason: result.reason });
        continue;
      }
      const { page } = result;
      // A site that answers every path with its home page, or with a friendly "not found", has no such page.
      if (page.finalUrl === home.finalUrl || page.text === home.text || looksMissing(page)) {
        tried.push({ url: address, reason: "not_this_page" });
        continue;
      }
      return { page, tried };
    }
    return { page: null, tried };
  }

  /** The home page of a domain. If the bare domain cannot be reached at all, "www." is tried too. */
  async function readHome(domain: string): Promise<PageResult> {
    const first = await read(`https://${domain}/`);
    if (first.ok || (first.reason !== "network" && first.reason !== "timeout")) return first;
    const second = await read(`https://www.${domain}/`);
    return second.ok ? second : first;
  }

  /**
   * The home page once more after "no answer" (RR-07, part B5). A robots.txt that could not be reached is remembered like any other (so that one slow site does not cost
   * every page 10 seconds), and that memory would answer the second try without asking the site again: it is forgotten first, for the bare domain and its "www." form.
   */
  async function readHomeAgain(domain: string): Promise<PageResult> {
    for (const origin of [`https://${domain}`, `https://www.${domain}`]) {
      const known = robotsByOrigin.get(origin);
      if (!known) continue;
      const robots = await known;
      if (robots.kind === "unreachable" && (robots.reason === "timeout" || robots.reason === "network")) robotsByOrigin.delete(origin);
    }
    return readHome(domain);
  }

  return { read, find, readHome, readHomeAgain, allowed };
}

export type WebsiteReader = ReturnType<typeof createWebsiteReader>;

/** Does somebody answer at this domain? A site that turns our reader away is still there. */
export function domainAnswers(result: PageResult): boolean {
  return result.ok || result.reason === "blocked" || result.reason === "robots" || result.reason === "not_html";
}
