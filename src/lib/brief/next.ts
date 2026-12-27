import { BRIEF_VIEW, CARE_VIEW, NEXT_VIEW as WORDS } from "../../app/wording";
import type { Report } from "../report/types";
import { BILLED_MONTHLY, BILLED_YEARLY, enterpriseOnly, PLUS_VAT, usualPrice } from "./care";
import { money } from "./money";
import { profilesOf } from "./profile";
import { joinNames } from "./unknowns";

// What to do next, in order (RR-75), put together by code from the report's own gaps and counts: the prices that were not found, then what users dislike most, then what no report
// can answer. Nothing here is advice from an AI, and nothing says whether to go ahead. Pure.

export type NextStep = { id: "price" | "complaint" | "people"; text: string; sites: { name: string; domain: string; url: string }[] };

/** Fewer poor reviews on one topic than this do not make it worth naming. */
const ENOUGH = 3;

export function nextSteps(report: Report): NextStep[] {
  const rows = profilesOf(report);
  const claims = new Map(report.claims.map((c) => [c.id, c]));
  // An entry price is one by the month or the year, of a plan that is not only for large firms.
  const large = new Set(enterpriseOnly(report, rows));
  const paid = rows.flatMap((r) => (r.entry && r.entry.value > 0 && r.entry.perYear !== null && !large.has(r.name) ? [{ name: r.name, entry: r.entry }] : []));
  const missing = rows.filter((r) => !paid.some((p) => p.name === r.name));
  const out: NextStep[] = [];

  if (missing.length > 0) {
    const found = paid.map(({ name, entry }) => {
      const price = entry.fromMonthly ? WORDS.aMonth(money(entry.currency, entry.value)) : BRIEF_VIEW.aYear(money(entry.currency, entry.perYear!), entry.perSeat);
      const quote = claims.get(entry.claimId)?.quote ?? "";
      const usual = usualPrice(quote);
      const words = `${claims.get(entry.claimId)?.text ?? ""} ${quote}`;
      const billed = !entry.fromMonthly ? "" : BILLED_YEARLY.test(words) ? WORDS.billedYearly : BILLED_MONTHLY.test(words) ? WORDS.billedMonthly : "";
      return WORDS.from(name, `${price}${billed}${PLUS_VAT.test(quote) ? WORDS.plusTax : ""}${usual ? ` (${CARE_VIEW.offer(usual)})` : ""}`);
    });
    const names = joinNames(missing.map((r) => r.name));
    const text = found.length > 0 ? WORDS.price(names, joinNames(found)) : WORDS.noPrice(names);
    // The pricing page that was read, where there is one; else the company's home page.
    const pageOf = (name: string, domain: string) => report.sources.used.find((s) => !s.readFromArchive && s.what === `${name}: pricing page`)?.url ?? `https://${domain}`;
    out.push({ id: "price", text: paid.length < 2 ? `${text} ${CARE_VIEW.tooLittle}` : text, sites: missing.map(({ name, domain }) => ({ name, domain, url: pageOf(name, domain) })) });
  }

  const worst = report.voice
    .flatMap((row) => row.counts.filter((c) => c.source === "appstore").flatMap((c) => c.topics.filter((t) => t.topic !== "other").map((t) => ({ name: row.competitor, topic: t.topic, low: t.lowStar ?? 0 }))))
    .sort((a, b) => b.low - a.low)[0];
  if (worst && worst.low >= ENOUGH) out.push({ id: "complaint", text: WORDS.complaint(worst.name, worst.low, worst.topic), sites: [] });

  if (out.length > 0 || report.claims.length > 0) out.push({ id: "people", text: out.length > 0 ? WORDS.people : WORDS.peopleAlone, sites: [] });
  return out;
}
