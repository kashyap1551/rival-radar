import { z } from "zod";
import type { GroqClient } from "../ai/groq";
import type { ModelId } from "../ai/models";
import type { Country } from "../report/types";
import { normalizeDomain } from "../sources/address";
import { FAILURE_REASON } from "../sources/reasons";
import type { TavilyClient } from "../sources/tavily";
import type { WebsiteReader } from "../sources/website";
import { checkCompetitor, type RawCompetitor } from "./check";
import { jobFor, PROPOSE } from "./prompts";
import { CONFIRM_RANGE, PROPOSE_COUNT, type Mode, type Proposal, type SourceNote } from "./types";

// The propose step (RR-01, part D2): the AI names up to 8 competitors, the code checks each one. One server route, under 60 seconds.

export const proposalsAnswerSchema = z.object({
  competitors: z.array(z.object({ company: z.string(), product: z.string(), domain: z.string(), productPage: z.string(), reason: z.string() })),
});

export type ProposeInput = { idea: string; countries: Country[]; mode: Mode };

export type ProposeOutput = {
  proposals: Proposal[];
  sources: SourceNote[];
  /** Things the user should know: a search that failed, a list shorter than asked for. */
  notes: string[];
  model: ModelId;
  searched: boolean;
};

export type ProposeDeps = {
  ai: Pick<GroqClient, "chat">;
  web: WebsiteReader;
  /** Left out: no extra candidates from a search. */
  tavily?: TavilyClient | null;
  /** How long the checks may take together, in milliseconds. */
  checkBudgetMs: number;
};

/** Gives `work` this long. When time is up, `late` is the answer, and whatever `work` finds afterwards is ignored. */
async function within<T>(ms: number, work: Promise<T>, late: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([work, new Promise<T>((resolve) => (timer = setTimeout(() => resolve(late), ms)))]);
  } finally {
    clearTimeout(timer);
  }
}

export async function proposeCompetitors(input: ProposeInput, deps: ProposeDeps): Promise<ProposeOutput> {
  const notes: string[] = [];
  const wanted = PROPOSE_COUNT[input.mode];

  let candidates: Awaited<ReturnType<TavilyClient["search"]>> | null = null;
  if (deps.tavily) {
    candidates = await deps.tavily.search(PROPOSE.query(input.idea, input.countries));
    if (!candidates.ok) notes.push(candidates.reason);
  }

  const { data, model } = await deps.ai.chat({
    job: jobFor(input.mode),
    label: "competitor proposals",
    system: PROPOSE.system,
    user: PROPOSE.user(input.idea, input.countries, wanted, candidates?.ok ? candidates.candidates : []),
    schema: proposalsAnswerSchema,
    maxCompletionTokens: PROPOSE.maxCompletionTokens,
  });

  // One entry for each domain, the first one named. A name the code cannot make into a domain keeps its own text, and fails its check.
  const seen = new Set<string>();
  const raws: RawCompetitor[] = [];
  for (const c of data.competitors) {
    const key = normalizeDomain(c.domain) ?? c.domain.trim().toLowerCase();
    if (!c.company.trim() || seen.has(key)) continue;
    seen.add(key);
    raws.push({ ...c, reason: c.reason.slice(0, 300), origin: "ai" });
    if (raws.length === wanted) break;
  }
  if (raws.length < wanted) notes.push(`The AI named ${raws.length} competitors, not ${wanted}.`);

  const late = (raw: RawCompetitor): { proposal: Proposal; homeTitle: string } => ({
    proposal: {
      company: raw.company.trim(),
      product: raw.product.trim() || raw.company.trim(),
      domain: normalizeDomain(raw.domain) ?? raw.domain.trim().toLowerCase(),
      productPage: raw.productPage.trim(),
      reason: raw.reason.trim(),
      origin: "ai",
      check: { ok: false, reason: FAILURE_REASON.timeout, where: "home page" },
      ticked: false,
    },
    homeTitle: "",
  });
  const checked = await Promise.all(raws.map((raw) => within(deps.checkBudgetMs, checkCompetitor(raw, deps.web), late(raw))));

  // The ones that passed are ticked, from the top, up to the most the report may hold.
  let ticks = 0;
  const proposals = checked.map(({ proposal }) => {
    const tick = proposal.check.ok && ticks < CONFIRM_RANGE[input.mode].max;
    if (tick) ticks++;
    return { ...proposal, ticked: tick };
  });
  return { proposals, sources: proposals.flatMap((p) => (p.check.ok ? p.check.sources : [])), notes, model, searched: candidates?.ok ?? false };
}
