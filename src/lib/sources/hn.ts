import { z } from "zod";
import { htmlLinks, htmlToText } from "./html";
import { createThrottle, fetchRaw, realClock, type Clock, type Fetcher, type Throttle } from "./http";

// Hacker News through its search API, no key (https://hn.algolia.com/api): /search is ordered by relevance, /search_by_date
// newest first; "tags" says which kinds (comma is "and", brackets are "or"); "numericFilters" bounds created_at_i (seconds).
// Writers' names are never kept.

/** `links`: what the comment links to, when it links to anything. Read to tell what it is about, and never saved: a link in a person's words may carry their name. */
export type HnItem = { id: string; type: "comment" | "story"; text: string; date: string; url: string; storyTitle: string; links?: string[] };

export type HnQuery = {
  query: string;
  from: Date;
  to: Date;
  kind?: "comment" | "story" | "both";
  sort?: "relevance" | "date";
  limit?: number;
};

const BASE = "https://hn.algolia.com/api/v1";
const HOST = "hn.algolia.com";

export function hnSearchUrl({ query, from, to, kind = "both", sort = "relevance", limit = 50 }: HnQuery): string {
  const seconds = (date: Date) => Math.floor(date.getTime() / 1000);
  const params = new URLSearchParams({
    query,
    tags: kind === "both" ? "(story,comment)" : kind,
    numericFilters: `created_at_i>${seconds(from)},created_at_i<${seconds(to)}`,
    hitsPerPage: String(limit),
  });
  return `${BASE}/${sort === "date" ? "search_by_date" : "search"}?${params}`;
}

const hitSchema = z.object({
  objectID: z.string(),
  created_at: z.string(),
  comment_text: z.string().nullish(),
  story_text: z.string().nullish(),
  title: z.string().nullish(),
  story_title: z.string().nullish(),
});

export function parseHits(json: unknown): HnItem[] {
  const { hits } = z.object({ hits: z.array(z.unknown()) }).parse(json);
  return hits.flatMap((raw) => {
    const parsed = hitSchema.safeParse(raw);
    if (!parsed.success) return [];
    const hit = parsed.data;
    const comment = hit.comment_text ?? "";
    const text = comment ? htmlToText(comment) : [hit.title ?? "", htmlToText(hit.story_text ?? "")].filter(Boolean).join("\n");
    if (!text) return [];
    const links = htmlLinks(comment || (hit.story_text ?? ""));
    return [
      {
        id: hit.objectID,
        type: comment ? ("comment" as const) : ("story" as const),
        text,
        date: hit.created_at,
        url: `https://news.ycombinator.com/item?id=${encodeURIComponent(hit.objectID)}`,
        storyTitle: hit.story_title ?? hit.title ?? "",
        ...(links.length > 0 ? { links } : {}),
      },
    ];
  });
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Does the text really speak of this company? The search also finds look-alike words, so: the domain anywhere, or the name as a
 * whole word. A one-word name must be written with the same capitals, or "I cannot fathom it" would be about a product.
 */
export function mentions(text: string, competitor: { name: string; domain: string }): boolean {
  if (text.toLowerCase().includes(competitor.domain.toLowerCase())) return true;
  const name = competitor.name.trim();
  if (name.length < 3) return false;
  const exactCase = !/\s/.test(name);
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(name)}(?![\\p{L}\\p{N}])`, exactCase ? "u" : "iu").test(text);
}

export function createHnClient(options: { fetcher?: Fetcher; clock?: Clock; throttle?: Throttle; timeoutMs?: number; minIntervalMs?: number } = {}) {
  const fetcher: Fetcher = options.fetcher ?? ((input, init) => fetch(input, init));
  const throttle = options.throttle ?? createThrottle(options.clock ?? realClock);
  const timeoutMs = options.timeoutMs ?? 15_000;
  const minIntervalMs = options.minIntervalMs ?? 1_000;

  async function search(query: HnQuery): Promise<{ ok: true; items: HnItem[] } | { ok: false; reason: string }> {
    const response = await throttle(HOST, minIntervalMs, () => fetchRaw(fetcher, hnSearchUrl(query), { timeoutMs, accept: "application/json" }));
    if (!response.ok) return { ok: false, reason: response.failure };
    if (response.status !== 200) return { ok: false, reason: `Hacker News search answered ${response.status}` };
    try {
      return { ok: true, items: parseHits(JSON.parse(response.body)) };
    } catch {
      return { ok: false, reason: "Hacker News search sent an unknown answer" };
    }
  }

  /** What was said about a company, found by its domain and by its name, newest first. */
  async function findMentions(
    competitor: { name: string; domain: string },
    choice: { from: Date; to: Date; max: number; kind?: HnQuery["kind"] },
  ): Promise<{ items: HnItem[]; problems: string[] }> {
    const found = new Map<string, HnItem>();
    const problems: string[] = [];
    for (const [query, sort] of [
      [competitor.domain, "relevance"],
      [competitor.name, "relevance"],
      [competitor.name, "date"],
    ] as const) {
      const result = await search({ query, sort, from: choice.from, to: choice.to, kind: choice.kind, limit: 100 });
      if (!result.ok) {
        problems.push(result.reason);
        continue;
      }
      for (const item of result.items) {
        if (mentions([item.text, ...(item.links ?? [])].join(" "), competitor)) found.set(item.id, item);
      }
    }
    const items = [...found.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, choice.max);
    return { items, problems };
  }

  return { search, findMentions };
}

export type HnClient = ReturnType<typeof createHnClient>;
