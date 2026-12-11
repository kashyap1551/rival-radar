import { z } from "zod";
import { createBudget } from "../ai/budget";
import { createGroqClient } from "../ai/groq";
import { Ledger, tokensOf } from "../ai/ledger";
import { pageBody, FACTS_MAX_BODY_BYTES } from "../facts/serve";
import { PAGE_CHANGED, pagesAreAsRead, signingKey } from "../facts/sign";
import { bodyOf, claudeFor, fail, guard, NOT_SET_UP, NOT_USABLE, send, stopped, tooMany, type ServeDeps } from "../intake/serve";
import { TOKEN_CAP } from "../intake/types";
import { realClock } from "../sources/http";
import { findOffer } from "./find";

// The route of RR-06, part C1: find one competitor's features from its saved, signed pages. One request, one competitor, like the facts route, with two AI calls one after the
// other (the features, then the support check). A route lives 180 seconds here: Vercel's Hobby plan allows 300 (see FACTS_ROUTE_SECONDS in src/lib/facts/serve.ts).
// `src/app/api/run/offer/route.ts` says the same number (a test checks).

export const OFFER_ROUTE_SECONDS = 180;
/** Part of the full report only (docs/PRD.md section 4): a free brief reads the website and its history, and nothing else. */
export const OFFER_NOT_IN_BRIEF = "The offer is part of the full report only.";
/** One request to Groq may take 90 seconds; a "busy" answer is waited out for at most 20 seconds, and a longer one is told to the browser, which waits instead. */
export const OFFER_AI_LIMITS = { timeoutMs: 90_000, maxWaitMs: 20_000 } as const;
/** From the start of the request: the features call ends by 110 seconds, the support check by 160, which leaves 20 seconds to check the quotes and answer. */
export const OFFER_DEADLINE_MS = 110_000;
export const OFFER_SUPPORT_DEADLINE_MS = 160_000;
export const OFFER_SUPPORT_TIMEOUT_MS = 40_000;

const offerBody = z.object({
  competitor: z.string().trim().min(1).max(120),
  domain: z.string().max(300),
  reportId: z.string().trim().min(1).max(100),
  pages: z.array(pageBody).max(3),
  usedTokens: z.number().int().min(0).default(0),
});

export async function handleOffer(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  const turned = tooMany(request, deps.offerLimiter);
  if (turned) return turned;
  if (mode === "brief") return fail("invalid", OFFER_NOT_IN_BRIEF);
  const body = await bodyOf(request, offerBody, FACTS_MAX_BODY_BYTES);
  if (!body) return fail("invalid", NOT_USABLE);
  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);
  // The text must be what the pages route read for this report: one changed character, or a page signed for another report, is refused.
  const key = signingKey(deps.groqKey);
  if (!pagesAreAsRead(key, body.reportId, body.pages)) return fail("invalid", PAGE_CHANGED);

  const clock = deps.clock ?? realClock;
  const ledger = new Ledger();
  const used = () => body.usedTokens + tokensOf(ledger.total());
  const ai = createGroqClient({ apiKey: deps.groqKey, ...claudeFor(mode, deps), fetcher: deps.fetcher, clock, ledger, budget: createBudget([{ label: "this report", limit: TOKEN_CAP[mode], used }]), onAnswer: deps.onAnswer, ...OFFER_AI_LIMITS });
  const started = clock.now();
  try {
    const outcome = await findOffer(
      { competitor: body.competitor, domain: body.domain, mode, pages: body.pages },
      { ai, limits: { factsDeadlineAt: started + OFFER_DEADLINE_MS, supportTimeoutMs: OFFER_SUPPORT_TIMEOUT_MS, supportDeadlineAt: started + OFFER_SUPPORT_DEADLINE_MS } },
    );
    return send(200, { ok: true, mode, outcome, tokens: tokensOf(ledger.total()), usage: ledger.toJSON() });
  } catch (error) {
    return stopped(error, mode, tokensOf(ledger.total()));
  }
}
