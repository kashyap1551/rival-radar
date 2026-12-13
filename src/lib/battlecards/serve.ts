import { z } from "zod";
import { createBudget } from "../ai/budget";
import { AI_NOT_SET_UP, AiError, createGroqClient } from "../ai/groq";
import { providerFor } from "../ai/models";
import { Ledger, tokensOf } from "../ai/ledger";
import { BATTLECARDS_USED_UP } from "../intake/dailyCap";
import { bodyOf, claudeFor, fail, guard, NOT_SET_UP, NOT_USABLE, send, stopped, tooMany, type ServeDeps } from "../intake/serve";
import { TOPICS } from "../report/types";
import { realClock } from "../sources/http";
import { askCard, askOpenings } from "./ask";
import { hasEnough } from "./make";
import { lineSchema } from "./types";

// The server side of the battlecards (RR-39). One request is one question to the AI: the suggestions for one competitor, or the openings across them. The keys stay here.
// It is part of the full report only, so it wants the access code, and there is a number for the day. A route lives 120 seconds; `src/app/api/run/battlecards/route.ts` says
// the same number (a test checks).

export const BATTLECARDS_ROUTE_SECONDS = 120;
export const BATTLECARDS_AI_LIMITS = { timeoutMs: 80_000, maxWaitMs: 20_000 } as const;
export const BATTLECARDS_DEADLINE_MS = 110_000;
/** The most tokens one request may use: a question of a few thousand, a short answer and, if it will not do, one more try. */
export const BATTLECARDS_REQUEST_CAP = 30_000;
/** Approved by the reviewer for the owner, at the owner's request, 2026-12-13 (RR-39, approved in RR-40). */
export const BATTLECARDS_NEED_CODE = "Battlecards need the access code.";

const name = z.string().trim().min(1).max(120);
const common = { runId: z.string().trim().min(1).max(100), idea: z.string().trim().min(1).max(2_000) };
const counted = z.number().int().positive();

const bodySchema = z.discriminatedUnion("kind", [
  z.object({ ...common, kind: z.literal("card"), competitor: name, lines: z.array(lineSchema).min(1).max(20) }),
  z.object({
    ...common,
    kind: z.literal("openings"),
    totals: z
      .array(z.object({ topic: z.enum(TOPICS), count: counted, by: z.array(z.object({ competitor: name, count: counted, lineId: z.string().max(60), quote: z.string().max(2_000) })).min(1).max(8) }))
      .min(1)
      .max(TOPICS.length),
    companies: z.array(z.object({ name, says: z.array(z.string().max(2_000)).max(12) })).min(1).max(8),
  }),
]);

export const BATTLECARDS_MAX_BODY_BYTES = 200_000;

const NOTHING = { win: [], objections: [], dropped: 0 };

export async function handleBattlecards(request: Request, deps: ServeDeps): Promise<Response> {
  const gate = guard(request, deps);
  if ("response" in gate) return gate.response;
  const { mode } = gate;
  const turned = tooMany(request, deps.battlecardsLimiter);
  if (turned) return turned;
  const body = await bodyOf(request, bodySchema, BATTLECARDS_MAX_BODY_BYTES);
  if (!body) return fail("invalid", NOT_USABLE);
  // Only a full report has battlecards: they ask the AI more than a free brief may.
  if (mode !== "full") return fail("access", BATTLECARDS_NEED_CODE);
  // Only Claude writes battlecards (RR-40). The page does not offer them otherwise; a page opened before a setting changed is told so here, and nothing is asked of Groq.
  const claude = claudeFor(mode, deps);
  if (providerFor("battlecards", "groq", claude.provider) !== "anthropic" || !claude.claude) return fail("not_set_up", AI_NOT_SET_UP);
  // The input gate: nothing is asked, and nothing is spent, about a card with too little to rest a suggestion on.
  if (body.kind === "card" && !hasEnough(body.lines)) return send(200, { ok: true, mode, result: NOTHING, tokens: 0, usage: {} });
  if (!deps.groqKey) return fail("not_set_up", NOT_SET_UP);
  if (deps.battlecardsCap && deps.battlecardsDailyCap !== undefined && !deps.battlecardsCap.take(body.runId, deps.battlecardsDailyCap)) return fail("daily_cap", BATTLECARDS_USED_UP);

  const clock = deps.clock ?? realClock;
  const started = clock.now();
  const ledger = new Ledger();
  const ai = createGroqClient({
    apiKey: deps.groqKey,
    ...claude,
    fetcher: deps.fetcher,
    clock,
    ledger,
    budget: createBudget([{ label: "these battlecards", limit: BATTLECARDS_REQUEST_CAP, used: () => tokensOf(ledger.total()) }]),
    onAnswer: deps.onAnswer,
    ...BATTLECARDS_AI_LIMITS,
  });
  const deadlineAt = started + BATTLECARDS_DEADLINE_MS;
  const answer = (result: object) => send(200, { ok: true, mode, result, tokens: tokensOf(ledger.total()), usage: ledger.toJSON() });
  try {
    if (body.kind === "openings") return answer(await askOpenings(ai, { idea: body.idea, totals: body.totals, companies: body.companies, deadlineAt }));
    return answer(await askCard(ai, { idea: body.idea, competitor: body.competitor, lines: body.lines, deadlineAt }));
  } catch (error) {
    // A card whose answer could not be used keeps its lines and gets no suggestions; the others are not lost with it.
    if (body.kind === "card" && error instanceof AiError && error.kind === "invalid_answer") return answer(NOTHING);
    return stopped(error, mode, tokensOf(ledger.total()));
  }
}
