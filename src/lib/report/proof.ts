import { featureLabel } from "../brief/featureLabel";
import { BRIEF_VIEW, REPORT_VIEW } from "../../app/wording";
import type { Change, Claim, Report } from "./types";

// What the proof of a claim says (RR-24, part C2): whose it is, which field it fills, the claim itself and, for a change, its two sides. The field is named with the report's own
// words. Pure.

export type Proof = { claim: Claim; change: Change | null; field: string | null };

const capital = (words: string) => `${words.charAt(0).toUpperCase()}${words.slice(1)}`;

/** Every claim and change of the report, by id. A claim that stands in two places is named by the first, in the order of the sections. */
export function proofsOf(report: Report): Map<string, Proof> {
  const changes = new Map([...report.positioning.flatMap((p) => p.changes), ...report.pricing.flatMap((p) => p.priceMoves)].map((c) => [c.id, c]));
  const fields = new Map<string, string>();
  const name = (id: string | null | undefined, field: string) => {
    if (id && !fields.has(id)) fields.set(id, capital(field));
  };
  const { changedWhat } = BRIEF_VIEW;
  for (const change of changes.values()) name(change.id, changedWhat[change.field]);
  for (const row of report.positioning) {
    name(row.audience?.id, changedWhat.audience);
    name(row.promise?.id, changedWhat.headline);
  }
  for (const row of report.pricing) {
    for (const plan of row.plans) name(plan.claimId, changedWhat.price);
    name(row.freeTierClaimId, changedWhat.free_tier);
    name(row.trialClaimId, changedWhat.trial);
  }
  for (const feature of report.offer) for (const id of Object.values(feature.claimIdByCompetitor)) name(id, `${REPORT_VIEW.offerFeature}: ${featureLabel(feature.name)}`);
  for (const row of report.selling) {
    name(row.motionClaimId, REPORT_VIEW.motionTitle);
    name(row.trialClaimId, changedWhat.trial);
    name(row.demoClaimId, REPORT_VIEW.demoCall);
  }
  const all = new Map<string, Claim>([...report.claims.map((c) => [c.id, c] as const), ...changes]);
  return new Map([...all].map(([id, claim]) => [id, { claim, change: changes.get(id) ?? null, field: fields.get(id) ?? null }]));
}

/**
 * The claims of the section that a claim stands in, in the order they stand there: what Up and Down move along when a proof was opened from its address, which names no list.
 */
export function sectionListOf(report: Report, id: string): string[] {
  const sections = [
    report.positioning.flatMap((row) => [row.audience?.id, row.promise?.id, ...row.changes.map((c) => c.id)]),
    report.pricing.flatMap((row) => [...row.plans.map((p) => p.claimId), row.freeTierClaimId, row.trialClaimId, ...row.priceMoves.map((c) => c.id)]),
    report.offer.flatMap((feature) => report.competitors.map((c) => feature.claimIdByCompetitor[c.name])),
    report.selling.flatMap((row) => [row.motionClaimId, row.trialClaimId, row.demoClaimId]),
  ].map((ids) => [...new Set(ids.filter((x): x is string => Boolean(x)))]);
  return sections.find((ids) => ids.includes(id)) ?? [id];
}
