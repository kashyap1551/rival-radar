import { factNamesProduct, namedLine, type ProductSubject } from "../facts/fit";
import { originalOf, type PageRecord } from "../facts/types";
import { leftOutAsOtherLine } from "../report/assemble";
import type { Claim, Report } from "../report/types";
import { sayLeftOut } from "./discounts";
import type { SavedCompetitor } from "./priceFit";

// A saved report put through the rule that a fact, a change or a feature of a named line is for that line (RR-46, src/lib/facts/fit.ts). Prices have their own pass before this one
// (priceFit.ts). What the rule refuses leaves with everything that rests on it, every other claim keeps its id, and anything that would change a counted number or a lesson stops
// the pass for a person to decide. Nothing is read or asked again. Pure.

export type LineRefitted = { report: Report; removed: Claim[] };

/** The words a claim rests on: its quote, and for a change the words it replaced. */
const wordsOf = (claim: Claim & { before?: { quote: string } }) => [claim.quote, claim.before?.quote ?? ""];

/** The page a claim was read from: the page itself, or, for a claim about an earlier copy, today's page at the address that was copied. */
function pageOf(claim: Claim, pages: readonly PageRecord[]): PageRecord | undefined {
  const address = originalOf(claim.sourceUrl) ?? claim.sourceUrl;
  return pages.find((p) => p.url === claim.sourceUrl) ?? pages.find((p) => (originalOf(p.url) ?? p.url) === address);
}

export function withoutOtherLineFacts(report: Report, saved: Readonly<Record<string, SavedCompetitor>>): LineRefitted {
  const changes = new Map(report.positioning.flatMap((p) => p.changes).map((c) => [c.id, c]));
  const prices = new Set(report.pricing.flatMap((row) => row.plans.map((p) => p.claimId)));
  const removed: Claim[] = [];

  for (const competitor of report.competitors) {
    const own = saved[competitor.name];
    if (!own) throw new Error(`No saved pages for ${competitor.name}: its facts cannot be judged.`);
    const subject: ProductSubject = { product: competitor.name, company: own.company, domain: competitor.domain, idea: report.idea };
    if (!namedLine(subject)) continue;
    for (const claim of report.claims.filter((c) => c.competitor === competitor.name && !prices.has(c.id))) {
      const page = pageOf(claim, own.pages);
      // A claim whose page was not kept cannot be judged: that is for a person, not for a guess.
      if (!page) throw new Error(`The page of claim ${claim.id} is not in the saved run.`);
      if (!factNamesProduct(subject, page, wordsOf(changes.get(claim.id) ?? claim))) removed.push(claim);
    }
  }
  if (removed.length === 0) return { report, removed };

  const gone = new Set(removed.map((c) => c.id));
  const rests = (ids: readonly (string | null | undefined)[]) => ids.some((id) => Boolean(id) && gone.has(id!));
  const stop = (what: string) => new Error(`${what}: stop and look at the report.`);
  const lesson = report.lessons.find((l) => rests(l.claimIds));
  if (lesson) throw stop(`Lesson ${lesson.id} rests on a fact that is to be taken out`);
  if (report.battlecards) throw stop("The report has battlecards written by AI");
  if (report.pricing.some((row) => rests([row.freeTierClaimId, row.trialClaimId]))) throw stop("A free plan or trial is to be taken out, so the counted tallies would change");
  if (report.selling?.some((row) => rests([row.trialClaimId, row.demoClaimId]))) throw stop("A free trial or demo call is to be taken out, so how they sell would change");
  if (report.offer?.some((feature) => rests(Object.values(feature.claimIdByCompetitor)))) throw stop("A feature is to be taken out, so the counted features would change");

  let couldNotRead = report.sources.couldNotRead;
  for (const name of new Set(removed.map((c) => c.competitor!))) couldNotRead = sayLeftOut(couldNotRead, name, leftOutAsOtherLine(removed.filter((c) => c.competitor === name).length), "Facts of");

  const next: Report = {
    ...report,
    claims: report.claims.filter((c) => !gone.has(c.id)),
    market: {
      // A role is shown only while it cites something (the rule of the lessons step).
      players: report.market.players.map((p) => {
        const claimIds = p.claimIds.filter((id) => !gone.has(id));
        return { ...p, role: claimIds.length > 0 ? p.role : null, claimIds };
      }),
      summary: report.market.summary.filter((s) => !rests(s.claimIds)),
    },
    positioning: report.positioning.map((row) => ({
      ...row,
      audience: row.audience && gone.has(row.audience.id) ? null : row.audience,
      promise: row.promise && gone.has(row.promise.id) ? null : row.promise,
      changes: row.changes.filter((c) => !gone.has(c.id)),
    })),
    pricing: report.pricing.map((row) => ({ ...row, priceMoves: row.priceMoves.filter((c) => !gone.has(c.id)) })),
    ...(report.selling ? { selling: report.selling.map((row) => (row.motionClaimId && gone.has(row.motionClaimId) ? { ...row, motion: "unknown" as const, motionClaimId: null } : row)) } : {}),
    sources: { ...report.sources, claimsDropped: report.sources.claimsDropped + removed.length, couldNotRead },
  };
  return { report: next, removed };
}
