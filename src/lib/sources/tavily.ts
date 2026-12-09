import { z } from "zod";
import { logFault } from "../ai/log";
import type { Fetcher } from "./http";

// Tavily search (https://docs.tavily.com/documentation/api-reference/endpoint/search): optional, only to find extra competitor
// candidates. POST https://api.tavily.com/search with "Authorization: Bearer <key>"; the answer holds "results" with title, url and
// content. A basic search costs 1 of the 1,000 free credits a month. With no key nothing here is called. The key is handed in.

export const TAVILY_URL = "https://api.tavily.com/search";

const answerSchema = z.object({ results: z.array(z.object({ title: z.string().default(""), url: z.string(), content: z.string().default("") })) });

export type Candidate = { title: string; url: string; snippet: string };

export type TavilyResult = { ok: true; candidates: Candidate[] } | { ok: false; reason: string };

export function createTavilyClient(options: { apiKey: string; fetcher?: Fetcher; timeoutMs?: number }) {
  const fetcher: Fetcher = options.fetcher ?? ((input, init) => fetch(input, init));
  const timeoutMs = options.timeoutMs ?? 15_000;

  /** Up to `limit` candidates for a search. Never throws: a search that fails is a note, and the AI's own list is used alone. */
  async function search(query: string, limit = 8): Promise<TavilyResult> {
    let response: Response;
    try {
      response = await fetcher(TAVILY_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${options.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.slice(0, 380), search_depth: "basic", max_results: limit, include_answer: false }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      return { ok: false, reason: "The search service could not be reached." };
    }
    if (response.status === 401 || response.status === 403) {
      // Which setting to look at is for whoever runs the site, not for the note on the page (RR-23).
      logFault("search_key_refused", { status: response.status });
      return { ok: false, reason: "The search service refused the key." };
    }
    if (response.status === 429 || response.status === 432 || response.status === 433) return { ok: false, reason: "The search service's monthly allowance is used up." };
    if (!response.ok) return { ok: false, reason: `The search service answered ${response.status}.` };
    const body = (await response.json().catch(() => null)) as unknown;
    const parsed = answerSchema.safeParse(body);
    if (!parsed.success) return { ok: false, reason: "The search service sent an answer we could not read." };
    return {
      ok: true,
      candidates: parsed.data.results.slice(0, limit).map((r) => ({ title: r.title.slice(0, 120), url: r.url, snippet: r.content.replace(/\s+/g, " ").slice(0, 180) })),
    };
  }

  return { search };
}

export type TavilyClient = ReturnType<typeof createTavilyClient>;
