import { namedLine } from "../facts/fit";
import { rolesAreCompanys } from "../report/assemble";
import type { Report } from "../report/types";
import type { SavedCompetitor } from "./priceFit";

// A saved report whose open roles say plainly that they are the whole company's, when the careers page is the company's and not the product's (RR-49, src/lib/report/assemble.ts). A product that is
// one named line of its company ("Zoho Books", "ClearTax GST") has no careers page of its own. The pass can be run again: the note is added once. Pure.

export type CareersNoted = { report: Report; noted: string[] };

export function withCompanyRolesSaid(report: Report, saved: Readonly<Record<string, Pick<SavedCompetitor, "company">>>): CareersNoted {
  const noted: string[] = [];
  const selling = report.selling.map((row) => {
    const competitor = report.competitors.find((c) => c.name === row.competitor);
    const own = saved[row.competitor];
    if (!competitor || !own || !row.roles || row.roles.length === 0) return row;
    if (!namedLine({ product: row.competitor, company: own.company, domain: competitor.domain, idea: report.idea })) return row;
    const note = rolesAreCompanys(row.competitor, own.company);
    if (row.notes?.includes(note)) return row;
    noted.push(row.competitor);
    return { ...row, notes: [...(row.notes ?? []), note] };
  });
  return noted.length === 0 ? { report, noted } : { report: { ...report, selling }, noted };
}
