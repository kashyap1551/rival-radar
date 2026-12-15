import { emptyOutcome } from "../facts/find";
import { fitFacts, fitHistory, fitOffer } from "../facts/fit";
import type { FactsOutcome } from "../facts/types";
import { finishHistory, PLAN_CHANGED, unreadable } from "../history/find";
import type { HistoryOutcome } from "../history/types";
import { waitInWords } from "../ai/groq";
import { mergeUsage } from "../ai/ledger";
import { buildBrief } from "../brief/brief";
import { briefLines } from "../brief/verdict";
import { assembleReport, evidenceOf } from "../report/assemble";
import { evidenceItems } from "../report/evidence";
import { LESSONS_STEP, type LessonsResult } from "../report/lessons";
import { countVoice } from "../day0/voice";
import type { SavedText } from "../day0/types";
import { batchKey, chooseToTag, voiceBatches } from "../voice/tag";
import type { VoiceRead, VoiceTagged } from "../voice/types";
import { COUNTRY_NAMES, type Confirmed } from "../intake/types";
import { emptyOffer } from "../offer/find";
import type { OfferOutcome } from "../offer/types";
import type { SellingOutcome } from "../selling/types";
import type { Api, VerdictAnswer } from "./api";
import { StepError, type Executors, type StepTools } from "./runner";
import { tokensOf, type RunRecord } from "./types";

// The steps that are built. A step that is not in this list says "not built yet" (runner.ts).

export const CODE_MISSING = "The access code is missing in this tab. Enter it above to carry on, or leave it empty to continue as a free brief.";

/** How many competitors' pages are read at the same time. Each site is read gently (one request a second); different sites do not wait for each other. */
export const PAGES_AT_ONCE = 3;
/** The free AI allowance is per minute: a wait up to this long is waited out, up to 5 times for one competitor. A longer one means the day's allowance is used up. */
export const MAX_WAIT_MS = 90_000;
export const MAX_WAITS = 5;

export const SUMMARY = {
  noCompetitors: "No competitors were confirmed, so there is nothing to read.",
  pagesWorking: (done: number, total: number) => `Read the pages of ${done} of ${total} competitors.`,
  pagesDone: (pages: number, competitors: number) => `Read ${pages} ${pages === 1 ? "page" : "pages"} of ${competitors} ${competitors === 1 ? "competitor" : "competitors"}.`,
  noPages: (names: string[]) => `No page could be read for: ${names.join(", ")}.`,
  factsWorking: (name: string, at: number, total: number) => `Finding the facts: ${name} (${at} of ${total}).`,
  waiting: (name: string, wait: string, doing = "Finding the facts") => `${doing}: ${name}. The free AI allowance is used up for the moment; waiting ${wait}, then going on.`,
  historyWorking: (name: string, at: number, total: number) => `Reading the history: ${name} (${at} of ${total}).`,
  historyWaiting: "Reading the history",
  planChanged: PLAN_CHANGED,
  noPagesForHistory: "No page was read for this competitor, so there is no history to read.",
  factsDone: (facts: number, readings: number, competitors: number) =>
    `Found ${facts} ${facts === 1 ? "fact" : "facts"} for ${competitors} ${competitors === 1 ? "competitor" : "competitors"}${readings > 0 ? `, ${readings} of them shown as readings` : ""}.`,
  reviewsWorking: (name: string, at: number, total: number) => `Reading reviews and comments: ${name} (${at} of ${total}).`,
  tagsWorking: (name: string, at: number, total: number, group: number, groups: number) => `Tagging reviews and comments: ${name} (${at} of ${total}), group ${group} of ${groups}.`,
  tagsWaiting: "Tagging reviews and comments",
  offerWorking: (name: string, at: number, total: number) => `Finding the offer: ${name} (${at} of ${total}).`,
  offerWaiting: "Finding the offer",
  noPagesForOffer: "No page was read for this competitor, so there is no offer to read.",
  sellingWorking: (name: string, at: number, total: number) => `Finding how they sell: ${name} (${at} of ${total}).`,
  sellingWaiting: "Finding how they sell",
  verified: (claims: number, counted: number, setAside: number) =>
    `Checked ${claims} ${claims === 1 ? "claim" : "claims"} against the saved pages and copies, and counted ${counted} ${counted === 1 ? "number" : "numbers"}.${setAside > 0 ? ` ${setAside} could not be found again and ${setAside === 1 ? "was" : "were"} set aside.` : ""}`,
  lessonsDoing: "Writing the lessons",
  noEvidence: "There is not enough evidence to write lessons: fewer than 2 claims or counted numbers were found.",
  assembled: "The report is put together.",
  // The brief's one-line verdict (RR-15, part C). Approved by the owner, 2026-12-09 (RR-23).
  verdictDoing: "Writing the one-line verdict",
  verdictRefused: "No one-line verdict passed the check, so the brief has none.",
  noVerdict: (why: string) => `No one-line verdict: ${why}`,
  setAside: (refused: number, dropped: number, notFound: number) => `Set aside: ${refused} refused by the checks, ${dropped} dropped after the support check. Not found on the pages: ${notFound}.`,
} as const;

type Options = { sleep?: (ms: number) => Promise<void>; now?: () => number };

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Runs `work` for each item, `limit` at a time. The first failure stops starting new ones, and is passed on once the running ones end. */
async function pool<T>(items: readonly T[], limit: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  let failure: unknown = null;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (failure === null && next < items.length) {
        const item = items[next++];
        try {
          await work(item);
        } catch (error) {
          failure ??= error;
        }
      }
    }),
  );
  if (failure !== null) throw failure;
}

export function createExecutors(api: Api, options: Options = {}): Executors {
  const sleep = options.sleep ?? realSleep;
  const now = options.now ?? (() => Date.now());

  const confirmedOf = (run: RunRecord): Confirmed[] => {
    if (!run.confirmed || run.confirmed.length === 0) throw new StepError(SUMMARY.noCompetitors, { refused: false, tokens: 0 });
    return run.confirmed;
  };

  /** A request that is told to wait (the free AI allowance is per minute) waits and asks again; any other stop is passed on. */
  async function withWaits<T>(work: () => Promise<T>, tools: StepTools, name: string, doing?: string): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await work();
      } catch (error) {
        const wait = error instanceof StepError ? error.options.retryAfterMs : undefined;
        if (!(error instanceof StepError) || wait === undefined || wait > MAX_WAIT_MS || attempt >= MAX_WAITS) throw error;
        await tools.commit({ tokens: error.options.tokens, message: SUMMARY.waiting(name, waitInWords(wait + 1_000), doing) });
        await sleep(wait + 1_000);
      }
    }
  }

  return {
    async propose(run) {
      const answer = await api.propose({ idea: run.idea, countries: run.countries, usedTokens: tokensOf(run) });
      // The server decides who gets a full report. A report that was started with a code but is now asked without one must not turn into a brief unnoticed.
      if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: answer.tokens });
      return { patch: { proposals: answer.proposals }, sources: answer.sources, tokens: answer.tokens, usage: answer.usage, message: answer.notes.join(" ") };
    },
    // The user answers this one: the page calls `complete` with the competitors they confirmed.
    async confirm() {
      return { pause: true };
    },

    // Part C1: the pages of every confirmed competitor, a few at a time. Each competitor is saved as soon as it is read, so a stopped
    // step goes on from the ones that are done.
    async pages(run, tools) {
      const confirmed = confirmedOf(run);
      const todo = confirmed.filter((c) => !tools.current().evidence?.pages[c.domain]);
      await pool(todo, PAGES_AT_ONCE, async (c) => {
        // The first country of the report is the one whose page is looked for (RR-03, answer 3).
        const answer = await api.pages({ reportId: run.id, domain: c.domain, productPage: c.productPage, country: run.countries[0], product: c.product, company: c.company });
        if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: 0 });
        const done = Object.keys(tools.current().evidence?.pages ?? {}).length + 1;
        await tools.commit({
          evidence: { pages: { [c.domain]: { domain: c.domain, pages: answer.pages, notes: answer.notes.map((note) => `${c.product}: ${note}`) } } },
          sources: answer.sources,
          message: SUMMARY.pagesWorking(done, confirmed.length),
        });
      });
      const read = tools.current().evidence?.pages ?? {};
      const total = confirmed.reduce((sum, c) => sum + (read[c.domain]?.pages.length ?? 0), 0);
      const none = confirmed.filter((c) => (read[c.domain]?.pages.length ?? 0) === 0).map((c) => c.product);
      const notes = confirmed.flatMap((c) => read[c.domain]?.notes ?? []);
      return { message: [SUMMARY.pagesDone(total, confirmed.length), none.length > 0 ? SUMMARY.noPages(none) : "", ...notes].filter(Boolean).join(" ") };
    },

    // Part D (RR-03), changed in RR-05 (answer 7): for each competitor, one after another, one request that reads the archived copies of its home page and
    // pricing page and says which pairs of copies are worth asking about (no AI), then one request for each such pair (one call to the AI). A wait that Groq
    // asks for repeats only the pair it came in, never the pairs already asked. The plan and the answers so far are saved, so that a reload goes on from there.
    async history(run, tools) {
      const confirmed = confirmedOf(run);
      for (const [i, c] of confirmed.entries()) {
        const now = tools.current();
        if (now.evidence?.history?.[c.domain]) continue;
        const pages = now.evidence?.pages[c.domain]?.pages ?? [];
        if (!pages.some((page) => page.text.trim())) {
          await tools.commit({ evidence: { history: { [c.domain]: unreadable({ competitor: c.product, domain: c.domain }, [SUMMARY.noPagesForHistory]) } } });
          continue;
        }
        await tools.commit({ message: SUMMARY.historyWorking(c.product, i + 1, confirmed.length) });
        const base = { reportId: run.id, competitor: c.product, domain: c.domain, pages };
        let work = now.evidence?.historyWork?.[c.domain];
        for (let planned = 0; ; planned++) {
          if (!work) {
            const answer = await withWaits(() => api.history({ ...base, usedTokens: tokensOf(tools.current()) }), tools, c.product, SUMMARY.historyWaiting);
            if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: answer.tokens });
            work = { plan: answer.plan, results: [] };
            await tools.commit({ evidence: { historyWork: { [c.domain]: work } }, tokens: answer.tokens, sources: answer.sources });
          }
          let stale = false;
          for (const ask of work.plan.asks) {
            if (work.results.some((r) => r.key === ask.key)) continue;
            const answer = await withWaits(() => api.historyPair({ ...base, ask: ask.key, asOf: work!.plan.asOf, usedTokens: tokensOf(tools.current()) }), tools, c.product, SUMMARY.historyWaiting);
            if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: answer.tokens });
            if (answer.stale || !answer.result) {
              stale = true;
              await tools.commit({ tokens: answer.tokens, usage: answer.usage });
              break;
            }
            work = { ...work, results: [...work.results, answer.result] };
            await tools.commit({ evidence: { historyWork: { [c.domain]: work } }, tokens: answer.tokens, usage: answer.usage });
          }
          if (!stale) break;
          // The archive gave other copies than the plan's: plan again, once. A second time is a failure to report.
          if (planned >= 1) throw new StepError(SUMMARY.planChanged, { refused: false, tokens: 0 });
          work = undefined;
        }
        // RR-45 and RR-46: a change is kept only when it is for this product (src/lib/facts/fit.ts).
        const results = fitHistory(work.results, pages, { product: c.product, company: c.company, domain: c.domain, idea: run.idea });
        await tools.commit({ evidence: { history: { [c.domain]: finishHistory(work.plan, results) } } });
      }
      const outcomes = confirmed.flatMap((c) => tools.current().evidence?.history?.[c.domain] ?? []);
      return { message: historySummary(outcomes) };
    },

    // RR-04, part D2 and D3: one request for each competitor, one after another: its App Store reviews in the chosen countries, and Hacker News comments.
    // No AI is used. Each competitor is saved as soon as it is read.
    async reviews(run, tools) {
      const confirmed = confirmedOf(run);
      for (const [i, c] of confirmed.entries()) {
        if (tools.current().evidence?.reviews?.[c.domain]) continue;
        await tools.commit({ message: SUMMARY.reviewsWorking(c.product, i + 1, confirmed.length) });
        const audience = tools.current().evidence?.facts[c.domain]?.claims.find((claim) => claim.field === "audience")?.text ?? "";
        const answer = await api.reviews({ reportId: run.id, product: c.product, company: c.company, domain: c.domain, countries: run.countries, idea: run.idea, audience });
        if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: 0 });
        await tools.commit({ evidence: { reviews: { [c.domain]: answer.voice } }, sources: answer.sources, tokens: answer.tokens });
      }
      return { message: reviewsSummary(confirmed.flatMap((c) => tools.current().evidence?.reviews?.[c.domain] ?? [])) };
    },

    // RR-04, part D4: one request for each group of texts (25 reviews or 15 comments). The AI only tags; the counts are made here, by code,
    // when every group of a competitor has been tried. A group whose answer could not be used stays untagged, and is counted as untagged.
    async tags(run, tools) {
      const confirmed = confirmedOf(run);
      for (const [i, c] of confirmed.entries()) {
        const read = tools.current().evidence?.reviews?.[c.domain];
        if (!read || tools.current().evidence?.voice?.[c.domain]?.done) continue;
        let voice: VoiceTagged = tools.current().evidence?.voice?.[c.domain] ?? { competitor: c.product, domain: c.domain, tags: [], batches: { tried: [], failed: [] }, done: false, counts: [], notes: [] };
        // Only the newest texts of a competitor are tagged (RR-05, answer 3); all are read, and the counts say how many were left out.
        const groups = voiceBatches(chooseToTag(read.texts).chosen);
        for (const [g, group] of groups.entries()) {
          const key = batchKey(group);
          if (voice.batches.tried.includes(key)) continue;
          await tools.commit({ message: SUMMARY.tagsWorking(c.product, i + 1, confirmed.length, g + 1, groups.length) });
          const answer = await withWaits(
            () => api.tags({ reportId: run.id, competitor: c.product, source: group[0].source, texts: group, usedTokens: tokensOf(tools.current()) }),
            tools,
            c.product,
            SUMMARY.tagsWaiting,
          );
          if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: answer.tokens });
          voice = {
            ...voice,
            tags: [...voice.tags, ...answer.tags],
            batches: { tried: [...voice.batches.tried, key], failed: answer.failed ? [...voice.batches.failed, key] : voice.batches.failed },
            notes: answer.failed && !voice.notes.includes(answer.failed) ? [...voice.notes, answer.failed] : voice.notes,
          };
          await tools.commit({ evidence: { voice: { [c.domain]: voice } }, tokens: answer.tokens, usage: answer.usage });
        }
        voice = { ...voice, done: true, counts: countsOf(c.product, read, voice, new Date(now()).toISOString()) };
        await tools.commit({ evidence: { voice: { [c.domain]: voice } } });
      }
      return { message: tagsSummary(confirmed.flatMap((c) => tools.current().evidence?.voice?.[c.domain] ?? [])) };
    },

    // RR-06, part C1: one request for each competitor, one after another: the features its product and pricing pages list, each with its words and a support check.
    async offer(run, tools) {
      const confirmed = confirmedOf(run);
      for (const [i, c] of confirmed.entries()) {
        const now = tools.current();
        if (now.evidence?.offer?.[c.domain]) continue;
        const pages = now.evidence?.pages[c.domain]?.pages ?? [];
        if (!pages.some((page) => page.text.trim())) {
          await tools.commit({ evidence: { offer: { [c.domain]: emptyOffer(c.product, c.domain, SUMMARY.noPagesForOffer) } } });
          continue;
        }
        await tools.commit({ message: SUMMARY.offerWorking(c.product, i + 1, confirmed.length) });
        const answer = await withWaits(
          () => api.offer({ reportId: run.id, competitor: c.product, domain: c.domain, pages, usedTokens: tokensOf(tools.current()) }),
          tools,
          c.product,
          SUMMARY.offerWaiting,
        );
        if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: answer.tokens });
        const outcome = fitOffer(answer.outcome, pages, { product: c.product, company: c.company, domain: c.domain, idea: run.idea });
        await tools.commit({ evidence: { offer: { [c.domain]: outcome } }, tokens: answer.tokens, usage: answer.usage });
      }
      return { message: offerSummary(confirmed.flatMap((c) => tools.current().evidence?.offer?.[c.domain] ?? [])) };
    },

    // RR-06, part C2: one request for each competitor, one after another: its careers page is read (the same rules as the other pages) and its open roles are grouped by team.
    async selling(run, tools) {
      const confirmed = confirmedOf(run);
      for (const [i, c] of confirmed.entries()) {
        if (tools.current().evidence?.selling?.[c.domain]) continue;
        await tools.commit({ message: SUMMARY.sellingWorking(c.product, i + 1, confirmed.length) });
        const answer = await withWaits(() => api.selling({ competitor: c.product, domain: c.domain, usedTokens: tokensOf(tools.current()) }), tools, c.product, SUMMARY.sellingWaiting);
        if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: answer.tokens });
        await tools.commit({ evidence: { selling: { [c.domain]: answer.outcome } }, sources: answer.sources, tokens: answer.tokens, usage: answer.usage });
      }
      return { message: sellingSummary(confirmed.flatMap((c) => tools.current().evidence?.selling?.[c.domain] ?? [])) };
    },

    // Part C2 to C4: one request for each competitor, one after another (the free AI allowance is small).
    async facts(run, tools) {
      const confirmed = confirmedOf(run);
      for (const [i, c] of confirmed.entries()) {
        const now = tools.current();
        if (now.evidence?.facts[c.domain]) continue;
        const pages = now.evidence?.pages[c.domain]?.pages ?? [];
        if (!pages.some((page) => page.text.trim())) {
          await tools.commit({ evidence: { facts: { [c.domain]: emptyOutcome(c.product, c.domain) } } });
          continue;
        }
        await tools.commit({ message: SUMMARY.factsWorking(c.product, i + 1, confirmed.length) });
        const answer = await withWaits(() => api.facts({ reportId: run.id, competitor: c.product, domain: c.domain, pages, usedTokens: tokensOf(tools.current()) }), tools, c.product);
        if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: answer.tokens });
        // RR-45 and RR-46: a price or fact is kept only when it is for this product (src/lib/facts/fit.ts).
        const outcome = fitFacts(answer.outcome, pages, { product: c.product, company: c.company, domain: c.domain, idea: run.idea });
        await tools.commit({ evidence: { facts: { [c.domain]: outcome } }, tokens: answer.tokens, usage: answer.usage });
      }
      const outcomes = confirmed.flatMap((c) => tools.current().evidence?.facts[c.domain] ?? []);
      return { message: factsSummary(outcomes) };
    },

    // RR-05, part C and D. "Check the evidence": every fact's quote is looked for once more in the page it was copied from, and the claims and the counted numbers get their ids.
    // No AI, so no tokens. The same code runs again for the lessons and for the report, so the ids agree.
    async verify(run) {
      const built = evidenceOf(run);
      return { message: SUMMARY.verified(built.facts.length + built.changes.length + built.features.length, built.counts.length, built.setAside.length) };
    },

    // One request: the lessons, the market's players and what is changing, on Qwen (a free brief on gpt-oss-120b). The server checks every lesson (rule 7 and the rest).
    async lessons(run, tools) {
      const kept = tools.current().evidence?.lessons;
      if (kept) return { message: lessonsSummary(kept) };
      const items = evidenceItems(evidenceOf(run));
      if (items.length < 2) return { message: SUMMARY.noEvidence };
      const names = confirmedOf(run).map((c) => c.product);
      const countryNames = run.countries.map((code) => COUNTRY_NAMES[code]).join(", ");
      const answer = await withWaits(() => api.lessons({ idea: run.idea, countryNames, names, items, usedTokens: tokensOf(tools.current()) }), tools, "your report", SUMMARY.lessonsDoing);
      if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: answer.tokens });
      return { patch: { evidence: { lessons: answer.result } }, tokens: answer.tokens, usage: answer.usage, message: lessonsSummary(answer.result) };
    },

    // The report is put together from what the steps kept, by code alone. Then one request asks for the brief's one-line verdict (RR-15, part C), which the server checks against the brief's own
    // lines. The report never waits on it: whatever goes wrong, the report is saved without the line and the step says why.
    async assemble(run, tools) {
      const report = assembleReport(run);
      const brief = buildBrief(report);
      // Nothing was counted and there are no lessons: there is nothing for a sentence to be about.
      if (brief.headlineRule === "none" && report.lessons.length === 0) return { patch: { report }, message: SUMMARY.assembled };
      let answer: VerdictAnswer;
      try {
        answer = await withWaits(() => api.verdict({ lines: briefLines(report, brief), usedTokens: tokensOf(tools.current()) }), tools, "your report", SUMMARY.verdictDoing);
      } catch (error) {
        const why = error instanceof Error ? error.message : String(error);
        return { patch: { report }, tokens: error instanceof StepError ? error.options.tokens : 0, message: `${SUMMARY.assembled} ${SUMMARY.noVerdict(why)}` };
      }
      if (answer.mode !== run.mode) throw new StepError(CODE_MISSING, { refused: false, tokens: answer.tokens });
      const { verdict } = answer.result;
      return {
        patch: { report: { ...report, verdict, sources: { ...report.sources, tokens: mergeUsage(report.sources.tokens, answer.usage) } } },
        tokens: answer.tokens,
        usage: answer.usage,
        message: verdict ? SUMMARY.assembled : `${SUMMARY.assembled} ${SUMMARY.verdictRefused}`,
      };
    },
  };
}

/** The line under the lessons step (approved by the reviewer, 2026-12-06). */
export function lessonsSummary(result: LessonsResult): string {
  const shown = result.lessons.length;
  const dropped = result.rejected.length;
  const parts = [`${plural(shown, "lesson", "lessons")} kept.`, dropped > 0 ? `${plural(dropped, "lesson", "lessons")} dropped by the checks.` : "", shown < LESSONS_STEP.minimum ? `Fewer than ${LESSONS_STEP.minimum} passed the checks, so only those are shown.` : "", result.rewriteNote ?? ""];
  return parts.filter(Boolean).join(" ");
}

/** The line under the step when the history is read. Approved by the owner, 2026-12-09 (RR-23). */
export function historySummary(outcomes: readonly HistoryOutcome[]): string {
  const count = (result: HistoryOutcome["result"]) => outcomes.filter((o) => o.result === result).length;
  const changes = outcomes.reduce((total, o) => total + o.changes.length, 0);
  const held = outcomes.reduce((total, o) => total + o.held.length, 0);
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const parts = [
    `Read the history of ${plural(outcomes.length, "competitor", "competitors")}.`,
    `${plural(changes, "change", "changes")} found for ${plural(count("changes"), "competitor", "competitors")}.`,
    `${plural(count("unchanged"), "competitor", "competitors")} with no change.`,
    count("unconfirmed") > 0 ? `${plural(count("unconfirmed"), "competitor", "competitors")} with changes that could not be confirmed.` : "",
    count("unreadable") > 0 ? `${plural(count("unreadable"), "competitor", "competitors")} with no history that could be read.` : "",
    held > 0 ? `${plural(held, "price change", "price changes")} held back until a second copy shows the new price.` : "",
  ];
  return parts.filter(Boolean).join(" ");
}

/** The line under the offer step. Approved by the owner, 2026-12-09 (RR-23). */
export function offerSummary(outcomes: readonly OfferOutcome[]): string {
  const features = outcomes.reduce((total, o) => total + o.claims.length, 0);
  const withFeatures = outcomes.filter((o) => o.claims.length > 0).length;
  const dropped = outcomes.reduce((total, o) => total + o.counts.refusedByCode + o.counts.support.no, 0);
  return `Found ${plural(features, "feature", "features")} for ${plural(withFeatures, "competitor", "competitors")}.${dropped > 0 ? ` ${dropped} could not be kept and ${dropped === 1 ? "was" : "were"} set aside.` : ""}`;
}

/** The line under the how-they-sell step. Approved by the owner, 2026-12-09 (RR-23). */
export function sellingSummary(outcomes: readonly SellingOutcome[]): string {
  const roles = outcomes.reduce((total, o) => total + o.roles.length, 0);
  const withPage = outcomes.filter((o) => o.page).length;
  return `Read the careers page of ${plural(withPage, "competitor", "competitors")} of ${outcomes.length} and counted ${plural(roles, "open role", "open roles")}.`;
}

/** The line under the step when the facts are found. */
export function factsSummary(outcomes: readonly FactsOutcome[]): string {
  const sum = (pick: (o: FactsOutcome) => number) => outcomes.reduce((total, o) => total + pick(o), 0);
  const facts = sum((o) => o.claims.length);
  const readings = sum((o) => o.claims.filter((c) => c.kind === "reading").length);
  return `${SUMMARY.factsDone(facts, readings, outcomes.length)} ${SUMMARY.setAside(sum((o) => o.counts.refusedByCode), sum((o) => o.counts.support.no), sum((o) => o.notFound.length))}`;
}

/** The counts of one competitor, made by code from the tags: one for each source that had texts. */
export function countsOf(competitor: string, read: VoiceRead, voice: Pick<VoiceTagged, "tags">, capturedAt: string): VoiceTagged["counts"] {
  const saved = (source: "appstore" | "hn"): SavedText[] => read.texts.filter((text) => text.source === source);
  const { left, offTopic } = chooseToTag(read.texts);
  const notSent = new Set(left.map((text) => text.id));
  const setAside = new Set(offTopic.map((text) => text.id));
  return (["appstore", "hn"] as const).flatMap((source) => (saved(source).length > 0 ? [countVoice(source, competitor, saved(source), voice.tags, capturedAt, notSent, setAside)] : []));
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The line under the step when the reviews and comments are read. Approved by the owner, 2026-12-09 (RR-23). */
export function reviewsSummary(reads: readonly VoiceRead[]): string {
  const of = (source: "appstore" | "hn") => reads.reduce((total, r) => total + r.texts.filter((t) => t.source === source).length, 0);
  const withApp = reads.filter((r) => r.apps.length > 0).length;
  return `Read ${plural(of("appstore"), "review", "reviews")} and ${plural(of("hn"), "comment", "comments")} for ${plural(reads.length, "competitor", "competitors")}. ${plural(withApp, "competitor", "competitors")} with an app that is clearly theirs.`;
}

/** The line under the step when the texts are tagged. Approved by the owner, 2026-12-09 (RR-23). */
export function tagsSummary(voices: readonly VoiceTagged[]): string {
  const sum = (pick: (c: VoiceTagged["counts"][number]) => number) => voices.reduce((total, v) => total + v.counts.reduce((n, c) => n + pick(c), 0), 0);
  // The texts that were sent to the AI: the newest ones of each competitor (RR-05, answer 3). The older ones are not counted here.
  const read = sum((c) => c.read - (c.notTagged ?? 0));
  const untagged = sum((c) => c.untagged);
  const withCounts = voices.filter((v) => v.counts.some((c) => c.tagged > 0)).length;
  return `Tagged ${read - untagged} of ${plural(read, "text", "texts")} for ${plural(withCounts, "competitor", "competitors")} with counts.${untagged > 0 ? ` ${plural(untagged, "text", "texts")} could not be tagged.` : ""}`;
}
