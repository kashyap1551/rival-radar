import { optionalSetting } from "../config";
import { createAppStoreClient } from "../sources/appstore";
import { createHnClient } from "../sources/hn";
import { createWebsiteReader } from "../sources/website";
import { createMemoryCache } from "../sources/cache";
import { createWaybackClient } from "../sources/wayback";
import { HISTORY_ARCHIVE } from "../history/serve";
import { CHECK_LIMIT, createRateLimiter, FACTS_LIMIT, HISTORY_LIMIT, PAGES_LIMIT, REVIEWS_LIMIT, TAGS_LIMIT } from "./rateLimit";
import type { ServeDeps } from "./serve";

// One limiter for the whole server process: it has to outlive the request that asks for it.
const checkLimiter = createRateLimiter(CHECK_LIMIT);
const pagesLimiter = createRateLimiter(PAGES_LIMIT);
const factsLimiter = createRateLimiter(FACTS_LIMIT);
const historyLimiter = createRateLimiter(HISTORY_LIMIT);
const reviewsLimiter = createRateLimiter(REVIEWS_LIMIT);
const tagsLimiter = createRateLimiter(TAGS_LIMIT);

/** The real parts, read from the environment when a request comes in. The keys are never put into a message. */
export function realServeDeps(env: Record<string, string | undefined> = process.env): ServeDeps {
  return {
    accessCode: optionalSetting("ACCESS_CODE", env),
    groqKey: optionalSetting("GROQ_API_KEY", env),
    tavilyKey: optionalSetting("TAVILY_API_KEY", env),
    // New for each request: robots.txt rules are read afresh. The reader connects only to public addresses (src/lib/sources/safeFetch.ts).
    web: createWebsiteReader(),
    // New for each request, like the reader: Apple's limit is about 20 searches a minute, and the client spaces its own.
    appStore: createAppStoreClient(),
    // New for each request too: Hacker News is asked at most once a second.
    hn: createHnClient(),
    checkLimiter,
    pagesLimiter,
    factsLimiter,
    historyLimiter,
    reviewsLimiter,
    tagsLimiter,
    // The archive is asked once and gently: a route lives 60 seconds, and a server has no disk to keep answers on.
    wayback: createWaybackClient({ cache: createMemoryCache(), timeoutMs: 8_000, retryDelaysMs: [] }),
    historyWayback: createWaybackClient({ cache: createMemoryCache(), timeoutMs: HISTORY_ARCHIVE.timeoutMs, retryDelaysMs: [...HISTORY_ARCHIVE.retryDelaysMs] }),
  };
}
