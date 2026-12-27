import { z } from "zod";
import { createBudget, TokenCapError } from "../ai/budget";
import { checkAccess } from "../access/check";
import { ACCESS_HEADER } from "../access/header";
import { TOO_MANY_WRONG_CODES, type CodeLock } from "../access/lockout";
import { AiError, createGroqClient, type AnswerRecord } from "../ai/groq";
import { Ledger, tokensOf } from "../ai/ledger";
import { logFault } from "../ai/log";
import type { ClaudeSender } from "../ai/anthropic";
import { providerFor, type AiProvider, type Provider } from "../ai/models";
import { normalizeDomain } from "../sources/address";
import type { AppStoreClient } from "../sources/appstore";
import type { HnClient } from "../sources/hn";
import type { JobBoardClient } from "../sources/jobBoards";
import type { WaybackClient } from "../sources/wayback";
import { realClock, type Clock, type Fetcher } from "../sources/http";
import { BRIEFS_USED_UP, REPORTS_USED_UP, type BattlecardsCap, type DailyCap, type RecheckCap } from "./dailyCap";
import { visitorOf, type RateLimiter } from "./rateLimit";
import { createTavilyClient } from "../sources/tavily";
import type { WebsiteReader } from "../sources/website";
import { checkCompetitor, companyNameFrom, productPageOf } from "./check";
import { proposeCompetitors } from "./propose";
import {
  CONFIRM_RANGE,
  confirmProblem,
  countriesProblem,
  FREE_CAPACITY_USED_UP,
  TOKEN_LIMIT_REACHED,
  ideaProblem,
  isCountry,
  TOKEN_CAP,
  type Confirmed,
  type Mode,
} from "./types";

// What the three routes of the first steps do (RR-01, part D and E): propose, check one added domain, confirm. Each is one request that
// finishes within 60 seconds. They take their parts as arguments, so that tests need no server, no network and no AI.

export type ServeDeps = {
  accessCode: string | undefined;
  groqKey: string | undefined;
  tavilyKey: string | undefined;
  /** OpenRouter's key, for the thinking steps of a full report (RR-15). */
  openrouterKey?: string;
  /** Where the thinking steps of a full report run (THINKING_PROVIDER). Left out: Groq. */
  thinking?: Provider;
  web: WebsiteReader;
  /** The App Store, searched for candidates (`discover`) and, in the reviews step, for a competitor's app (`findApp`, `readReviews`). Left out: it is not searched. */
  appStore?: (Pick<AppStoreClient, "discover"> & Partial<Pick<AppStoreClient, "findApp" | "readReviews">>) | null;
  /** Hacker News, for the comments in the reviews step. Left out: it is not read. */
  hn?: Pick<HnClient, "findMentions"> | null;
  /** The public job boards a careers page may link to (RR-14, part E2). Left out: not read. */
  jobBoards?: Pick<JobBoardClient, "read"> | null;
  clock?: Clock;
  /** For tests: the network that Groq and Tavily are reached through. */
  fetcher?: Fetcher;
  /** How long the checks of one request may take together. */
  checkBudgetMs?: number;
  /** The most the whole propose step may take. Left out: 55 seconds. */
  totalBudgetMs?: number;
  /** Limits the route that proposes competitors, which uses the free AI allowance and a search (RR-73). */
  proposeLimiter?: RateLimiter;
  /** Limits the open check route for each visitor. Left out: no limit (tests). */
  checkLimiter?: RateLimiter;
  /** The same for the route that reads a competitor's pages. */
  pagesLimiter?: RateLimiter;
  /** The same for the route that finds the facts, which uses the free AI allowance. */
  factsLimiter?: RateLimiter;
  /** The same for the route that reads a competitor's history. */
  historyLimiter?: RateLimiter;
  /** The same for the route that reads a competitor's reviews and comments. */
  reviewsLimiter?: RateLimiter;
  /** The same for the route that tags one group of reviews or comments, which uses the free AI allowance. */
  tagsLimiter?: RateLimiter;
  /** The same for the route that writes a report's lessons, which uses the free AI allowance. */
  lessonsLimiter?: RateLimiter;
  /** The same for the route that finds one competitor's features, which uses the free AI allowance (RR-06). */
  offerLimiter?: RateLimiter;
  /** The same for the route that reads one competitor's careers page, which reads a website and uses the free AI allowance (RR-06). */
  sellingLimiter?: RateLimiter;
  verdictLimiter?: RateLimiter;
  /** The same for the route that writes battlecards, which asks the AI (RR-39). */
  battlecardsLimiter?: RateLimiter;
  /** Counts the runs of battlecards this server admitted today (RR-39). Left out: no cap (tests). */
  battlecardsCap?: BattlecardsCap;
  /** The most runs of battlecards in a day (the setting BATTLECARDS_DAILY_CAP). Left out: no cap. */
  battlecardsDailyCap?: number;
  /** Called with the raw answer of every request that Groq answers, usable or not, so that a script can keep what a failed ask said (RR-09, part B1). Left out: nothing is kept. */
  onAnswer?: (answer: AnswerRecord) => void;
  /** Counts the wrong access codes of each visitor and locks an address that sends ten (RR-11, part C1). Left out: no lock (tests). */
  codeLock?: CodeLock;
  /** Counts the full reports this server started today (RR-11, part C4). Left out: no cap (tests). */
  dailyCap?: DailyCap;
  /** The most full reports started in a day (the setting REPORTS_DAILY_CAP; src/lib/intake/dailyCap.ts). Left out: no cap. */
  reportsDailyCap?: number;
  /** Counts the free briefs this server started today, apart from the full reports (RR-12, part B). Left out: no cap (tests). */
  briefsCap?: DailyCap;
  /** The most free briefs started in a day (the setting BRIEFS_DAILY_CAP). Left out: no cap. */
  briefsDailyCap?: number;
  /** Counts the re-checks of finished reports this server admitted today (RR-20). Left out: no cap (tests). */
  recheckCap?: RecheckCap;
  /** The most re-checks in a day (the setting RECHECKS_DAILY_CAP). Left out: no cap. */
  rechecksDailyCap?: number;
  /** The web archive, for a page that the site turned our reader away from. Left out: not used. */
  wayback?: Pick<WaybackClient, "latest" | "history"> | null;
  /** The web archive as the history route asks it: more time for each request (src/lib/history/serve.ts). Left out: `wayback` is used. */
  historyWayback?: Pick<WaybackClient, "history"> | null;
  /** The most the pages route may spend reading. Left out: 48 seconds. */
  /** AI_PROVIDER (RR-40). "anthropic": each step runs where models.ts says. Left out: every step on Groq. */
  aiProvider?: AiProvider;
  /** Made from ANTHROPIC_API_KEY (src/lib/ai/anthropicSdk.ts). Left out: there is no key. */
  claude?: ClaudeSender;
  pagesBudgetMs?: number;
  /** The most the history route may spend reading the web archive. Left out: 150 seconds. */
  historyReadBudgetMs?: number;
  /** The most the selling route may spend reading the careers page. Left out: 55 seconds. */
  sellingReadBudgetMs?: number;
};

/** What a 60-second route allows the AI: no long waits. The propose check (src/lib/eval/propose.ts) runs under the same limits. */
export const ROUTE_AI_LIMITS = { timeoutMs: 30_000, maxWaitMs: 20_000 } as const;
/**
 * The propose route lives 120 seconds (src/app/api/run/propose/route.ts says the same number; a test checks). On Groq the step keeps its 55 seconds. The paid model may think before it
 * answers, and a request that runs out of time is billed all the same, so it is given longer (RR-15).
 */
export const PROPOSE_ROUTE_SECONDS = 120;
export const PROPOSE_PAID_LIMITS = { timeoutMs: 60_000, totalBudgetMs: 105_000 } as const;

/** What a client needs to ask Claude (RR-39): only a full report, and only while AI_PROVIDER has not switched Claude off. With no key the sender is missing, and a step that runs on Claude says it is not set up. */
export function claudeFor(mode: Mode, deps: Pick<ServeDeps, "aiProvider" | "claude">): { provider?: "anthropic"; claude?: ClaudeSender } {
  return mode === "full" && deps.aiProvider === "anthropic" ? { provider: "anthropic", claude: deps.claude } : {};
}

/** What a client needs for the thinking steps. A free brief never gets the paid model or its key: anyone can start one, so it must cost nothing (RR-15, part A5). */
export function thinkingFor(mode: Mode, deps: Pick<ServeDeps, "thinking" | "openrouterKey">): { thinking: Provider; openrouterKey?: string } {
  return mode === "full" && deps.thinking === "openrouter" ? { thinking: "openrouter", openrouterKey: deps.openrouterKey } : { thinking: "groq" };
}
export const CHECK_BUDGET_MS = 40_000;

export { FREE_CAPACITY_USED_UP };
export const WRONG_CODE = "That access code is not right.";
export const NOT_SET_UP = "This site is not set up to write reports yet.";
export const TOO_MANY_CHECKS = "Too many checks in a short time. Wait a few minutes and try again.";
export { BRIEFS_USED_UP, REPORTS_USED_UP, TOO_MANY_WRONG_CODES };

/** "credits": the paid model's credit is used up (RR-15). "locked": ten wrong codes from this address (RR-11, part C1). "daily_cap": the day's number of full reports (RR-11, part C4) or of free briefs (RR-12, part B) is started. */
type Kind = "access" | "invalid" | "cap" | "capacity" | "credits" | "too_many" | "locked" | "daily_cap" | "not_set_up" | "model_gone" | "failed";

/** `tokens`: what the request had used when it failed, so that the report's total stays right. `retryAfterMs`: for "capacity", how long Groq asks to wait. */
export type Failure = { ok: false; kind: Kind; message: string; tokens: number; retryAfterMs?: number };

const STATUS: Record<Kind, number> = { access: 401, invalid: 400, cap: 429, capacity: 429, credits: 503, too_many: 429, locked: 429, daily_cap: 429, not_set_up: 503, model_gone: 502, failed: 502 };

export const send = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export const fail = (kind: Kind, message: string, tokens = 0, retryAfterMs?: number) =>
  send(STATUS[kind], { ok: false, kind, message, tokens, ...(retryAfterMs ? { retryAfterMs } : {}) } satisfies Failure);

/** Who is asking: the owner (a right code), or the public (no code). A code that is sent and wrong is refused. */
export function modeOf(request: Request, deps: Pick<ServeDeps, "accessCode">): Mode | "wrong" {
  const access = checkAccess(deps.accessCode, request.headers.get(ACCESS_HEADER));
  return access === "wrong" ? "wrong" : access === "granted" ? "full" : "brief";
}

/** 429 for an address that is locked, with the time to wait. */
function lockedResponse(retryAfterMs: number): Response {
  const response = fail("locked", TOO_MANY_WRONG_CODES);
  response.headers.set("Retry-After", String(Math.max(1, Math.ceil(retryAfterMs / 1000))));
  return response;
}

/**
 * The first thing every route that reads a website, asks the AI or searches does (RR-11, part C1), before the body is read, before the limit of the route and before anything is called:
 * who is asking, and may they. A request without a code is the public (the free brief). A request with a wrong code is refused (401), and the tenth wrong code from one address within 15
 * minutes locks that address for 15 minutes (429): while it is locked a request that carries a code is refused without the code being looked at, so a right code does not open it either.
 * A request with no code is not a guess at the code, so it goes on as the free brief. Returns the mode, or the response to send.
 */
export function guard(request: Request, deps: Pick<ServeDeps, "accessCode" | "codeLock">): { mode: Mode } | { response: Response } {
  const sent = request.headers.get(ACCESS_HEADER);
  const visitor = visitorOf(request);
  if (sent) {
    const locked = deps.codeLock?.lockedFor(visitor);
    if (locked) return { response: lockedResponse(locked) };
  }
  const access = checkAccess(deps.accessCode, sent);
  if (access === "wrong") {
    const lock = deps.codeLock?.wrong(visitor);
    return { response: lock ? lockedResponse(lock) : fail("access", WRONG_CODE) };
  }
  if (access === "granted") deps.codeLock?.right(visitor);
  return { mode: access === "granted" ? "full" : "brief" };
}

const MAX_BODY_BYTES = 100_000;

/** The request's words, or null when there are more than `maxBytes` of them. They are counted as they arrive: a request need not say how long it is, or say it truly. */
async function textWithin(request: Request, maxBytes: number): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export async function bodyOf<T>(request: Request, schema: z.ZodType<T>, maxBytes = MAX_BODY_BYTES): Promise<T | null> {
  // A request that breaks off, or that is not JSON, is one that could not be read.
  const body = await textWithin(request, maxBytes)
    .then((text) => (text === null ? null : (JSON.parse(text) as unknown)))
    .catch(() => null);
  const parsed = schema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

export const NOT_USABLE = "The request could not be read.";

/** 429 with the time to wait, or null when the visitor may go on. */
export function tooMany(request: Request, limiter: RateLimiter | undefined): Response | null {
  const taken = limiter?.take(visitorOf(request));
  if (!taken || taken.ok) return null;
  const response = fail("too_many", TOO_MANY_CHECKS);
  response.headers.set("Retry-After", String(Math.max(1, Math.ceil(taken.retryAfterMs / 1000))));
  return response;
}

// ── 1. Propose ──────────────────────────────────────────────────────────────────────────────────────────────────────

const proposeBody = z.object({ idea: z.string(), countries: z.array(z.string()), usedTokens: z.number().int().min(0).default(0) });

export async function handlePropose(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  const turned = tooMany(request, deps.proposeLimiter);
  if (turned) return turned;
  const body = await bodyOf(request, proposeBody);
  if (!body) return fail("invalid", NOT_USABLE);
  const problem = ideaProblem(body.idea) ?? countriesProblem(body.countries) ?? (body.countries.every(isCountry) ? null : "Pick a country from the list.");
  if (problem) return fail("invalid", problem);
  const countries = body.countries.filter(isCountry);

  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);
  // A full report that has not begun (no tokens used yet) is not started when the day's number has been reached (RR-11, part C4). One that is going on is never cut off by it.
  const starting = mode === "full" && body.usedTokens === 0;
  if (starting && deps.dailyCap && deps.reportsDailyCap !== undefined && deps.dailyCap.isFull(deps.reportsDailyCap)) return fail("daily_cap", REPORTS_USED_UP);
  // A free brief has its own number (RR-12, part B), so that briefs cannot use up the allowance that full reports need. This step is a brief's first and only call to this route, so the number
  // is asked of every brief that comes here, whatever `usedTokens` says (the browser sends it, and a visitor could send 1); a brief is counted when this step has worked, so a retry of a failed one is.
  const briefing = mode === "brief";
  if (briefing && deps.briefsCap && deps.briefsDailyCap !== undefined && deps.briefsCap.isFull(deps.briefsDailyCap)) return fail("daily_cap", BRIEFS_USED_UP);
  const ledger = new Ledger();
  const used = () => body.usedTokens + tokensOf(ledger.total());
  // A route lives a limited time: no waiting for long, and the report's own cap counts what earlier steps used.
  const thinking = thinkingFor(mode, deps);
  const claude = claudeFor(mode, deps);
  const paid = providerFor("competitor_proposals", thinking.thinking, claude.provider) !== "groq";
  const ai = createGroqClient({
    apiKey: deps.groqKey,
    ...thinking,
    ...claude,
    fetcher: deps.fetcher,
    clock: deps.clock ?? realClock,
    ledger,
    budget: createBudget([{ label: "this report", limit: TOKEN_CAP[mode], used }]),
    onAnswer: deps.onAnswer,
    ...ROUTE_AI_LIMITS,
    ...(paid ? { timeoutMs: PROPOSE_PAID_LIMITS.timeoutMs } : {}),
  });
  const tavily = deps.tavilyKey ? createTavilyClient({ apiKey: deps.tavilyKey, fetcher: deps.fetcher }) : null;

  try {
    const result = await proposeCompetitors({ idea: body.idea, countries, mode }, { ai, web: deps.web, tavily, appStore: deps.appStore, checkBudgetMs: deps.checkBudgetMs ?? CHECK_BUDGET_MS, totalBudgetMs: deps.totalBudgetMs ?? (paid ? PROPOSE_PAID_LIMITS.totalBudgetMs : undefined), clock: deps.clock });
    // The report counts once its first step has worked.
    if (starting) deps.dailyCap?.count();
    if (briefing) deps.briefsCap?.count();
    return send(200, { ok: true, mode, ...result, tokens: tokensOf(ledger.total()), usage: ledger.toJSON() });
  } catch (error) {
    return stopped(error, mode, tokensOf(ledger.total()));
  }
}

/** What a request that stopped answers: a cap, a used-up allowance or credit, a retired model, no key, or a plain failure. */
export function stopped(error: unknown, mode: Mode, tokens: number): Response {
  if (error instanceof TokenCapError) return fail("cap", TOKEN_LIMIT_REACHED, tokens);
  if (error instanceof AiError) {
    if (error.kind === "capacity") return fail("capacity", mode === "brief" ? FREE_CAPACITY_USED_UP : error.message, tokens, error.retryAfterMs);
    if (error.kind === "model_gone") return fail("model_gone", error.message, tokens);
    if (error.kind === "no_credit") return fail("credits", error.message, tokens);
    if (error.kind === "not_set_up") return fail("not_set_up", error.message, tokens);
    return fail("failed", error.message, tokens);
  }
  // An error the code did not expect: the visitor is told to try again, and the server log keeps the kind of the error (SILENT-1, RR-25), never its message.
  logFault("step_crashed", { error: error instanceof Error ? error.name : typeof error });
  return fail("failed", "The step failed. Try again.", tokens);
}

// ── 2. Check one added domain ───────────────────────────────────────────────────────────────────────────────────────

const checkBody = z.object({ domain: z.string().max(300), product: z.string().max(120).optional() });

export async function handleCheck(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  // This route reads other people's websites for anyone who asks, so a visitor who asks too often is turned away.
  const turned = tooMany(request, deps.checkLimiter);
  if (turned) return turned;
  const body = await bodyOf(request, checkBody);
  if (!body) return fail("invalid", NOT_USABLE);

  // The user gives a domain, so the product page is its home page; the product name is the user's, or the company's.
  const domain = normalizeDomain(body.domain);
  const { proposal, homeTitle } = await checkCompetitor(
    { company: "", product: body.product?.trim() ?? "", domain: body.domain, productPage: domain ? `https://${domain}/` : "", reason: "Added by you.", origin: "added" },
    deps.web,
    deps.clock,
  );
  const company = domain ? companyNameFrom(homeTitle, domain) : body.domain.trim().slice(0, 60);
  return send(200, { ok: true, mode, proposal: { ...proposal, company, product: proposal.product || company, ticked: proposal.check.ok } });
}

// ── 3. Confirm ──────────────────────────────────────────────────────────────────────────────────────────────────────

const confirmBody = z.object({
  confirmed: z.array(z.object({ company: z.string(), product: z.string(), domain: z.string(), productPage: z.string(), reason: z.string() })).max(50),
});

export async function handleConfirm(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  const body = await bodyOf(request, confirmBody);
  if (!body) return fail("invalid", NOT_USABLE);

  const confirmed: Confirmed[] = [];
  const seen = new Set<string>();
  for (const c of body.confirmed) {
    const domain = normalizeDomain(c.domain);
    const page = domain ? productPageOf(c.productPage, domain) : null;
    if (!domain || !page) return fail("invalid", `${c.company || c.domain} is not a usable competitor.`);
    if (seen.has(domain)) return fail("invalid", `${c.company || domain} is listed twice.`);
    seen.add(domain);
    confirmed.push({ company: c.company.trim().slice(0, 120), product: (c.product.trim() || c.company.trim()).slice(0, 120), domain, productPage: page.toString(), reason: c.reason.trim().slice(0, 300) });
  }
  // The report tells its competitors apart by name: two sites that give themselves the same one are told apart by their addresses.
  const names = confirmed.map((c) => c.product.toLowerCase());
  for (const c of confirmed) if (names.filter((name) => name === c.product.toLowerCase()).length > 1) c.product = `${c.product.slice(0, 80)} (${c.domain})`.slice(0, 120);
  const problem = confirmProblem(mode, confirmed.length);
  if (problem) return fail("invalid", problem);
  return send(200, { ok: true, mode, confirmed, range: CONFIRM_RANGE[mode] });
}
