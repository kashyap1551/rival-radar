import { BRIEF_VIEW, CARE_VIEW, NEXT_VIEW as WORDS } from "../../app/wording";
import type { Report, Sum } from "../report/types";
import { BILLED_MONTHLY, BILLED_YEARLY, enterpriseOnly, PLUS_VAT, usualPrice } from "./care";
import { money } from "./money";
import { profilesOf } from "./profile";
import { unmatchedSums } from "./sums";
import { joinNames } from "./unknowns";

// What to do next, in order (RR-75), put together by code from the report's own gaps and counts: the prices that were not found, then what users dislike most, then what no report
// can answer. Nothing here is advice from an AI, and nothing says whether to go ahead. Pure.

export type NextStep = { id: "price" | "complaint" | "people"; text: string; sites: { name: string; domain: string; url: string }[]; review?: string; sums?: { name: string; sums: Sum[] }[] };

/** Fewer poor reviews on one topic than this do not make it worth naming. */
const ENOUGH = 3;

/** A reviewer's own words on what they pay: "costs me £50 a month". Only such a sentence, not any sum a review names. */
const PAYS = /\b(?:costs? me|costing me|i pay|we pay|i.m paying|charg(?:es?|ed|ing) me)\b[^.!?]{0,30}?[£$₹]\s?\d[\d,.]*\s?(?:a|per|every|\/)\s?(?:month|year)/i;

/** What a reviewer says they pay a company that no price was found for (RR-76). The review is one the report quotes. */
function saidPrice(report: Report, names: ReadonlySet<string>): { text: string; url: string } | null {
  for (const row of report.voice) {
    if (!names.has(row.competitor)) continue;
    for (const counts of row.counts.filter((c) => c.source === "appstore")) {
      for (const example of counts.topics.flatMap((t) => t.examples)) {
        const words = example.quote.match(PAYS)?.[0];
        if (words) return { text: WORDS.said(row.competitor, words), url: example.sourceUrl };
      }
    }
  }
  return null;
}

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
    // Where a company's page showed sums, they follow with their own words, and it is not among those nothing was found for.
    const seen = unmatchedSums(report);
    // One whose price is no entry price has its own sentence below, and is not also named as one that nothing was found for (RR-86).
    const names = joinNames(missing.filter((r) => !seen.some((s) => s.name === r.name) && !(r.entry && r.entry.value > 0)).map((r) => r.name));
    const text = !names ? (found.length > 0 ? WORDS.foundOnly(joinNames(found)) : "") : found.length > 0 ? WORDS.price(names, joinNames(found)) : WORDS.noPrice(names);
    // The pricing page that was read, where there is one; else the company's home page.
    const pageOf = (name: string, domain: string) => report.sources.used.find((s) => !s.readFromArchive && s.what === `${name}: pricing page`)?.url ?? `https://${domain}`;
    const said = saidPrice(report, new Set(missing.map((r) => r.name)));
    const all = [
      text,
      // A price that was found and is no entry price is said here too, so that "not found" and the price part don't seem to disagree (RR-84).
      ...missing.flatMap((r) => {
        if (!r.entry || !(r.entry.value > 0)) return [];
        if (r.entry.perYear === null) return [`${CARE_VIEW.printsUnstated(r.name, money(r.entry.currency, r.entry.value), large.has(r.name))}.`];
        return [BRIEF_VIEW.enterpriseOnly(r.name)];
      }),
      ...(said ? [said.text] : []),
      ...(paid.length + seen.length < 2 ? [CARE_VIEW.tooLittle] : []),
      ...(seen.length > 0 ? [CARE_VIEW.sumsIntro(joinNames(seen.map((s) => s.name)), seen.length)] : []),
    ]
      .filter(Boolean)
      .join(" ");
    out.push({ id: "price", text: all, sites: missing.map(({ name, domain }) => ({ name, domain, url: pageOf(name, domain) })), ...(said ? { review: said.url } : {}), ...(seen.length > 0 ? { sums: seen } : {}) });
  }

  const worst = report.voice
    .flatMap((row) => row.counts.filter((c) => c.source === "appstore").flatMap((c) => c.topics.filter((t) => t.topic !== "other").map((t) => ({ name: row.competitor, topic: t.topic, low: t.lowStar ?? 0, listed: Boolean(t.each), words: Boolean(t.each?.every((one) => one.quote)) }))))
    .sort((a, b) => b.low - a.low)[0];
  if (worst && worst.low >= ENOUGH) out.push({ id: "complaint", text: (worst.words ? WORDS.complaint : worst.listed ? WORDS.complaintListed : WORDS.complaintTwo)(worst.name, worst.low, worst.topic), sites: [] });

  if (out.length > 0 || report.claims.length > 0) out.push({ id: "people", text: out.length > 0 ? WORDS.people : WORDS.peopleAlone, sites: [] });
  return out;
}
