import { sumsRead } from "./sums";
import { searchedFor } from "./searched";
import { mergeUsage, type LedgerData } from "../ai/ledger";
import { isPrice, mayCoverSeveral, namedLine, otherLineCount, otherProductCount } from "../facts/fit";
import { notFoundText } from "../facts/words";
import type { HistoryOutcome } from "../history/types";
import { STEP_IDS, type RunRecord } from "../run/types";
import { qualifyDenominators } from "./denominator";
import { buildEvidence, claimsOf, type BuiltEvidence, type CompetitorInput, type TaggedText } from "./evidence";
import type { LessonsResult } from "./lessons";
import { countByTeam } from "../selling/count";
import { SOURCE_WHAT } from "./sourceKinds";
import type { CustomerVoice, Feature, Player, PricingRow, Positioning, Report, SalesMotion, Selling, YesNoUnknown } from "./types";

// The last step (RR-05, part D): the report is put together from what the steps kept. Pure and without the AI: every number, address and date here comes from
// code or from a quote. The same function builds the evidence that the lessons were written from, so the ids in a lesson are the ids of the claims listed.

/** What each competitor's steps found, in the order they were confirmed. */
export function competitorsOf(run: RunRecord): CompetitorInput[] {
  const found = run.evidence;
  return (run.confirmed ?? []).map((c) => ({
    name: c.product,
    domain: c.domain,
    pages: found?.pages[c.domain]?.pages.map((page) => ({ url: page.url, text: page.text, lang: page.lang })),
    facts: found?.facts[c.domain],
    history: found?.history?.[c.domain],
    voice: found?.voice?.[c.domain]?.counts,
    offer: found?.offer?.[c.domain],
    selling: found?.selling?.[c.domain],
    recentTexts: taggedTextsOf(run, c.domain),
  }));
}

/** The texts of a competitor that were tagged, each with its tags (RR-07, part B2). */
function taggedTextsOf(run: RunRecord, domain: string): TaggedText[] {
  const tags = new Map((run.evidence?.voice?.[domain]?.tags ?? []).map((tag) => [tag.textId, tag]));
  return (run.evidence?.reviews?.[domain]?.texts ?? []).flatMap((t) => {
    const tag = tags.get(t.id);
    return tag ? [{ id: t.id, source: t.source, date: t.date, rating: t.rating, text: t.text, topics: tag.topics, about: tag.about }] : [];
  });
}

/** The claims and counted numbers of a report in progress, with the ids the lessons cite. */
export const evidenceOf = (run: RunRecord): BuiltEvidence => buildEvidence(competitorsOf(run));

/** What was looked for on the pages that belongs under pricing rather than positioning. */
const FREE_OR_TRIAL_OR_PLAN = /free|trial|plan|price|pricing|tier|\bcost/i;

const yes = (found: boolean): YesNoUnknown => (found ? "yes" : "unknown");

function usageOf(run: RunRecord): LedgerData {
  return STEP_IDS.reduce<LedgerData>((total, id) => mergeUsage(total, run.steps[id]?.usage), {});
}

function sourcesOf(run: RunRecord): Report["sources"]["used"] {
  const used: Report["sources"]["used"] = [];
  const seen = new Set<string>();
  const add = (url: string, what: string, capturedAt: string, readFromArchive: boolean) => {
    if (seen.has(url)) return;
    seen.add(url);
    used.push({ url, what, capturedAt, readFromArchive });
  };
  const readAt = new Date(run.steps.reviews.finishedAt ?? run.createdAt).toISOString();
  for (const c of run.confirmed ?? []) {
    for (const page of run.evidence?.pages[c.domain]?.pages ?? []) add(page.url, `${c.product}: ${SOURCE_WHAT.page(page.kind)}`, page.capturedAt, page.fromArchive);
    for (const copy of run.evidence?.history?.[c.domain]?.copies ?? []) add(copy.url, `${c.product}: ${SOURCE_WHAT.earlierCopy(copy.page)}`, copy.capturedAt, copy.fromArchive);
    const careers = run.evidence?.selling?.[c.domain]?.page;
    if (careers) add(careers.url, `${c.product}: ${SOURCE_WHAT.careers}`, careers.capturedAt, false);
    const read = run.evidence?.reviews?.[c.domain];
    for (const app of read?.apps ?? []) add(app.reviewsUrl, `${c.product}: ${SOURCE_WHAT.appstore(app.country, app.name)}`, readAt, false);
    if (read?.texts.some((t) => t.source === "hn")) add(`https://hn.algolia.com/api#${c.domain}`, `${c.product}: ${SOURCE_WHAT.hn}`, readAt, false);
  }
  return used;
}

/** DRAFT (RR-45): prices left out because neither their page nor their plan's name names the product (src/lib/facts/fit.ts). */
export const leftOutAsOtherProduct = (n: number) =>
  `${n} ${n === 1 ? "was left out: neither its page nor its plan's name says it is" : "were left out: neither their page nor their plan's name says they are"} for this product.`;

/** DRAFT (RR-45): what a competitor's pricing says was not found, when every price read for it was left out as another product's. */
export const PRICE_FOR_PRODUCT = "a price for this product";

/** DRAFT (RR-49): said under the open roles of a product that is one line of a bigger company, whose careers page is the company's. */
export const rolesAreCompanys = (product: string, company: string) => `These open roles are the whole company's: the careers page belongs to ${company}, not to ${product}.`;

/** DRAFT (RR-46): facts, changes and features left out because neither their page nor their words name the product (src/lib/facts/fit.ts). */
export const leftOutAsOtherLine = (n: number) => `${n} ${n === 1 ? "was left out: neither its page nor its words name" : "were left out: neither their page nor their words name"} this product.`;

/** Approved by the owner, 2026-12-08 (RR-18, record 2; RR-17, record 2): price changes that were left out because a quote shows a discount or an offer. */
export const leftOutAsDiscount = (n: number) =>
  `${n} ${n === 1 ? "was left out: its" : "were left out: their"} words show a discount or an offer, so it cannot be told whether the usual price changed.`;

/** Approved by the owner, 2026-12-08 (RR-18, record 2; RR-17b, part B1): price changes that were left out because the two copies do not name the same billing. */
export const leftOutAsBilling = (n: number) =>
  `${n === 1 ? "1 was left out: its two copies" : `${n} were left out: the two copies of each`} do not name the same billing, so it cannot be told whether the price changed.`;

function couldNotRead(run: RunRecord, lessons: LessonsResult | undefined): Report["sources"]["couldNotRead"] {
  const out: Report["sources"]["couldNotRead"] = [];
  for (const c of run.confirmed ?? []) {
    const pages = run.evidence?.pages[c.domain];
    if (pages && pages.pages.length === 0) out.push({ what: `Pages of ${c.product}`, reason: pages.notes.join(" ") || "No page could be read." });
    else for (const note of pages?.notes ?? []) out.push({ what: `Pages of ${c.product}`, reason: note });
    const history: HistoryOutcome | undefined = run.evidence?.history?.[c.domain];
    if (history?.result === "unreadable") out.push({ what: `History of ${c.product}`, reason: history.notes.join(" ") || history.summary });
    const discounts = history?.dropped.filter((d) => d.reason === "promotion" || d.reason === "old_price_still_shown").length ?? 0;
    if (discounts > 0) out.push({ what: `Price changes of ${c.product}`, reason: leftOutAsDiscount(discounts) });
    const billed = history?.dropped.filter((d) => d.reason === "billing_differs").length ?? 0;
    if (billed > 0) out.push({ what: `Price changes of ${c.product}`, reason: leftOutAsBilling(billed) });
    const otherProduct = otherProductCount(run.evidence?.facts[c.domain], history);
    if (otherProduct > 0) out.push({ what: `Prices of ${c.product}`, reason: leftOutAsOtherProduct(otherProduct) });
    const otherLine = otherLineCount(run.evidence?.facts[c.domain], history, run.evidence?.offer?.[c.domain]);
    if (otherLine > 0) out.push({ what: `Facts of ${c.product}`, reason: leftOutAsOtherLine(otherLine) });
    const read = run.evidence?.reviews?.[c.domain];
    for (const none of read?.noApp ?? []) out.push({ what: `${c.product}: App Store reviews in ${none.country}`, reason: none.reason });
    for (const note of read?.notes ?? []) out.push({ what: `Reviews and comments of ${c.product}`, reason: note });
    for (const note of run.evidence?.voice?.[c.domain]?.notes ?? []) out.push({ what: `Tags of ${c.product}`, reason: note });
    for (const note of run.evidence?.facts[c.domain]?.notes ?? []) out.push({ what: `Facts of ${c.product}`, reason: note });
    for (const note of run.evidence?.offer?.[c.domain]?.notes ?? []) out.push({ what: `Offer of ${c.product}`, reason: note });
    for (const note of run.evidence?.selling?.[c.domain]?.notes ?? []) out.push({ what: `Careers page of ${c.product}`, reason: note });
  }
  if (lessons?.rewriteNote) out.push({ what: "Lessons", reason: lessons.rewriteNote });
  return out;
}

/** The sales motion a fact's sentence states, read by code. Anything it does not say plainly is "unknown", which the report shows as "not found on the pages read". */
export function motionOf(sentence: string): SalesMotion {
  // "talk-to-sales" is "talk to sales" (RR-14: the US sample's Gong fact said so and was read as nothing).
  const text = sentence.replace(/(?<=\p{L})-(?=\p{L})/gu, " ");
  const selfServe = /self[- ]?serv|sign up (and|&|or) (pay|buy|start)|sign up online|buy online/i.test(text);
  const talk = /talk to (our )?sales|contact (our )?sales|speak (to|with) (our |a )?sales|sales team|book a call|request a (quote|demo)/i.test(text);
  if (/\bboth\b/i.test(text) || (selfServe && talk)) return "both";
  if (selfServe) return "self-serve";
  if (talk) return "talk to sales";
  return "unknown";
}

/** A demo is offered when a kept fact's own words say that one can be booked or asked for. */
const DEMO_WORDS = /\b(book|request|schedule|get|watch)\s+(a\s+|an?\s+|the\s+|your\s+)?(live\s+|free\s+|personal\s+)?demo\b|\bdemo (call|request)\b/i;

/** The feature grid: one row for each feature (the same name, written one way), the ones on most competitors' pages first. */
export function offerGrid(built: BuiltEvidence): Feature[] {
  const withFeatures = new Set(built.features.map((f) => f.claim.competitor));
  const rows = new Map<string, { name: string; ids: Record<string, string> }>();
  for (const f of built.features) {
    const row = rows.get(f.key) ?? { name: f.name, ids: {} };
    row.ids[f.claim.competitor] ??= f.claim.id;
    rows.set(f.key, row);
  }
  return [...rows.values()]
    .map((row): Feature => {
      const who = Object.keys(row.ids);
      // "Only one" means something only when at least 2 competitors had features to compare.
      return { name: row.name, claimIdByCompetitor: row.ids, onlyOne: withFeatures.size >= 2 && who.length === 1 ? who[0] : null };
    })
    .sort((a, b) => Object.keys(b.claimIdByCompetitor).length - Object.keys(a.claimIdByCompetitor).length || a.name.localeCompare(b.name));
}

/** The report, from the steps' work. `lessons` may be missing (a free brief whose lessons step could not run): the lessons and the players then say so. */
export function assembleReport(run: RunRecord): Report {
  const built = evidenceOf(run);
  const lessons = run.evidence?.lessons;
  const confirmed = run.confirmed ?? [];
  const sums = confirmed.flatMap((c) => sumsRead(c.product, run.evidence?.facts[c.domain]?.dropped ?? [], run.evidence?.pages[c.domain]?.pages ?? []));

  const positioning: Positioning[] = confirmed.map((c) => {
    const facts = built.facts.filter((f) => f.domain === c.domain);
    return {
      competitor: c.product,
      audience: facts.find((f) => f.field === "audience")?.claim ?? null,
      promise: facts.find((f) => f.field === "promise")?.claim ?? null,
      changes: built.changes.filter((ch) => ch.domain === c.domain && (ch.kind === "promise" || ch.kind === "audience")).map((ch) => ch.claim),
      notFound: (run.evidence?.facts[c.domain]?.notFound ?? []).filter((n) => !FREE_OR_TRIAL_OR_PLAN.test(n.what)).map((n) => n.text),
    };
  });

  const pricing: PricingRow[] = confirmed.map((c) => {
    const facts = built.facts.filter((f) => f.domain === c.domain);
    const pages = run.evidence?.pages[c.domain]?.pages ?? [];
    const notFound = (run.evidence?.facts[c.domain]?.notFound ?? []).filter((n) => FREE_OR_TRIAL_OR_PLAN.test(n.what)).map((n) => n.text);
    // "Has no free plan" is never said: a page cannot show it. What is said is what was looked for, on which pages, and when they were read.
    const free = facts.some((f) => f.field === "free_tier");
    const trial = facts.some((f) => f.field === "trial");
    if (pages.length > 0 && !free && !notFound.some((t) => /free (plan|tier)/i.test(t))) notFound.push(notFoundText("a free plan", pages));
    if (pages.length > 0 && !trial && !notFound.some((t) => /trial/i.test(t))) notFound.push(notFoundText("a free trial", pages));
    const plans = facts.filter((f) => f.field === "plan").map((f) => ({ name: f.plan?.trim() || "Plan", claimId: f.claim.id }));
    // RR-45: a price was read and left out, and none stands: the pricing says so rather than nothing.
    if (plans.length === 0 && pages.length > 0 && otherProductCount(run.evidence?.facts[c.domain], undefined) > 0) notFound.push(notFoundText(PRICE_FOR_PRODUCT, pages));
    // A change in the history whose older words show a free plan or a trial: the pages today do not, but an older copy did (RR-06, answer to RR-05 question 4).
    const olderCopy = (kind: "free_tier" | "trial", words: RegExp) =>
      built.changes
        .filter((ch) => ch.domain === c.domain && ch.kind === kind && words.test(ch.claim.before.quote))
        .map((ch) => ch.claim.before.capturedAt)
        .sort()
        .at(-1) ?? null;
    // RR-55: a kept price that may be for any of several products of the company is marked, not shown as the product's.
    const subject = { product: c.product, company: c.company, domain: c.domain, idea: run.idea };
    const seen = pages.map((p) => ({ kind: p.kind, url: p.url, text: p.text }));
    const several = facts.some((f) => (f.field === "plan" || f.field === "free_tier" || f.field === "trial") && isPrice(f.field, f.claim.text) && mayCoverSeveral(subject, seen, seen.find((p) => p.url === f.claim.sourceUrl), f.plan));
    return {
      competitor: c.product,
      plans,
      ...(several ? { severalProducts: true as const } : {}),
      freeTier: yes(free),
      freeTierClaimId: facts.find((f) => f.field === "free_tier")?.claim.id ?? null,
      trial: yes(trial),
      trialClaimId: facts.find((f) => f.field === "trial")?.claim.id ?? null,
      priceMoves: built.changes.filter((ch) => ch.domain === c.domain && ch.kind !== "promise" && ch.kind !== "audience").map((ch) => ch.claim),
      notFound,
      olderFreeTier: free ? null : olderCopy("free_tier", /free/i),
      olderTrial: trial ? null : olderCopy("trial", /trial/i),
    };
  });

  const voice: CustomerVoice[] = confirmed.map((c) => {
    const read = run.evidence?.reviews?.[c.domain];
    return { competitor: c.product, counts: run.evidence?.voice?.[c.domain]?.counts ?? [], whyPay: [], whyLeave: [], apps: read?.apps ?? [], noApp: read?.noApp ?? [], notes: [...(read?.notes ?? []), ...(run.evidence?.voice?.[c.domain]?.notes ?? [])] };
  });

  const players: Player[] = confirmed.map((c) => lessons?.players.find((p) => p.competitor === c.product) ?? { competitor: c.product, role: null, claimIds: [] });

  const facts = confirmed.flatMap((c) => run.evidence?.facts[c.domain] ?? []);
  const history = confirmed.flatMap((c) => run.evidence?.history?.[c.domain] ?? []);
  const offers = confirmed.flatMap((c) => run.evidence?.offer?.[c.domain] ?? []);
  const sellings = confirmed.flatMap((c) => run.evidence?.selling?.[c.domain] ?? []);
  const claimsDropped =
    built.setAside.length +
    facts.reduce((n, o) => n + o.counts.refusedByCode + o.counts.support.no, 0) +
    history.reduce((n, o) => n + o.counts.refusedByCode, 0) +
    offers.reduce((n, o) => n + o.counts.refusedByCode + o.counts.support.no, 0) +
    sellings.reduce((n, o) => n + o.counts.refusedByCode, 0);

  // How they sell: only when the step ran for this report (a free brief and a report made before RR-06 have no such rows).
  const selling: Selling[] = confirmed.flatMap((c): Selling[] => {
    const outcome = run.evidence?.selling?.[c.domain];
    if (!outcome) return [];
    const facts = built.facts.filter((f) => f.domain === c.domain);
    const motion = facts.find((f) => f.field === "sales_motion");
    const trial = facts.find((f) => f.field === "trial");
    const demo = facts.find((f) => DEMO_WORDS.test(f.claim.quote));
    const found = built.roles.find((r) => r.domain === c.domain);
    return [
      {
        competitor: c.product,
        motion: motion ? motionOf(motion.claim.text) : "unknown",
        freeTrial: yes(!!trial),
        demoCall: yes(!!demo),
        openRoles: found ? countByTeam(found.roles).map((t) => ({ team: t.team, count: t.count, claimIds: [found.countId] })) : [],
        motionClaimId: motion?.claim.id ?? null,
        trialClaimId: trial?.claim.id ?? null,
        demoClaimId: demo?.claim.id ?? null,
        rolesCountId: found?.countId ?? null,
        careers: outcome.page ? { url: outcome.page.url, capturedAt: outcome.page.capturedAt } : null,
        roles: found?.roles ?? [],
        notes: [...outcome.notes, ...(found && namedLine({ product: c.product, company: c.company, domain: c.domain, idea: run.idea }) ? [rolesAreCompanys(c.product, c.company)] : [])],
      },
    ];
  });

  const claims = claimsOf(built);
  // RR-85: the idea's parts are searched for here, where the pages' whole text still is. Careers pages, reviews and quotes count too, so that nothing quoted is ever said to be missing.
  const searched = searchedFor(
    run.idea,
    confirmed.map((c) => (run.evidence?.pages[c.domain]?.pages ?? []).map((p) => p.text)),
    [
      ...Object.values(run.evidence?.selling ?? {}).map((s) => s.page?.text ?? ""),
      ...Object.values(run.evidence?.reviews ?? {}).flatMap((r) => r.texts.flatMap((t) => [t.text, t.body ?? ""])),
      ...claims.map((c) => c.quote),
    ],
  );

  return {
    mode: run.mode,
    idea: run.idea,
    countries: run.countries,
    createdAt: new Date(run.createdAt).toISOString(),
    competitors: confirmed.map((c) => ({ name: c.product, domain: c.domain, reason: c.reason })),
    claims,
    counted: built.counts,
    market: { players, summary: qualifyDenominators(lessons?.summary ?? [], built.counts, confirmed.length) },
    positioning,
    pricing,
    offer: offerGrid(built),
    ...(offers.length > 0 ? { offerRead: true } : {}),
    selling,
    voice,
    ...(sums.length > 0 ? { sums } : {}),
    ...(searched.pages > 0 ? { searched } : {}),
    lessons: qualifyDenominators(lessons?.lessons ?? [], built.counts, confirmed.length),
    sources: {
      used: sourcesOf(run),
      couldNotRead: couldNotRead(run, lessons),
      claimsDropped,
      lessonsDropped: lessons?.rejected ?? [],
      tokens: usageOf(run),
    },
  };
}
