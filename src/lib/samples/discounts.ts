import { changeSentence } from "../brief/profile";
import { dateInWords } from "../facts/words";
import { sameBilling, speaksOfPromotion } from "../history/judge";
import { leftOutAsBilling, leftOutAsDiscount } from "../report/assemble";
import type { Change, Report } from "../report/types";

// A saved report put through today's discount rule (RR-16b, part C) and billing rule (RR-17b, part B). The rule reads the two quotes of a price change, and a saved report holds both, so nothing is read or asked again.
// A price change that the rule now refuses leaves the report with everything that rests on it. Every other claim keeps its id. Pure.

export type Withdrawn = {
  report: Report;
  /** The price changes that the rule refuses. */
  changes: Change[];
  /** The counted sentences about them ("moved a price"), and the sentences of "what is changing" that cite one of them. */
  counted: string[];
  summary: string[];
};

const discount = (change: Change) => speaksOfPromotion(change.before.quote) || speaksOfPromotion(change.quote);
const refused = (change: Change) => change.field === "price" && (discount(change) || !sameBilling(change.before.quote, change.quote));

type Missed = Report["sources"]["couldNotRead"];

/** A line under "what could not be read", where a new report has it: before what it says of the same competitor's reviews, facts and careers page. */
export function sayLeftOut(list: Missed, competitor: string, reason: string, kind = "Price changes of"): Missed {
  const later = [`${competitor}: App Store reviews`, `Reviews and comments of ${competitor}`, `Tags of ${competitor}`, `Facts of ${competitor}`, `Offer of ${competitor}`, `Careers page of ${competitor}`];
  const at = list.findIndex((n) => later.some((what) => n.what.startsWith(what)));
  return list.toSpliced(at < 0 ? list.length : at, 0, { what: `${kind} ${competitor}`, reason });
}

/** The lines for the changes taken out, one for each competitor and cause. */
function withLeftOut(list: Missed, changes: readonly Change[]): Missed {
  let out = list;
  for (const competitor of new Set(changes.map((c) => c.competitor))) {
    const own = changes.filter((c) => c.competitor === competitor);
    const discounts = own.filter(discount).length;
    if (discounts > 0) out = sayLeftOut(out, competitor ?? "", leftOutAsDiscount(discounts));
    if (own.length > discounts) out = sayLeftOut(out, competitor ?? "", leftOutAsBilling(own.length - discounts));
  }
  return out;
}

/** The sentence that `src/lib/report/evidence.ts` counts for a price that moved. */
const movedSentence = (c: Change) => `${c.competitor} moved a price: ${changeSentence(c)} It was seen on ${dateInWords(c.before.capturedAt)} and again on ${dateInWords(c.capturedAt)}.`;

export function withoutDiscountPrices(report: Report): Withdrawn {
  const changes = report.pricing.flatMap((row) => row.priceMoves.filter(refused));
  if (changes.length === 0) return { report, changes, counted: [], summary: [] };

  const sentences = new Set(changes.map(movedSentence));
  const counted = report.counted.filter((n) => sentences.has(n.text));
  if (counted.length !== changes.length) throw new Error(`${changes.length} price changes to take out, but ${counted.length} counted sentences about them: stop and look at the report.`);
  const gone = new Set([...changes.map((c) => c.id), ...counted.map((n) => n.id)]);
  const rests = (ids: readonly string[]) => ids.some((id) => gone.has(id));

  // A lesson is advice to the founder: code cannot say what is left of it, so a person decides.
  const lesson = report.lessons.find((l) => rests(l.claimIds));
  if (lesson) throw new Error(`Lesson ${lesson.id} rests on a price change that is to be taken out: stop and look at the report.`);

  const next: Report = {
    ...report,
    claims: report.claims.filter((c) => !gone.has(c.id)),
    counted: report.counted.filter((n) => !gone.has(n.id)),
    market: {
      // A role is shown only while it cites something (the rule of the lessons step).
      players: report.market.players.map((p) => {
        const claimIds = p.claimIds.filter((id) => !gone.has(id));
        return { ...p, role: claimIds.length > 0 ? p.role : null, claimIds };
      }),
      summary: report.market.summary.filter((s) => !rests(s.claimIds)),
    },
    pricing: report.pricing.map((row) => ({ ...row, priceMoves: row.priceMoves.filter((c) => !gone.has(c.id)) })),
    sources: { ...report.sources, claimsDropped: report.sources.claimsDropped + changes.length, couldNotRead: withLeftOut(report.sources.couldNotRead, changes) },
  };
  return { report: next, changes, counted: counted.map((n) => n.text), summary: report.market.summary.filter((s) => rests(s.claimIds)).map((s) => s.text) };
}
