import { isPrice, namesProduct, type ProductSubject } from "../facts/fit";
import type { PageRecord } from "../facts/types";
import { notFoundText } from "../facts/words";
import { leftOutAsOtherProduct, PRICE_FOR_PRODUCT } from "../report/assemble";
import type { Claim, Report } from "../report/types";
import { sayLeftOut } from "./discounts";

// A saved report put through the rule that a price is for the product the report is about (RR-45, src/lib/facts/fit.ts). The report holds each price with its plan's name and its page's address; the
// company's name and the page's own words come from the saved run that made it. Nothing is read or asked again. A price that the rule refuses leaves with everything that rests on it, and every other
// claim keeps its id. Pure.

/** What the saved run holds of one competitor: its company's name and the pages that were read. */
export type SavedCompetitor = { company: string; pages: readonly PageRecord[] };

export type Refitted = { report: Report; removed: (Claim & { plan: string | null })[] };

export function withoutOtherProductPrices(report: Report, saved: Readonly<Record<string, SavedCompetitor>>): Refitted {
  const claims = new Map(report.claims.map((c) => [c.id, c]));
  const removed: Refitted["removed"] = [];

  for (const row of report.pricing) {
    const competitor = report.competitors.find((c) => c.name === row.competitor);
    const own = saved[row.competitor];
    if (!competitor || !own) throw new Error(`No saved pages for ${row.competitor}: its prices cannot be judged.`);
    const subject: ProductSubject = { product: competitor.name, company: own.company, domain: competitor.domain, idea: report.idea };

    const judge = (id: string, field: string, plan: string | null) => {
      const claim = claims.get(id);
      if (!claim || !isPrice(field, claim.text) || removed.some((r) => r.id === id)) return;
      const page = own.pages.find((p) => p.url === claim.sourceUrl);
      // A price whose page was not kept cannot be judged: that is for a person, not for a guess.
      if (!page) throw new Error(`The page of claim ${id} is not in the saved run.`);
      if (!namesProduct(subject, page, plan ?? undefined)) removed.push({ ...claim, plan });
    };
    for (const p of row.plans) judge(p.claimId, "plan", p.name);
    if (row.freeTierClaimId) judge(row.freeTierClaimId, "free_tier", row.plans.find((p) => p.claimId === row.freeTierClaimId)?.name ?? null);
    if (row.trialClaimId) judge(row.trialClaimId, "trial", null);
    for (const move of row.priceMoves.filter((c) => c.field === "price")) {
      const home = own.pages.find((p) => p.url === move.sourceUrl);
      if (!namesProduct(subject, home)) throw new Error(`Price change ${move.id} may be for another product: stop and look at the report.`);
    }
  }
  if (removed.length === 0) return { report, removed };

  const gone = new Set(removed.map((c) => c.id));
  const rests = (ids: readonly string[]) => ids.some((id) => gone.has(id));
  // A lesson and the battlecards are written from the claims: code cannot say what is left of them, so a person decides.
  const lesson = report.lessons.find((l) => rests(l.claimIds));
  if (lesson) throw new Error(`Lesson ${lesson.id} rests on a price that is to be taken out: stop and look at the report.`);
  if (report.battlecards) throw new Error("The report has battlecards written by AI: stop and look at the report.");

  let couldNotRead = report.sources.couldNotRead;
  for (const name of new Set(removed.map((c) => c.competitor))) couldNotRead = sayLeftOut(couldNotRead, name, leftOutAsOtherProduct(removed.filter((c) => c.competitor === name).length), "Prices of");

  const pricing = report.pricing.map((row) => {
    if (!removed.some((c) => c.competitor === row.competitor)) return row;
    // The tallies of free plans and trials are counted numbers: taking one of those claims out would change them.
    if ((row.freeTierClaimId && gone.has(row.freeTierClaimId)) || (row.trialClaimId && gone.has(row.trialClaimId))) throw new Error(`A free plan or trial of ${row.competitor} is to be taken out: the counted tallies would change. Stop and look at the report.`);
    const plans = row.plans.filter((p) => !gone.has(p.claimId));
    return { ...row, plans, notFound: plans.length === 0 ? [...row.notFound, notFoundText(PRICE_FOR_PRODUCT, saved[row.competitor].pages)] : row.notFound };
  });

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
    pricing,
    sources: { ...report.sources, claimsDropped: report.sources.claimsDropped + removed.length, couldNotRead },
  };
  return { report: next, removed };
}
