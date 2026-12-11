import { SHAPES } from "../ai/shapes";
import { AiError, type GroqClient } from "../ai/groq";
import { verifyClaims } from "../evidence/verify";
import type { Mode } from "../intake/types";
import { factsAnswerSchema, supportAnswerSchema, type SupportAnswer } from "./answer";
import { citedRange, numberPages, showPages } from "./lines";
import { FACTS, factsJob, SUPPORT, supportJob } from "./prompts";
import { judgeClaim, type FactPage } from "./rules";
import { notFoundText } from "./words";
import { type DropReason, type FactClaim, type FactsCounts, type FactsOutcome, type NotFound } from "./types";

// Finding the facts of one competitor from its saved pages (RR-02, part C). The AI points at lines; code copies the quotes, applies the
// rules, and has the quotes checked once more against the saved pages. A second, small AI model then says whether each quote states its
// claim. No network here: the pages are given.

/** The most claims looked at for one competitor. The prompt asks for about 12; more than this is a model that has lost the thread. */
export const MAX_CLAIMS = 16;

export const NO_PAGES_NOTE = "No page could be read, so no facts were looked for.";
export const MORE_THAN_MAX_NOTE = (given: number) => `The AI gave ${given} claims; the first ${MAX_CLAIMS} were checked.`;
export const SUPPORT_UNUSABLE_NOTE = "The check that each quote states its claim gave an answer that could not be used, so these facts are shown as readings.";

const tidyWhat = (what: string) => what.replace(/\s+/g, " ").trim().replace(/[.;:,]+$/, "").slice(0, 80);

/** The outcome for a competitor whose pages could not be read: nothing was asked of the AI. */
export const emptyOutcome = (competitor: string, domain: string): FactsOutcome => ({ competitor, domain, claims: [], notFound: [], dropped: [], counts: emptyCounts(), notes: [NO_PAGES_NOTE] });

export type FindInput = { competitor: string; domain: string; mode: Mode; pages: readonly FactPage[] };

/** Time limits for the two AI calls, on the AI client's clock (RR-03, answer 6): how long one request may take, and when the call must end. */
export type FindLimits = { factsTimeoutMs?: number; factsDeadlineAt?: number; supportTimeoutMs?: number; supportDeadlineAt?: number };

function emptyCounts(): FactsCounts {
  return { aiClaims: 0, refusedByCode: 0, movedToNotFound: 0, support: { yes: 0, partly: 0, no: 0, unanswered: 0 }, kept: 0 };
}

/** What the support check is asked about: a claim and the quote that is meant to state it. */
export type SupportItem = { text: string; quote: string };

/**
 * The support check (RR-02, part C4): one call to the small model, which says for each item whether its quote states its claim. The answers
 * are by item number, from 1. An item the model gave no usable answer for has none in the map. An answer that cannot be used at all, or a
 * call that runs out of time, is thrown as the AI client throws it.
 */
export async function askSupport(ai: Pick<GroqClient, "chat">, input: { competitor: string; mode: Mode; items: readonly SupportItem[]; limits?: FindLimits }): Promise<Map<number, SupportAnswer>> {
  const { items, limits = {} } = input;
  const { data } = await ai.chat({
    job: supportJob(input.mode),
    label: `support check for ${input.competitor}`,
    system: SUPPORT.system,
    user: SUPPORT.user([...items]),
    schema: supportAnswerSchema,
    shape: SHAPES.support,
    maxCompletionTokens: SUPPORT.maxCompletionTokens(items.length),
    // A list that was cut off after its first entries must not be taken for the whole answer (RR-04, part C).
    requireComplete: true,
    timeoutMs: limits.supportTimeoutMs,
    deadlineAt: limits.supportDeadlineAt,
  });
  const answers = new Map<number, SupportAnswer>();
  for (const check of data.checks) if (check.n <= items.length && !answers.has(check.n)) answers.set(check.n, check.answer);
  return answers;
}

export async function findFacts(input: FindInput, deps: { ai: Pick<GroqClient, "chat">; limits?: FindLimits }): Promise<FactsOutcome> {
  const limits = deps.limits ?? {};
  const { competitor, domain, mode } = input;
  const pages = input.pages.filter((page) => page.text.trim());
  const outcome: FactsOutcome = { competitor, domain, claims: [], notFound: [], dropped: [], counts: emptyCounts(), notes: [] };
  if (pages.length === 0) return { ...outcome, notes: [NO_PAGES_NOTE] };

  const numbered = numberPages(pages);
  const { data } = await deps.ai.chat({
    job: factsJob(mode),
    label: `facts for ${competitor}`,
    system: FACTS.system,
    user: FACTS.user(competitor, showPages(numbered)),
    schema: factsAnswerSchema,
    shape: SHAPES.facts,
    maxCompletionTokens: FACTS.maxCompletionTokens,
    requireComplete: true,
    timeoutMs: limits.factsTimeoutMs,
    deadlineAt: limits.factsDeadlineAt,
  });

  const asked = data.claims.slice(0, MAX_CLAIMS);
  if (data.claims.length > MAX_CLAIMS) outcome.notes.push(MORE_THAN_MAX_NOTE(data.claims.length));
  const counts = outcome.counts;
  counts.aiClaims = asked.length;

  const notFound = new Map<string, NotFound>();
  const addNotFound = (what: string) => {
    const clean = tidyWhat(what);
    if (clean && !notFound.has(clean.toLowerCase())) notFound.set(clean.toLowerCase(), { what: clean, text: notFoundText(clean, pages) });
  };
  const refuse = (text: string, reason: DropReason, quote?: string, cited?: [number, number]) => {
    counts.refusedByCode++;
    outcome.dropped.push({ text, reason, ...(quote ? { quote } : {}), ...(cited ? { cited } : {}) });
  };

  // The plan names the AI gave for this competitor: a name on the line above a price may join its quote (RR-04, answer 1c).
  const planNames = [...new Set(asked.map((claim) => claim.plan?.trim() ?? "").filter(Boolean))];

  // The code's rules (part C3).
  const standing: { draft: FactClaim; checked: { sourceUrl: string; quote: string }; cited: [number, number] }[] = [];
  for (const claim of asked) {
    const judged = judgeClaim({ field: claim.field, text: claim.text, first: claim.first, last: claim.last ?? claim.first, plan: claim.plan }, numbered, planNames);
    if (judged.kind === "not_found") {
      counts.movedToNotFound++;
      for (const what of judged.what) addNotFound(what);
    } else if (judged.kind === "refused") refuse(claim.text, judged.reason, judged.quote, citedRange(claim.first, claim.last));
    else {
      const { page } = judged.page;
      standing.push({
        draft: { field: claim.field, text: claim.text, ...(claim.plan ? { plan: claim.plan } : {}), quote: judged.quote, sourceUrl: page.url, capturedAt: page.capturedAt, page: page.kind, fromArchive: page.fromArchive, lines: judged.lines, kind: "fact" },
        checked: { sourceUrl: page.url, quote: judged.quote },
        cited: citedRange(claim.first, claim.last),
      });
    }
  }
  for (const found of data.notFound) addNotFound(found.what);

  // The verifier: every quote must stand in the saved text of its page. It was copied from there, so a miss is a fault that must show.
  const sources = new Map(pages.map((page) => [page.url, page.text]));
  const verified = verifyClaims(standing.map((s) => s.checked), sources);
  const kept = standing.filter((s) => verified.kept.includes(s.checked));
  for (const { claim } of verified.dropped) {
    const { draft, cited } = standing.find((s) => s.checked === claim)!;
    refuse(draft.text, "quote_not_found", draft.quote, cited);
  }

  // The support check (part C4): does the quote state the claim?
  let answers = new Map<number, SupportAnswer>();
  if (kept.length > 0) {
    try {
      answers = await askSupport(deps.ai, { competitor, mode, items: kept.map((s) => ({ text: s.draft.text, quote: s.draft.quote })), limits });
    } catch (error) {
      // The claims were found and verified: they are not lost because this one check could not be read, or ran out of time. A stop that is
      // not about this check (a cap, a refused key, a wait that Groq asks for) goes on.
      if (!(error instanceof AiError && (error.kind === "invalid_answer" || error.kind === "unavailable"))) throw error;
      outcome.notes.push(SUPPORT_UNUSABLE_NOTE);
    }
  }
  kept.forEach(({ draft, cited }, i) => {
    const answer = answers.get(i + 1);
    if (answer === "no") {
      counts.support.no++;
      outcome.dropped.push({ text: draft.text, reason: "not_supported", quote: draft.quote, cited });
      return;
    }
    if (answer === "yes") counts.support.yes++;
    else if (answer === "partly") counts.support.partly++;
    else counts.support.unanswered++;
    // A claim that the quote only partly states, or that the check did not answer, is shown as a reading.
    outcome.claims.push({ ...draft, kind: answer === "yes" ? "fact" : "reading" });
  });
  counts.kept = outcome.claims.length;
  outcome.notFound = [...notFound.values()];
  return outcome;
}

