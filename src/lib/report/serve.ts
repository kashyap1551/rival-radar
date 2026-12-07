import { z } from "zod";
import { createBudget } from "../ai/budget";
import { createGroqClient } from "../ai/groq";
import { Ledger, tokensOf } from "../ai/ledger";
import { bodyOf, fail, modeOf, NOT_SET_UP, NOT_USABLE, send, stopped, tooMany, WRONG_CODE, type ServeDeps } from "../intake/serve";
import { TOKEN_CAP } from "../intake/types";
import { realClock } from "../sources/http";
import { writeLessons } from "./lessons";

// The route of RR-05, part C: "Write the lessons". One request for one report. The evidence (every kept claim with its quote, every counted number) comes from the browser:
// it is the user's own report, so nothing here needs signing. The most it can do is spend the report's own tokens, under the same cap as every other step.

/** The first call may take until 70 seconds after the start, the second until 105: a route lives 120 seconds (Vercel Hobby allows 300). `src/app/api/run/lessons/route.ts` says the same number (a test checks). */
export const LESSONS_ROUTE_SECONDS = 120;
export const LESSONS_AI_LIMITS = { timeoutMs: 60_000, maxWaitMs: 20_000 } as const;
export const LESSONS_FIRST_DEADLINE_MS = 70_000;
export const LESSONS_REWRITE_DEADLINE_MS = 105_000;

const MAX_LESSONS_BODY_BYTES = 300_000;

const item = z.object({
  id: z.string().regex(/^[cn]\d{3}$/),
  competitor: z.string().max(120).nullable(),
  text: z.string().max(1_500),
  support: z.string().max(3_000),
  kind: z.enum(["fact", "reading", "count"]),
});

const lessonsBody = z.object({
  idea: z.string().trim().min(1).max(700),
  countryNames: z.string().trim().min(1).max(200),
  names: z.array(z.string().trim().min(1).max(120)).min(1).max(16),
  items: z.array(item).max(400),
  usedTokens: z.number().int().min(0).default(0),
});

export async function handleLessons(request: Request, deps: ServeDeps): Promise<Response> {
  const turned = tooMany(request, deps.lessonsLimiter);
  if (turned) return turned;
  const mode = modeOf(request, deps);
  if (mode === "wrong") return fail("access", WRONG_CODE);
  const body = await bodyOf(request, lessonsBody, MAX_LESSONS_BODY_BYTES);
  if (!body) return fail("invalid", NOT_USABLE);
  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);

  const clock = deps.clock ?? realClock;
  const started = clock.now();
  const ledger = new Ledger();
  const used = () => body.usedTokens + tokensOf(ledger.total());
  const ai = createGroqClient({
    apiKey: deps.groqKey,
    fetcher: deps.fetcher,
    clock,
    ledger,
    budget: createBudget([{ label: "this report", limit: TOKEN_CAP[mode], used }]),
    onAnswer: deps.onAnswer,
    ...LESSONS_AI_LIMITS,
  });
  try {
    const result = await writeLessons({
      ai,
      mode,
      idea: body.idea,
      countryNames: body.countryNames,
      names: body.names,
      items: body.items,
      limits: { timeoutMs: LESSONS_AI_LIMITS.timeoutMs, firstDeadlineAt: started + LESSONS_FIRST_DEADLINE_MS, rewriteDeadlineAt: started + LESSONS_REWRITE_DEADLINE_MS },
    });
    return send(200, { ok: true, mode, result, tokens: tokensOf(ledger.total()), usage: ledger.toJSON() });
  } catch (error) {
    return stopped(error, mode, tokensOf(ledger.total()));
  }
}
