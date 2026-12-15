import { count } from "../text/count";
import { SHAPES } from "../ai/shapes";
import { z } from "zod";
import { AiError, type GroqClient } from "../ai/groq";
import type { ModelId } from "../ai/models";
import type { Country } from "../report/types";
import { normalizeDomain } from "../sources/address";
import type { AppStoreClient } from "../sources/appstore";
import { realClock, type Clock } from "../sources/http";
import { FAILURE_REASON } from "../sources/reasons";
import type { TavilyClient } from "../sources/tavily";
import type { WebsiteReader } from "../sources/website";
import { appStoreSource, findCandidates, mergeCandidates, sharesAWord, tidyTerms, type CandidateSearch } from "./candidates";
import { aiName } from "./siteName";
import { checkCompetitor, type RawCompetitor } from "./check";
import { within } from "./within";
import { jobFor, PROPOSE, PROPOSE_AGAIN } from "./prompts";
import { CONFIRM_RANGE, ENOUGH_PASSING, MAX_PROPOSALS, PROPOSE_COUNT, type Mode, type Proposal, type SourceNote } from "./types";

// The propose step (RR-01, part D2; RR-02, part B): the AI names up to 8 competitors and 2 or 3 App Store search terms; the App Store is
// searched with those terms; the two lists are merged by domain; the code checks each one. If too few pass, the AI is asked once more.
// One server route, under 60 seconds.

const competitorSchema = z.object({ company: z.string(), product: z.string(), domain: z.string(), productPage: z.string(), reason: z.string() });

export const proposalsAnswerSchema = z.object({
  competitors: z.array(competitorSchema),
  /** Words to search the App Store with. A missing or unusable list means no App Store search. */
  searchTerms: z.array(z.string()).optional().catch(undefined),
});

/** The second request has no search terms to give: only names. */
export const moreNamesAnswerSchema = z.object({ competitors: z.array(competitorSchema) });

export type ProposeInput = { idea: string; countries: Country[]; mode: Mode };

export type ProposeOutput = {
  proposals: Proposal[];
  sources: SourceNote[];
  /** Things the user should know: a search that failed, a list shorter than asked for. */
  notes: string[];
  model: ModelId;
  searched: boolean;
  /** How many times the AI was asked: 1, or 2 when too few passed the first time. */
  asked: number;
  /** How many App Store candidates were found. */
  appStoreCandidates: number;
};

export type ProposeDeps = {
  ai: Pick<GroqClient, "chat">;
  web: WebsiteReader;
  /** Left out: no extra candidates from a search. */
  tavily?: TavilyClient | null;
  /** The App Store, searched with the AI's terms. Left out: it is not searched. */
  appStore?: Pick<AppStoreClient, "discover"> | null;
  /** The most one group of checks may take, in milliseconds. */
  checkBudgetMs: number;
  /** The most the whole step may take. Left out: 55 seconds, which leaves a route that lives 60 seconds a few seconds to answer. */
  totalBudgetMs?: number;
  clock?: Clock;
};

export const TOTAL_BUDGET_MS = 55_000;
/** The App Store search is given this long at most. */
const APP_STORE_BUDGET_MS = 20_000;
/** The second request for names is made only when this much time is left, so that it can finish. */
const ASK_AGAIN_MIN_MS = 20_000;

export const NO_TERMS_NOTE = "The AI gave no search words for the App Store, so it was not searched.";
export const APP_STORE_TOO_SLOW_NOTE = "The App Store search took too long.";
export const ASKED_AGAIN_NOTE = (needed: number) => `Fewer than ${needed} passed the checks, so the AI was asked once more for different names.`;
export const NOT_ASKED_AGAIN_NOTE = "A second request for names was not made because time ran out.";

const keyOf = (domain: string) => normalizeDomain(domain) ?? domain.trim().toLowerCase();

/** One entry for each domain, the first one named, none already seen. A name the code cannot make into a domain keeps its own text, and fails its check. */
function rawsFrom(competitors: z.infer<typeof competitorSchema>[], seen: Set<string>, limit: number): RawCompetitor[] {
  const raws: RawCompetitor[] = [];
  for (const c of competitors) {
    const key = keyOf(c.domain);
    if (!c.company.trim() || seen.has(key)) continue;
    seen.add(key);
    raws.push({ ...c, reason: c.reason.slice(0, 300), origin: "ai" });
    if (raws.length === limit) break;
  }
  return raws;
}

export async function proposeCompetitors(input: ProposeInput, deps: ProposeDeps): Promise<ProposeOutput> {
  const clock = deps.clock ?? realClock;
  const started = clock.now();
  const total = deps.totalBudgetMs ?? TOTAL_BUDGET_MS;
  const remaining = () => total - (clock.now() - started);
  /** What one group of checks is given: its own limit, and never more than the step has left. */
  const phase = () => Math.max(1_000, Math.min(deps.checkBudgetMs, remaining() - 2_000));

  const notes: string[] = [];
  const wanted = PROPOSE_COUNT[input.mode];

  let candidates: Awaited<ReturnType<TavilyClient["search"]>> | null = null;
  if (deps.tavily) {
    candidates = await deps.tavily.search(PROPOSE.query(input.idea, input.countries));
    if (!candidates.ok) notes.push(candidates.reason);
  }

  const first = await deps.ai.chat({
    job: jobFor(input.mode),
    label: "competitor proposals",
    system: PROPOSE.system,
    user: PROPOSE.user(input.idea, input.countries, wanted, candidates?.ok ? candidates.candidates : []),
    schema: proposalsAnswerSchema,
    shape: SHAPES.proposals,
    maxCompletionTokens: PROPOSE.maxCompletionTokens,
    // A list cut off at the token limit still reads as a list: it is asked for again (RR-05, answer 7).
    requireComplete: true,
  });
  const model = first.model;
  let asked = 1;

  const tried = new Set<string>();
  const raws = rawsFrom(first.data.competitors, tried, wanted);
  if (raws.length < wanted) notes.push(`The AI named ${count(raws.length, "competitor")}, not ${wanted}.`);

  const late = (raw: RawCompetitor): { proposal: Proposal; homeTitle: string } => ({
    proposal: {
      company: raw.company.trim(),
      product: aiName(raw.company, raw.product),
      domain: keyOf(raw.domain),
      productPage: raw.productPage.trim(),
      reason: raw.reason.trim(),
      origin: raw.origin,
      check: { ok: false, reason: FAILURE_REASON.timeout, where: "home page" },
      ticked: false,
    },
    homeTitle: "",
  });
  const checkAll = (list: RawCompetitor[]) => Promise.all(list.map((raw) => within(phase(), checkCompetitor(raw, deps.web, deps.clock), late(raw))));

  // The App Store is searched while the AI's own proposals are being checked: both take time, and neither needs the other.
  const terms = tidyTerms(first.data.searchTerms ?? []);
  const none: CandidateSearch = { candidates: [], problems: [] };
  const searching: Promise<CandidateSearch> = !deps.appStore
    ? Promise.resolve(none)
    : terms.length === 0
      ? Promise.resolve({ candidates: [], problems: [NO_TERMS_NOTE] })
      : within(Math.min(APP_STORE_BUDGET_MS, Math.max(1_000, remaining() - 2_000)), findCandidates(deps.appStore, terms, input.countries), { candidates: [], problems: [APP_STORE_TOO_SLOW_NOTE] });
  const [aiChecked, found] = await Promise.all([checkAll(raws), searching]);
  notes.push(...found.problems);

  // Products that only the App Store found join the list after the AI's, in the store's own order, up to the most that is shown.
  const merged = mergeCandidates(raws, found.candidates, Math.max(0, MAX_PROPOSALS[input.mode] - raws.length), input.idea);
  const added = merged.raws.slice(raws.length);
  for (const raw of added) tried.add(keyOf(raw.domain));
  const addedChecked = await checkAll(added);
  const checked = [...aiChecked, ...addedChecked].map((c) => c.proposal);

  // Too few passed: the AI is asked once more, with the names already tried and the App Store products in front of it. Never a third time.
  const enough = ENOUGH_PASSING[input.mode];
  if (checked.filter((p) => p.check.ok).length < enough) {
    if (remaining() < ASK_AGAIN_MIN_MS) notes.push(NOT_ASKED_AGAIN_NOTE);
    else {
      try {
        const more = await deps.ai.chat({
          job: jobFor(input.mode),
          label: "more competitor proposals",
          system: PROPOSE_AGAIN.system,
          user: PROPOSE_AGAIN.user(input.idea, input.countries, wanted, checked.map((p) => ({ product: p.product, domain: p.domain })), found.candidates.filter((c) => !tried.has(c.domain) && sharesAWord(c, input.idea))),
          schema: moreNamesAnswerSchema,
          shape: SHAPES.moreNames,
          maxCompletionTokens: PROPOSE_AGAIN.maxCompletionTokens,
          requireComplete: true,
          timeoutMs: Math.min(30_000, remaining() - 8_000),
        });
        asked = 2;
        notes.push(ASKED_AGAIN_NOTE(enough));
        const room = Math.max(0, MAX_PROPOSALS[input.mode] - checked.length);
        const extra = rawsFrom(more.data.competitors, tried, Math.min(wanted, room));
        checked.push(...(await checkAll(extra)).map((c) => c.proposal));
      } catch (error) {
        // The names found so far stand. Only a stop that is not about this one request (a token cap, a refused key) is passed on.
        if (!(error instanceof AiError && error.kind === "invalid_answer")) throw error;
        notes.push("The second request for names gave an answer that could not be used.");
      }
    }
  }

  // The App Store's own note on every proposal it found, whoever named it first.
  const proposals0 = checked.map((p) => (merged.notes.get(p.domain) ? { ...p, appStore: merged.notes.get(p.domain) } : p));
  // The ones that passed are ticked, from the top, up to the most the report may hold. A product that only the App Store found is never
  // ticked (RR-03 answer 1): it shows with its rating count, and the user chooses it.
  let ticks = 0;
  const proposals = proposals0.map((proposal) => {
    const tick = proposal.check.ok && proposal.origin !== "app_store" && ticks < CONFIRM_RANGE[input.mode].max;
    if (tick) ticks++;
    return { ...proposal, ticked: tick };
  });
  const sources = proposals.flatMap((p) => [...(p.check.ok ? p.check.sources : []), ...(p.appStore ? [appStoreSource(p.appStore)] : [])]);
  return { proposals, sources, notes, model, searched: candidates?.ok ?? false, asked, appStoreCandidates: found.candidates.length };
}
