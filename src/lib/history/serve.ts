import { z } from "zod";
import { createBudget } from "../ai/budget";
import { createGroqClient } from "../ai/groq";
import { Ledger, tokensOf } from "../ai/ledger";
import { pageBody, FACTS_MAX_BODY_BYTES } from "../facts/serve";
import { PAGE_CHANGED, pagesAreAsRead, signingKey } from "../facts/sign";
import { bodyOf, claudeFor, fail, guard, NOT_SET_UP, NOT_USABLE, send, stopped, tooMany, type ServeDeps } from "../intake/serve";
import { TOKEN_CAP } from "../intake/types";
import { within } from "../intake/within";
import { normalizeDomain } from "../sources/address";
import { realClock } from "../sources/http";
import { readCopies, type CopiesOutput } from "./copies";
import { askPair, planHistory, PLAN_CHANGED, StalePlanError } from "./find";

// The route of part D: read one competitor's archived copies and find what changed (RR-03). One request for one competitor, like the facts
// route, and under the same limits: Vercel's Hobby plan lets a function run for 300 seconds (see FACTS_ROUTE_SECONDS in src/lib/facts/serve.ts).
// The pages it is given are the signed ones of the pages step (part C): the live page is the last copy, so its text must be what was read.

export const HISTORY_ROUTE_SECONDS = 300;
/** One request to Groq may take 90 seconds; a "busy" answer is waited out for at most 20 seconds, and a longer one is told to the browser. */
export const HISTORY_AI_LIMITS = { timeoutMs: 90_000, maxWaitMs: 20_000 } as const;
/** Reading the archive is given this long; the copies read by then are used and the answer says so. */
export const HISTORY_READ_BUDGET_MS = 150_000;
/** From the start of the request: the AI call ends by then, which leaves 30 seconds to check the quotes and answer. */
export const HISTORY_DEADLINE_MS = 270_000;

/**
 * How the archive is asked for the history: it is slower than a website (a list of copies can take 10 seconds), and the route lives long enough
 * to wait for it once more. The pages route, which lives 48 seconds for all of its reading, asks once and gently (src/lib/intake/deps.ts).
 */
export const HISTORY_ARCHIVE = { timeoutMs: 25_000, retryDelaysMs: [3_000] } as const;

export const HISTORY_TOO_SLOW_NOTE = "Reading the web archive took too long, so only the copies read in time are used.";

/** A later request of one competitor reads the archive for the day the first one did, so that the copies are the same: at most this far from now. */
const AS_OF_WINDOW_MS = 3 * 24 * 60 * 60_000;

const historyBody = z.object({
  reportId: z.string().trim().min(1).max(100),
  competitor: z.string().trim().min(1).max(120),
  domain: z.string().max(300),
  pages: z.array(pageBody).max(3),
  usedTokens: z.number().int().min(0).default(0),
  /**
   * Left out: the first request of a competitor. It reads the copies and says which pairs are worth asking about, and uses no AI. With `ask` (the key of one
   * of those pairs) and `asOf` (the plan's day): one call to the AI for that pair only (RR-05, answer 7).
   */
  ask: z.string().min(1).max(200).optional(),
  asOf: z.string().max(40).optional(),
});

export async function handleHistory(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  const turned = tooMany(request, deps.historyLimiter);
  if (turned) return turned;
  const body = await bodyOf(request, historyBody, FACTS_MAX_BODY_BYTES);
  if (!body) return fail("invalid", NOT_USABLE);
  const domain = normalizeDomain(body.domain);
  if (!domain) return fail("invalid", "That is not a usable domain.");
  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);
  if (!pagesAreAsRead(signingKey(deps.groqKey), body.reportId, body.pages)) return fail("invalid", PAGE_CHANGED);

  const clock = deps.clock ?? realClock;
  const started = clock.now();
  let asOf = new Date(started);
  if (body.ask !== undefined) {
    // The pair is looked for in the copies of the plan's day. A day that is not near today is not a plan this server made.
    asOf = new Date(body.asOf ?? "");
    if (Number.isNaN(asOf.getTime()) || Math.abs(asOf.getTime() - started) > AS_OF_WINDOW_MS) return fail("invalid", NOT_USABLE);
  }
  const ledger = new Ledger();
  const used = () => body.usedTokens + tokensOf(ledger.total());
  const ai = createGroqClient({
    apiKey: deps.groqKey,
    ...claudeFor(mode, deps),
    fetcher: deps.fetcher,
    clock,
    ledger,
    budget: createBudget([{ label: "this report", limit: TOKEN_CAP[mode], used }]),
    onAnswer: deps.onAnswer,
    ...HISTORY_AI_LIMITS,
  });

  const read: CopiesOutput = { copies: [], notes: [], sources: [] };
  const finished = await within(deps.historyReadBudgetMs ?? HISTORY_READ_BUDGET_MS, readCopies({ domain, pages: body.pages, now: asOf, mode }, { web: deps.web, wayback: deps.historyWayback ?? deps.wayback ?? null }, read).then(() => true), false);
  // Whatever the slow work finds after this point is not part of the answer.
  const copies = [...read.copies];
  const notes = [...read.notes, ...(finished ? [] : [HISTORY_TOO_SLOW_NOTE])];
  const sources = [...read.sources];
  const input = { competitor: body.competitor, domain, mode, copies, notes, asOf: asOf.toISOString() };
  // The first request: which pairs are worth asking about. No AI, so no tokens.
  if (body.ask === undefined) return send(200, { ok: true, mode, plan: planHistory(input).plan, sources, tokens: 0 });
  // Each later request: one call to the AI for one pair.
  try {
    const result = await askPair(input, body.ask, { ai, limits: { timeoutMs: HISTORY_AI_LIMITS.timeoutMs, deadlineAt: started + HISTORY_DEADLINE_MS } });
    return send(200, { ok: true, mode, result, stale: false, tokens: tokensOf(ledger.total()), usage: ledger.toJSON() });
  } catch (error) {
    // The archive gave other copies this time (it was slow, or a copy came late): the browser plans again.
    if (error instanceof StalePlanError) return send(200, { ok: true, mode, result: null, stale: true, message: PLAN_CHANGED, tokens: tokensOf(ledger.total()) });
    return stopped(error, mode, tokensOf(ledger.total()));
  }
}
