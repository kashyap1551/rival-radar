import { BEFORE_VIEW as WORDS } from "../../app/wording";
import type { Claim, Report, Topic } from "../report/types";
import { ONLY_SOME } from "../report/unsupported";
import { BILLED_YEARLY, cheaperForOthers, enterpriseOnly, forViewersOnly, PLUS_VAT, usualPrice } from "./care";
import { ladderOf, LOW_PRICE_BELOW } from "./brief";
import { money } from "./money";
import { levelOf, profilesOf, type Profile } from "./profile";
import { beforeAfter, changesOf } from "./screen";
import { namesTopic } from "./topicWords";
import { joinNames } from "./unknowns";

// "Before you build" (RR-81): what in a report speaks for a founder's idea, what speaks against it, what nobody knows yet, and one small test for each unknown. Code puts it together
// from what the report already holds, without an AI: every point carries the words it rests on, and where those words only partly say it, the point is marked as it is everywhere else
// in the report. It never says whether to build, and gives no score and no chance. Pure.

/** The words a point rests on. `claimId` is there when the report can open them as a proof; `reading` when they only partly say it. */
export type Proof = { competitor: string; quote: string; sourceUrl: string; capturedAt: string; claimId?: string; reading?: true };

export type PointId = "pay" | "complaint" | "leave" | "paid" | "large" | "sales" | "gap" | "free" | "cheap" | "cut" | "content" | "same" | "crowded";
export type Point = { id: PointId; text: string; why: string; proofs: Proof[] };

export type UnknownId = "want" | "price" | "prices" | "complaints" | "reach";
export type Unknown = { id: UnknownId; text: string; test: { title: string; do: string; forIt: string; against: string } };

export type BeforeYouBuild = { speaksFor: Point[]; speaksAgainst: Point[]; unknowns: Unknown[] };

/** The most points of one side, and the most unknowns. */
export const MOST = 3;
/** Fewer poor reviews about one thing than this are not named (the same number as "What to do next"). */
const ENOUGH_POOR = 3;
/** Fewer tagged reviews than this say too little about whether users are content. */
const ENOUGH_TAGGED = 20;
const SIGN_UP = /\bsign(?:ing)?[- ]?up\b|\bstart (?:for )?free\b|\bget started free\b|\bbuy (?:online|now)\b/i;

type Priced = Profile & { entry: NonNullable<Profile["entry"]> & { perYear: number } };

/** A point is made only when there is something to quote for it. */
const made = (id: PointId, text: string, why: string, proofs: (Proof | null)[]): Point[] => {
  const real = proofs.filter((p): p is Proof => p !== null && p.quote.trim() !== "");
  return real.length > 0 ? [{ id, text, why, proofs: real }] : [];
};

/**
 * The points of one side, in the order of how much each says, cut to the most. A point whose quotes all stand under an earlier point of either side is left out, so that one
 * sentence of one page is never counted twice.
 */
function pick(candidates: Point[], used: Set<string>): Point[] {
  const out: Point[] = [];
  for (const point of candidates) {
    if (out.length === MOST) break;
    const keys = point.proofs.map((p) => `${p.sourceUrl} ${p.quote}`);
    if (keys.every((key) => used.has(key))) continue;
    keys.forEach((key) => used.add(key));
    out.push(point);
  }
  return out;
}

export function beforeYouBuild(report: Report): BeforeYouBuild {
  const rows = profilesOf(report);
  const changes = changesOf(report).map((s) => s.change);
  const claims = new Map<string, Claim>([...report.claims, ...changes].map((c) => [c.id, c]));
  const own = (claim: Claim): Proof => ({
    competitor: claim.competitor,
    quote: claim.quote,
    sourceUrl: claim.sourceUrl,
    capturedAt: claim.capturedAt,
    ...(claims.has(claim.id) ? { claimId: claim.id } : {}),
    ...(claim.kind === "reading" ? { reading: true as const } : {}),
  });
  const proofOf = (id: string | null | undefined): Proof | null => {
    const claim = id ? claims.get(id) : undefined;
    return claim ? own(claim) : null;
  };

  /** Those of the rows for which there is a quote, with it, so that a sentence names exactly as many companies as it quotes. */
  const quoted = <R extends Profile>(list: readonly R[], id: (row: R) => string | null | undefined) =>
    list.flatMap((row) => {
      const proof = proofOf(id(row));
      return proof ? [{ row, proof }] : [];
    });
  const namesIn = (list: readonly { row: Profile }[]) => joinNames(list.map((x) => x.row.name));

  const smallBuyers = levelOf(report.idea) === "small";
  const large = new Set(enterpriseOnly(report, rows));
  // Who asks money at all: any price above nothing, also an Enterprise plan's and one whose month or year is not stated.
  const paid = quoted(rows.filter((r) => r.entry !== null && r.entry.value > 0), (r) => r.entry!.claimId);
  // What an entry price is, for a price to stand beside: by the month or the year, and not of a plan that is only for large firms.
  const priced = rows.filter((r): r is Priced => r.entry !== null && r.entry.value > 0 && r.entry.perYear !== null && !large.has(r.name)).sort((a, b) => a.entry.perYear - b.entry.perYear);
  const oneCurrency = new Set(priced.map((r) => r.entry.currency)).size === 1;
  /** The price with what the page's own words say about it: per seat, how it is billed, tax on top, an offer. */
  const priceOf = (row: Priced): string => {
    const claim = claims.get(row.entry.claimId);
    const quote = claim?.quote ?? "";
    const billed = !row.entry.fromMonthly ? "" : BILLED_YEARLY.test(`${claim?.text ?? ""} ${quote}`) ? WORDS.billedYearly : WORDS.timesTwelve;
    return `${WORDS.aYear(money(row.entry.currency, row.entry.perYear), row.entry.perSeat)}${billed}${PLUS_VAT.test(quote) ? WORDS.plusVat : ""}${usualPrice(quote) ? WORDS.offer : ""}`;
  };

  // ── For ──

  const reasons = (field: "whyPay" | "whyLeave") => report.voice.flatMap((v) => v[field].slice(0, 1).map((c) => ({ name: v.competitor, proof: own(c) })));

  const complaints = report.voice
    .flatMap((row) =>
      row.counts
        .filter((c) => c.source === "appstore")
        .flatMap((c) =>
          c.topics
            .filter((t) => t.topic !== "other" && (t.lowStar ?? 0) >= ENOUGH_POOR)
            .flatMap((t) => {
              // A poor review whose own words name the thing: without one the count is not shown here.
              const example = t.examples.find((e) => /\b[12]-star\b/.test(e.text) && namesTopic(t.topic, e.quote));
              return example ? [{ name: row.competitor, topic: t.topic as Topic, poor: t.lowStar!, example }] : [];
            }),
        ),
    )
    .sort((a, b) => b.poor - a.poor);

  const gap = (() => {
    const ladder = ladderOf(rows);
    if (!ladder.gap || !ladder.currency) return [];
    const at = (value: number) => ladder.points.find((p) => p.value === value)?.claimIds[0];
    const proofs = [proofOf(at(ladder.gap.low)), proofOf(at(ladder.gap.high))];
    if (proofs.some((p) => p === null)) return [];
    return made("gap", WORDS.gap(money(ladder.currency, ladder.gap.low), money(ladder.currency, ladder.gap.high)), WORDS.gapWhy, proofs);
  })();

  const forLarge = smallBuyers ? quoted(rows.filter((r) => r.level === "large"), (r) => r.audience?.id) : [];
  // Not where the same words also offer to sign up: a reader would see the sentence contradicted by its own quote.
  const bySales = quoted(rows.filter((r) => r.buy?.way === "sales" && !SIGN_UP.test(claims.get(r.buy.claimId ?? "")?.quote ?? "")), (r) => r.buy?.claimId);
  const complaint = complaints[0];

  const speaksFor: Point[] = [
    ...reasons("whyPay").slice(0, 1).flatMap((r) => made("pay", WORDS.pay(r.name), WORDS.payWhy, [r.proof])),
    ...(complaint ? made("complaint", WORDS.complaint(complaint.name, complaint.poor, complaint.topic), WORDS.complaintWhy, [own(complaint.example)]) : []),
    ...reasons("whyLeave").slice(0, 1).flatMap((r) => made("leave", WORDS.leave(r.name), WORDS.leaveWhy, [r.proof])),
    ...(paid.length > 0 ? made("paid", WORDS.paid(namesIn(paid), paid.length), WORDS.paidWhy, paid.map((x) => x.proof)) : []),
    ...(forLarge.length > 0 ? made("large", WORDS.large(namesIn(forLarge), forLarge.length), WORDS.largeWhy, forLarge.map((x) => x.proof)) : []),
    ...(bySales.length > 0 ? made("sales", WORDS.sales(namesIn(bySales), bySales.length), WORDS.salesWhy, bySales.map((x) => x.proof)) : []),
    ...gap,
  ];

  // ── Against ──

  // A free plan that only some can have ("if you have an account with …") is not said to be there for any buyer.
  const anyFree = quoted(rows.filter((r) => r.freePlan && !forViewersOnly(claims.get(r.freePlan))), (r) => r.freePlan);
  const free = anyFree.filter((x) => !ONLY_SOME.test(x.proof.quote));
  const someFree = free.length > 0 ? [] : anyFree;
  const forSmall = smallBuyers ? quoted(rows.filter((r) => r.level === "small"), (r) => r.audience?.id) : [];

  const cheap = (() => {
    const lowest = priced[0];
    if (!lowest || !oneCurrency || lowest.entry.perYear >= (LOW_PRICE_BELOW[lowest.entry.currency] ?? 0) || cheaperForOthers(report, lowest)) return [];
    return made("cheap", WORDS.cheap(lowest.name, priceOf(lowest)), WORDS.cheapWhy, [proofOf(lowest.entry.claimId)]);
  })();

  const cut = changes
    .filter((c) => c.field === "price")
    .flatMap((c) => {
      const prices = beforeAfter(c);
      const number = (s: string) => Number(s.replace(/[^\d.]/g, ""));
      if (!prices || number(prices.to) >= number(prices.from)) return [];
      return made("cut", WORDS.cut(c.competitor, prices.from, prices.to), WORDS.cutWhy, [{ competitor: c.competitor, ...c.before }, proofOf(c.id)]);
    })
    .slice(0, 1);

  const content = report.voice
    .flatMap((row) => {
      const app = row.counts.find((c) => c.source === "appstore");
      if (!app || app.tagged < ENOUGH_TAGGED || app.sentiments.positive * 2 <= app.tagged) return [];
      const example = app.topics.flatMap((t) => t.examples).find((e) => /\b[45]-star\b/.test(e.text));
      return example ? [{ name: row.competitor, positive: app.sentiments.positive, tagged: app.tagged, example }] : [];
    })
    .sort((a, b) => b.positive / b.tagged - a.positive / a.tagged)
    .slice(0, 1)
    .flatMap((c) => made("content", WORDS.content(c.name, c.positive, c.tagged), WORDS.contentWhy, [own(c.example)]));

  // Each company that sells something of this kind, with the words its own page says it in.
  const sellers = quoted(rows, (r) => r.promise?.id ?? r.audience?.id ?? report.claims.find((c) => c.competitor === r.name)?.id);

  // Where those that say they are for small buyers are every one that sells this, "companies already sell this" says nothing more.
  const crowded = sellers.length > 1 && !sellers.every((x) => forSmall.some((s) => s.row.name === x.row.name));

  const speaksAgainst: Point[] = [
    ...(free.length > 0 ? made("free", WORDS.free(namesIn(free), free.length), WORDS.freeWhy, free.map((x) => x.proof)) : []),
    ...(someFree.length > 0 ? made("free", WORDS.freeSome(namesIn(someFree), someFree.length), WORDS.freeSomeWhy, someFree.map((x) => x.proof)) : []),
    ...cheap,
    ...cut,
    ...content,
    ...(forSmall.length > 0 ? made("same", WORDS.same(namesIn(forSmall), forSmall.length), WORDS.sameWhy, forSmall.map((x) => x.proof)) : []),
    ...(crowded ? made("crowded", WORDS.crowded(namesIn(sellers), sellers.length), WORDS.crowdedWhy, sellers.map((x) => x.proof)) : []),
  ];

  // ── Nobody knows yet ──

  const two = report.competitors.slice(0, 2).map((c) => c.name);
  const unpriced = rows.filter((r) => !(r.entry && r.entry.value > 0)).map((r) => r.name);
  const named = (row: Priced) => WORDS.at(row.name, priceOf(row));
  const range = priced.length === 0 || !oneCurrency ? null : priced.length === 1 ? [named(priced[0])] : [named(priced[0]), named(priced[priced.length - 1])];

  // The first two are what no page can tell. The third is the biggest thing this report itself could not find.
  const third: Unknown =
    unpriced.length > 0 && unpriced.length * 2 >= rows.length
      ? { id: "prices", text: WORDS.pricesUnknown(joinNames(unpriced)), test: WORDS.pricesTest(joinNames(unpriced)) }
      : complaints.length === 0 && two.length > 0
        ? { id: "complaints", text: WORDS.complaintsUnknown, test: WORDS.complaintsTest(joinNames(two)) }
        : { id: "reach", text: WORDS.reachUnknown, test: WORDS.reachTest };

  const unknowns: Unknown[] =
    report.claims.length === 0
      ? []
      : [
          { id: "want", text: WORDS.wantUnknown, test: WORDS.wantTest(joinNames(two)) },
          { id: "price", text: WORDS.priceUnknown, test: WORDS.priceTest(range) },
          third,
        ];

  const used = new Set<string>();
  return { speaksFor: pick(speaksFor, used), speaksAgainst: pick(speaksAgainst, used), unknowns };
}
