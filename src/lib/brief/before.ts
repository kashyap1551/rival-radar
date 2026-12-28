import { BEFORE_VIEW as WORDS, CARE_VIEW } from "../../app/wording";
import type { Claim, Report, Topic } from "../report/types";
import { checkedReport, ONLY_SOME } from "../report/unsupported";
import { BILLED_YEARLY, cheaperForOthers, enterpriseOnly, forViewersOnly, PLUS_VAT, usualPrice } from "./care";
import { ladderOf, LOW_PRICE_BELOW } from "./brief";
import { featureLabel } from "./featureLabel";
import { namedIn, namesOfIdea, speaksOf, thingOf, writesName } from "./ideaWords";
import { money } from "./money";
import { printedPrices } from "./printed";
import { unmatchedSums } from "./sums";
import { levelOf, profilesOf, type Profile } from "./profile";
import { beforeAfter, changesOf } from "./screen";
import { namesTopic } from "./topicWords";
import { joinNames } from "./unknowns";

// "Before you build" (RR-81): what in a report speaks for a founder's idea, what speaks against it, what nobody knows yet, and one small test for each unknown. Code puts it together
// from what the report already holds, without an AI: every point carries the words it rests on, and where those words only partly say it, the point is marked as it is everywhere else
// in the report. It never says whether to build, and gives no score and no chance. Pure.

/** The words a point rests on. `claimId` is there when the report can open them as a proof; `reading` when they only partly say it; `note` says what a reader must know of them. */
export type Proof = { competitor: string; quote: string; sourceUrl: string; capturedAt: string; claimId?: string; reading?: true; note?: string };

export type PointId = "yours" | "pay" | "complaint" | "leave" | "paid" | "large" | "sales" | "gap" | "free" | "cheap" | "cut" | "content" | "same" | "crowded";
/** `items`: what would make one long sentence of the text, one line each (RR-89). */
export type Point = { id: PointId; text: string; why: string; proofs: Proof[]; items?: string[] };

export type UnknownId = "want" | "price" | "prices" | "complaints" | "reach";
export type Unknown = { id: UnknownId; text: string; note?: string; test: { title: string; do: string; forIt: string; against: string } };

export type BeforeYouBuild = { speaksFor: Point[]; speaksAgainst: Point[]; unknowns: Unknown[]; gapsOnBrief: boolean };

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
  // One quote of one company stands once, though it may show two things.
  const found = proofs.filter((p): p is Proof => p !== null && p.quote.trim() !== "");
  const real = found.filter((p, i) => found.findIndex((q) => q.competitor === p.competitor && q.quote === p.quote) === i);
  return real.length > 0 ? [{ id, text, why, proofs: real }] : [];
};

/** The most features of the idea that one point names. */
const MOST_FEATURES = 4;
/** Words that show on their own that a plan costs nothing, so that such a quote stands in the open for "has a free plan". */
const SAYS_FREE = /\bfree (?:plan|forever)\b|\bforever free\b|\b100% free\b|[$£₹]\s?0(?![\d.,]*[1-9])/i;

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
  // Who has a price by the month or the year: the same companies as the brief's price card names, so that the two pages never disagree. An Enterprise plan's price is marked as one.
  const priced = rows.filter((r): r is Priced => r.entry !== null && r.entry.value > 0 && r.entry.perYear !== null).sort((a, b) => a.entry.perYear - b.entry.perYear);
  // Who asks money (RR-84): every company whose own page prints a price for the product. A price with no month or year, or one no plan could be tied to, is said so in the same line.
  const printed = printedPrices(report);
  const asking = rows.flatMap((row): { row: Profile; proof: Proof; said: string | null }[] => {
    const sum = printed.find((p) => p.name === row.name);
    if (sum) {
      const { quote, sourceUrl, capturedAt } = sum.sum;
      return [{ row, proof: { competitor: row.name, quote, sourceUrl, capturedAt, note: WORDS.noPlanNamed }, said: sum.sentence }];
    }
    if (!row.entry || !(row.entry.value > 0)) return [];
    const proof = proofOf(row.entry.claimId);
    if (!proof) return [];
    const said = row.entry.perYear === null ? CARE_VIEW.printsUnstated(row.name, money(row.entry.currency, row.entry.value), large.has(row.name)) : null;
    const note = row.entry.perYear === null ? WORDS.noPeriodNamed : large.has(row.name) ? WORDS.largePlan : null;
    return [{ row, proof: note ? { ...proof, note } : proof, said }];
  });
  const oneCurrency = new Set(priced.map((r) => r.entry.currency)).size === 1;
  /** The price with what the page's own words say about it: per seat, how it is billed, tax on top, an offer. */
  const priceOf = (row: Priced): string => {
    const claim = claims.get(row.entry.claimId);
    const quote = claim?.quote ?? "";
    const billed = !row.entry.fromMonthly ? "" : BILLED_YEARLY.test(`${claim?.text ?? ""} ${quote}`) ? WORDS.billedYearly : WORDS.timesTwelve;
    return `${WORDS.aYear(money(row.entry.currency, row.entry.perYear), row.entry.perSeat)}${billed}${PLUS_VAT.test(quote) ? WORDS.plusVat : ""}${usualPrice(quote) ? WORDS.offer : ""}${large.has(row.name) ? WORDS.largeOnly : ""}`;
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
              return example ? [{ name: row.competitor, topic: t.topic as Topic, poor: t.lowStar!, tagged: c.tagged, example }] : [];
            }),
        ),
    )
    .sort((a, b) => b.poor - a.poor);

  const gap = (() => {
    const ladder = ladderOf(rows, new Set(), printed);
    if (!ladder.gap || !ladder.currency) return [];
    const at = (value: number) => ladder.points.find((p) => p.value === value)?.claimIds[0];
    const proofs = [proofOf(at(ladder.gap.low)), proofOf(at(ladder.gap.high))];
    if (proofs.some((p) => p === null)) return [];
    return made("gap", WORDS.gap(money(ladder.currency, ladder.gap.low), money(ladder.currency, ladder.gap.high)), WORDS.gapWhy, proofs);
  })();

  // "Some are for large buyers" and "one sells through a sales team" speak for a small product only while no other company read already serves such a buyer.
  const smallServed = rows.some((r) => r.level === "small");
  const selfServed = rows.some((r) => r.freePlan || r.freeTrial || r.buy?.way === "self-serve" || r.buy?.way === "both");
  const forLarge = smallBuyers && !smallServed ? quoted(rows.filter((r) => r.level === "large"), (r) => r.audience?.id) : [];
  // Not where the same words also offer to sign up: a reader would see the sentence contradicted by its own quote.
  const bySales = selfServed ? [] : quoted(rows.filter((r) => r.buy?.way === "sales" && !SIGN_UP.test(claims.get(r.buy.claimId ?? "")?.quote ?? "")), (r) => r.buy?.claimId);
  const complaint = complaints[0];

  const speaksFor: Point[] = [
    ...reasons("whyPay").slice(0, 1).flatMap((r) => made("pay", WORDS.pay(r.name), WORDS.payWhy, [r.proof])),
    ...(complaint ? made("complaint", WORDS.complaint(complaint.name, complaint.poor, complaint.tagged, complaint.topic), WORDS.complaintWhy, [own(complaint.example)]) : []),
    ...reasons("whyLeave").slice(0, 1).flatMap((r) => made("leave", WORDS.leave(r.name), WORDS.leaveWhy, [r.proof])),
    ...(asking.length > 0 ? made("paid", [WORDS.paid(namesIn(asking), asking.length), ...asking.flatMap((x) => (x.said ? [`${x.said}.`] : []))].join(" "), WORDS.paidWhy, asking.map((x) => x.proof)) : []),
    ...(forLarge.length > 0 ? made("large", WORDS.large(namesIn(forLarge), forLarge.length), WORDS.largeWhy, forLarge.map((x) => x.proof)) : []),
    ...(bySales.length > 0 ? made("sales", WORDS.sales(namesIn(bySales), bySales.length), WORDS.salesWhy, bySales.map((x) => x.proof)) : []),
    ...gap,
  ];

  // ── Against ──

  // A free plan that only some can have ("if you have an account with …") is not said to be there for any buyer.
  const anyFree = quoted(rows.filter((r) => r.freePlan && !forViewersOnly(claims.get(r.freePlan))), (r) => r.freePlan);
  const free = anyFree.filter((x) => !ONLY_SOME.test(x.proof.quote));
  const someFree = free.length > 0 ? [] : anyFree;
  // What the idea itself names that a company's page already speaks of: the thing a founder most needs to hear, and the one a report's numbers never say. A company is named for a
  // thing where its feature list has it, or where words quoted from its pages speak of it.
  const yours = (() => {
    const by = (listed: (row: Profile) => Proof | null | undefined, spoken: (quote: string) => boolean) =>
      rows.flatMap((row) => {
        const inList = listed(row);
        const own = inList ?? report.claims.filter((c) => c.competitor === row.name && spoken(c.quote)).map((c) => proofOf(c.id)).find((p) => p);
        return own ? [{ row, proof: own, inList: Boolean(inList) }] : [];
      });
    // Two names for one thing ("e-invoicing", "auto e-invoice") are one here, under the shorter name.
    const things = new Map<string, typeof report.offer>();
    for (const f of report.offer.filter((f) => namedIn(report.idea, f.name))) things.set(thingOf(f.name), [...(things.get(thingOf(f.name)) ?? []), f]);
    // "Invoicing" says nothing beside "GST invoicing".
    const narrow = [...things].filter(([key]) => ![...things.keys()].some((other) => other !== key && key.split(" ").every((word) => other.split(" ").includes(word))));
    const features = narrow
      .map(([, same]) => {
        const AUTO = /^auto(?:mated)? /i;
        const name = same.map((f) => f.name).sort((a, b) => Number(AUTO.test(a)) - Number(AUTO.test(b)) || a.length - b.length)[0].replace(AUTO, "");
        return { name: featureLabel(name), by: by((row) => same.map((f) => proofOf(f.claimIdByCompetitor[row.name])).find((p) => p), (quote) => speaksOf(quote, name)) };
      })
      .sort((a, b) => b.by.length - a.by.length || a.name.localeCompare(b.name));
    // A name the idea writes with capitals, where no feature above already holds it.
    const names = namesOfIdea(report.idea)
      .filter((name) => !features.some((f) => namedIn(f.name, name)))
      .map((name) => ({ name, by: by(() => null, (quote) => writesName(quote, name)) }));
    const found = [...names, ...features].filter((f) => f.by.length > 0).slice(0, MOST_FEATURES);
    if (found.length === 0) return [];
    const items = found.map((f) => {
      // Said only where the report's own feature list has the thing at some company: without one there is no table for the count to disagree with.
      const spokenOnly = f.by.some((x) => x.inList) ? f.by.filter((x) => !x.inList).map((x) => x.row.name) : [];
      return `${WORDS.feature(f.name, joinNames(f.by.map((x) => x.row.name)))}${spokenOnly.length > 0 ? WORDS.inWordsOnly(joinNames(spokenOnly), spokenOnly.length) : ""}`;
    });
    return made("yours", WORDS.yours, WORDS.yoursWhy, found.flatMap((f) => f.by.map((x) => x.proof))).map((point) => ({ ...point, items }));
  })();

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

  // Said so that the count does not seem to disagree with the brief, which counts these too.
  const viewers = rows.filter((r) => r.freePlan && forViewersOnly(claims.get(r.freePlan))).map((r) => CARE_VIEW.viewersNote(r.name));

  const speaksAgainst: Point[] = [
    ...yours,
    ...(free.length > 0 ? made("free", WORDS.free(namesIn(free), free.length), [WORDS.freeWhy, ...viewers].join(" "), free.map((x) => x.proof)) : []),
    ...(someFree.length > 0 ? made("free", WORDS.freeSome(namesIn(someFree), someFree.length), WORDS.freeSomeWhy, someFree.map((x) => x.proof)) : []),
    ...cheap,
    ...cut,
    ...content,
    ...(forSmall.length > 0 ? made("same", WORDS.same(namesIn(forSmall), forSmall.length), WORDS.sameWhy, forSmall.map((x) => x.proof)) : []),
    ...(crowded ? made("crowded", WORDS.crowded(namesIn(sellers), sellers.length, report.competitors.length), WORDS.crowdedWhy, sellers.map((x) => x.proof)) : []),
  ];

  // ── Nobody knows yet ──

  const two = report.competitors.slice(0, 2).map((c) => c.name);
  const found = { prices: priced.length, of: rows.length };
  const sums = unmatchedSums(report).map((s) => s.name);
  const unpriced = rows.filter((r) => !asking.some((a) => a.row.name === r.name)).map((r) => r.name);
  const named = (row: Priced) => WORDS.at(row.name, priceOf(row));
  const range = priced.length === 0 || !oneCurrency ? null : priced.length === 1 ? [named(priced[0])] : [named(priced[0]), named(priced[priced.length - 1])];
  // Where the highest is a plan only for large firms, the highest of the others is given too: it is the one a founder of a small product can compare with.
  const others = priced.filter((r) => !large.has(r.name));
  const usual = range && oneCurrency && large.has(priced[priced.length - 1].name) && others.length > 1 ? named(others[others.length - 1]) : null;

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
          { id: "want", text: WORDS.wantUnknown, test: WORDS.wantTest },
          { id: "price", text: WORDS.priceUnknown, ...(sums.length > 0 ? { note: WORDS.sumsToo(joinNames(sums), sums.length) } : {}), test: WORDS.priceTest(range, usual, found, anyFree.length > 0, asking.flatMap((x) => (x.said ? [x.said] : []))) },
          third,
        ];

  // The words that stand in the open for a point: of a price, one that is not an Enterprise plan's; of a free plan, one that says it costs nothing; else the shortest, which is the quickest to read.
  const rank = (id: PointId, p: Proof) => (id === "paid" && p.note ? 1 : 0) + (id === "free" && !SAYS_FREE.test(p.quote) ? 1 : 0);
  // The idea's own features keep their order, the one most companies list first.
  const ordered = (points: Point[]) => points.map((point) => (point.id === "yours" ? point : { ...point, proofs: [...point.proofs].sort((a, b) => rank(point.id, a) - rank(point.id, b) || a.quote.length - b.quote.length) }));

  const used = new Set<string>();
  // RR-90: the brief is said to hold gaps to take only where one is left after the lessons the evidence cannot carry are set aside.
  const gapsOnBrief = checkedReport(report).lessons.some((lesson) => lesson.kind === "gap");
  return { speaksFor: ordered(pick(speaksFor, used)), speaksAgainst: ordered(pick(speaksAgainst, used)), unknowns, gapsOnBrief };
}
