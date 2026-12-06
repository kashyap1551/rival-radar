import { optionalSetting } from "../config";
import { createAppStoreClient } from "../sources/appstore";
import { createWebsiteReader } from "../sources/website";
import { CHECK_LIMIT, createRateLimiter } from "./rateLimit";
import type { ServeDeps } from "./serve";

// One limiter for the whole server process: it has to outlive the request that asks for it.
const checkLimiter = createRateLimiter(CHECK_LIMIT);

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
    checkLimiter,
  };
}
