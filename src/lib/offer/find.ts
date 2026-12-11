import { SHAPES } from "../ai/shapes";
import { AiError, type GroqClient } from "../ai/groq";
import { verifyClaims } from "../evidence/verify";
import { askSupport, SUPPORT_UNUSABLE_NOTE, type FindLimits } from "../facts/find";
import type { SupportAnswer } from "../facts/answer";
import { citedRange, numberPages, showPages } from "../facts/lines";
import { judgeClaim, type FactPage } from "../facts/rules";
import { type Dropped, type DropReason, type FactsCounts, type PageKind } from "../facts/types";
import type { Mode } from "../intake/types";
import { offerAnswerSchema } from "./answer";
import { featureKey } from "./key";
import { MAX_FEATURES, OFFER, OFFER_SHOWN, offerJob } from "./prompts";
import type { FeatureClaim, OfferOutcome } from "./types";

export { featureKey };

// Finding the features of one competitor from its saved pages (RR-06, part C1). The same rules as the facts (RR-02): the AI points at lines; code copies the quotes, applies the
// rules, has the quotes found again in the saved pages, and a second, small model says whether each quote states its feature. No network here: the pages are given.

export const NO_OFFER_PAGES_NOTE = "No product or pricing page could be read, so no features were looked for.";
export const MORE_THAN_MAX_NOTE = (given: number) => `The AI gave ${given} features; the first ${MAX_FEATURES} were checked.`;

const emptyCounts = (): FactsCounts => ({ aiClaims: 0, refusedByCode: 0, movedToNotFound: 0, support: { yes: 0, partly: 0, no: 0, unanswered: 0 }, kept: 0 });

export const emptyOffer = (competitor: string, domain: string, note = NO_OFFER_PAGES_NOTE): OfferOutcome => ({ competitor, domain, claims: [], dropped: [], counts: emptyCounts(), notes: [note] });

/** The pages the offer is read from: the product page and the pricing page; the home page only when there is no product page of its own (RR-06, part C1). */
export function offerPages<T extends { kind: PageKind; text: string }>(pages: readonly T[]): T[] {
  const read = pages.filter((p) => p.text.trim());
  const own = read.filter((p) => p.kind === "product" || p.kind === "pricing");
  return own.some((p) => p.kind === "product") ? own : [...read.filter((p) => p.kind === "home"), ...own];
}

const tidyName = (name: string) => name.replace(/\s+/g, " ").trim().replace(/[.;:,]+$/, "").slice(0, 60).toLowerCase();

export type OfferInput = { competitor: string; domain: string; mode: Mode; pages: readonly FactPage[] };

export async function findOffer(input: OfferInput, deps: { ai: Pick<GroqClient, "chat">; limits?: FindLimits }): Promise<OfferOutcome> {
  const limits = deps.limits ?? {};
  const { competitor, domain, mode } = input;
  const pages = offerPages(input.pages);
  if (pages.length === 0) return emptyOffer(competitor, domain);
  const outcome: OfferOutcome = { competitor, domain, claims: [], dropped: [], counts: emptyCounts(), notes: [] };

  const numbered = numberPages(pages);
  const { data } = await deps.ai.chat({
    job: offerJob(mode),
    label: `offer for ${competitor}`,
    system: OFFER.system,
    user: OFFER.user(competitor, showPages(numbered, OFFER_SHOWN)),
    schema: offerAnswerSchema,
    shape: SHAPES.offer,
    maxCompletionTokens: OFFER.maxCompletionTokens,
    requireComplete: true,
    timeoutMs: limits.factsTimeoutMs,
    deadlineAt: limits.factsDeadlineAt,
  });

  const asked = data.features.slice(0, MAX_FEATURES);
  if (data.features.length > MAX_FEATURES) outcome.notes.push(MORE_THAN_MAX_NOTE(data.features.length));
  const counts = outcome.counts;
  counts.aiClaims = asked.length;
  const refuse = (text: string, reason: DropReason, quote?: string, cited?: [number, number]) => {
    counts.refusedByCode++;
    outcome.dropped.push({ text, reason, ...(quote ? { quote } : {}), ...(cited ? { cited } : {}) } satisfies Dropped);
  };

  // The code's rules, the same as for a fact: the quote is copied from the cited lines, must say something, must hold every number of the claim, and must state an absence if the claim does.
  const seen = new Set<string>();
  const standing: { draft: FeatureClaim; checked: { sourceUrl: string; quote: string }; cited: [number, number] }[] = [];
  for (const feature of asked) {
    const name = tidyName(feature.name);
    const key = featureKey(name);
    if (!key || seen.has(key)) continue;
    const judged = judgeClaim({ field: "promise", text: feature.text, first: feature.first, last: feature.last ?? feature.first }, numbered);
    if (judged.kind === "refused") refuse(feature.text, judged.reason, judged.quote, citedRange(feature.first, feature.last));
    else if (judged.kind === "kept") {
      seen.add(key);
      const { page } = judged.page;
      standing.push({
        draft: { name, text: feature.text, quote: judged.quote, sourceUrl: page.url, capturedAt: page.capturedAt, page: page.kind, fromArchive: page.fromArchive, lines: judged.lines, kind: "fact" },
        checked: { sourceUrl: page.url, quote: judged.quote },
        cited: citedRange(feature.first, feature.last),
      });
    }
  }

  // The verifier: every quote must stand in the saved text of its page.
  const sources = new Map(pages.map((page) => [page.url, page.text]));
  const verified = verifyClaims(standing.map((s) => s.checked), sources);
  const kept = standing.filter((s) => verified.kept.includes(s.checked));
  for (const { claim } of verified.dropped) {
    const { draft, cited } = standing.find((s) => s.checked === claim)!;
    refuse(draft.text, "quote_not_found", draft.quote, cited);
  }

  // The support check: does the quote state the feature?
  let answers = new Map<number, SupportAnswer>();
  if (kept.length > 0) {
    try {
      answers = await askSupport(deps.ai, { competitor, mode, items: kept.map((s) => ({ text: s.draft.text, quote: s.draft.quote })), limits });
    } catch (error) {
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
    outcome.claims.push({ ...draft, kind: answer === "yes" ? "fact" : "reading" });
  });
  counts.kept = outcome.claims.length;
  return outcome;
}
