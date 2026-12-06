import { TokenCapError } from "../ai/budget";
import { AiError, type GroqClient } from "../ai/groq";
import { Ledger, tokensOf, type LedgerData } from "../ai/ledger";
import type { Tag } from "../day0/types";
import { containsQuote } from "../evidence/verify";
import type { Country, VoiceCounts } from "../report/types";
import { countsOf } from "../run/executors";
import type { AppStoreClient } from "../sources/appstore";
import type { HnClient } from "../sources/hn";
import { readTexts, toVoiceRead } from "../voice/read";
import { batchKey, chooseToTag, tagBatch, voiceBatches } from "../voice/tag";
import type { VoiceRead, VoiceText } from "../voice/types";
import { cutAtWord } from "../day0/text";
import { clean } from "./propose";

// The customer voice check (docs/evals/VOICE-1.md, RR-04 part D6): for each competitor of a market, read its App Store reviews and Hacker News
// comments as the live steps do (src/lib/voice/read.ts), tag them one group at a time on `openai/gpt-oss-20b` (src/lib/voice/tag.ts), and count them
// by code (the same `countsOf` as the browser step). Clients are handed in, so a test can run all of it on invented ones.

export const VOICE_CAP = 50_000;

/** The checks that run this code: VOICE-1 (RR-04: three markets, every text tagged) and VOICE-2 (RR-05: the UK, the newest texts only). */
export type VoiceCheck = { n: 1 | 2; doc: string; command: string; results: string; raw: string; cap: number; markets: readonly VoiceEvalMarket["id"][]; /** How many tagged texts are listed for the reviewer to judge by hand. 0: none. */ sample: number };
export const VOICE_CHECKS: Record<"voice1" | "voice2", VoiceCheck> = {
  voice1: { n: 1, doc: "docs/evals/VOICE-1.md", command: "voice1", results: "docs/evals/VOICE-1-results.md", raw: "day0/raw/voice-1.json", cap: VOICE_CAP, markets: ["us", "in", "uk"], sample: 0 },
  voice2: { n: 2, doc: "docs/evals/VOICE-2.md", command: "voice2", results: "docs/evals/VOICE-2-results.md", raw: "day0/raw/voice-2.json", cap: 22_000, markets: ["uk"], sample: 30 },
};
/** The seed of the 30 texts listed for the reviewer (docs/evals/VOICE-2.md). */
export const SAMPLE_SEED = 20_261_206;
/** The share of texts that may be left without a tag in a market (bar 4). */
export const MAX_UNTAGGED = 0.05;
/** The competitors a market must have topic counts for (bar 2). */
export const MIN_WITH_COUNTS = 3;

export type VoiceTarget = { name: string; company: string; domain: string };
export type VoiceEvalMarket = { id: "us" | "in" | "uk"; name: string; countries: Country[]; competitors: VoiceTarget[] };

export type GroupCall = { competitor: string; source: "appstore" | "hn"; texts: number; tokens: number; seconds: number; /** Why some texts of the group got no tag even after the second ask, or null. */ failed: string | null };

export type VoiceCompetitorRun = {
  name: string;
  domain: string;
  read: VoiceRead;
  tags: Tag[];
  groups: { total: number; tried: number; failed: number };
  counts: VoiceCounts[];
  tokens: number;
  readSeconds: number;
  /** Why this competitor's reading stopped early, or null. */
  problem: string | null;
};

export type VoiceMarketRun = { id: VoiceEvalMarket["id"]; name: string; countries: Country[]; runs: VoiceCompetitorRun[]; calls: GroupCall[]; seconds: number };
export type VoiceEval = { markets: VoiceMarketRun[]; ledger: LedgerData; stopped: string | null };

export type VoiceDeps = {
  ai: Pick<GroqClient, "chat">;
  ledger: Ledger;
  appStore: Pick<AppStoreClient, "findApp" | "readReviews">;
  hn: Pick<HnClient, "findMentions">;
  now: () => number;
};

export async function runVoiceEval(deps: VoiceDeps, markets: readonly VoiceEvalMarket[], log: (line: string) => void = () => undefined): Promise<VoiceEval> {
  const out: VoiceMarketRun[] = [];
  let stopped: string | null = null;
  for (const market of markets) {
    const started = deps.now();
    const runs: VoiceCompetitorRun[] = [];
    const calls: GroupCall[] = [];

    // 1. Reading: no AI, no tokens.
    for (const target of market.competitors) {
      log(`${market.name}: reading ${target.name}`);
      const t = deps.now();
      let read: VoiceRead = { competitor: target.name, domain: target.domain, apps: [], noApp: [], texts: [], notes: [] };
      let problem: string | null = null;
      try {
        read = toVoiceRead({ competitor: target.name, domain: target.domain }, await readTexts({ product: target.name, company: target.company, domain: target.domain, countries: market.countries, now: new Date(deps.now()) }, deps), () => "");
      } catch (error) {
        problem = error instanceof Error ? error.message : "reading failed";
      }
      const groups = voiceBatches(chooseToTag(read.texts).chosen);
      runs.push({ name: target.name, domain: target.domain, read, tags: [], groups: { total: groups.length, tried: 0, failed: 0 }, counts: [], tokens: 0, readSeconds: (deps.now() - t) / 1000, problem });
      log(`  ${read.apps.length} apps, ${read.texts.filter((x) => x.source === "appstore").length} reviews, ${read.texts.filter((x) => x.source === "hn").length} comments, ${groups.length} groups to tag`);
    }

    // 2. Tagging: one group of each competitor in turn, so that a tight allowance is shared. Reviews before comments, as the step does.
    const lists = runs.map((r) => voiceBatches(chooseToTag(r.read.texts).chosen));
    const rounds = Math.max(0, ...lists.map((l) => l.length));
    for (let round = 0; round < rounds && !stopped; round++) {
      for (const [i, run] of runs.entries()) {
        const group = lists[i][round];
        if (!group || stopped) continue;
        const before = tokensOf(deps.ledger.total());
        const t = deps.now();
        let failed: string | null = null;
        try {
          const result = await tagBatch(deps.ai, { competitor: run.name, source: group[0].source, texts: group });
          run.tags.push(...result.tags);
          failed = result.failed;
        } catch (error) {
          if (error instanceof TokenCapError || error instanceof AiError) {
            stopped = error.message;
            log(`  stopped: ${stopped}`);
            break;
          }
          throw error;
        }
        const tokens = tokensOf(deps.ledger.total()) - before;
        run.tokens += tokens;
        run.groups.tried++;
        if (failed) run.groups.failed++;
        calls.push({ competitor: run.name, source: group[0].source, texts: group.length, tokens, seconds: (deps.now() - t) / 1000, failed });
        log(`  tagged ${run.name} (${group[0].source}, ${group.length} texts, ${tokens} tokens${failed ? ", answer not usable" : ""}), ${batchKey(group)}`);
      }
    }

    // 3. Counting: by code, from the tags, as the step does.
    for (const run of runs) run.counts = countsOf(run.name, run.read, { tags: run.tags }, new Date(deps.now()).toISOString());
    out.push({ id: market.id, name: market.name, countries: market.countries, runs, calls, seconds: (deps.now() - started) / 1000 });
  }
  return { markets: out, ledger: deps.ledger.toJSON(), stopped };
}

// ── The texts the reviewer judges by hand ──────────────────────────────────────────────────────────────────────────

export type SampledText = { market: string; competitor: string; source: "appstore" | "hn"; date: string; url: string; rating: number | null; text: string; topics: string[]; sentiment: string; about: boolean };

/** A small seeded random number generator (mulberry32): the same seed gives the same numbers. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const SAMPLE_CHARS = 300;

/**
 * `n` of the texts that got a tag, drawn at random with a fixed seed from all of them in the order market, competitor, source, date (newest first), so that the same
 * run gives the same list. Each text is cut at a word before 300 characters. The builder does not judge them: the reviewer does.
 */
export function sampleTagged(markets: readonly VoiceMarketRun[], n: number, seed = SAMPLE_SEED): SampledText[] {
  const pool: SampledText[] = [];
  for (const market of markets) {
    for (const run of market.runs) {
      const tagOf = new Map(run.tags.map((tag) => [tag.textId, tag]));
      for (const text of run.read.texts) {
        const tag = tagOf.get(text.id);
        if (!tag) continue;
        pool.push({ market: market.name, competitor: run.name, source: text.source, date: text.date, url: text.url, rating: text.rating, text: cutAtWord(text.text.replace(/\s+/g, " ").trim(), SAMPLE_CHARS), topics: tag.topics, sentiment: tag.sentiment, about: tag.about });
      }
    }
  }
  const random = seededRandom(seed);
  const shuffled = pool.map((text, index) => ({ text, index, key: random() })).sort((a, b) => a.key - b.key || a.index - b.index);
  return shuffled.slice(0, n).map((s) => s.text);
}

// ── The bars ────────────────────────────────────────────────────────────────────────────────────────────────────────

export type VoiceBars = {
  /** Bar 1, judged by reading the table of apps: the apps used. */
  appsUsed: number;
  /** Bar 2. */
  withCounts: number;
  bar2: boolean;
  /** Bar 3: example quotes, and the ones not found in their text. Null when there are none, so the bar was not tested. */
  examples: number;
  examplesNotFound: number;
  bar3: boolean | null;
  /** Bar 4: texts read, and texts left without a tag. Null when none were read. */
  read: number;
  untagged: number;
  untaggedRate: number | null;
  bar4: boolean | null;
};

/** Is this example quote in the saved text it points at? The verifier's own function, on the saved text. */
export function exampleIsFound(run: VoiceCompetitorRun, example: { sourceUrl: string; quote: string }): boolean {
  const text = run.read.texts.find((t: VoiceText) => t.url === example.sourceUrl);
  return text !== undefined && containsQuote(text.text, example.quote);
}

export function voiceBarsOf(market: VoiceMarketRun): VoiceBars {
  const examples = market.runs.flatMap((run) => run.counts.flatMap((c) => c.topics.flatMap((t) => t.examples.map((e) => exampleIsFound(run, e)))));
  // Texts that were to be tagged: the newest ones of each competitor; older ones are never sent (RR-05, answer 3).
  const read = market.runs.reduce((n, run) => n + run.counts.reduce((m, c) => m + c.read - (c.notTagged ?? 0), 0), 0);
  const untagged = market.runs.reduce((n, run) => n + run.counts.reduce((m, c) => m + c.untagged, 0), 0);
  const withCounts = market.runs.filter((run) => run.counts.some((c) => c.topics.length > 0)).length;
  const notFound = examples.filter((found) => !found).length;
  return {
    appsUsed: market.runs.reduce((n, run) => n + run.read.apps.length, 0),
    withCounts,
    bar2: withCounts >= MIN_WITH_COUNTS,
    examples: examples.length,
    examplesNotFound: notFound,
    bar3: examples.length === 0 ? null : notFound === 0,
    read,
    untagged,
    untaggedRate: read === 0 ? null : untagged / read,
    bar4: read === 0 ? null : untagged / read <= MAX_UNTAGGED,
  };
}

// ── The results file ────────────────────────────────────────────────────────────────────────────────────────────────

const verdict = (ok: boolean | null) => (ok === null ? "FAIL (not tested)" : ok ? "PASS" : "FAIL");
const pct = (rate: number | null) => (rate === null ? "n/a" : `${(rate * 100).toFixed(1)}%`);

/** The results as markdown. It holds counts, names and addresses only: no review or comment text, which stays under day0/raw (never committed). */
export function renderVoiceResults(run: VoiceEval, check: VoiceCheck = VOICE_CHECKS.voice1): string {
  const cap = check.cap;
  const lines: string[] = [
    `# Customer voice check ${check.n}: results`,
    "",
    check.sample === 0
      ? `Written by \`npm run eval -- ${check.command}\`. The markets, the bars and the token cap are in \`${check.doc}\`, written before the run. This file holds counts, app names and addresses only: no review or comment text is kept in it, and no keys.`
      : `Written by \`npm run eval -- ${check.command}\`. The markets, the bars and the token cap are in \`${check.doc}\`, written before the run. This file holds counts, app names and addresses, and at the end ${check.sample} tagged texts (each cut at ${SAMPLE_CHARS} characters, with the links and numbers taken out when it was read) for the reviewer to judge. No keys.`,
    "",
    "## The bars",
    "",
    "| Market | Bar 1: no wrongly matched app (judged by hand from the apps below) | Competitors with topic counts | Bar 2: at least 3 | Example quotes | Not found in their text | Bar 3: all found | Texts to tag | Left untagged | Rate | Bar 4: at most 5% |",
    "|---|---|---|---|---|---|---|---|---|---|---|",
  ];
  for (const market of run.markets) {
    const b = voiceBarsOf(market);
    lines.push(`| ${market.name} | judged below (${b.appsUsed} apps used) | ${b.withCounts} of ${market.runs.length} | ${verdict(b.bar2)} | ${b.examples} | ${b.examplesNotFound} | ${verdict(b.bar3)} | ${b.read} | ${b.untagged} | ${pct(b.untaggedRate)} | ${verdict(b.bar4)} |`);
  }
  lines.push("", "A bar that could not be tested (no example quote, or no text read) is shown as FAIL: a bar that was not tested is not passed.");

  lines.push("", "## Tokens and time", "");
  for (const market of run.markets) lines.push(`- ${market.name}: ${market.seconds.toFixed(1)} s, ${market.calls.length} calls to the AI, ${market.runs.reduce((n, r) => n + r.tokens, 0)} tokens.`);
  lines.push("");
  for (const [model, u] of Object.entries(run.ledger)) lines.push(`${model}: ${u.calls} calls, ${u.promptTokens} prompt + ${u.completionTokens} completion = ${u.promptTokens + u.completionTokens} tokens.`, "");
  lines.push(`In all: ${Object.values(run.ledger).reduce((n, u) => n + u.promptTokens + u.completionTokens, 0)} of ${cap} allowed.`);
  if (run.stopped) lines.push("", `Stopped: ${clean(run.stopped)} The groups of texts that were not tagged are counted as untagged.`);

  lines.push("", "## The apps used, for bar 1", "", "Each row is an app whose reviews were read. Bar 1 is judged by comparing the product's name with the app's name and seller.", "", "| Market | Product | Country | App used | Seller | Seller matched by | Reviews read |", "|---|---|---|---|---|---|---|");
  for (const market of run.markets) {
    for (const r of market.runs) for (const app of r.read.apps) lines.push(`| ${market.name} | ${clean(r.name)} | ${app.country} | ${clean(app.name)} | ${clean(app.seller)} | ${app.matchedBy === "domain" ? "its web address" : "the company's name"} | ${app.read} |`);
  }
  lines.push("", "## Where no app was used, and what the search passed over", "");
  for (const market of run.markets) {
    for (const r of market.runs) for (const none of r.read.noApp) lines.push(`- ${market.name}, ${clean(r.name)}, ${none.country}: ${none.reason}.${none.considered && none.considered.length > 0 ? ` The search found: ${none.considered.map(clean).join("; ")}.` : " The search found nothing."}`);
  }

  lines.push("", "## Each competitor", "", "| Market | Competitor | Reviews read | Comments read | Older texts not sent | Groups tried (texts still missing) of | Tokens | Seconds reading | Note |", "|---|---|---|---|---|---|---|---|---|");
  for (const market of run.markets) {
    for (const r of market.runs) {
      const of = (source: "appstore" | "hn") => r.read.texts.filter((t) => t.source === source).length;
      const older = r.counts.reduce((n, c) => n + (c.notTagged ?? 0), 0);
      lines.push(`| ${market.name} | ${clean(r.name)} | ${of("appstore")} | ${of("hn")} | ${older} | ${r.groups.tried} (${r.groups.failed}) of ${r.groups.total} | ${r.tokens} | ${r.readSeconds.toFixed(1)} | ${clean([...(r.problem ? [r.problem] : []), ...r.read.notes].join(" "))} |`);
    }
  }

  lines.push("", "## The counts", "", "Counted by code from the AI's tags. Read = about the product + about something else + untagged + older texts that were not sent.", "");
  for (const market of run.markets) {
    lines.push(`### ${market.name}`, "");
    for (const r of market.runs) {
      if (r.counts.length === 0) lines.push(`- ${clean(r.name)}: nothing to count.`);
      for (const c of r.counts) {
        const topics = c.topics.map((t) => `${t.topic} ${t.count}${t.lowStar === null ? "" : ` (${t.lowStar} at 1 or 2 stars)`}, ${t.examples.length} ${t.examples.length === 1 ? "example" : "examples"}`).join("; ");
        lines.push(`- ${clean(r.name)}, ${c.source === "appstore" ? "App Store reviews" : "Hacker News comments"}: read ${c.read}, about the product ${c.tagged}, about something else ${c.notAbout}, untagged ${c.untagged}${c.notTagged ? `, older and not sent ${c.notTagged}` : ""}. ${topics || "No topic counted."}`);
      }
    }
    lines.push("");
  }

  lines.push("## Every call to the AI", "", "| Market | Competitor | Source | Texts | Tokens | Seconds | Some texts still missing after the second ask |", "|---|---|---|---|---|---|---|");
  for (const market of run.markets) for (const c of market.calls) lines.push(`| ${market.name} | ${clean(c.competitor)} | ${c.source === "appstore" ? "reviews" : "comments"} | ${c.texts} | ${c.tokens} | ${c.seconds.toFixed(1)} | ${c.failed ? "yes" : "no"} |`);
  lines.push("");

  if (check.sample > 0) {
    const texts = sampleTagged(run.markets, check.sample);
    lines.push(
      `## ${texts.length} tagged texts for the reviewer to judge`,
      "",
      `Drawn at random with the fixed seed ${SAMPLE_SEED} from every text that got a tag (see \`${check.doc}\`). The builder has not judged them. Each row: the text (cut at ${SAMPLE_CHARS} characters, links and numbers taken out when it was read), the topics and tone the AI gave, whether the AI said it is about the product, and a column for the reviewer ("right", "weak" or "wrong").`,
      "",
      "| # | Competitor | Source | Date | Text | Topics | Tone | About the product | Reviewer |",
      "|---|---|---|---|---|---|---|---|---|",
    );
    for (const [i, t] of texts.entries()) {
      const cell = (value: string) => clean(value).replace(/\|/g, "/");
      lines.push(`| ${i + 1} | ${cell(t.competitor)} | ${t.source === "appstore" ? `review, ${t.rating} stars` : "comment"} | ${t.date.slice(0, 10)} | ${cell(t.text)} ([link](${t.url})) | ${t.topics.join(", ")} | ${t.sentiment} | ${t.about ? "yes" : "no"} | |`);
    }
    lines.push("");
  }
  return lines.join("\n");
}
