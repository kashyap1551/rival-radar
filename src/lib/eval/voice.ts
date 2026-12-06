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
import { batchKey, tagBatch, voiceBatches } from "../voice/tag";
import type { VoiceRead, VoiceText } from "../voice/types";
import { clean } from "./propose";

// The customer voice check (docs/evals/VOICE-1.md, RR-04 part D6): for each competitor of a market, read its App Store reviews and Hacker News
// comments as the live steps do (src/lib/voice/read.ts), tag them one group at a time on `openai/gpt-oss-20b` (src/lib/voice/tag.ts), and count them
// by code (the same `countsOf` as the browser step). Clients are handed in, so a test can run all of it on invented ones.

export const VOICE_CAP = 50_000;
/** The share of texts that may be left without a tag in a market (bar 4). */
export const MAX_UNTAGGED = 0.05;
/** The competitors a market must have topic counts for (bar 2). */
export const MIN_WITH_COUNTS = 3;

export type VoiceTarget = { name: string; company: string; domain: string };
export type VoiceEvalMarket = { id: "us" | "in" | "uk"; name: string; countries: Country[]; competitors: VoiceTarget[] };

export type GroupCall = { competitor: string; source: "appstore" | "hn"; texts: number; tokens: number; seconds: number; failed: string | null };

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
      const groups = voiceBatches(read.texts);
      runs.push({ name: target.name, domain: target.domain, read, tags: [], groups: { total: groups.length, tried: 0, failed: 0 }, counts: [], tokens: 0, readSeconds: (deps.now() - t) / 1000, problem });
      log(`  ${read.apps.length} apps, ${read.texts.filter((x) => x.source === "appstore").length} reviews, ${read.texts.filter((x) => x.source === "hn").length} comments, ${groups.length} groups to tag`);
    }

    // 2. Tagging: one group of each competitor in turn, so that a tight allowance is shared. Reviews before comments, as the step does.
    const lists = runs.map((r) => voiceBatches(r.read.texts));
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
  const read = market.runs.reduce((n, run) => n + run.counts.reduce((m, c) => m + c.read, 0), 0);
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
export function renderVoiceResults(run: VoiceEval, cap = VOICE_CAP): string {
  const lines: string[] = [
    "# Customer voice check 1: results",
    "",
    "Written by `npm run eval -- voice1`. The markets, the bars and the token cap are in `docs/evals/VOICE-1.md`, written before the run. This file holds counts, app names and addresses only: no review or comment text is kept in it, and no keys.",
    "",
    "## The bars",
    "",
    "| Market | Bar 1: no wrongly matched app (judged by hand from the apps below) | Competitors with topic counts | Bar 2: at least 3 | Example quotes | Not found in their text | Bar 3: all found | Texts read | Left untagged | Rate | Bar 4: at most 5% |",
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

  lines.push("", "## Each competitor", "", "| Market | Competitor | Reviews read | Comments read | Groups tried (not usable) of | Tokens | Seconds reading | Note |", "|---|---|---|---|---|---|---|---|");
  for (const market of run.markets) {
    for (const r of market.runs) {
      const of = (source: "appstore" | "hn") => r.read.texts.filter((t) => t.source === source).length;
      lines.push(`| ${market.name} | ${clean(r.name)} | ${of("appstore")} | ${of("hn")} | ${r.groups.tried} (${r.groups.failed}) of ${r.groups.total} | ${r.tokens} | ${r.readSeconds.toFixed(1)} | ${clean([...(r.problem ? [r.problem] : []), ...r.read.notes].join(" "))} |`);
    }
  }

  lines.push("", "## The counts", "", "Counted by code from the AI's tags. Read = about the product + about something else + untagged.", "");
  for (const market of run.markets) {
    lines.push(`### ${market.name}`, "");
    for (const r of market.runs) {
      if (r.counts.length === 0) lines.push(`- ${clean(r.name)}: nothing to count.`);
      for (const c of r.counts) {
        const topics = c.topics.map((t) => `${t.topic} ${t.count}${t.lowStar === null ? "" : ` (${t.lowStar} at 1 or 2 stars)`}, ${t.examples.length} ${t.examples.length === 1 ? "example" : "examples"}`).join("; ");
        lines.push(`- ${clean(r.name)}, ${c.source === "appstore" ? "App Store reviews" : "Hacker News comments"}: read ${c.read}, about the product ${c.tagged}, about something else ${c.notAbout}, untagged ${c.untagged}. ${topics || "No topic counted."}`);
      }
    }
    lines.push("");
  }

  lines.push("## Every call to the AI", "", "| Market | Competitor | Source | Texts | Tokens | Seconds | Answer not usable |", "|---|---|---|---|---|---|---|");
  for (const market of run.markets) for (const c of market.calls) lines.push(`| ${market.name} | ${clean(c.competitor)} | ${c.source === "appstore" ? "reviews" : "comments"} | ${c.texts} | ${c.tokens} | ${c.seconds.toFixed(1)} | ${c.failed ? "yes" : "no"} |`);
  lines.push("");
  return lines.join("\n");
}
