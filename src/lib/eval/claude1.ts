import { claudeMaxTokens } from "../ai/anthropic";
import { estimateTokens, type GroqClient } from "../ai/groq";
import { claudeChoice, MODELS, type ClaudeModelId, type Job } from "../ai/models";
import { dollarsOf } from "../ai/providers";
import { askCard, askOpenings } from "../battlecards/ask";
import { cardLines, complaintTotals, COMPLAINTS_NEEDED, isFound, savedSources, type Sources } from "../battlecards/lines";
import { companiesSay, hasEnough, makeBattlecards, type Asker } from "../battlecards/make";
import type { BattlecardSet } from "../battlecards/types";
import type { SupportAnswer } from "../facts/answer";
import { askSupport, findFacts } from "../facts/find";
import type { FactsOutcome } from "../facts/types";
import { COUNTRY_NAMES } from "../intake/types";
import { assembleReport, evidenceOf } from "../report/assemble";
import { evidenceItems } from "../report/evidence";
import { writeLessons, type LessonsResult } from "../report/lessons";
import type { Report } from "../report/types";
import type { RunRecord } from "../run/types";
import { tagBatch, voiceBatches } from "../voice/tag";
import type { VoiceText } from "../voice/types";
import { BATCH_PRICE } from "./claudeBatch";

// CLAUDE-1 (docs/evals/CLAUDE-1.md, RR-39 Phase B): the same questions asked of Groq's current models, of Claude Haiku 5.5 and of Claude Sonnet 5.5, with the site's own step
// functions; code counts what code can count, and the rest goes on rating sheets that do not say which model wrote what. The AI is handed in, so a test runs all of it on none.

export const CLAUDE1 = {
  doc: "docs/evals/CLAUDE-1.md",
  results: "docs/evals/CLAUDE-1-results.md",
  dir: ".cache/claude1",
  capDollars: 4,
  /** A run stops waiting after this long. What was sent stays with Anthropic, and the next run collects it. */
  waitMinutes: 10,
  /** Set to "yes" only after the owner has typed "go RR-39-B". */
  goVariable: "RR_CLAUDE_GO",
  samples: [
    { id: "us", file: ".cache/samples/us-meeting-notes.json" },
    { id: "in", file: ".cache/samples/in-gst-billing.json" },
  ],
  texts: ".cache/samples/voice3-texts.json",
} as const;

export const ARMS = ["groq", "haiku", "sonnet"] as const;
export type Arm = (typeof ARMS)[number];
export const ARM_NAMES: Record<Arm, string> = { groq: "Groq now", haiku: "Claude Haiku 5.5", sonnet: "Claude Sonnet 5.5" };
export const ARM_MODELS: Record<Exclude<Arm, "groq">, ClaudeModelId> = { haiku: MODELS.claudeHaiku, sonnet: MODELS.claudeSonnet };

/** One of the 30 frozen texts of the tagging check. */
export type Frozen = { n: number; competitor: string; text: VoiceText };
export type Sample = { id: string; run: RunRecord };
export type Inputs = { samples: Sample[]; texts: Frozen[] };
export type Ai = Pick<GroqClient, "chat">;

export type ArmResults = {
  tags: { n: number; tag: { topics: string[]; sentiment: string; about: boolean } | null }[];
  facts: { market: string; competitor: string; outcome: FactsOutcome | null; problem: string | null }[];
  checks: { market: string; competitor: string; text: string; quote: string; answer: SupportAnswer | null }[];
  lessons: { market: string; result: LessonsResult | null; problem: string | null }[];
  cards: { market: string; set: BattlecardSet | null; problem: string | null }[];
};

const said = (error: unknown) => (error instanceof Error ? error.message : "it failed");

/** All at once when the questions are gathered into batches, one after another when a free allowance is counted by the minute. */
async function each<T, R>(items: readonly T[], together: boolean, ask: (item: T) => Promise<R>): Promise<R[]> {
  if (together) return Promise.all(items.map(ask));
  const out: R[] = [];
  for (const item of items) out.push(await ask(item));
  return out;
}

/** Every question of one set asked straight away, so that they all go into the first batch: none of them depends on another's answer. */
function askedAtOnce(report: Report, sources: Sources, asker: Asker): Asker {
  // A failure waits for whoever reads the answer.
  const held = <T>(promise: Promise<T>) => (promise.catch(() => {}), promise);
  const withLines = cardLines(report, sources).cards.filter((card) => card.lines.length > 0);
  const cards = new Map(withLines.filter((card) => hasEnough(card.lines)).map((card) => [card.competitor, held(asker.card(card))]));
  const totals = complaintTotals(withLines);
  const openings = totals.length > 0 ? held(asker.openings({ totals, companies: companiesSay(withLines) })) : null;
  return { card: ({ competitor }) => cards.get(competitor)!, openings: () => openings! };
}

export async function runArm(ai: Ai, inputs: Inputs, options: { together: boolean; now: () => number; log: (line: string) => void }): Promise<ArmResults> {
  const { together, log } = options;

  const tags = async (): Promise<ArmResults["tags"]> => {
    const groups = new Map<string, Frozen[]>();
    for (const t of inputs.texts) groups.set(`${t.competitor}|${t.text.source}`, [...(groups.get(`${t.competitor}|${t.text.source}`) ?? []), t]);
    const batches = [...groups.values()].flatMap((group) => voiceBatches(group.map((t) => t.text)).map((texts) => ({ competitor: group[0].competitor, source: group[0].text.source, texts })));
    const found = await each(batches, together, async (batch) => {
      try {
        return (await tagBatch(ai, batch)).tags;
      } catch (error) {
        log(`Tags for ${batch.competitor}: ${said(error)}`);
        return [];
      }
    });
    const byText = new Map(found.flat().map((tag) => [tag.textId, tag]));
    return inputs.texts.map((t) => {
      const tag = byText.get(t.text.id);
      return { n: t.n, tag: tag ? { topics: tag.topics, sentiment: tag.sentiment, about: tag.about } : null };
    });
  };

  const competitors = inputs.samples.flatMap(({ id, run }) => (run.confirmed ?? []).map((c) => ({ market: id, run, competitor: c.product, domain: c.domain })));

  const facts = (): Promise<ArmResults["facts"]> =>
    each(competitors, together, async ({ market, run, competitor, domain }) => {
      try {
        return { market, competitor, outcome: await findFacts({ competitor, domain, mode: "full", pages: run.evidence?.pages[domain]?.pages ?? [] }, { ai }), problem: null };
      } catch (error) {
        log(`Facts for ${competitor}: ${said(error)}`);
        return { market, competitor, outcome: null, problem: said(error) };
      }
    });

  // The quote checks: every model answers the same saved claims and quotes.
  const checks = async (): Promise<ArmResults["checks"]> => {
    const asked = await each(competitors, together, async ({ market, run, competitor, domain }) => {
      const items = (run.evidence?.facts[domain]?.claims ?? []).map((c) => ({ text: c.text, quote: c.quote }));
      if (items.length === 0) return [];
      let answers = new Map<number, SupportAnswer>();
      try {
        answers = await askSupport(ai, { competitor, mode: "full", items });
      } catch (error) {
        log(`Quote checks for ${competitor}: ${said(error)}`);
      }
      return items.map((item, i) => ({ market, competitor, ...item, answer: answers.get(i + 1) ?? null }));
    });
    return asked.flat();
  };

  const lessons = (): Promise<ArmResults["lessons"]> =>
    each(inputs.samples, together, async ({ id, run }) => {
      try {
        const result = await writeLessons({ ai, mode: "full", idea: run.idea, countryNames: run.countries.map((c) => COUNTRY_NAMES[c]).join(", "), names: (run.confirmed ?? []).map((c) => c.product), items: evidenceItems(evidenceOf(run)) });
        return { market: id, result, problem: null };
      } catch (error) {
        log(`Lessons for ${id}: ${said(error)}`);
        return { market: id, result: null, problem: said(error) };
      }
    });

  const cards = (): Promise<ArmResults["cards"]> =>
    each(inputs.samples, together, async ({ id, run }) => {
      try {
        const report = assembleReport(run);
        const sources = savedSources(run);
        const asker: Asker = { card: (input) => askCard(ai, { idea: report.idea, ...input }), openings: (input) => askOpenings(ai, { idea: report.idea, ...input }) };
        const set = await makeBattlecards(report, sources, together ? askedAtOnce(report, sources, asker) : asker, { now: options.now });
        return { market: id, set, problem: null };
      } catch (error) {
        log(`Battlecards for ${id}: ${said(error)}`);
        return { market: id, set: null, problem: said(error) };
      }
    });

  const [t, f, c, l, b] = await each<() => Promise<unknown>, unknown>([tags, facts, checks, lessons, cards], together, (part) => part());
  return { tags: t, facts: f, checks: c, lessons: l, cards: b } as ArmResults;
}

// ── What code counts ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Of the claims the AI gave that were checked, how many were dropped. */
export function droppedOf(facts: ArmResults["facts"]): { dropped: number; checked: number; failed: number } {
  let dropped = 0;
  let kept = 0;
  for (const { outcome } of facts) {
    dropped += outcome?.dropped.length ?? 0;
    kept += outcome?.claims.length ?? 0;
  }
  return { dropped, checked: dropped + kept, failed: facts.filter((f) => !f.outcome).length };
}

/** The complaints of a topic that the report counted for these competitors: App Store reviews of 1 or 2 stars. */
function countedFor(report: Report, topic: string, competitors: readonly string[]): number {
  return competitors.reduce((sum, name) => sum + (report.voice.find((v) => v.competitor === name)?.counts.find((c) => c.source === "appstore")?.topics.find((t) => t.topic === topic)?.lowStar ?? 0), 0);
}

/** The two bars of the new work, counted again from the saved texts and the report. */
export function cardBars(cards: ArmResults["cards"], samples: readonly Sample[]): { lines: number; unverified: number; openings: number; weak: number } {
  const out = { lines: 0, unverified: 0, openings: 0, weak: 0 };
  for (const { market, set } of cards) {
    const run = samples.find((s) => s.id === market)?.run;
    if (!set || !run) continue;
    const sources = savedSources(run);
    const report = assembleReport(run);
    for (const line of set.cards.flatMap((c) => c.lines)) {
      out.lines++;
      if (!isFound(line, sources)) out.unverified++;
    }
    for (const opening of set.openings) {
      out.openings++;
      const counted = countedFor(report, opening.topic, opening.by.map((b) => b.competitor));
      if (counted < COMPLAINTS_NEEDED || counted !== opening.count) out.weak++;
    }
  }
  return out;
}

// ── The blind rating sheets ─────────────────────────────────────────────────────────────────────────────────────────────

const LETTERS = ["A", "B", "C"] as const;
export type Key = Record<string, Record<string, Arm>>;
export type Results = Record<Arm, ArmResults>;

/** The three arms in a new random order. */
function shuffled(random: () => number): Arm[] {
  const arms: Arm[] = [...ARMS];
  for (let i = arms.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [arms[i], arms[j]] = [arms[j], arms[i]];
  }
  return arms;
}

type Item = { id: string; heading: string; about: string[]; answer: (arm: Arm) => string[] };

function sheet(title: string, how: string, items: readonly Item[], key: Key, random: () => number): string {
  const out = [`# ${title}`, "", how, ""];
  for (const item of items) {
    const order = shuffled(random);
    key[item.id] = Object.fromEntries(order.map((arm, i) => [LETTERS[i], arm]));
    out.push(`## ${item.heading}`, "", ...item.about, "");
    order.forEach((arm, i) => out.push(`**${LETTERS[i]}**`, "", ...item.answer(arm), "", "Rating: ____", ""));
  }
  return out.join("\n");
}

const quoted = (text: string) => text.split("\n").map((line) => `> ${line}`);
export const LESSONS_RATED_FOR_EACH = 5;
export const CHECKS_RATED = 30;

export function ratingSheets(results: Results, inputs: Inputs, random: () => number): { sheets: Record<string, string>; key: Key } {
  const key: Key = {};

  const tags = sheet(
    "Tags: which are right?",
    "For each text, write right or wrong after each letter.",
    inputs.texts.map((t) => ({
      id: `tag-${t.n}`,
      heading: `Text ${t.n} (${t.competitor})`,
      about: quoted(t.text.text),
      answer: (arm) => {
        const tag = results[arm].tags.find((x) => x.n === t.n)?.tag;
        return [tag ? `Topics: ${tag.topics.join(", ") || "none"}. Tone: ${tag.sentiment}. About the product: ${tag.about ? "yes" : "no"}.` : "No tag was given."];
      },
    })),
    key,
    random,
  );

  const lessons = sheet(
    "Lessons: which are specific?",
    "A specific lesson says what to do, about which competitor or number, in a way that could not be said of any market. Write specific or not after each letter.",
    inputs.samples.flatMap(({ id, run }) =>
      Array.from({ length: LESSONS_RATED_FOR_EACH }, (_, i) => ({
        id: `lesson-${id}-${i + 1}`,
        heading: `Market ${id.toUpperCase()}, lesson ${i + 1}`,
        about: [`The idea: ${run.idea}`],
        answer: (arm: Arm) => [results[arm].lessons.find((l) => l.market === id)?.result?.lessons[i]?.text ?? "No lesson."],
      })),
    ),
    key,
    random,
  );

  const cardItems: Item[] = inputs.samples.flatMap(({ id, run }) => [
    ...(run.confirmed ?? []).map((c) => ({
      id: `card-${id}-${c.domain}`,
      heading: `Market ${id.toUpperCase()}: ${c.product}`,
      about: [`The idea: ${run.idea}`],
      answer: (arm: Arm) => {
        const card = results[arm].cards.find((x) => x.market === id)?.set?.cards.find((x) => x.competitor === c.product);
        if (!card || card.win.length + card.objections.length === 0) return ["No suggestion."];
        const proof = (lineId: string) => card.lines.find((l) => l.id === lineId)?.quote ?? "";
        return [
          ...card.win.map((w) => `- Where you can win: ${w.text} (based on: "${proof(w.lineId)}")`),
          ...card.objections.map((o) => `- Objection: ${o.objection} Answer: ${o.answer} (based on: "${proof(o.lineId)}")`),
        ];
      },
    })),
    {
      id: `openings-${id}`,
      heading: `Market ${id.toUpperCase()}: complaints nobody answers`,
      about: [`The idea: ${run.idea}`],
      answer: (arm: Arm) => {
        const openings = results[arm].cards.find((x) => x.market === id)?.set?.openings ?? [];
        return openings.length ? openings.map((o) => `- ${o.text} (${o.count} complaints about ${o.topic})`) : ["None named."];
      },
    },
  ]);
  const cards = sheet("Battlecards: which are useful?", "Write useful or not after each letter. The quotes and counts on a card are the same for every letter; only the suggestions differ.", cardItems, key, random);

  // Only the claims the three did not all answer alike.
  const of = (arm: Arm, text: string, quote: string) => results[arm].checks.find((c) => c.text === text && c.quote === quote)?.answer ?? null;
  const disagreed = results.groq.checks.filter(({ text, quote }) => new Set(ARMS.map((arm) => of(arm, text, quote))).size > 1).slice(0, CHECKS_RATED);
  const checks = sheet(
    "Quote checks: does the quote state the claim?",
    disagreed.length ? "These are claims the three models did not agree on. Write right or wrong after each letter." : "The three models agreed on every claim, so there is nothing to rate.",
    disagreed.map((c, i) => ({ id: `check-${i + 1}`, heading: `Claim ${i + 1} (${c.competitor})`, about: [`Claim: ${c.text}`, "", ...quoted(c.quote)], answer: (arm) => [of(arm, c.text, c.quote) ?? "No answer."] })),
    key,
    random,
  );

  return { sheets: { tags, lessons, cards, "quote-checks": checks }, key };
}

// ── The results file ────────────────────────────────────────────────────────────────────────────────────────────────────

const percent = (part: number, whole: number) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : "not measured");

/** What code can say. The ratings are added by hand when they are in. */
export function renderResults(results: Results, samples: readonly Sample[], cost: { claudeDollars: number; tokenLines: string[]; stopped: string | null; at: string }): string {
  const row = (name: string, cell: (arm: Arm) => string) => `| ${name} | ${ARMS.map(cell).join(" | ")} |`;
  const head = [`| Measure | ${ARMS.map((a) => ARM_NAMES[a]).join(" | ")} |`, "|---|---|---|---|"];
  return [
    "# CLAUDE-1: results",
    "",
    `Run on ${cost.at}. The pass bars are in [CLAUDE-1.md](CLAUDE-1.md). The ratings are not in yet.`,
    ...(cost.stopped ? ["", `**Stopped early:** ${cost.stopped}`] : []),
    "",
    "## Counted by code",
    "",
    ...head,
    row("Dropped claims (bar: at most 10%)", (a) => {
      const d = droppedOf(results[a].facts);
      return `${percent(d.dropped, d.checked)} (${d.dropped} of ${d.checked})${d.failed ? `; ${d.failed} competitors failed` : ""}`;
    }),
    row("Texts given a tag, of 30", (a) => String(results[a].tags.filter((t) => t.tag).length)),
    row("Lessons that passed the code's checks", (a) => String(results[a].lessons.reduce((n, l) => n + (l.result?.lessons.length ?? 0), 0))),
    row("Battlecard lines without a verified quote (bar: 0)", (a) => {
      const b = cardBars(results[a].cards, samples);
      return `${b.unverified} of ${b.lines}`;
    }),
    row("Openings on fewer than 3 counted complaints (bar: 0)", (a) => {
      const b = cardBars(results[a].cards, samples);
      return `${b.weak} of ${b.openings}`;
    }),
    "",
    "## Rated by hand, blind",
    "",
    ...head,
    row("Tags right, of 30 (bar: 24)", () => ""),
    row("Lessons specific, of 10 (bar: 7)", () => ""),
    row("Battlecards useful", () => ""),
    row("Quote checks right, where they disagreed", () => ""),
    "",
    "## Cost",
    "",
    `Claude: $${cost.claudeDollars.toFixed(4)} of the $${CLAUDE1.capDollars.toFixed(2)} cap, at the batch price. Groq's free plan: $0.`,
    "",
    ...cost.tokenLines.map((line) => `- ${line}`),
    "",
  ].join("\n");
}

// ── The dry run: what would be asked, and what it might cost ────────────────────────────────────────────────────────────

/** An answer with nothing in it, for each kind of question, so that the steps run to their end without an AI. */
const NOTHING: Partial<Record<Job, unknown>> = {
  page_facts: { claims: [], notFound: [] },
  fact_support: { checks: [] },
  tagging: { items: [] },
  lessons: { lessons: [], players: [], summary: [] },
  market_summary: { lessons: [], players: [], summary: [] },
  battlecards: { win: [], objections: [] },
  white_space: { topics: [] },
};

export type Planned = { job: Job; input: number; maxOutput: number };

export function recorder(): { ai: Ai; calls: Planned[] } {
  const calls: Planned[] = [];
  const ai: Ai = {
    chat: async (request) => {
      // Asked again only because the empty answer left texts out.
      if (!request.label.includes("(the texts left out)")) calls.push({ job: request.job, input: estimateTokens(request.system) + estimateTokens(request.user), maxOutput: request.maxCompletionTokens });
      // Handed over unchecked: the real answers are checked against their shapes, and an empty list would fail some.
      return { data: NOTHING[request.job] as never, model: MODELS.claudeHaiku, attempts: 1 };
    },
  };
  return { ai, calls };
}

/** Follow-up questions that an empty answer never leads to (the quote check after the facts, the check of the lessons, a second try) are allowed for with this much more. */
export const FOLLOW_UPS = 1.5;

/** `likely`: answers half as long as allowed, and 1,500 tokens of thinking where the model thinks. `most`: every answer as long as allowed. Both at the batch price. */
export function estimate(calls: readonly Planned[], model: ClaudeModelId): { calls: number; input: number; likely: number; most: number } {
  let input = 0;
  let likely = 0;
  let most = 0;
  for (const call of calls) {
    const choice = claudeChoice(call.job, model);
    input += call.input;
    likely += dollarsOf(model, call.input, call.maxOutput / 2 + (choice.thinks ? 1_500 : 0));
    most += dollarsOf(model, call.input, claudeMaxTokens(call.maxOutput, choice));
  }
  return { calls: calls.length, input, likely: likely * BATCH_PRICE * FOLLOW_UPS, most: most * BATCH_PRICE * FOLLOW_UPS };
}

/** The lines the battlecards would have, which need no AI: said by the dry run, so that an empty card is seen before anything is paid. */
export function lineCounts(samples: readonly Sample[]): string[] {
  return samples.map(({ id, run }) => {
    const { cards, dropped } = cardLines(assembleReport(run), savedSources(run));
    return `${id.toUpperCase()}: ${cards.map((c) => `${c.competitor} ${c.lines.length}`).join(", ")} lines; ${dropped} left out because their quote was not found.`;
  });
}
