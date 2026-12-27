import { createCodeLock } from "../access/lockout";
import { claudeSender } from "../ai/anthropicSdk";
import { aiProvider, thinkingProvider } from "../ai/setting";
import { optionalSetting } from "../config";
import { createAppStoreClient } from "../sources/appstore";
import { createHnClient } from "../sources/hn";
import { createJobBoardClient } from "../sources/jobBoards";
import { createWebsiteReader } from "../sources/website";
import { createMemoryCache } from "../sources/cache";
import { createWaybackClient } from "../sources/wayback";
import { HISTORY_ARCHIVE } from "../history/serve";
import { battlecardsDailyCap, briefsDailyCap, createBattlecardsCap, createDailyCap, createRecheckCap, rechecksDailyCap, reportsDailyCap } from "./dailyCap";
import { BATTLECARDS_LIMIT, CHECK_LIMIT,createRateLimiter, FACTS_LIMIT, HISTORY_LIMIT, LESSONS_LIMIT, OFFER_LIMIT, PAGES_LIMIT, PROPOSE_LIMIT, REVIEWS_LIMIT, SELLING_LIMIT, TAGS_LIMIT, VERDICT_LIMIT } from "./rateLimit";
import type { ServeDeps } from "./serve";

/**
 * The archive's answers for the history route live as long as the server process, so that the second and later requests for one competitor (one for each
 * pair asked about, RR-05) find the copies the first one read, and do not read the archive again. The most entries kept is 600 (a competitor needs about 20).
 */
const historyArchiveCache = createMemoryCache(600);

/**
 * The two ways the server asks the web archive (RR-65). One function, so that a test builds them exactly as a request does: with a different transport and clock only, never with a
 * fetch of its own. The archive refuses Node's built-in `fetch` (see `createArchiveFetcher`), and a test that put its own fetch here would never see that.
 */
export function archiveClients(extra: Pick<NonNullable<Parameters<typeof createWaybackClient>[0]>, "transport" | "clock" | "throttle"> = {}) {
  return {
    // The archive is asked once and gently by the pages route: a route lives 60 seconds, and a server has no disk to keep answers on.
    wayback: createWaybackClient({ cache: createMemoryCache(), timeoutMs: 8_000, retryDelaysMs: [], ...extra }),
    historyWayback: createWaybackClient({ cache: historyArchiveCache, timeoutMs: HISTORY_ARCHIVE.timeoutMs, retryDelaysMs: [...HISTORY_ARCHIVE.retryDelaysMs], ...extra }),
  };
}

// One limiter for the whole server process: it has to outlive the request that asks for it.
const proposeLimiter = createRateLimiter(PROPOSE_LIMIT);
const checkLimiter = createRateLimiter(CHECK_LIMIT);
const pagesLimiter = createRateLimiter(PAGES_LIMIT);
const factsLimiter = createRateLimiter(FACTS_LIMIT);
const historyLimiter = createRateLimiter(HISTORY_LIMIT);
const reviewsLimiter = createRateLimiter(REVIEWS_LIMIT);
const tagsLimiter = createRateLimiter(TAGS_LIMIT);
const lessonsLimiter = createRateLimiter(LESSONS_LIMIT);
const offerLimiter = createRateLimiter(OFFER_LIMIT);
const sellingLimiter = createRateLimiter(SELLING_LIMIT);
const verdictLimiter = createRateLimiter(VERDICT_LIMIT);
const battlecardsLimiter = createRateLimiter(BATTLECARDS_LIMIT);
// Wrong access codes, the day's full reports and the day's free briefs, counted in this server's memory (RR-11, parts C1 and C4; RR-12, part B): each server counts for itself, so on Vercel none is exact.
const codeLock = createCodeLock();
const dailyCap = createDailyCap();
const briefsCap = createDailyCap();
const recheckCap = createRecheckCap();
const battlecardsCap = createBattlecardsCap();

/** The real parts, read from the environment when a request comes in. The keys are never put into a message. */
export function realServeDeps(env: Record<string, string | undefined> = process.env): ServeDeps {
  const anthropicKey = optionalSetting("ANTHROPIC_API_KEY", env);
  return {
    accessCode: optionalSetting("ACCESS_CODE", env),
    groqKey: optionalSetting("GROQ_API_KEY", env),
    tavilyKey: optionalSetting("TAVILY_API_KEY", env),
    openrouterKey: optionalSetting("OPENROUTER_API_KEY", env),
    thinking: thinkingProvider(env),
    aiProvider: aiProvider(env),
    claude: anthropicKey ? claudeSender(anthropicKey) : undefined,
    // New for each request: robots.txt rules are read afresh. The reader connects only to public addresses (src/lib/sources/safeFetch.ts).
    web: createWebsiteReader(),
    // New for each request, like the reader: Apple's limit is about 20 searches a minute, and the client spaces its own.
    appStore: createAppStoreClient(),
    // New for each request too: Hacker News is asked at most once a second.
    hn: createHnClient(),
    // The three hiring services' public lists, asked at most once a second each.
    jobBoards: createJobBoardClient(),
    proposeLimiter,
    checkLimiter,
    pagesLimiter,
    factsLimiter,
    historyLimiter,
    reviewsLimiter,
    tagsLimiter,
    lessonsLimiter,
    offerLimiter,
    sellingLimiter,
    verdictLimiter,
    battlecardsLimiter,
    battlecardsCap,
    battlecardsDailyCap: battlecardsDailyCap(env),
    codeLock,
    dailyCap,
    reportsDailyCap: reportsDailyCap(env),
    briefsCap,
    briefsDailyCap: briefsDailyCap(env),
    recheckCap,
    rechecksDailyCap: rechecksDailyCap(env),
    ...archiveClients(),
  };
}
