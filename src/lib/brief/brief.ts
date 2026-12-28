import { printedPrices, type Printed } from "./printed";
import { unmatchedSums } from "./sums";
import { BRIEF_VIEW as WORDS, REPORT_VIEW } from "../../app/wording";
import { cutAtWord } from "../day0/text";
import { dateInWords } from "../facts/words";
import type { Lesson, LessonKind, Report } from "../report/types";
import { money, priceConflicts } from "./money";
import { changeSentence, firstChange, profilesOf, type Profile } from "./profile";
import { joinNames, nothingAbout } from "./unknowns";
import { checkedReport } from "../report/unsupported";
import { CARE_VIEW } from "../../app/wording";
import { lackUnproven, namesOf, priceUnproven, reviewedBy, BILLED_MONTHLY, BILLED_YEARLY, billedUnlike, cheaperForOthers, enterpriseOnly, forViewersOnly, PLUS_VAT, usualPrice } from "./care";

// The brief: two pages before everything else (RR-14, part B). Everything in it is counted or chosen by this code from the report's own data, and each line keeps the ids of the
// claims it rests on. No AI. Pure: the same report gives the same brief. The rules are listed in docs/rounds/RR-14-report.md.

/** `detail`: what the linked price or offer is, said beside the name: a plan's name, "per seat", "free trial". */
export type Link = { label: string; claimId: string; detail?: string };

export type Card = { id: "buy" | "price" | "free" | "change"; title: string; value: string; caption: string; source: string; links: Link[]; note?: string;
  /** The note as paper prints it, where the page's table and details already say the rest of it (RR-75). */
  paperNote?: string;
};

export type HeadlineRule = "sales" | "trial" | "free_plan" | "prices" | "change" | "one_price" | "none";
export type SecondRule = "self_serve" | "no_price" | "no_free_plan" | "price_gap";

/** `text`: the lesson as the brief writes it, cut when it is longer than its page has room for. The whole lesson is in the evidence, one link away. */
export type LessonShown = { lesson: Lesson; text: string; reading: boolean; /** A company whose way of selling the lesson names, though no fact about it was found (RR-71). */ unproven: string | null };

/** The most characters of a lesson on the brief's pages. */
export const LESSON_CHARS = 300;

/** One price on the ladder. `left`: its place on a log scale, in percent. `lane`: 1 and 2 above the line, -1 and -2 below it. `label`: where the label's middle stands. */
export type LadderPoint = { value: number; names: string[]; claimIds: string[]; left: number; lane: 1 | -1 | 2 | -2; label: number };

export type Ladder = {
  currency: string | null;
  points: LadderPoint[];
  /** The widest step between two neighbours, when the higher is at least 5 times the lower. */
  gap: { low: number; high: number; from: number; to: number } | null;
  /** Said instead of a ladder: the prices are in more than one currency, or there is none. */
  note: string | null;
  /** Read, and no price found. */
  onRequest: string[];
  /** Nothing at all was found about these, so nothing is known about their prices either. */
  nothing: string[];
  noPeriod: { name: string; shown: string; claimId: string }[];
  /** Those whose only price found is an Enterprise plan's. */
  enterprise?: string[];
  /** What is said of those, and of a cheaper plan left out as being for other customers (RR-79). */
  planNotes?: string[];
};

export type Corner = "small-self" | "large-self" | "small-sales" | "large-sales";

/** x: 0 self-serve, 1 both, 2 sales or demo first. y: 0 large, 1 middle, 2 small. `hollow`: one of the two facts was not found. */
export type MapPoint = { name: string; x: 0 | 1 | 2; y: 0 | 1 | 2; hollow: boolean };

export type MarketMap = { points: MapPoint[]; unplaced: string[]; opening: Corner | null };

export type Brief = {
  headline: string;
  headlineRule: HeadlineRule;
  second: string | null;
  secondRule: SecondRule | null;
  cards: Card[];
  rows: Profile[];
  todo: LessonShown[];
  ladder: Ladder;
  map: MarketMap;
  lessons: LessonShown[];
  /** Whose free plan is only for viewing (RR-75). */
  viewers: string[];
  /** Whose cheapest price is an offer beside which the page gives a usual price (RR-75). */
  offers: string[];
  /** Whose page showed sums that name no plan, and no plan's price was matched (RR-77). */
  unmatched: string[];
  /** The prices those pages print, in words (RR-84). */
  printed: Printed[];
  /** By company, the price of a cheaper plan left out as being for other customers (RR-79). */
  otherPlans: Record<string, string>;
  /** What code counted, to hold an AI's one line against (RR-79). */
  tally: Tally;
  /** True when something shown on the two pages is marked as a reading, so that the mark is explained. */
  hasReading: boolean;
};

/** `printed`: companies whose page prints a price that no plan could be tied to (RR-84). */
export type Tally = { total: number; priced: number; freePlan: number; trial: number; sales: number; printed?: number };

/** A price this low or lower a year counts as "a low price" for the grey line, in each currency. */
export const LOW_PRICE_BELOW: Record<string, number> = { $: 1_000, "£": 800, "€": 900, "₹": 80_000, "C$": 1_400, "A$": 1_500 };
/** The ladder marks a step between neighbours when the higher price is at least this many times the lower. */
export const GAP_TIMES = 5;
/** A corner of the map is outlined only when at least this many competitors are placed and at least one of them stands in a corner. */
export const MAP_MIN_PLACED = 3;

const linkTo = (name: string, claimId: string | null | undefined): Link[] => (claimId ? [{ label: name, claimId }] : []);

type Priced = Profile & { entry: NonNullable<Profile["entry"]> & { perYear: number } };
const priced = (rows: readonly Profile[]): Priced[] => rows.filter((r): r is Priced => r.entry !== null && r.entry.perYear !== null).sort((a, b) => a.entry.perYear - b.entry.perYear);
const currenciesOf = (rows: readonly Priced[]) => [...new Set(rows.map((r) => r.entry.currency))];

type Counts = { total: number; sales: Profile[]; unknownBuy: number; trial: Profile[]; freePlan: Profile[]; priced: Priced[]; currencies: string[] };

function countsOf(rows: Profile[]): Counts {
  const withPrice = priced(rows);
  return {
    total: rows.length,
    sales: rows.filter((r) => r.buy && r.buy.way !== "self-serve"),
    unknownBuy: rows.filter((r) => !r.buy).length,
    trial: rows.filter((r) => r.freeTrial),
    freePlan: rows.filter((r) => r.freePlan),
    priced: withPrice,
    currencies: currenciesOf(withPrice),
  };
}

/** What a price on the card is: the plan it belongs to, whether it is per seat, and whether code made the year from a month. */
function priceDetail(report: Report, row: Priced): string | undefined {
  const plan = report.pricing.find((p) => p.competitor === row.name)?.plans.find((p) => p.claimId === row.entry.claimId)?.name;
  // How it is charged and whether tax comes on top, from the plan's own words (RR-73): a monthly price billed by the month is not the same as one billed by the year.
  const claim = report.claims.find((c) => c.id === row.entry.claimId);
  const words = claim ? `${claim.text} ${claim.quote}` : "";
  const billed = !row.entry.fromMonthly ? null : BILLED_YEARLY.test(words) ? WORDS.billedYearly : BILLED_MONTHLY.test(words) ? WORDS.billedMonthly : null;
  const vat = claim && PLUS_VAT.test(claim.quote) ? WORDS.plusVat : null;
  const usual = claim ? usualPrice(claim.quote) : null;
  const parts = [plan ? WORDS.planName(plan) : null, row.entry.perSeat ? WORDS.perSeat : null, row.entry.fromMonthly ? WORDS.monthlyTimes12 : null, billed, vat, usual ? CARE_VIEW.offer(usual) : null].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(", ") : undefined;
}

/** That a company's only price is an Enterprise plan's, and that a cheaper plan of it was left out as being for other customers (RR-79). */
function planNotes(report: Report, rows: readonly Profile[]): string[] {
  const large = enterpriseOnly(report, rows);
  return rows.flatMap((r) => {
    const other = cheaperForOthers(report, r);
    if (!other) return large.includes(r.name) ? [WORDS.enterpriseOnly(r.name)] : [];
    return [CARE_VIEW.planLeftOut(r.name, other.price, other.quote), ...(large.includes(r.name) ? [CARE_VIEW.restEnterprise] : [])];
  });
}

/** What the price card says under its names: a price it had to leave out, and a plan that its own pages give two prices for. */
function priceNote(report: Report, rows: readonly Profile[]): string | undefined {
  const unstated = rows.flatMap((r) => (r.entry && r.entry.perYear === null ? [`${r.name} (${money(r.entry.currency, r.entry.value)})`] : []));
  const notes = [unstated.length > 0 ? WORDS.priceUnstated(unstated.join(", ")) : null, ...planNotes(report, rows), billedUnlike(report, rows), ...conflictWords(report)].filter((n): n is string => n !== null);
  return notes.length > 0 ? notes.join(" ") : undefined;
}

export const conflictWords = (report: Report): string[] => priceConflicts(report).map((c) => WORDS.priceConflict(c.competitor, c.plan, c.prices.join(WORDS.and)));

function cardsOf(report: Report, counts: Counts, rows: readonly Profile[]): Card[] {
  const cards: Card[] = [];
  const m = counts.total;
  // A card with nothing to count is left out. "0 of 5" would read as "none of them does", which a page cannot show.
  if (counts.sales.length > 0) {
    const both = counts.sales.filter((r) => r.buy?.way === "both").length;
    const buyNote = [both > 0 ? WORDS.buyAlsoSelf(both, counts.sales.length) : null, counts.unknownBuy > 0 ? WORDS.buyUnknown(counts.unknownBuy, m) : null].filter((n): n is string => n !== null).join(" ");
    cards.push({
      id: "buy",
      title: WORDS.buyTitle,
      value: WORDS.of(counts.sales.length, m),
      caption: WORDS.buySentence(counts.sales.length),
      source: WORDS.buySource,
      links: counts.sales.flatMap((r) => linkTo(r.name, r.buy?.claimId)),
      ...(buyNote ? { note: buyNote } : {}),
    });
  }
  const list = counts.priced;
  if (list.length > 0) {
    // Every company that the sentence counts is named (the reviewer's first finding: 3 were counted and the 2 at the ends were named).
    const links = list.map((r): Link => ({ label: r.name, claimId: r.entry.claimId, ...(priceDetail(report, r) ? { detail: priceDetail(report, r) } : {}) }));
    const note = priceNote(report, rows);
    // On paper each price already says how it is billed and the table says which is an Enterprise plan's, and the page has no room to say either twice.
    const said = [...planNotes(report, rows), billedUnlike(report, rows)];
    const printed = note ? said.reduce<string>((text, sentence) => (sentence ? text.replace(sentence, "") : text), note).replace(/\s+/g, " ").trim() : undefined;
    // A company whose page shows sums that name no plan is said to show them, or "the one company whose price was found" reads as if its pages named none (RR-82). On screen only.
    const sums = unmatchedSums(report).map((s) => s.name);
    const printed_ = printedPrices(report);
    const beside = sums.length > 0 ? [WORDS.sumsBeside(joinNames(sums), sums.length), ...printed_.map((p) => `${p.sentence}.`)].join(" ") : null;
    const tied = printed_.length > 0;
    const sourced = tied ? CARE_VIEW.tiedSource(list.length, m) : WORDS.priceSource(list.length, m);
    const shown = [note, beside].filter(Boolean).join(" ") || undefined;
    const paper = beside ? (printed ?? "") : printed;
    if (counts.currencies.length > 1) {
      cards.push({ id: "price", title: WORDS.priceTitle, value: WORDS.priceMixed, caption: WORDS.priceMixedCaption(counts.currencies.join(" and ")), source: sourced, links, ...(shown ? { note: shown, paperNote: paper } : {}) });
    } else {
      const [low, high] = [list[0], list[list.length - 1]];
      const one = low.entry.perYear === high.entry.perYear;
      // A figure that is a price on offer says so beside itself, or a reader takes it for what the product costs (RR-86).
      const offered = (one ? [low] : [low, high])
        .filter((r) => usualPrice(report.claims.find((c) => c.id === r.entry.claimId)?.quote ?? ""))
        .map((r) => WORDS.onOffer(money(r.entry.currency, r.entry.perYear)))
        .join("");
      cards.push({
        id: "price",
        title: one ? WORDS.priceTitleOne : WORDS.priceTitle,
        value: one ? (offered ? WORDS.offerFigure(money(low.entry.currency, low.entry.perYear)) : money(low.entry.currency, low.entry.perYear)) : `${money(low.entry.currency, low.entry.perYear)} to ${money(high.entry.currency, high.entry.perYear)}`,
        caption: `${one ? (tied ? CARE_VIEW.tiedOne(list.length) : WORDS.priceOne(list.length)) : WORDS.priceCaption(list.length, enterpriseOnly(report, rows).includes(high.name))}${offered}`,
        source: sourced,
        links,
        ...(shown ? { note: shown, paperNote: paper } : {}),
      });
    }
  }
  if (counts.trial.length + counts.freePlan.length > 0) {
    const viewers = counts.freePlan.filter((r) => forViewersOnly(report.claims.find((c) => c.id === r.freePlan))).map((r) => r.name);
    const either = rows.filter((r) => r.freeTrial || r.freePlan).length;
    cards.push({
      id: "free",
      title: WORDS.freeTitle,
      value: WORDS.of(either, m),
      caption: WORDS.freeSentence(either, counts.trial.length, counts.freePlan.length),
      source: WORDS.freeSource,
      links: rows.flatMap((r): Link[] => {
        const id = r.freeTrial ?? r.freePlan;
        return id ? [{ label: r.name, claimId: id, detail: r.freeTrial && r.freePlan ? WORDS.trialAndPlan : r.freeTrial ? WORDS.trialOnly : WORDS.planOnly }] : [];
      }),
      ...(viewers.length > 0 ? { note: viewers.map(CARE_VIEW.viewersNote).join(" ") } : {}),
    });
  }
  const change = firstChange([...report.positioning.flatMap((p) => p.changes), ...report.pricing.flatMap((p) => p.priceMoves)]);
  if (change) {
    cards.push({ id: "change", title: WORDS.changeTitle, value: change.competitor, caption: changeSentence(change), source: WORDS.changeSource(dateInWords(change.before.capturedAt), dateInWords(change.capturedAt)), links: [{ label: WORDS.theWords, claimId: change.id }] });
  }
  return cards;
}

/**
 * The headline: the strongest counted fact, as one sentence. First the widest share of at least half (how they sell, free trial, free plan, in that order on a tie); else the
 * price range; else the newest change; else the widest share however small; else the one price.
 */
function headlineOf(report: Report, counts: Counts): { headline: string; headlineRule: HeadlineRule } {
  const m = counts.total;
  const shares = ([
    ["sales", counts.sales.length, WORDS.headlineSales],
    ["trial", counts.trial.length, WORDS.headlineTrial],
    ["free_plan", counts.freePlan.length, WORDS.headlineFreePlan],
  ] as const)
    .filter(([, n]) => n > 0)
    .map(([rule, n, say], order) => ({ rule, n, order, text: say(n, m, counts.sales.filter((r) => r.buy?.way === "both").length) }))
    .sort((a, b) => b.n - a.n || a.order - b.order);
  if (shares[0] && shares[0].n * 2 >= m) return { headline: shares[0].text, headlineRule: shares[0].rule };

  const list = counts.priced;
  if (counts.currencies.length === 1 && list.length >= 2 && list[0].entry.perYear < list[list.length - 1].entry.perYear) {
    const say = printedPrices(report).length > 0 ? CARE_VIEW.tiedRange : WORDS.headlinePrices;
    return { headline: say(money(list[0].entry.currency, list[0].entry.perYear), money(list[0].entry.currency, list[list.length - 1].entry.perYear)), headlineRule: "prices" };
  }
  const change = firstChange([...report.positioning.flatMap((p) => p.changes), ...report.pricing.flatMap((p) => p.priceMoves)]);
  if (change) return { headline: WORDS.headlineChange(change.competitor, WORDS.changedWhat[change.field], dateInWords(change.before.capturedAt), dateInWords(change.capturedAt)), headlineRule: "change" };
  if (shares[0]) return { headline: shares[0].text, headlineRule: shares[0].rule };
  if (list[0]) return { headline: (printedPrices(report).length > 0 ? CARE_VIEW.tiedHeadline : WORDS.headlineOnePrice)(list[0].name, money(list[0].entry.currency, list[0].entry.perYear)), headlineRule: "one_price" };
  return { headline: WORDS.headlineNone, headlineRule: "none" };
}

/** The grey line under the headline: what the counts point to, only when one of these rules fits. The first that fits is shown. */
function secondOf(counts: Counts, ladder: Ladder, printed: readonly Printed[]): { second: string | null; secondRule: SecondRule | null } {
  const m = counts.total;
  const mostSell = m >= 3 && counts.sales.length * 2 > m;
  const anyPrice = counts.priced.length > 0;
  const low = LOW_PRICE_BELOW[counts.currencies[0] ?? ""] ?? Infinity;
  // A printed price below that line says a low price is already there, though no plan could be tied to it (RR-84).
  if (mostSell && counts.currencies.length === 1 && anyPrice && counts.priced[0].entry.perYear >= low && !printed.some((p) => p.currency === counts.currencies[0] && p.perYear.some((v) => v < low))) {
    return { second: WORDS.secondSelfServe, secondRule: "self_serve" };
  }
  if (mostSell && !anyPrice && ladder.noPeriod.length === 0 && printed.length === 0) return { second: WORDS.secondNoPrice, secondRule: "no_price" };
  if (m >= 3 && counts.freePlan.length === 0 && counts.trial.length * 2 > m) return { second: WORDS.secondNoFreePlan, secondRule: "no_free_plan" };
  if (ladder.gap && ladder.currency) return { second: WORDS.secondGap(money(ladder.currency, ladder.gap.low), money(ladder.currency, ladder.gap.high)), secondRule: "price_gap" };
  return { second: null, secondRule: null };
}

/** About how wide a label is, in percent of the ladder, from its longest line. */
const labelWidth = (names: string[], price: string) => Math.min(28, Math.max(names.join(", ").length, price.length) * 0.95 + 2);

/** `printed`: prices no plan could be tied to. They are not on the ladder, but no step that one of them stands in is called empty (RR-84). */
export function ladderOf(rows: readonly Profile[], nothingFound: ReadonlySet<string> = new Set(), printed: readonly Printed[] = []): Ladder {
  const list = priced(rows);
  const currencies = currenciesOf(list);
  const onRequest = rows.filter((r) => !r.entry && !nothingFound.has(r.name)).map((r) => r.name);
  const nothing = rows.filter((r) => !r.entry && nothingFound.has(r.name)).map((r) => r.name);
  const noPeriod = rows.flatMap((r) => (r.entry && r.entry.perYear === null ? [{ name: r.name, shown: money(r.entry.currency, r.entry.value), claimId: r.entry.claimId }] : []));
  const base = { points: [], gap: null, onRequest, nothing, noPeriod };
  if (list.length === 0) return { ...base, currency: null, note: WORDS.ladderNone };
  if (currencies.length > 1) return { ...base, currency: null, note: WORDS.ladderMixed(currencies.join(" and ")) };

  const currency = currencies[0];
  const [min, max] = [Math.log(list[0].entry.perYear), Math.log(list[list.length - 1].entry.perYear)];
  const place = (value: number) => (max === min ? 50 : 6 + (88 * (Math.log(value) - min)) / (max - min));

  const byValue = new Map<number, Priced[]>();
  for (const row of list) byValue.set(row.entry.perYear, [...(byValue.get(row.entry.perYear) ?? []), row]);

  const lanes: LadderPoint["lane"][] = [1, -1, 2, -2];
  const ends = new Map(lanes.map((lane) => [lane, -Infinity]));
  const points = [...byValue].map(([value, same]): LadderPoint => {
    const names = same.map((r) => r.name);
    const left = place(value);
    const width = labelWidth(names, money(currency, value));
    const label = Math.min(100 - width / 2, Math.max(width / 2, left));
    const lane = lanes.find((l) => ends.get(l)! <= label - width / 2) ?? [...lanes].sort((a, b) => ends.get(a)! - ends.get(b)!)[0];
    ends.set(lane, label + width / 2);
    return { value, names, claimIds: same.map((r) => r.entry.claimId), left, lane, label };
  });

  let gap: Ladder["gap"] = null;
  for (let i = 1; i < points.length; i++) {
    const [low, high] = [points[i - 1], points[i]];
    const taken = printed.some((p) => p.currency === currency && p.perYear.some((v) => v > low.value && v < high.value));
    if (!taken && high.value / low.value >= GAP_TIMES && (!gap || high.value / low.value > gap.high / gap.low)) gap = { low: low.value, high: high.value, from: low.left, to: high.left };
  }
  return { ...base, currency, points, gap, note: null };
}

/** The corners in the order that breaks a tie: the self-serve ones first, and for small buyers before large. */
export { lackUnproven, priceUnproven, reviewedBy };

const CORNERS: { corner: Corner; x: 0 | 2; y: 0 | 2 }[] = [
  { corner: "small-self", x: 0, y: 2 },
  { corner: "large-self", x: 0, y: 0 },
  { corner: "small-sales", x: 2, y: 2 },
  { corner: "large-sales", x: 2, y: 0 },
];

export function mapOf(rows: readonly Profile[]): MarketMap {
  const points: MapPoint[] = [];
  const unplaced: string[] = [];
  for (const row of rows) {
    if (!row.buy && !row.level) {
      unplaced.push(row.name);
      continue;
    }
    const way = row.buy?.way;
    const x = way === "self-serve" ? 0 : way === "sales" || way === "demo" ? 2 : 1;
    const y = row.level === "large" ? 0 : row.level === "small" ? 2 : 1;
    points.push({ name: row.name, x, y, hollow: !row.buy || !row.level });
  }
  const inCorner = (c: (typeof CORNERS)[number]) => points.filter((p) => p.x === c.x && p.y === c.y).length;
  const some = CORNERS.some((c) => inCorner(c) > 0);
  const opening = points.length >= MAP_MIN_PLACED && some ? [...CORNERS].sort((a, b) => inCorner(a) - inCorner(b))[0].corner : null;
  return { points, unplaced, opening };
}

const SOLD = "(?:self[- ]?serve|self[- ]service|sales[- ]led)";

/**
 * The first company that a lesson says is "self-serve" or "sales-led" ("Copy Acme's self-serve path") while the brief holds no fact on how its customers buy. Only the words right after
 * the name are read: a lesson that asks the founder to be self-serve against a company says nothing about that company.
 */
export function sellingUnproven(rows: readonly Profile[], text: string): string | null {
  for (const row of rows) {
    if (row.buy) continue;
    if (new RegExp(`\\b(?:${namesOf(row.name)})(?:['’]s|['’])?\\s+(?:(?:is|are)\\s+)?${SOLD}`, "i").test(text)) return row.name;
  }
  return null;
}

/** What code can see that a lesson rests on and was not found, in one sentence, or null. */
export function lessonDoubt(rows: readonly Profile[], text: string, reviewed: ReadonlySet<string> = new Set(), printed: ReadonlySet<string> = new Set()): string | null {
  const lacking = lackUnproven(rows, text, reviewed);
  if (lacking) return REPORT_VIEW.lackUnproven(lacking);
  const selling = sellingUnproven(rows, text);
  if (selling) return REPORT_VIEW.sellingUnproven(selling);
  const price = priceUnproven(rows, text, printed);
  return price ? REPORT_VIEW.priceUnproven(price) : null;
}

/** The companies whose page prints a price, for the check of a lesson that calls one unknown (RR-84). */
export const printedNames = (report: Report): Set<string> => new Set(printedPrices(report).map((p) => p.name));

const shownLesson = (report: Report, rows: readonly Profile[]) => {
  const readings = new Set(report.claims.filter((c) => c.kind === "reading").map((c) => c.id));
  const short = (text: string) => (text.length <= LESSON_CHARS ? text : `${cutAtWord(text, LESSON_CHARS - 1).replace(/[,;:]$/, "")}…`);
  return (lesson: Lesson): LessonShown => ({ lesson, text: short(lesson.text), reading: Boolean(lesson.reading) || lesson.claimIds.some((id) => readings.has(id)), unproven: lessonDoubt(rows, lesson.text, reviewedBy(report, lesson.claimIds), printedNames(report)) });
};

/** The most lines of "What to do with this". */
export const TODO_MAX = 3;

export function buildBrief(saved: Report): Brief {
  const report = checkedReport(saved);
  const rows = profilesOf(report);
  const counts = countsOf(rows);
  const large = enterpriseOnly(report, rows);
  const notes = planNotes(report, rows);
  const printed = printedPrices(report);
  const ladder = { ...ladderOf(rows, nothingAbout(report), printed), ...(large.length > 0 ? { enterprise: large } : {}), ...(notes.length > 0 ? { planNotes: notes } : {}) };
  const otherPlans = Object.fromEntries(rows.flatMap((r) => (cheaperForOthers(report, r) ? [[r.name, cheaperForOthers(report, r)!.price]] : [])));
  const tally: Tally = { total: counts.total, priced: counts.priced.length, freePlan: counts.freePlan.length, trial: counts.trial.length, sales: counts.sales.length, printed: printed.length };
  const viewers = rows.filter((r) => forViewersOnly(report.claims.find((c) => c.id === r.freePlan))).map((r) => r.name);
  const mark = shownLesson(report, rows);
  const todo = report.lessons.filter((l) => l.kind === "gap" || l.kind === "avoid").slice(0, TODO_MAX).map(mark);
  // Of each kind, the first lesson that code has no doubt about; only when every one is in doubt, the first, with its doubt written under it (RR-73).
  const firstOf = (kind: LessonKind) => {
    const all = report.lessons.filter((l) => l.kind === kind);
    return all.find((l) => !lessonDoubt(rows, l.text, reviewedBy(report, l.claimIds), printedNames(report))) ?? all[0];
  };
  const lessons = (["gap", "copy", "avoid"] satisfies LessonKind[]).flatMap((kind) => firstOf(kind) ?? []).map(mark);
  const hasReading = rows.some((r) => r.audience?.kind === "reading" || r.entry?.reading || r.buy?.reading) || [...todo, ...lessons].some((l) => l.reading);
  return { ...headlineOf(report, counts), ...secondOf(counts, ladder, printed), cards: cardsOf(report, counts, rows), rows, todo, ladder, map: mapOf(rows), lessons, otherPlans, tally, viewers, unmatched: unmatchedSums(report).map((s) => s.name), printed, offers: rows.filter((r) => usualPrice(report.claims.find((c) => c.id === r.entry?.claimId)?.quote ?? "")).map((r) => r.name), hasReading };
}
