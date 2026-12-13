import { z } from "zod";
import { createBudget } from "../ai/budget";
import { createGroqClient } from "../ai/groq";
import { Ledger, tokensOf } from "../ai/ledger";
import { bodyOf, claudeFor, fail, guard, NOT_SET_UP, NOT_USABLE, send, stopped, tooMany, type ServeDeps } from "../intake/serve";
import { TOKEN_CAP } from "../intake/types";
import { within } from "../intake/within";
import { normalizeDomain } from "../sources/address";
import { realClock } from "../sources/http";
import { boardOutcome, emptySelling, findRoles, readCareers, type CareersRead } from "./find";

// The route of RR-06, part C2: read one competitor's careers page and group its open roles by team. One request, one competitor. It reads a website (the same robots.txt and address
// rules as the pages route) and, when a careers page is found, makes one call to the AI. When the page links to a public job board (RR-14, part E2), the board's own list is read
// instead, and no AI is used. A route lives 120 seconds; `src/app/api/run/selling/route.ts` says the same number (a test checks).

export const SELLING_ROUTE_SECONDS = 120;
/** Part of the full report only (docs/PRD.md section 4): a free brief reads the website and its history, and nothing else. */
export const SELLING_NOT_IN_BRIEF = "How they sell is part of the full report only.";
export const SELLING_AI_LIMITS = { timeoutMs: 60_000, maxWaitMs: 20_000 } as const;
/** Reading the careers page is given this long; what has been read by then is used and the answer says so. */
export const SELLING_READ_BUDGET_MS = 55_000;
/** From the start of the request: the AI call ends by then, which leaves 20 seconds to check the roles and answer. */
export const SELLING_DEADLINE_MS = 100_000;
export const SELLING_TOO_SLOW_NOTE = "Reading the careers page took too long, so it was not used.";

const sellingBody = z.object({
  competitor: z.string().trim().min(1).max(120),
  domain: z.string().max(300),
  usedTokens: z.number().int().min(0).default(0),
});

export async function handleSelling(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  // This route reads other people's websites for anyone who asks, so a visitor who asks too often is turned away.
  const turned = tooMany(request, deps.sellingLimiter);
  if (turned) return turned;
  if (mode === "brief") return fail("invalid", SELLING_NOT_IN_BRIEF);
  const body = await bodyOf(request, sellingBody);
  if (!body) return fail("invalid", NOT_USABLE);
  const domain = normalizeDomain(body.domain);
  if (!domain) return fail("invalid", "That is not a usable domain.");
  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);

  const clock = deps.clock ?? realClock;
  const started = clock.now();
  const read: CareersRead = { page: null, notes: [], sources: [] };
  const finished = await within(deps.sellingReadBudgetMs ?? SELLING_READ_BUDGET_MS, readCareers({ domain }, { web: deps.web, boards: deps.jobBoards, now: () => clock.now() }, read).then(() => true), false);
  // Whatever the slow reading finds after this point is not part of the answer.
  const page = finished ? read.page : null;
  const notes = [...read.notes, ...(finished ? [] : [SELLING_TOO_SLOW_NOTE])];
  const sources = [...read.sources];
  if (finished && read.board) return send(200, { ok: true, mode, outcome: boardOutcome({ competitor: body.competitor, domain, board: read.board, notes }), sources, tokens: 0, usage: {} });
  if (!page) return send(200, { ok: true, mode, outcome: emptySelling(body.competitor, domain, notes), sources: finished ? sources : [], tokens: 0, usage: {} });

  const ledger = new Ledger();
  const used = () => body.usedTokens + tokensOf(ledger.total());
  const ai = createGroqClient({ apiKey: deps.groqKey, ...claudeFor(mode, deps), fetcher: deps.fetcher, clock, ledger, budget: createBudget([{ label: "this report", limit: TOKEN_CAP[mode], used }]), onAnswer: deps.onAnswer, ...SELLING_AI_LIMITS });
  try {
    const outcome = await findRoles({ competitor: body.competitor, domain, page, notes }, { ai, limits: { timeoutMs: SELLING_AI_LIMITS.timeoutMs, deadlineAt: started + SELLING_DEADLINE_MS } });
    return send(200, { ok: true, mode, outcome, sources, tokens: tokensOf(ledger.total()), usage: ledger.toJSON() });
  } catch (error) {
    return stopped(error, mode, tokensOf(ledger.total()));
  }
}
