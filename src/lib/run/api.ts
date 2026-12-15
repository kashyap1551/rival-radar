import { accessHeaders } from "../access/header";
import type { Confirmed, Mode, Proposal, SourceNote } from "../intake/types";
import type { FactsOutcome, PageRecord } from "../facts/types";
import type { HistoryPlan, PairResult } from "../history/find";
import type { Tag } from "../day0/types";
import type { Country } from "../report/types";
import type { LedgerData } from "../ai/ledger";
import type { EvidenceItem } from "../report/evidence";
import type { LessonsResult } from "../report/lessons";
import type { VerdictResult } from "../brief/verdict";
import type { Openings, Suggestions } from "../battlecards/ask";
import type { TopicTotal } from "../battlecards/lines";
import type { CompanySays } from "../battlecards/prompts";
import type { Line } from "../battlecards/types";
import type { VoiceRead, VoiceText } from "../voice/types";
import type { OfferOutcome } from "../offer/types";
import type { SellingOutcome } from "../selling/types";
import { StepError } from "./runner";

// The requests the browser makes for the steps (src/app/api/run/*). Each answer is `{ ok: true, ... }` or `{ ok: false, kind, message, tokens }`.
// A cap or a used-up allowance becomes a "refused" step; everything else a "failed" one. The wording was approved by the owner, 2026-12-09 (RR-23).

export const COULD_NOT_REACH = "The server could not be reached. Check your connection and try again.";
/** The answers of the server that mean "not now": the step is shown as stopped for now, with the server's sentence. */
const STOPS_FOR_NOW = new Set(["cap", "capacity", "credits", "too_many", "locked", "daily_cap"]);
export const ACCESS_HELP = "Enter it again above, or leave it empty to continue as a free brief.";

export type PagesAnswer = { mode: Mode; domain: string; pages: PageRecord[]; notes: string[]; sources: SourceNote[] };
export type FactsAnswer = { mode: Mode; outcome: FactsOutcome; tokens: number; usage?: LedgerData };
/** The history of a competitor takes one request to plan (no AI) and one for each pair of copies asked about (RR-05, answer 7). `stale`: the archive's copies were not the plan's. */
export type HistoryPlanAnswer = { mode: Mode; plan: HistoryPlan; sources: SourceNote[]; tokens: number };
export type HistoryPairAnswer = { mode: Mode; result: PairResult | null; stale: boolean; tokens: number; usage?: LedgerData };

export type ReviewsAnswer = { mode: Mode; voice: VoiceRead; sources: SourceNote[]; tokens: number };
export type TagsAnswer = { mode: Mode; tags: Tag[]; failed: string | null; tokens: number; usage?: LedgerData };
export type OfferAnswer = { mode: Mode; outcome: OfferOutcome; tokens: number; usage?: LedgerData };
export type SellingAnswer = { mode: Mode; outcome: SellingOutcome; sources: SourceNote[]; tokens: number; usage?: LedgerData };
export type LessonsAnswer = { mode: Mode; result: LessonsResult; tokens: number; usage?: LedgerData };

export type VerdictAnswer = { mode: Mode; result: VerdictResult; tokens: number; usage?: LedgerData };

export type ProposeAnswer = { mode: Mode; proposals: Proposal[]; sources: SourceNote[]; notes: string[]; tokens: number; usage?: LedgerData };

export function createApi(options: { code: () => string; fetcher?: typeof fetch; /** Called when the server says the code is wrong, so that the page can ask for it again. */ onAccessRefused?: () => void }) {
  const doFetch: typeof fetch = options.fetcher ?? ((input, init) => fetch(input, init));

  /** `accessHelp`: what to add when the code is refused; the steps of a report and a re-check offer different ways on. */
  async function call<T>(path: string, body: object, accessHelp: string = ACCESS_HELP): Promise<T> {
    let response: Response;
    try {
      response = await doFetch(path, { method: "POST", headers: { "Content-Type": "application/json", ...accessHeaders(options.code()) }, body: JSON.stringify(body) });
    } catch {
      throw new StepError(COULD_NOT_REACH, { refused: false, tokens: 0 });
    }
    const answer = (await response.json().catch(() => null)) as { ok?: boolean; kind?: string; message?: string; tokens?: number; retryAfterMs?: number } | null;
    if (answer?.ok === true) return answer as T;
    const kind = answer?.kind ?? "failed";
    if (kind === "access") options.onAccessRefused?.();
    const message = answer?.message ?? `The server answered ${response.status}.`;
    throw new StepError(kind === "access" && accessHelp ? `${message} ${accessHelp}` : message, {
      // Anything that is a wait (a cap, the free allowance, too many requests, a locked address, the day's number of reports, or any 429) stops the step "for now" (RR-11, part C3).
      refused: STOPS_FOR_NOW.has(kind) || response.status === 429,
      tokens: answer?.tokens ?? 0,
      ...(kind === "capacity" && typeof answer?.retryAfterMs === "number" ? { retryAfterMs: answer.retryAfterMs } : {}),
      ...(kind === "access" ? { access: true as const } : {}),
    });
  }

  return {
    propose: (body: { idea: string; countries: Country[]; usedTokens: number }) => call<ProposeAnswer & { ok: true }>("/api/run/propose", body),
    check: (body: { domain: string; product?: string }) => call<{ ok: true; mode: Mode; proposal: Proposal }>("/api/run/check", body),
    pages: (body: { reportId: string; domain: string; productPage: string; country?: Country; product?: string; company?: string }) => call<PagesAnswer & { ok: true }>("/api/run/pages", body),
    // Battlecards (RR-39): one request for each competitor, and one for the openings.
    battlecard: (body: { runId: string; idea: string; kind: "card"; competitor: string; lines: Line[] }) => call<{ ok: true; result: Suggestions; tokens: number }>("/api/run/battlecards", body, ""),
    openings: (body: { runId: string; idea: string; kind: "openings"; totals: TopicTotal[]; companies: CompanySays[] }) => call<{ ok: true; result: Openings; tokens: number }>("/api/run/battlecards", body, ""),
    // The same route, asked again about a finished report (RR-20): the server counts the re-check and, for a full report, wants the code.
    recheckPages: (body: { reportId: string; domain: string; productPage: string; country?: Country; product?: string; company?: string; recheck: { id: string; mode: Mode } }) => call<PagesAnswer & { ok: true }>("/api/run/pages", body, ""),
    facts: (body: { reportId: string; competitor: string; domain: string; pages: PageRecord[]; usedTokens: number }) => call<FactsAnswer & { ok: true }>("/api/run/facts", body),
    history: (body: { reportId: string; competitor: string; domain: string; pages: PageRecord[]; usedTokens: number }) => call<HistoryPlanAnswer & { ok: true }>("/api/run/history", body),
    historyPair: (body: { reportId: string; competitor: string; domain: string; pages: PageRecord[]; usedTokens: number; ask: string; asOf: string }) => call<HistoryPairAnswer & { ok: true }>("/api/run/history", body),
    reviews: (body: { reportId: string; product: string; company: string; domain: string; countries: Country[]; idea: string; audience: string }) => call<ReviewsAnswer & { ok: true }>("/api/run/reviews", body),
    tags: (body: { reportId: string; competitor: string; source: VoiceText["source"]; texts: VoiceText[]; usedTokens: number }) => call<TagsAnswer & { ok: true }>("/api/run/tags", body),
    offer: (body: { reportId: string; competitor: string; domain: string; pages: PageRecord[]; usedTokens: number }) => call<OfferAnswer & { ok: true }>("/api/run/offer", body),
    selling: (body: { competitor: string; domain: string; usedTokens: number }) => call<SellingAnswer & { ok: true }>("/api/run/selling", body),
    lessons: (body: { idea: string; countryNames: string; names: string[]; items: EvidenceItem[]; usedTokens: number }) => call<LessonsAnswer & { ok: true }>("/api/run/lessons", body),
    verdict: (body: { lines: string[]; usedTokens: number }) => call<VerdictAnswer & { ok: true }>("/api/run/verdict", body),
    confirm: (body: { confirmed: Confirmed[] }) => call<{ ok: true; mode: Mode; confirmed: Confirmed[] }>("/api/run/confirm", body),
  };
}

/** What the steps of a report call. A re-check and the battlecards of a finished report are not steps, so they are apart (RR-20, RR-39). */
export type Api = Omit<ReturnType<typeof createApi>, "recheckPages" | "battlecard" | "openings">;
export type RecheckApi = Pick<ReturnType<typeof createApi>, "recheckPages">;
export type BattlecardsApi = Pick<ReturnType<typeof createApi>, "battlecard" | "openings">;
