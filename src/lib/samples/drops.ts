import { containsQuote } from "../evidence/verify";
import { HEADING_CHARS } from "../facts/rules";
import { DROP_TEXT as FACTS_TEXT } from "../facts/types";
import { DROP_TEXT as HISTORY_TEXT } from "../history/types";
import type { RunRecord } from "../run/types";
import { AMOUNT, findQuote, planLayout, type PlanLayout } from "./layout";
import { statsOf, BARS, PLAN_RULES, planRefusedCount } from "./stats";

// Why a saved run dropped the claims it dropped (RR-11, part B; docs/evals/DROPS-1.md). Each drop gets an id and a cause: refused by a rule of the code (which rule), the support check said
// no, or the lines it named were not found. For a drop about a plan's name, the layout of the saved page around its quote is counted (never quoted). Pure: no network, no AI, no file.

export type DropStep = "facts" | "history" | "offer" | "selling";
export type DropCause = "code" | "support" | "lines";

/** The letter of a step in an id: `uk-F3` is the third dropped fact of the UK report. */
export const STEP_LETTER: Record<DropStep, string> = { facts: "F", history: "H", offer: "O", selling: "R" };
export const STEP_NAME: Record<DropStep, string> = { facts: "Facts", history: "Changes over time", offer: "Features", selling: "Open roles" };

/** Where a heading stands against a quote, in counts: the line directly above the quote, and the line above that. */
export type HeadingAbove = {
  /** A heading directly above the quote: at most 60 characters (the rule of RR-07), no amount in it. */
  heading: boolean;
  /** The line above the heading holds an amount: the layout where a plan's name follows its price, so the heading above a price is the plan before it. */
  priceAboveHeading: boolean;
};

export type DropRecord = {
  id: string;
  step: DropStep;
  competitor: string;
  domain: string;
  /** The reason as the code names it. */
  reason: string;
  cause: DropCause;
  /** The reason in words (the drop texts of the facts and the history steps). */
  rule: string;
  /** For a drop about a plan's name: the plan as the claim's sentence names it ("" when the sentence names none), and the layout of the saved page. */
  plan?: string;
  layout?: PlanLayout | null;
  heading?: HeadingAbove | null;
  /** For a change whose two quotes show no change: the older quote's characters, and whether both quotes stand on the saved page as it was read today (the newest copy). */
  olderChars?: number;
  bothOnPageToday?: boolean;
  /** The claim's characters and its quote's characters, as counts. */
  claimChars: number;
  quoteChars: number | null;
  /** The AI's sentence. Used to match the six prices of FACTS-1; never written to a file. */
  text: string;
};

const RULE_WORDS = (step: DropStep, reason: string): string =>
  (step === "history" ? (HISTORY_TEXT as Record<string, string>)[reason] : (FACTS_TEXT as Record<string, string>)[reason]) ?? reason.replace(/_/g, " ");

const causeOf = (reason: string): DropCause => (reason === "not_supported" ? "support" : reason === "lines_not_found" ? "lines" : "code");

/**
 * The plan's name as the claim's sentence gives it: the words just before "plan", after the last "the" ("The Starter plan costs ..." gives "Starter"; "The price for the monthly plan"
 * gives "monthly"). At most 4 words; "" when the sentence has no such name.
 */
export function planNamedIn(text: string): string {
  const at = text.search(/\bplan\b/i);
  if (at <= 0) return "";
  const before = text.slice(0, at).trim();
  const afterThe = before.split(/\bthe\s+/i).pop() ?? "";
  const words = afterThe.split(/\s+/).filter(Boolean);
  return words.length > 0 && words.length <= 4 ? words.join(" ") : "";
}

/** Is there a heading directly above the quote's first line, and is a price above that heading? Counts only. Null when the page does not hold the quote. */
export function headingAboveQuote(pageText: string, quote: string): HeadingAbove | null {
  const lines = pageText.split("\n");
  const at = findQuote(lines, quote);
  if (!at) return null;
  const nonBlank = lines.filter((line) => line.trim());
  const first = lines.slice(0, at[0]).filter((line) => line.trim()).length;
  const above = first > 0 ? nonBlank[first - 1].trim() : null;
  const twoAbove = first > 1 ? nonBlank[first - 2] : null;
  return { heading: above !== null && above.length <= HEADING_CHARS && !AMOUNT.test(above), priceAboveHeading: twoAbove !== null && AMOUNT.test(twoAbove) };
}

type Raw = { step: DropStep; competitor: string; domain: string; reason: string; text: string; quote?: string; older?: string };

/** Every claim the checks of a saved run took out, in the order of the steps (facts, changes, features, open roles) and the competitors, with an id and a cause. */
export function dropsOf(run: RunRecord, prefix: string): DropRecord[] {
  const next: Record<DropStep, number> = { facts: 0, history: 0, offer: 0, selling: 0 };
  const out: DropRecord[] = [];
  const add = (raw: Raw) => {
    const pages = run.evidence?.pages[raw.domain]?.pages ?? [];
    const record: DropRecord = {
      id: `${prefix}-${STEP_LETTER[raw.step]}${++next[raw.step]}`,
      step: raw.step,
      competitor: raw.competitor,
      domain: raw.domain,
      reason: raw.reason,
      cause: causeOf(raw.reason),
      rule: RULE_WORDS(raw.step, raw.reason),
      claimChars: raw.text.length,
      quoteChars: raw.quote === undefined ? null : raw.quote.length,
      text: raw.text,
    };
    if (raw.reason === "plan_not_in_quote" && raw.quote) {
      // A history change names no plan in its saved record: the word "plan" stands for it.
      record.plan = raw.step === "history" ? "plan" : planNamedIn(raw.text);
      const found = pages.map((page) => ({ layout: record.plan ? planLayout(page.text, raw.quote!, record.plan) : null, heading: headingAboveQuote(page.text, raw.quote!) })).find((x) => x.heading !== null);
      record.layout = found?.layout ?? null;
      record.heading = found?.heading ?? null;
    }
    if (raw.reason === "no_change_shown" && raw.older !== undefined && raw.quote !== undefined) {
      record.olderChars = raw.older.length;
      record.bothOnPageToday = pages.some((page) => containsQuote(page.text, raw.older!) && containsQuote(page.text, raw.quote!));
    }
    out.push(record);
  };
  for (const c of run.confirmed ?? []) {
    const meta = { competitor: c.product, domain: c.domain };
    for (const d of run.evidence?.facts[c.domain]?.dropped ?? []) add({ ...meta, step: "facts", reason: d.reason, text: d.text, quote: d.quote });
    for (const d of run.evidence?.history?.[c.domain]?.dropped ?? []) add({ ...meta, step: "history", reason: d.reason, text: d.text, quote: d.after, older: d.before });
    for (const d of run.evidence?.offer?.[c.domain]?.dropped ?? []) add({ ...meta, step: "offer", reason: d.reason, text: d.text, quote: d.quote });
    for (const d of run.evidence?.selling?.[c.domain]?.dropped ?? []) add({ ...meta, step: "selling", reason: d.reason, text: d.title });
  }
  return out;
}

/** The six prices on the wrong plan that FACTS-1 rightly refused (docs/evals/FACTS-2-results.md): they stay refused. `amount` as plain digits. */
export const FACTS1_WRONG_PLAN: readonly { competitor: RegExp; plan: string; amount: string }[] = [
  { competitor: /busy/i, plan: "Smart", amount: "16500" },
  { competitor: /busy/i, plan: "Mobile Accounting", amount: "5000" },
  { competitor: /busy/i, plan: "Mobile Accounting", amount: "8000" },
  { competitor: /busy/i, plan: "Mobile Accounting", amount: "12000" },
  { competitor: /avoma/i, plan: "Organization", amount: "19" },
  { competitor: /avoma/i, plan: "Team", amount: "29" },
];

/** Is this drop one of the six wrong-plan prices of FACTS-1? It is when its competitor, its plan's name and its amount are those of one of them. */
export function facts1Index(record: Pick<DropRecord, "competitor" | "plan" | "text">): number {
  const amounts = [...record.text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => String(Number(m[0].replace(/,/g, ""))));
  return FACTS1_WRONG_PLAN.findIndex((w) => w.competitor.test(record.competitor) && (record.plan ?? "").toLowerCase() === w.plan.toLowerCase() && amounts.includes(w.amount));
}

export const isFacts1WrongPlan = (record: Pick<DropRecord, "competitor" | "plan" | "text">): boolean => facts1Index(record) >= 0;

// ── The candidate rule, measured and not built ───────────────────────────────────────────────────────────────────────

/**
 * The one change that could remove three or more plan drops in the saved runs (DROPS-1, "the rule"): when the plan's name the AI gave is on no line near the price, take the heading
 * directly above the price as the plan's name. It writes the plan's name itself, where the rules of RR-04 to RR-08 only accept a name that the AI gave and that the page shows. This
 * function says only where the candidate would stand: a heading directly above the quote, with no price above that heading (the layout where a name follows its price is left out).
 */
export const candidateWouldStand = (record: Pick<DropRecord, "reason" | "heading">): boolean => record.reason === "plan_not_in_quote" && record.heading?.heading === true && record.heading.priceAboveHeading === false;

// ── Counting ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type DropCounts = { written: number; dropped: number; code: number; support: number; lines: number; setAside: number; share: number | null; bar: boolean | null };

/** The counts of a run's drops, from the records; `written` and the total come from `statsOf`, so that the two always agree (a test checks it). */
export function countDrops(run: RunRecord, records: readonly DropRecord[]): DropCounts {
  const stats = statsOf(run).dropped;
  const count = (cause: DropCause) => records.filter((r) => r.cause === cause).length;
  return { written: stats.written, dropped: stats.dropped, code: count("code"), support: count("support"), lines: count("lines"), setAside: stats.setAside, share: stats.share, bar: stats.share === null ? null : stats.share <= BARS.maxDropped };
}

/** A tally of the records by a key, in the order the keys first appear. */
export function tally<T>(records: readonly T[], key: (record: T) => string): [string, number][] {
  const counts = new Map<string, number>();
  for (const record of records) counts.set(key(record), (counts.get(key(record)) ?? 0) + 1);
  return [...counts.entries()];
}

// ── The file ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export type DropsInput = { key: string; title: string; /** "SAMPLES-1" or "now". */ label: string; prefix: string; run: RunRecord; /** The run gets a table of every drop, by id. */ listed: boolean };

const cell = (value: string) => value.replace(/\s+/g, " ").replace(/\|/g, "/").trim();
const pct = (value: number | null) => (value === null ? "not tested" : `${(value * 100).toFixed(1)}%`);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The group a drop belongs to in the reading. The titles are the words of DROPS-1. */
export function groupOf(record: DropRecord): string {
  if (record.cause === "support") return "The support check said the quote does not state the claim";
  if (record.cause === "lines") return "The lines the AI named are not on one page";
  if (record.reason === "quote_too_short") return "The quote is too short to prove the claim";
  if (record.reason === "no_change_shown") return "A change whose two quotes do not show a change";
  if (record.reason === "plan_not_in_quote" && record.step === "history") return "A price change whose new price stands alone on its line, with no plan named";
  if (record.reason === "plan_not_in_quote") {
    if (record.layout && record.layout.nameLines === 0 && record.heading?.heading) return "The plan's name that the AI gave is on no line of the page; a heading stands directly above the price";
    if (record.heading?.heading) return "The plan's name that the AI gave is on the page but far from the price; a heading stands directly above the price";
    return "The plan's name is a billing period or a word that the page repeats; an amount stands directly above the price";
  }
  return `Refused by the code: ${record.rule}`;
}

/** What the layout of a drop says, in counts. No word of the page. */
export function layoutOf(record: DropRecord): string {
  if (record.reason === "plan_not_in_quote") {
    const { layout, heading } = record;
    const name = layout ? (layout.nameLines === 0 ? "the AI's name is on no line of the page" : `the AI's name is on ${plural(layout.nameLines, "line")} of ${layout.lines}${layout.nearestAbove === null ? "" : `, the nearest ${layout.nearestAbove} up with ${plural(layout.amountsBetween ?? 0, "amount")} between`}`) : "the page's layout was not read";
    const above = layout?.lineAbove ? `; the line directly above the quote has ${layout.lineAbove.chars} characters and ${layout.lineAbove.amount ? "an amount" : "no amount"}` : "";
    return `${name}${above}${heading ? `; a heading directly above: ${heading.heading ? "yes" : "no"}` : ""}`;
  }
  if (record.cause === "lines") return "its first and last line are not on one page (the line numbers the AI gave are saved only in runs made since RR-12, so this run does not say which of the two ways it failed)";
  if (record.reason === "no_change_shown") return `the two quotes are ${record.olderChars ?? "?"} and ${record.quoteChars ?? "?"} characters, and both stand on the saved page as it was read today: ${record.bothOnPageToday ? "yes" : "no"}`;
  return `claim ${record.claimChars} characters${record.quoteChars === null ? "" : `, quote ${record.quoteChars} characters`}`;
}

/** The builder's reading of each group, from the saved pages and the quotes (DROPS-1, "The causes"). Words only; the counts beside them are computed. */
export const GROUP_NOTES: Record<string, { reading: string; done: string }> = {
  "The plan's name that the AI gave is on no line of the page; a heading stands directly above the price": {
    reading: "Right to refuse. The page gives each of these prices its own name, one word on a line of its own directly above the price; the AI wrote other names, which are on no line of the page. A claim with the wrong plan's name is the fault FACTS-1 found.",
    done: "Known limit. The only change that fixes it writes the name itself (see below) and is not built.",
  },
  "The plan's name that the AI gave is on the page but far from the price; a heading stands directly above the price": {
    reading: "Right to refuse. These are three of the six wrong-plan prices of FACTS-1 (BUSY-1 has the layout): the AI's name is on the page, 73 to 177 lines away with other prices between, and the page's own name for the price stands directly above it.",
    done: "Known limit (BUSY-1). Stays refused.",
  },
  "The plan's name is a billing period or a word that the page repeats; an amount stands directly above the price": {
    reading: "Right to refuse as a plan claim. The claim's \"plan\" is a billing period (monthly, annual) of one plan, and the quote names no plan. The page sets that price by business type and billing period.",
    done: "Known limit. Two drops of one page's layout; no rule is built for it.",
  },
  "A price change whose new price stands alone on its line, with no plan named": {
    reading: "Right to refuse. The new price stands alone on its line, with an amount above it, and the word \"plan\" is on none of the three lines above it.",
    done: "Known limit (BUSY-1). Stays refused.",
  },
  "The support check said the quote does not state the claim": {
    reading: "Right to refuse, read pair by pair. In each of the seven the builder read the claim and its quote in the saved run: the quote states less than the claim says (half of \"self-serve and talk to sales\", a trial but not \"no card\", one plan's allowance for \"depending on the plan\", a page title or a few words for a sentence of adjectives). This is a reading of seven pairs, not a test.",
    done: "Known limit. A rule cannot change an AI's \"no\" without showing claims whose quote does not state them.",
  },
  "The lines the AI named are not on one page": {
    reading: "Both are the same kind of claim (\"both self-serve and talk to sales\"). The line numbers the AI gave were not saved for a refused claim in these runs (they are, since RR-12), so which of the two ways it failed (a line past the pages, or two lines on two pages) is not known.",
    done: "Known limit, two drops. A claim rests on one quote from one page, so a claim that needs two pages cannot be shown as it is.",
  },
  "The quote is too short to prove the claim": {
    reading: "Right to refuse. The AI cited a button's three words as the proof of a claim about self-serve plans and a trial.",
    done: "Known limit, one drop.",
  },
  "A change whose two quotes do not show a change": {
    reading: "Right to refuse when both quotes stand on the page as it is today (the layout says so in its row): the two \"audiences\" are two labels of one page, not a change from one to the other.",
    done: "Known limit, one drop.",
  },
};

/** The text after the tables of DROPS-1: the causes, what is done, and what the test cannot show. */
function renderReading(listed: readonly { input: DropsInput; records: DropRecord[] }[]): string[] {
  const out: string[] = ["## The causes, one by one", "", "| Cause | Drops | The builder's reading | What is done |", "|---|---|---|---|"];
  const groups = [...new Set(listed.flatMap((item) => item.records.map(groupOf)))];
  const every = listed.flatMap((item) => item.records);
  const total = every.length;
  const support = every.filter((r) => r.cause === "support").length;
  const wrongName = every.filter((r) => r.reason === "plan_not_in_quote" && r.step === "facts" && r.heading?.heading === true).length;
  for (const group of groups) {
    const ids = listed.flatMap((item) => item.records.filter((r) => groupOf(r) === group).map((r) => r.id));
    const note = GROUP_NOTES[group];
    out.push(`| ${group} | ${ids.length}: ${ids.join(", ")} | ${note?.reading ?? "Not read."} | ${note?.done ?? "Known limit."} |`);
  }
  out.push(
    "",
    "## The decision",
    "",
    "**No rule is changed.** Every cause above is recorded as a known limit (`docs/HANDOFF.md`). The one change that removes three or more drops is tested in the next section; it fails the second half of the rule.",
    "",
    `Read together: of the ${total} drops, ${wrongName} are a wrong plan's name (the check refusing the fault FACTS-1 found), ${support} are the support check finding that a quote states less than its claim, and the other ${total - wrongName - support} are each a layout that no rule fits (a billing period named as a plan, a price change with no plan named, claims whose lines are not on one page, a quote that is too short, and a "change" that is two labels of one page). Bar 2 counts all of them against the report, so it counts the AI's mistakes that our checks catch as well as rules that might be too strict. Whether it should count them apart is the reviewer's question; the bar was not changed.`,
    "",
  );
  return out;
}

const hasReport = (input: DropsInput) => Boolean(input.run.report);

/** docs/evals/DROPS-1.md: the drops of the saved full reports, counted. Counts and layout only. */
export function renderDrops1(inputs: readonly DropsInput[], today: string): string {
  const all = inputs.filter(hasReport).map((input) => ({ input, records: dropsOf(input.run, input.prefix), counts: undefined as DropCounts | undefined }));
  for (const item of all) {
    item.counts = countDrops(item.input.run, item.records);
    // The list must be what bar 2 counts, or a table of causes would say something the bar does not.
    if (item.records.length + item.counts.setAside !== item.counts.dropped) throw new Error(`The ${item.records.length} drops listed for ${item.input.title} (${item.input.label}) are not the ${item.counts.dropped - item.counts.setAside} that bar 2 counts.`);
    // The first of the two numbers of bar 2 (RR-12) is counted twice, from the run and from the records, and the two must agree.
    if (planRefusedCount(item.input.run) !== item.records.filter((r) => PLAN_RULES.includes(r.reason)).length) throw new Error(`The plan refusals of ${item.input.title} (${item.input.label}) are not the same counted from the run and from the records.`);
  }
  const listed = all.filter((item) => item.input.listed);
  const out: string[] = [
    "# DROPS-1: why the UK and India samples drop claims (RR-11, part B)",
    "",
    `Written by \`npm run sample -- drops1\` on ${today}, from the saved runs only (\`.cache/samples/\`, git-ignored): **no AI call, no network, 0 tokens.** Counts and layout only: no page text and no claim sentence is copied here. A drop's id is the report, the step (F facts, H changes over time, O features, R open roles) and its number in the order of the competitors confirmed. Bar 2 of [SAMPLES-1](SAMPLES-1.md) is that at most 10% of the claims the AI wrote are dropped by our checks; a dropped claim is never shown.`,
    "",
    "## The rule for changing a rule, written before any change",
    "",
    "From the round file of RR-11, part B2: **change a rule only when one change removes at least 3 drops AND a test on all saved full reports (US, UK, India, old and new) shows it adds no wrong fact back (FACTS-1's wrong-plan prices stay refused). Otherwise record each cause as a known limit.**",
    "",
    "## In numbers",
    "",
    "| Report | Written by the AI | Dropped | Refused by a rule of the code | Support check said no | Lines not found | Share | Bar 2 |",
    "|---|---|---|---|---|---|---|---|",
  ];
  for (const { input, counts } of listed) out.push(`| ${cell(input.title)} (${input.label}) | ${counts!.written} | ${counts!.dropped} | ${counts!.code} | ${counts!.support} | ${counts!.lines} | ${pct(counts!.share)} | ${counts!.bar === null ? "not tested" : counts!.bar ? "pass" : "FAIL"} |`);
  out.push("");

  // By group, side by side.
  const groups = [...new Set(listed.flatMap((item) => item.records.map(groupOf)))];
  out.push("| Cause | " + listed.map((item) => cell(item.input.title)).join(" | ") + " |", "|---|" + listed.map(() => "---|").join(""));
  for (const group of groups) out.push(`| ${group} | ` + listed.map((item) => { const ids = item.records.filter((r) => groupOf(r) === group).map((r) => r.id); return ids.length ? `${ids.length}: ${ids.join(", ")}` : "0"; }).join(" | ") + " |");
  out.push("");

  for (const item of listed) {
    out.push(`## Every drop of ${cell(item.input.title)}`, "", "| Id | Competitor | Step | Cause | Rule that refused it, in words | Layout, in counts |", "|---|---|---|---|---|---|");
    for (const r of item.records) out.push(`| ${r.id} | ${cell(r.competitor)} | ${STEP_NAME[r.step]} | ${r.cause === "code" ? "refused by the code" : r.cause === "support" ? "the support check said no" : "lines not found"} | ${r.rule} | ${cell(layoutOf(r))} |`);
    out.push("");
  }

  out.push(...renderReading(listed));

  // The candidate rule, measured on every saved full report.
  out.push(
    "## The one change that could remove three or more drops, tested on all saved full reports",
    "",
    "The only change that removes three or more drops in the new UK and India reports is the one that **writes the plan's name itself**: when the plan's name that the AI gave is not near the price, take the heading directly above the price as the plan's name (a heading is a line of at most 60 characters with no amount in it; it is left out when a price stands directly above that heading, which is the layout where a name follows its price). The rules of RR-04 to RR-08 never do this: they accept a name only when the AI gave it and the page shows it near the price. The change is **not built**; it is measured here, so that the reviewer can decide.",
    "",
    "| Report | Plan drops | Where the change would stand | Of those, FACTS-1's wrong-plan prices | Dropped now | Dropped if it were built | Share now | Share if built |",
    "|---|---|---|---|---|---|---|---|",
  );
  let wrongBack = 0;
  let stand = 0;
  const distinct = new Set<number>();
  for (const { input, records, counts } of all) {
    const plan = records.filter((r) => r.reason === "plan_not_in_quote");
    const would = plan.filter(candidateWouldStand);
    const wrong = would.filter((r) => isFacts1WrongPlan(r));
    wrongBack += wrong.length;
    for (const r of wrong) distinct.add(facts1Index(r));
    stand += would.length;
    const after = counts!.dropped - would.length;
    out.push(`| ${cell(input.title)} (${input.label}) | ${plan.length} | ${would.length} | ${wrong.length} | ${counts!.dropped} of ${counts!.written} | ${after} of ${counts!.written} | ${pct(counts!.share)} | ${pct(counts!.written > 0 ? after / counts!.written : null)} |`);
  }
  out.push(
    "",
    `Across the ${all.length} saved full reports the change would stand on ${stand} drops. **${wrongBack} of them are prices that FACTS-1 refused because they sat on the wrong plan (${plural(distinct.size, "distinct price")} of its six)** (docs/evals/FACTS-2-results.md, "The 6 prices on the wrong plan that FACTS-1 rightly refused"): the change would show them again, under the page's own name for the plan instead of the AI's. The rule above says those prices stay refused, so the second half of the rule fails and **no rule is changed**. The first half holds for the new reports (it would stand on at least 3 drops in the UK and in India), so this is a choice for the reviewer and not a fault of the test.`,
    "",
    "## Bar 2, before and after, for every saved full report",
    "",
    "No rule was changed, so the bar after is the bar before. The last two columns show what the change above would have given, and are not a result.",
    "",
    "| Report | Written | Dropped before | Share before | Bar before | Dropped after | Share after | Bar after | Share if the change above were built |",
    "|---|---|---|---|---|---|---|---|---|",
  );
  for (const { input, records, counts } of all) {
    const would = records.filter(candidateWouldStand).length;
    const hypothetical = counts!.written > 0 ? (counts!.dropped - would) / counts!.written : null;
    const bar = counts!.bar === null ? "not tested" : counts!.bar ? "pass" : "FAIL";
    out.push(`| ${cell(input.title)} (${input.label}) | ${counts!.written} | ${counts!.dropped} | ${pct(counts!.share)} | ${bar} | ${counts!.dropped} | ${pct(counts!.share)} | ${bar} | ${pct(hypothetical)} |`);
  }
  // Bar 2 as two numbers (RR-12, part A, the reviewer's answer to question 2 of RR-11).
  out.push(
    "",
    "## Bar 2 as two numbers, for every saved full report (RR-12)",
    "",
    "From RR-12 on, bar 2 is reported as two numbers, so that a rule that is too strict is not hidden by one that is right: the claims **refused by the plan rules** (the plan a claim names is not in its quote, or a plan claim names none; the same two reasons in the facts step and in the history step), and **every other drop** (the other rules of the code, the support check's \"no\", and claims set aside when the evidence was checked again). The bar is the share of all of them and has not changed.",
    "",
    "| Report | Written | Refused by the plan rules | Share | Every other drop | Share | All dropped | Share | Bar 2 |",
    "|---|---|---|---|---|---|---|---|---|",
  );
  for (const { input, counts } of all) {
    const planRefused = planRefusedCount(input.run);
    const w = counts!.written;
    out.push(`| ${cell(input.title)} (${input.label}) | ${w} | ${planRefused} | ${pct(w > 0 ? planRefused / w : null)} | ${counts!.dropped - planRefused} | ${pct(w > 0 ? (counts!.dropped - planRefused) / w : null)} | ${counts!.dropped} | ${pct(counts!.share)} | ${counts!.bar === null ? "not tested" : counts!.bar ? "pass" : "FAIL"} |`);
  }
  const everyListed = listed.flatMap((item) => item.records);
  const planListed = everyListed.filter((r) => PLAN_RULES.includes(r.reason)).length;
  const wrongNameListed = everyListed.filter((r) => r.reason === "plan_not_in_quote" && r.step === "facts" && r.heading?.heading === true).length;
  out.push(
    "",
    `For the new UK and India reports, the plan rules refused ${planListed} of the ${everyListed.length} drops listed above. The reading of "The causes, one by one" is that ${wrongNameListed} of them are a wrong plan's name (the fault FACTS-1 found, rightly refused); the other ${planListed - wrongNameListed} are layouts that no rule fits (a billing period named as a plan, a price change whose new price stands alone on its line), which the same two reasons refuse too. The count by code is the first number; the reading is the builder's.`,
    "",
    "## What this cannot show",
    "",
    "- **Whether the change would be right on the other saved reports.** The test counts FACTS-1's six prices by code. For the rest it cannot tell, without reading the page, whether the heading above a price is that price's plan. The builder read the pages around the four Xero quotes (the UK's uk-F4 to uk-F7): in each the heading is the page's own name for that price. The other drops the change would touch (the US reports' Avoma claims, the SAMPLES-1 UK report's Xero claims) were not read.",
    "- **The first runs.** The rows marked \"first run, SAMPLES-1\" were made before the fixes of RR-07 to RR-09, so they are not what the code does today; they are shown because the round asks for old and new.",
    "- **The two claims whose lines were not found.** The lines the AI named were not saved for a refused claim in these runs, which were made before RR-12; since RR-12 they are saved on the record (`cited`), so a later check can tell a line past the pages from two lines on two pages.",
    "- **Why the support check said no, beyond a reading.** It is an AI's answer on a small model; the seven pairs were read by the builder, not tested.",
    "",
  );
  return out.join("\n");
}
