import { OPENINGS_VIEW as WORDS } from "../../app/wording";
import type { Claim, Report, Topic } from "../report/types";
import { checkedReport } from "../report/unsupported";
import { buildBrief, type Brief } from "./brief";
import { billedUnlike, enterpriseOnly, PLUS_VAT, usualPrice } from "./care";
import { amountsOf, money } from "./money";
import type { Profile } from "./profile";
import { namesTopic } from "./topicWords";
import { joinNames } from "./unknowns";
import { shownVerdict } from "./verdict";

// Three ways a report could begin (RR-88): the line it opens with today, what companies charge, and what poor app reviews name most. It is made to be shown to people before the page
// is changed: no page of the site uses it. Every number is counted by code from what the report holds, as on the page, and every proof is a quote the report already carries. Pure.

export type Proof = Pick<Claim, "competitor" | "quote" | "sourceUrl" | "capturedAt">;

/** `line`: the big line. `from`: what it was counted from, and what it leaves out. */
export type Opening = { line: string; from: string; proofs: Proof[] };

/** What the 1 and 2 star App Store reviews name most: the topic (or topics, when equal), its reviews, and at which companies. */
export type Complaint = { topics: Topic[]; reviews: number; companies: { name: string; reviews: number }[]; of: number };

export type Openings = {
  today: Opening;
  prices: Opening;
  /** Null when no honest one can be made; `none` then says why. */
  complaint: Opening | null;
  none: string | null;
  counted: Complaint | null;
};

const proofOf = (claim: Claim): Proof => ({ competitor: claim.competitor, quote: claim.quote, sourceUrl: claim.sourceUrl, capturedAt: claim.capturedAt });
const claimsOf = (report: Report) => new Map(report.claims.map((c) => [c.id, c]));
const proofsOf = (report: Report, ids: readonly (string | null | undefined)[]): Proof[] => {
  const claims = claimsOf(report);
  return ids.flatMap((id) => (id && claims.has(id) ? [proofOf(claims.get(id)!)] : []));
};

function today(report: Report, brief: Brief): Opening {
  const line = shownVerdict(report, brief) ?? brief.headline;
  const rule = brief.headlineRule;
  const rows = brief.rows;
  const [counted, ids]: [Profile[], (string | null | undefined)[]] =
    rule === "sales"
      ? [rows.filter((r) => r.buy && r.buy.way !== "self-serve"), rows.flatMap((r) => (r.buy && r.buy.way !== "self-serve" ? [r.buy.claimId] : []))]
      : rule === "trial"
        ? [rows.filter((r) => r.freeTrial), rows.map((r) => r.freeTrial)]
        : rule === "free_plan"
          ? [rows.filter((r) => r.freePlan), rows.map((r) => r.freePlan)]
          : [rows.filter((r) => r.entry), rows.map((r) => r.entry?.claimId)];
  return { line, from: counted.length > 0 ? WORDS.fromPages(joinNames(counted.map((r) => r.name))) : "", proofs: proofsOf(report, ids) };
}

function prices(report: Report, brief: Brief): Opening {
  const rows = brief.rows;
  const total = rows.length;
  const tied = rows
    .flatMap((r) => (r.entry && r.entry.value > 0 && r.entry.perYear !== null ? [{ name: r.name, ...r.entry, perYear: r.entry.perYear }] : []))
    .sort((a, b) => a.perYear - b.perYear);
  const unstated = rows.flatMap((r) => (r.entry && r.entry.value > 0 && r.entry.perYear === null ? [{ name: r.name, ...r.entry }] : []));
  const printed = brief.printed;
  const large = new Set(enterpriseOnly(report, rows));
  const claims = claimsOf(report);
  const quoteOf = (id: string) => claims.get(id)?.quote ?? "";
  const asking = new Set([...tied.map((r) => r.name), ...unstated.map((r) => r.name), ...printed.map((p) => p.name)]);
  const without = rows.filter((r) => !asking.has(r.name)).map((r) => r.name);
  const currencies = [...new Set(tied.map((r) => r.currency))];
  const offer = (row: { claimId: string }) => usualPrice(quoteOf(row.claimId));

  // The prices a month that pages print with no plan named, as one span.
  const months = printed.flatMap((p) => p.perYear.map((year) => ({ currency: p.currency, value: Math.round((year / 12) * 100) / 100 }))).sort((a, b) => a.value - b.value);
  const span = months.length === 0 ? null : months[0].value === months[months.length - 1].value ? money(months[0].currency, months[0].value) : WORDS.span(money(months[0].currency, months[0].value), money(months[0].currency, months[months.length - 1].value));

  let line: string;
  if (currencies.length > 1) line = WORDS.mixed(currencies.join(" and "), tied.length, total);
  else if (tied.length >= 2) {
    const [low, high] = [tied[0], tied[tied.length - 1]];
    const range = low.perYear === high.perYear ? money(low.currency, low.perYear) : WORDS.span(money(low.currency, low.perYear), money(high.currency, high.perYear));
    line = WORDS.range(range, tied.every((r) => r.perSeat), tied.length, total);
  } else if (tied.length === 1) {
    const one = WORDS.yearly(money(tied[0].currency, tied[0].perYear), Boolean(offer(tied[0])), tied[0].name);
    line = span ? WORDS.oneAndPrinted(one, WORDS.monthly(span), printed.length) : WORDS.onlyOne(one, total - 1);
  } else if (span) line = WORDS.printedOnly(WORDS.monthly(span), printed.length, total);
  else line = WORDS.noPrice(total);

  const notes = [
    tied.length > 0 ? WORDS.fromPricing(joinNames(tied.map((r) => r.name))) : null,
    ...tied.filter((r) => large.has(r.name)).map((r) => WORDS.enterprise(r.name, money(r.currency, r.perYear))),
    ...tied.flatMap((r) => (offer(r) ? [WORDS.usual(r.name, offer(r)!)] : [])),
    ...tied.filter((r) => PLUS_VAT.test(quoteOf(r.claimId))).map((r) => WORDS.vat(r.name)),
    billedUnlike(report, rows),
    ...unstated.map((r) => WORDS.unstated(r.name, money(r.currency, r.value), large.has(r.name))),
    ...printed.map((p) => `${p.sentence}.`),
    without.length > 0 ? WORDS.none(joinNames(without)) : null,
  ].filter((n): n is string => n !== null);

  // For a price printed with no plan named, the saved words of its lowest and of its highest sum, so that both ends of a span can be read.
  const sumProofs = printed.flatMap((p) => {
    const own = (report.sums ?? []).filter((s) => s.competitor === p.name);
    const ends = [Math.min(...p.perYear), Math.max(...p.perYear)].map((year) => own.find((s) => amountsOf(s.quote).some((a) => a.currency === p.currency && Math.round(a.value * (a.period === "month" ? 12 : 1) * 100) / 100 === year)));
    return [...new Set([p.sum, ...ends])].flatMap((s) => (s ? [{ competitor: p.name, quote: s.quote, sourceUrl: s.sourceUrl, capturedAt: s.capturedAt }] : []));
  });

  return { line, from: notes.join(" "), proofs: [...proofsOf(report, [...tied, ...unstated].map((r) => r.claimId)), ...sumProofs.filter((p, i) => sumProofs.findIndex((q) => q.competitor === p.competitor && q.quote === p.quote) === i)] };
}

/** Poor app reviews, by topic, over every company. A review can have two topics, so the topics add to more than the reviews. "other" is no topic. */
function countComplaints(report: Report): Complaint | null {
  const by = new Map<Topic, { name: string; reviews: number }[]>();
  for (const row of report.voice) {
    for (const t of row.counts.find((c) => c.source === "appstore")?.topics ?? []) {
      if (t.topic === "other" || !t.lowStar) continue;
      by.set(t.topic, [...(by.get(t.topic) ?? []), { name: row.competitor, reviews: t.lowStar }]);
    }
  }
  const totals = [...by].map(([topic, companies]) => ({ topic, companies, reviews: companies.reduce((sum, c) => sum + c.reviews, 0) }));
  const most = Math.max(0, ...totals.map((t) => t.reviews));
  if (most === 0) return null;
  const top = totals.filter((t) => t.reviews === most).sort((a, b) => b.companies.length - a.companies.length || a.topic.localeCompare(b.topic));
  return { topics: top.map((t) => t.topic), reviews: most, companies: top[0].companies, of: report.competitors.length };
}

/** An opening about complaints is honest only when at least half of the companies compared have poor reviews about that thing: one company's reviews are not the market's. */
export const enoughCompanies = (companies: number, of: number) => companies * 2 >= of;

function complaint(report: Report, counted: Complaint | null): { complaint: Opening | null; none: string | null } {
  const appReviews = report.voice.filter((v) => v.counts.some((c) => c.source === "appstore" && c.tagged > 0));
  const of = report.competitors.length;
  if (!counted) return { complaint: null, none: WORDS.noneCounted(appReviews.length, of) };
  if (!enoughCompanies(counted.companies.length, of)) return { complaint: null, none: WORDS.tooFew(joinNames(counted.topics), counted.reviews, counted.companies.length, appReviews.length, of) };

  const without = report.competitors.map((c) => c.name).filter((name) => !appReviews.some((v) => v.competitor === name));
  // One review of each company, filed under the topic, whose own words name it.
  const proofs = counted.companies.flatMap((company) => {
    const topic = report.voice.find((v) => v.competitor === company.name)?.counts.find((c) => c.source === "appstore")?.topics.find((t) => t.topic === counted.topics[0]);
    const example = topic?.examples.find((e) => /\b[12]-star\b/.test(e.text) && namesTopic(topic.topic, e.quote));
    return example ? [proofOf(example)] : [];
  });
  return {
    complaint: {
      line: WORDS.complaint(joinNames(counted.topics), counted.reviews, counted.companies.length, of, counted.topics.length),
      from: [WORDS.fromReviews(joinNames(counted.companies.map((c) => `${c.name} (${c.reviews})`))), ...(without.length > 0 ? [WORDS.noApps(joinNames(without))] : [])].join(" "),
      proofs,
    },
    none: null,
  };
}

export function openingsOf(saved: Report): Openings {
  const report = checkedReport(saved);
  const brief = buildBrief(report);
  const counted = countComplaints(report);
  return { today: today(report, brief), prices: prices(report, brief), ...complaint(report, counted), counted };
}

