import { isPrice, mayCoverSeveral, productsNamed, type ProductSubject } from "../facts/fit";
import type { PageRecord } from "../facts/types";
import type { Report } from "../report/types";
import type { SavedCompetitor } from "./priceFit";

// A saved report put through the rule of RR-55 (src/lib/facts/fit.ts): a price that may be for any of several products of its company is marked, not removed. The report holds each price with its plan's
// name and its page's address; the company's name and every page read come from the saved run that made it. Nothing is read or asked again. Pure.

export type Marked = { competitor: string; claimId: string; plan: string | null; text: string; products: string[] };
export type Judged = { report: Report; marked: Marked[]; clear: { competitor: string; claimId: string; plan: string | null }[] };

export function withSeveralProductsMarked(report: Report, saved: Readonly<Record<string, SavedCompetitor>>): Judged {
  const claims = new Map(report.claims.map((c) => [c.id, c]));
  const marked: Marked[] = [];
  const clear: Judged["clear"] = [];

  const pricing = report.pricing.map((row) => {
    const competitor = report.competitors.find((c) => c.name === row.competitor);
    const own = saved[row.competitor];
    if (!competitor || !own) throw new Error(`No saved pages for ${row.competitor}: its prices cannot be judged.`);
    const subject: ProductSubject = { product: competitor.name, company: own.company, domain: competitor.domain, idea: report.idea };
    const seen = own.pages.map((p: PageRecord) => ({ kind: p.kind, url: p.url, text: p.text }));

    const judge = (id: string | null, field: string, plan: string | null) => {
      const claim = id ? claims.get(id) : undefined;
      if (!id || !claim || !isPrice(field, claim.text)) return false;
      const page = seen.find((p) => p.url === claim.sourceUrl);
      if (!page) throw new Error(`The page of claim ${id} is not in the saved run.`);
      if (mayCoverSeveral(subject, seen, page, plan ?? undefined)) {
        marked.push({ competitor: row.competitor, claimId: id, plan, text: claim.text, products: productsNamed(subject, seen.map((p) => p.text)) });
        return true;
      }
      clear.push({ competitor: row.competitor, claimId: id, plan });
      return false;
    };
    const results = [
      ...row.plans.map((p) => judge(p.claimId, "plan", p.name)),
      judge(row.freeTierClaimId, "free_tier", row.plans.find((p) => p.claimId === row.freeTierClaimId)?.name ?? null),
      judge(row.trialClaimId, "trial", null),
    ];
    return results.some(Boolean) ? { ...row, severalProducts: true as const } : row;
  });
  return { report: marked.length > 0 ? { ...report, pricing } : report, marked, clear };
}
