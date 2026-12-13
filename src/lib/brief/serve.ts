import { z } from "zod";
import { createBudget } from "../ai/budget";
import { createGroqClient } from "../ai/groq";
import { providerFor } from "../ai/models";
import { Ledger, tokensOf } from "../ai/ledger";
import { bodyOf, claudeFor, fail, guard, NOT_SET_UP, NOT_USABLE, ROUTE_AI_LIMITS, send, stopped, thinkingFor, tooMany, type ServeDeps } from "../intake/serve";
import { TOKEN_CAP } from "../intake/types";
import { writeVerdict } from "./verdict";

// The server side of the brief's one-line verdict (RR-15, part C). The keys stay here. A free brief asks Groq; a full report asks where AI_PROVIDER or THINKING_PROVIDER says.

/** The route lives 60 seconds (`src/app/api/run/verdict/route.ts` says the same number; a test checks), and both asks must end within 55. */
export const VERDICT_ROUTE_SECONDS = 60;
export const VERDICT_DEADLINE_MS = 55_000;
/** The paid model may think before it answers, and a request that runs out of time is billed all the same (RR-15). */
export const VERDICT_PAID_TIMEOUT_MS = 45_000;

/** A brief's lines: the idea, the countries, the headline, four cards, a row and a place on the map for each of 8 competitors, and 6 lessons. */
const bodySchema = z.object({ lines: z.array(z.string().min(1).max(1_500)).min(3).max(60), usedTokens: z.number().int().min(0).default(0) });

export async function handleVerdict(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  const turnedAway = tooMany(request, deps.verdictLimiter);
  if (turnedAway) return turnedAway;
  const body = await bodyOf(request, bodySchema);
  if (!body) return fail("invalid", NOT_USABLE);
  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);

  const now = () => deps.clock?.now() ?? Date.now();
  const started = now();
  const ledger = new Ledger();
  const thinking = thinkingFor(mode, deps);
  const claude = claudeFor(mode, deps);
  const ai = createGroqClient({
    apiKey: deps.groqKey,
    ...thinking,
    ...claude,
    fetcher: deps.fetcher,
    clock: deps.clock,
    ledger,
    budget: createBudget([{ label: "this report", limit: TOKEN_CAP[mode], used: () => body.usedTokens + tokensOf(ledger.total()) }]),
    onAnswer: deps.onAnswer,
    ...ROUTE_AI_LIMITS,
    ...(providerFor("brief_verdict", thinking.thinking, claude.provider) !== "groq" ? { timeoutMs: VERDICT_PAID_TIMEOUT_MS } : {}),
  });
  try {
    const result = await writeVerdict({ ai, mode, lines: body.lines, deadlineAt: started + VERDICT_DEADLINE_MS });
    return send(200, { ok: true, mode, result, tokens: tokensOf(ledger.total()), usage: ledger.toJSON() });
  } catch (error) {
    return stopped(error, mode, tokensOf(ledger.total()));
  }
}
