import { z } from "zod";
import { createBudget } from "../ai/budget";
import { createGroqClient } from "../ai/groq";
import { Ledger, tokensOf } from "../ai/ledger";
import { bodyOf, claudeFor, fail, guard, NOT_USABLE, send, stopped, tooMany, NOT_SET_UP, type ServeDeps } from "../intake/serve";
import { TOKEN_CAP } from "../intake/types";
import { COUNTRIES } from "../report/types";
import { within } from "../intake/within";
import { RECHECKS_USED_UP } from "../intake/dailyCap";
import { RECHECK_NEEDS_CODE } from "../recheck/words";
import { normalizeDomain } from "../sources/address";
import { realClock } from "../sources/http";
import { findFacts } from "./find";
import { readCompetitorPages, type PagesOutput } from "./pages";
import { PAGE_CHANGED, pagesAreAsRead, signPage, signingKey } from "./sign";
import { MAX_PAGE_CHARS, PAGE_KINDS } from "./types";

// What the two routes of part C do (RR-02): read one competitor's pages, and find one competitor's facts. Each is one request that
// finishes within 60 seconds. They take their parts as arguments, so that tests need no server, no network and no AI.

/** Reading the pages is given this long; what has been read by then is kept and the answer says so. */
export const PAGES_BUDGET_MS = 48_000;

/**
 * How long the facts route may take. Vercel's Hobby plan lets a function run for 300 seconds, by default and at most ("Max duration" in
 * https://vercel.com/docs/functions/limitations, page last updated 2026-08-24; also https://vercel.com/docs/functions/configuring-functions/duration).
 * `src/app/api/run/facts/route.ts` says the same number (a test checks). One request is one competitor: two AI calls, one after the other.
 */
export const FACTS_ROUTE_SECONDS = 300;
/** One request to Groq may take 90 seconds and the client waits at most 20 seconds for a "busy": a longer wait is told to the browser, which waits instead. */
export const FACTS_AI_LIMITS = { timeoutMs: 90_000, maxWaitMs: 20_000 } as const;
/** From the start of the request: the claims call ends by 200 seconds, the support check by 270, which leaves 30 seconds to check the quotes and answer. */
export const FACTS_DEADLINE_MS = 200_000;
export const SUPPORT_DEADLINE_MS = 270_000;
/** The support check is a short answer from a small model. */
export const SUPPORT_TIMEOUT_MS = 60_000;

export const PAGES_TOO_SLOW_NOTE = "Reading the pages took too long, so only what was read in time is kept.";

// ── 1. Read the pages ───────────────────────────────────────────────────────────────────────────────────────────────

const pagesBody = z.object({
  domain: z.string().max(300),
  productPage: z.string().max(2_000).default(""),
  /** The report's country: the page meant for it is looked for first. */
  country: z.enum(COUNTRIES).optional(),
  /** The competitor's product and company: a pricing page of another of the company's products is not read (RR-46). */
  product: z.string().max(200).optional(),
  company: z.string().max(200).optional(),
  /** The report's id: each page's signature covers it, so a page read for one report cannot be used in another. */
  reportId: z.string().trim().min(1).max(100),
  /** Set when a finished report's pages are read again (RR-20): the re-check's own id, and whether the report is a full one. */
  recheck: z.object({ id: z.string().trim().min(1).max(100), mode: z.enum(["full", "brief"]) }).optional(),
});

export async function handlePages(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  // This route reads other people's websites for anyone who asks, so a visitor who asks too often is turned away.
  const turned = tooMany(request, deps.pagesLimiter);
  if (turned) return turned;
  const body = await bodyOf(request, pagesBody);
  if (!body) return fail("invalid", NOT_USABLE);
  // A full report is checked again only with the code. The route itself stays open as before: reading pages asks no AI.
  if (body.recheck?.mode === "full" && mode !== "full") return fail("access", RECHECK_NEEDS_CODE);
  const domain = normalizeDomain(body.domain);
  if (!domain) return fail("invalid", "That is not a usable domain.");
  // The pages are signed with a key made from the Groq key, so without it there is nothing the facts route would accept.
  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);
  const key = signingKey(deps.groqKey);
  if (body.recheck && deps.recheckCap && deps.rechecksDailyCap !== undefined && !deps.recheckCap.take(body.recheck.id, domain, deps.rechecksDailyCap)) return fail("daily_cap", RECHECKS_USED_UP);

  const clock = deps.clock ?? realClock;
  const out: PagesOutput = { pages: [], notes: [], sources: [] };
  const finished = await within(deps.pagesBudgetMs ?? PAGES_BUDGET_MS, readCompetitorPages({ domain, productPage: body.productPage, now: new Date(clock.now()), country: body.country, product: body.product, company: body.company }, { web: deps.web, wayback: deps.wayback }, out).then(() => true), false);
  // Whatever the slow work finds after this point is not part of the answer.
  const answer: PagesOutput = { pages: out.pages.map((page) => ({ ...page, signature: signPage(key, { reportId: body.reportId, url: page.url, text: page.text, capturedAt: page.capturedAt }) })), notes: [...out.notes, ...(finished ? [] : [PAGES_TOO_SLOW_NOTE])], sources: [...out.sources] };
  return send(200, { ok: true, mode, domain, ...answer });
}

// ── 2. Find the facts ───────────────────────────────────────────────────────────────────────────────────────────────

/** Three pages at most, each with the most text that is kept of a page. */
export const pageBody = z.object({
  kind: z.enum(PAGE_KINDS),
  url: z.string().max(2_000),
  capturedAt: z.string().max(40),
  text: z.string().max(MAX_PAGE_CHARS),
  fromArchive: z.boolean(),
  lang: z.string().max(10),
  /** What the pages route signed (src/lib/facts/sign.ts). */
  signature: z.string().max(200),
});

const factsBody = z.object({
  competitor: z.string().trim().min(1).max(120),
  domain: z.string().max(300),
  reportId: z.string().trim().min(1).max(100),
  pages: z.array(pageBody).max(3),
  usedTokens: z.number().int().min(0).default(0),
});

/** Three pages of 40,000 characters, and a little more for the rest. */
export const FACTS_MAX_BODY_BYTES = 3 * MAX_PAGE_CHARS * 3 + 10_000;

export async function handleFacts(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  const turned = tooMany(request, deps.factsLimiter);
  if (turned) return turned;
  const body = await bodyOf(request, factsBody, FACTS_MAX_BODY_BYTES);
  if (!body) return fail("invalid", NOT_USABLE);
  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);
  // Part C: the text must be what the pages route read for this report. One changed character, or a page signed for another report, is refused.
  const key = signingKey(deps.groqKey);
  if (!pagesAreAsRead(key, body.reportId, body.pages)) return fail("invalid", PAGE_CHANGED);

  const ledger = new Ledger();
  const used = () => body.usedTokens + tokensOf(ledger.total());
  const ai = createGroqClient({
    apiKey: deps.groqKey,
    ...claudeFor(mode, deps),
    fetcher: deps.fetcher,
    clock: deps.clock ?? realClock,
    ledger,
    budget: createBudget([{ label: "this report", limit: TOKEN_CAP[mode], used }]),
    onAnswer: deps.onAnswer,
    ...FACTS_AI_LIMITS,
  });
  const started = (deps.clock ?? realClock).now();
  try {
    const outcome = await findFacts(
      { competitor: body.competitor, domain: body.domain, mode, pages: body.pages },
      { ai, limits: { factsDeadlineAt: started + FACTS_DEADLINE_MS, supportTimeoutMs: SUPPORT_TIMEOUT_MS, supportDeadlineAt: started + SUPPORT_DEADLINE_MS } },
    );
    return send(200, { ok: true, mode, outcome, tokens: tokensOf(ledger.total()), usage: ledger.toJSON() });
  } catch (error) {
    return stopped(error, mode, tokensOf(ledger.total()));
  }
}
