import { TokenCapError } from "../ai/budget";
import { AiError, estimateTokens, type GroqClient } from "../ai/groq";
import type { ModelId } from "../ai/models";
import { historyAnswerSchema, lessonsAnswerSchema, pageFactsAnswerSchema, proposalsAnswerSchema, taggingAnswerSchema } from "../report/types";
import { normalizeDomain } from "../sources/address";
import { servedInNote } from "../sources/language";
import { FAILURE_REASON } from "../sources/reasons";
import type { AppStoreClient } from "../sources/appstore";
import type { HnClient } from "../sources/hn";
import type { Clock } from "../sources/http";
import { domainAnswers, pageCandidates, type Page, type WebsiteReader } from "../sources/website";
import { monthsBefore, type ArchivedPage, type WaybackClient } from "../sources/wayback";
import { pairsOf, readChanges } from "./history";
import { inKindOrder, judge, shuffleSets, withoutModelNames } from "./lessons";
import { FACTS, HISTORY, LESSONS, PROPOSALS, TAGGING } from "./prompts";
import { evidenceKeyOf, evidenceLines, evidenceOf, keys, proposalsOf, selectedOf, stepOf, TOKEN_BAR } from "./results";
import { changedLines } from "./text";
import type { Blind, CommentsRead, DomainCheck, DraftFact, LessonSet, Market, MarketState, Note, PairResult, Pages, Proposal, ReviewsRead, SavedPage, SavedText, SetName, Snapshots, Source, Tag } from "./types";
import { batchesOf, commentTexts, readTags, reviewTexts } from "./voice";

// The Day 0 test for one market. Every unit of work is a step saved under its own key: a run that stops, for a limit or a
// failure, is continued from there. The AI, the sources, the clock and the saving are handed in.

export type Deps = {
  ai: Pick<GroqClient, "chat">;
  web: WebsiteReader;
  wayback: WaybackClient;
  appStore: AppStoreClient;
  hn: HnClient;
  clock: Clock;
  random: () => number;
  /** Tokens used for this market so far. */
  tokensUsed: () => number;
  save: (state: MarketState) => void;
  log: (line: string) => void;
  tokenTarget?: number;
};

const REVIEWS_PER_COMPETITOR = 100;
const COMMENTS_PER_COMPETITOR = 30;
const PROPOSED = 8;

// What is still to come, in tokens, when deciding whether another batch of tags fits under the market's bar.
const EXPECTED = { facts: 5_500, pair: 2_600, pairsPerCompetitor: 4, lessonSet: 14_000 };

export const newState = (market: Market, asOf: Date): MarketState => ({ version: 1, market: market.id, asOf: asOf.toISOString(), activeMs: 0, steps: {} });

const REASONS = FAILURE_REASON;

const livePage = (page: Page): SavedPage => ({ url: page.finalUrl, capturedAt: page.fetchedAt, headline: page.headline, text: page.text, fromArchive: false, lang: page.lang });
const archivedPage = (page: ArchivedPage): SavedPage => ({ url: page.snapshotUrl, capturedAt: page.capturedAt, headline: page.headline, text: page.text, fromArchive: true, lang: page.lang });

export async function runMarket(market: Market, state: MarketState, deps: Deps): Promise<{ failures: Note[]; stopped: string | null }> {
  const asOf = new Date(state.asOf);
  const target = deps.tokenTarget ?? TOKEN_BAR;
  const started = deps.clock.now();
  const before = state.activeMs;
  const failures: Note[] = [];
  let fatal: Error | null = null;

  const save = () => {
    state.activeMs = before + deps.clock.now() - started;
    deps.save(state);
  };
  const log = (line: string) => deps.log(`[${market.id}] ${line}`);

  /** Returns the saved result of a step, or does it and saves it. A failed step stays open for the next run. */
  async function step<T>(key: string, run: () => Promise<T>): Promise<T | undefined> {
    if (key in state.steps) return state.steps[key] as T;
    if (fatal) return undefined;
    try {
      const result = await run();
      state.steps[key] = result;
      save();
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown failure";
      const shown = key.startsWith("lessons:") ? withoutModelNames(message) : message;
      const what = key.startsWith("lessons:") ? "lessons" : key;
      // Nothing more can be asked of the AI after a cap, a used-up allowance, a refused request or an unreachable service.
      if (error instanceof TokenCapError || (error instanceof AiError && error.kind !== "invalid_answer")) fatal ??= new Error(shown);
      else failures.push({ what, reason: shown });
      log(`step ${what} failed: ${shown}`);
      return undefined;
    }
  }

  const done = () => {
    save();
    return { failures, stopped: fatal ? (fatal as Error).message : null };
  };

  // 1. Competitors ───────────────────────────────────────────────────────────────────────────────────────────────────
  log("asking for competitors");
  await step<Proposal[]>(keys.proposals, async () => {
    const { data } = await deps.ai.chat({
      job: "competitor_proposals",
      label: "competitor proposals",
      system: PROPOSALS.system,
      user: PROPOSALS.user(market),
      schema: proposalsAnswerSchema,
      maxCompletionTokens: PROPOSALS.maxCompletionTokens,
      requireComplete: true,
    });
    const seen = new Map<string, Proposal>();
    for (const c of data.competitors) {
      const domain = normalizeDomain(c.domain) ?? c.domain.toLowerCase();
      if (!seen.has(domain)) seen.set(domain, { ...c, domain });
    }
    return [...seen.values()].slice(0, PROPOSED);
  });
  if (proposalsOf(state).length === 0) return done();

  log("checking which domains answer");
  await Promise.all(
    proposalsOf(state).map((p) =>
      step<DomainCheck>(keys.domain(p.domain), async () => {
        if (!normalizeDomain(p.domain)) return { answers: false, reason: "not a usable domain", home: null };
        const home = await deps.web.readHome(p.domain);
        return { answers: domainAnswers(home), reason: home.ok ? "" : REASONS[home.reason], home: home.ok ? home.page : null };
      }),
    ),
  );
  const selected = selectedOf(state);

  // 2. Home and pricing pages ────────────────────────────────────────────────────────────────────────────────────────
  async function readPages(p: Proposal, check: DomainCheck): Promise<Pages> {
    const notes: Note[] = [];
    const note = (reason: string) => notes.push({ what: p.name, reason });
    let home: SavedPage | null = check.home ? livePage(check.home) : null;
    let pricing: SavedPage | null = null;
    let pricingAddress: string | null = null;
    const fromArchive = async (address: string) => {
      const got = await deps.wayback.latest(address, asOf);
      return got.ok ? got.page : null;
    };

    if (check.home) {
      const found = await deps.web.find("pricing", check.home);
      if (found.page) {
        pricing = livePage(found.page);
        pricingAddress = found.page.finalUrl;
      } else {
        const turnedAway = found.tried.find((t) => t.reason === "blocked" || t.reason === "robots");
        const copy = turnedAway ? await fromArchive(turnedAway.url) : null;
        if (copy) {
          pricing = archivedPage(copy);
          pricingAddress = copy.original;
          note("pricing page read from the web archive, because the site did not let us read it");
        }
      }
    } else {
      const copy = await fromArchive(`https://${p.domain}/`);
      if (copy) {
        home = archivedPage(copy);
        note(`home page read from the web archive: ${check.reason}`);
        const links = pageCandidates("pricing", { ...copy, url: copy.original, finalUrl: copy.original, status: 200, fetchedAt: copy.capturedAt, truncated: false });
        for (const address of [...new Set([...links.slice(0, 1), `https://${p.domain}/pricing`])]) {
          const found = await fromArchive(address);
          if (found) {
            pricing = archivedPage(found);
            pricingAddress = found.original;
            break;
          }
        }
      } else note(`no page could be read, live or from the archive: ${check.reason}`);
    }
    // "Sources and limits" says when a page came in another language, because its quotes then are in that language too.
    for (const [what, page] of [["home", home], ["pricing", pricing]] as const) {
      const served = servedInNote(what, page?.lang);
      if (served) note(served);
    }
    if (home && !pricing) note("no pricing page found");
    if (home && !home.fromArchive && home.text.length < 400) note("the home page holds little text without JavaScript");
    return { home, pricing, pricingAddress, notes };
  }

  log("reading home and pricing pages");
  await Promise.all(selected.map((p) => step<Pages>(keys.pages(p.domain), () => readPages(p, stepOf<DomainCheck>(state, keys.domain(p.domain))!))));

  // 3 and 4. Facts and history ───────────────────────────────────────────────────────────────────────────────────────
  async function factsTrack() {
    for (const p of selected) {
      const pages = stepOf<Pages>(state, keys.pages(p.domain));
      if (!pages) continue;
      await step<DraftFact[]>(keys.facts(p.domain), async () => {
        if (!pages.home && !pages.pricing) return [];
        log(`facts: ${p.name}`);
        const { data } = await deps.ai.chat({
          job: "page_facts",
          label: `page facts for ${p.name}`,
          system: FACTS.system,
          user: FACTS.user(p.name, pages),
          schema: pageFactsAnswerSchema,
          maxCompletionTokens: FACTS.maxCompletionTokens,
          requireComplete: true,
        });
        return data.facts.map((fact) => {
          // The address comes from our own record of the page, never from the AI.
          const page = (fact.page === "pricing" ? (pages.pricing ?? pages.home) : (pages.home ?? pages.pricing))!;
          const { field, text, quote, value, plan, price } = fact;
          return { field, text, quote, value, plan, price, sourceUrl: page.url, capturedAt: page.capturedAt };
        });
      });
    }
  }

  async function historyTrack() {
    for (const p of selected) {
      const pages = stepOf<Pages>(state, keys.pages(p.domain));
      if (!pages?.pricingAddress) continue;
      const snapshots = await step<Snapshots>(keys.history(p.domain), async () => {
        log(`archive copies: ${p.name}`);
        const got = await deps.wayback.history(pages.pricingAddress!, { now: asOf, intervalMonths: 6, years: 2 });
        if (!got.ok) {
          // A busy or slow archive is asked again by the next run; anything else will not change.
          if (got.reason === "busy" || got.reason === "timeout" || got.reason === "network") throw new Error(`The web archive did not answer (${got.reason}).`);
          return { copies: [], notes: [{ what: `${p.name}: history`, reason: `the web archive gave no list of copies (${got.reason})` }] };
        }
        const notes = got.failed.map((f) => ({ what: `${p.name}: archived copy of ${f.timestamp.slice(0, 8)}`, reason: `could not be read (${f.reason})` }));
        if (got.pages.length === 0) notes.push({ what: `${p.name}: history`, reason: "no archived copies of the pricing page in the last two years" });
        return { copies: got.pages.map(archivedPage), notes };
      });
      if (!snapshots) continue;
      for (const [older, newer] of pairsOf(snapshots.copies, pages.pricing)) {
        await step<PairResult>(keys.pair(p.domain, older, newer), async () => {
          const dates = { from: older.capturedAt, to: newer.capturedAt };
          const diff = changedLines(older.text, newer.text);
          if (diff.removed.length === 0 && diff.added.length === 0) return { ...dates, unchanged: true, changes: [], setAside: [] };
          log(`changes: ${p.name}, ${older.capturedAt.slice(0, 10)} to ${newer.capturedAt.slice(0, 10)}`);
          const { data } = await deps.ai.chat({
            job: "history_changes",
            label: `history changes for ${p.name}`,
            system: HISTORY.system,
            user: HISTORY.user(p.name, older, newer),
            schema: historyAnswerSchema,
            maxCompletionTokens: HISTORY.maxCompletionTokens,
            requireComplete: true,
          });
          return { ...dates, unchanged: false, ...readChanges(data, older, newer) };
        });
      }
    }
  }

  // 5 and 6. Reviews and comments ────────────────────────────────────────────────────────────────────────────────────
  async function reviewsTrack() {
    for (const p of selected) {
      await step<ReviewsRead>(keys.reviews(p.domain), async () => {
        const what = `${p.name}: App Store reviews`;
        const found = await deps.appStore.findApp(p, market.country);
        if (found.status === "unavailable") throw new Error(`The App Store search did not answer: ${found.reason}.`);
        if (found.status === "not_found") return { app: null, texts: [], notes: [{ what, reason: "no app that is clearly theirs was found" }] };
        const { id, name, seller } = found.app;
        const read = await deps.appStore.readReviews(id, market.country, REVIEWS_PER_COMPETITOR);
        if (read.problem && read.reviews.length === 0) throw new Error(read.problem);
        const notes = read.problem ? [{ what, reason: read.problem }] : [];
        if (read.reviews.length === 0) notes.push({ what, reason: `the app has no reviews in the ${market.country} store` });
        log(`reviews: ${p.name}, ${read.reviews.length}`);
        return { app: { id, name, seller, matchedBy: found.matchedBy }, texts: reviewTexts(id, market.country, read.reviews), notes };
      });
    }
  }

  async function commentsTrack() {
    for (const p of selected) {
      await step<CommentsRead>(keys.comments(p.domain), async () => {
        const found = await deps.hn.findMentions(p, { from: monthsBefore(asOf, 24), to: asOf, max: COMMENTS_PER_COMPETITOR, kind: "comment" });
        if (found.items.length === 0 && found.problems.length > 0) throw new Error(found.problems[0]);
        const notes = found.problems.map((reason) => ({ what: `${p.name}: Hacker News`, reason }));
        log(`comments: ${p.name}, ${found.items.length}`);
        return { texts: commentTexts(found.items), notes };
      });
    }
  }

  let evidenceDone = false;
  const evidenceWork = Promise.all([factsTrack(), historyTrack()]).then(() => void (evidenceDone = true));
  const reading = Promise.all([reviewsTrack(), commentsTrack()]);

  // 5, continued: tagging. It is the large and flexible part, so it only takes what the rest of the market leaves.
  function stillToCome(): number {
    let tokens = (["A", "B"] as const).filter((set) => !(keys.lessons(set) in state.steps)).length * EXPECTED.lessonSet;
    if (evidenceDone) return tokens;
    for (const p of selected) {
      if (!(keys.facts(p.domain) in state.steps)) tokens += EXPECTED.facts;
      const pages = stepOf<Pages>(state, keys.pages(p.domain));
      if (!pages?.pricingAddress) continue;
      const snapshots = stepOf<Snapshots>(state, keys.history(p.domain));
      const open = snapshots
        ? pairsOf(snapshots.copies, pages.pricing).filter(([a, b]) => !(keys.pair(p.domain, a, b) in state.steps)).length
        : EXPECTED.pairsPerCompetitor;
      tokens += open * EXPECTED.pair;
    }
    return tokens;
  }

  type Batch = { competitor: Proposal; source: Source; texts: SavedText[] };

  /** One batch of each competitor in turn, App Store before Hacker News, so that a tight allowance is shared fairly. */
  function batches(): Batch[] {
    return (["appstore", "hn"] as const).flatMap((source) => {
      const each = selected.map((competitor) => {
        const read =
          source === "appstore"
            ? stepOf<ReviewsRead>(state, keys.reviews(competitor.domain))?.texts
            : stepOf<CommentsRead>(state, keys.comments(competitor.domain))?.texts;
        return batchesOf(read ?? [], TAGGING.batchSize[source]).map((texts) => ({ competitor, source, texts }));
      });
      const rounds = Math.max(0, ...each.map((list) => list.length));
      return Array.from({ length: rounds }, (_, i) => each.flatMap((list) => list.slice(i, i + 1))).flat();
    });
  }

  async function taggingTrack() {
    await reading;
    for (const { competitor, source, texts } of batches()) {
      if (fatal) return;
      const key = keys.tags(competitor.domain, source, texts[0]);
      if (key in state.steps) continue;
      const user = TAGGING.user(competitor.name, source, texts);
      const expected = estimateTokens(TAGGING.system) + estimateTokens(user) + TAGGING.maxCompletionTokens;
      const fits = () => deps.tokensUsed() + expected + stillToCome() <= target;
      if (!fits() && !evidenceDone) await evidenceWork;
      if (!fits()) {
        log(`no room under ${target} tokens for more tagging`);
        return;
      }
      await step<Tag[]>(key, async () => {
        log(`tagging: ${competitor.name}, ${texts.length} ${source === "appstore" ? "reviews" : "comments"}`);
        const { data } = await deps.ai.chat({
          job: "tagging",
          label: `tagging for ${competitor.name}`,
          system: TAGGING.system,
          user,
          schema: taggingAnswerSchema,
          maxCompletionTokens: TAGGING.maxCompletionTokens,
          requireComplete: true,
        });
        return readTags(data, texts);
      });
    }
  }

  const tracks = await Promise.allSettled([evidenceWork, reading, taggingTrack()]);
  for (const track of tracks) if (track.status === "rejected") throw track.reason;
  if (fatal) return done();

  // 7 and 8. Verify, then lessons, twice ─────────────────────────────────────────────────────────────────────────────
  const evidence = evidenceOf(market, state);
  if (evidence.claims.length < 2) {
    failures.push({ what: "lessons", reason: "fewer than 2 claims were kept, so no lesson could cite them" });
    return done();
  }
  const lines = evidenceLines(evidence.claims, LESSONS.evidenceTokens);
  const evidenceKey = evidenceKeyOf(lines);
  const known = new Set(evidence.claims.map((c) => c.id));
  const names = selected.map((p) => p.name);
  const blind = (await step<Blind>(keys.blind, async () => shuffleSets(deps.random)))!;

  async function writeLessons(model: ModelId): Promise<LessonSet> {
    const ask = async (user: string, maxCompletionTokens: number) =>
      (await deps.ai.chat({ job: "lessons", model, label: "lessons", system: LESSONS.system, user, schema: lessonsAnswerSchema, maxCompletionTokens, reasoningEffort: "low", requireComplete: true })).data.lessons;
    const first = judge(await ask(LESSONS.user(market, lines), LESSONS.maxCompletionTokens), known, names);
    const lessons = first.accepted.slice(0, LESSONS.count);
    const rejected = [...first.rejected];
    const wanted = LESSONS.count - lessons.length;
    if (wanted > 0) {
      try {
        const user = LESSONS.rewrite(market, lines, lessons.map((l) => l.text), first.rejected.slice(0, wanted), wanted);
        const second = judge(await ask(user, LESSONS.rewriteMaxCompletionTokens), known, names, lessons);
        lessons.push(...second.accepted.slice(0, wanted));
        rejected.push(...second.rejected);
      } catch (error) {
        // One rewrite is allowed; if it comes back unusable, the lessons that passed stand alone.
        if (!(error instanceof AiError && error.kind === "invalid_answer")) throw error;
      }
    }
    return { evidenceKey, lessons: inKindOrder(lessons), rejected, rewritten: wanted > 0 };
  }

  log("writing the two sets of lessons");
  await Promise.all(
    (["A", "B"] as const).map(async (set: SetName) => {
      const key = keys.lessons(set);
      // Lessons written from other evidence than today's are written again.
      if (stepOf<LessonSet>(state, key) && stepOf<LessonSet>(state, key)!.evidenceKey !== evidenceKey) delete state.steps[key];
      await step<LessonSet>(key, () => writeLessons(blind[set]));
    }),
  );
  return done();
}
