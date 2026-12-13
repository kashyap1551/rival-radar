import { z } from "zod";
import { createBudget } from "../ai/budget";
import { createGroqClient } from "../ai/groq";
import { Ledger, tokensOf } from "../ai/ledger";
import { providerFor, type Provider } from "../ai/models";
import { bodyOf, claudeFor, fail, guard, NOT_SET_UP, NOT_USABLE, send, stopped, thinkingFor, tooMany, type ServeDeps } from "../intake/serve";
import { TOKEN_CAP } from "../intake/types";
import { realClock } from "../sources/http";
import { writeLessons, type LessonsInput } from "./lessons";

// The route of RR-05, part C: "Write the lessons". One request for one report. The evidence (every kept claim with its quote, every counted number) comes from the browser:
// it is the user's own report, so nothing here needs signing. The most it can do is spend the report's own tokens, under the same cap as every other step.

/** On Groq the first call may take until 70 seconds after the start, the second until 105. The route lives 300 seconds, the most Vercel Hobby allows: `src/app/api/run/lessons/route.ts` says the same number (a test checks). */
export const LESSONS_ROUTE_SECONDS = 300;
export const LESSONS_AI_LIMITS = { timeoutMs: 60_000, maxWaitMs: 20_000 } as const;
export const LESSONS_FIRST_DEADLINE_MS = 70_000;
export const LESSONS_REWRITE_DEADLINE_MS = 105_000;
/**
 * The paid model may think before it answers, and a request that runs out of time is billed all the same, so each is given longer (RR-15): a call 110 seconds, the first until 130 and
 * the second until 230 seconds after the start. The check of the lessons stays on Groq and has until 280.
 */
export const LESSONS_PAID_LIMITS = { timeoutMs: 110_000, firstDeadlineMs: 130_000, rewriteDeadlineMs: 230_000, checkDeadlineMs: 280_000 } as const;

/** The times of the lessons step, from its start, by where it runs. Used by the route and by the test of the paid model (src/lib/eval/thinking.ts). */
export function lessonsTimes(thinking: Provider, started: number): NonNullable<LessonsInput["limits"]> {
  if (thinking === "groq") return { timeoutMs: LESSONS_AI_LIMITS.timeoutMs, firstDeadlineAt: started + LESSONS_FIRST_DEADLINE_MS, rewriteDeadlineAt: started + LESSONS_REWRITE_DEADLINE_MS };
  return {
    timeoutMs: LESSONS_PAID_LIMITS.timeoutMs,
    firstDeadlineAt: started + LESSONS_PAID_LIMITS.firstDeadlineMs,
    rewriteDeadlineAt: started + LESSONS_PAID_LIMITS.rewriteDeadlineMs,
    checkTimeoutMs: LESSONS_AI_LIMITS.timeoutMs,
    checkDeadlineAt: started + LESSONS_PAID_LIMITS.checkDeadlineMs,
  };
}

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
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  const turned = tooMany(request, deps.lessonsLimiter);
  if (turned) return turned;
  const body = await bodyOf(request, lessonsBody, MAX_LESSONS_BODY_BYTES);
  if (!body) return fail("invalid", NOT_USABLE);
  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);

  const clock = deps.clock ?? realClock;
  const started = clock.now();
  const ledger = new Ledger();
  const used = () => body.usedTokens + tokensOf(ledger.total());
  const thinking = thinkingFor(mode, deps);
  const claude = claudeFor(mode, deps);
  const ai = createGroqClient({
    apiKey: deps.groqKey,
    ...thinking,
    ...claude,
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
      limits: lessonsTimes(providerFor("lessons", thinking.thinking, claude.provider), started),
    });
    return send(200, { ok: true, mode, result, tokens: tokensOf(ledger.total()), usage: ledger.toJSON() });
  } catch (error) {
    return stopped(error, mode, tokensOf(ledger.total()));
  }
}
