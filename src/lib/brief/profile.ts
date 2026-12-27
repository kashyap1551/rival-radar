import { cutAtWord } from "../day0/text";
import { motionOf } from "../report/assemble";
import type { Change, Claim, Country, Report, SalesMotion, Selling } from "../report/types";
import { entryPriceOf, type EntryPrice } from "./money";

// What the brief and the battlecards say about one competitor (RR-14, parts B and D), taken from the report's own claims by code. No AI, no network. Pure.

/** How a customer buys, as the brief's pill says it. "demo": the pages show a demo and say nothing else about buying. */
export type BuyWay = "self-serve" | "both" | "sales" | "demo";

/** Who it says it is for, on the market map: large buyers, small ones, or both or neither. */
export type Level = "large" | "middle" | "small";

// The word lists of the market map (RR-14, part B7). They are listed in docs/rounds/RR-14-report.md.
export const LARGE_WORDS = ["enterprise", "enterprises", "scale", "governance", "large"] as const;
export const SMALL_WORDS = ["startup", "startups", "small", "individual", "individuals", "freelancer", "freelancers", "solopreneur", "solopreneurs", "micro", "sole trader", "sole traders", "self-employed", "smbs", "msmes"] as const;

const wordsPattern = (words: readonly string[]) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.join("|")})(?![\\p{L}\\p{N}])`, "iu");
const LARGE = wordsPattern(LARGE_WORDS);
const SMALL = wordsPattern(SMALL_WORDS);

/** "teams of all sizes", "every size", "companies of any size": the words themselves say both, whatever else stands near them. */
const ALL_SIZES = /(?<![\p{L}\p{N}])(?:(?:all|every|any|each)\s+sizes?|(?:companies|teams|businesses|organi[sz]ations)\s+of\s+(?:any|every)\s+size)(?![\p{L}\p{N}])/iu;

type Sizes = { large: boolean; small: boolean; all: boolean };
function sizesIn(words: string): Sizes {
  // "start-ups" is "startups".
  const text = words.replace(/\bstart-up/gi, "startup");
  return { large: LARGE.test(text), small: SMALL.test(text), all: ALL_SIZES.test(text) };
}
const levelOfSizes = ({ large, small, all }: Sizes): Level => (all || large === small ? "middle" : large ? "large" : "small");

export function levelOf(audience: string): Level {
  return levelOfSizes(sizesIn(audience));
}

/**
 * The level of an audience claim (RR-61): the competitor's own words decide. The quote is what the page says; the claim's sentence is the AI's paraphrase of it, which can drop a word
 * that matters ("teams of all sizes, including individuals" can come back as "built for large-scale enterprises"). The sentence is used only when the quote names no size at all.
 */
export function levelOfClaim(claim: Pick<Claim, "text" | "quote">): Level {
  const quote = sizesIn(claim.quote);
  return quote.large || quote.small || quote.all ? levelOfSizes(quote) : levelOf(claim.text);
}

/** The most characters of an audience in one line of the table. */
export const AUDIENCE_CHARS = 60;

/** "The software is designed for small businesses in India." is "Small businesses in India". A sentence of another shape is kept as it is. One line. */
export function shortAudience(text: string, max = AUDIENCE_CHARS): string {
  const clean = text.replace(/\s+/g, " ").trim().replace(/\.$/, "");
  const rest = clean.replace(/^.*?\b(?:is|are)\s+(?:(?:primarily|mainly|specifically)\s+)?(?:(?:designed|built|made|intended|meant|aimed|targeted|ideal|perfect|suited)\s+(?:for|at|to)\s+|for\s+)/i, "");
  const shown = rest.length >= 4 ? `${rest[0].toUpperCase()}${rest.slice(1)}` : clean;
  return shown.length <= max ? shown : `${cutAtWord(shown, max - 1).replace(/[,;:]$/, "")}…`;
}

/** How a competitor's row says customers buy: what the report kept, read again from the fact's own sentence when the row says "unknown". */
export function motionShown(row: Selling, claims: ReadonlyMap<string, Claim>): SalesMotion {
  if (row.motion !== "unknown") return row.motion;
  const claim = row.motionClaimId ? claims.get(row.motionClaimId) : undefined;
  return claim ? motionOf(claim.text) : "unknown";
}

export type Buy = { way: BuyWay; claimId: string | null; reading: boolean };

function buyOf(row: Selling | undefined, claims: ReadonlyMap<string, Claim>): Buy | null {
  if (!row) return null;
  const motion = motionShown(row, claims);
  const from = (way: BuyWay, id: string | null | undefined): Buy => ({ way, claimId: id ?? null, reading: (id ? claims.get(id)?.kind : undefined) === "reading" });
  if (motion === "talk to sales") return from("sales", row.motionClaimId);
  if (motion === "both") return from("both", row.motionClaimId);
  if (motion === "self-serve") return from("self-serve", row.motionClaimId);
  return row.demoCall === "yes" ? from("demo", row.demoClaimId) : null;
}

/** A change's sentence without the dates that code added to it ("Seen on ..., then on ..."). */
export const changeSentence = (change: Pick<Change, "text">) => change.text.replace(/\s*Seen on [^.]+\.$/, "").trim();

/** The newest kept change of positioning or price: the latest newer copy, then the latest older one. */
export function newestChange(changes: readonly Change[]): Change | null {
  return [...changes].sort((a, b) => b.capturedAt.localeCompare(a.capturedAt) || b.before.capturedAt.localeCompare(a.before.capturedAt) || a.id.localeCompare(b.id))[0] ?? null;
}

/**
 * Which kind of change comes first in "What changed" (RR-61), lowest first: a price, then a plan, then the free plan or the free trial, then who it is for, then the headline. A change
 * of the headline's words says least about what a founder faces, and a change that only moves the same words about says nothing, so it comes after every other.
 */
const CHANGE_ORDER: Record<Change["field"], number> = { price: 0, plans: 1, free_tier: 2, trial: 2, audience: 3, headline: 4 };
const wordsOf = (text: string) => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).sort().join(" ");
/** The same words in another order, or with other capitals or punctuation: nothing was said that was not said before. */
export const onlyReordered = (change: { quote: string; before: { quote: string } }) => wordsOf(change.quote) === wordsOf(change.before.quote);
export const changeRank = (change: { field: Change["field"]; quote: string; before: { quote: string } }) => (onlyReordered(change) ? 5 : CHANGE_ORDER[change.field]);

/** The change that "What changed" leads with (RR-61): the first by kind, and of that kind the newest. */
export function firstChange(changes: readonly Change[]): Change | null {
  return [...changes].sort((a, b) => changeRank(a) - changeRank(b) || b.capturedAt.localeCompare(a.capturedAt) || b.before.capturedAt.localeCompare(a.before.capturedAt) || a.id.localeCompare(b.id))[0] ?? null;
}

export type FeatureShown = { name: string; claimId: string };

/** The most features of a battlecard. */
export const CARD_FEATURES = 4;

/**
 * The features of a battlecard: the ones this competitor's pages list that at least 2 other competitors' pages do not list (part D), and that at least 2 competitors do list, so that
 * a name written one way on one site only is never shown as a difference (part C4). The rarest first.
 */
export function featuresOf(report: Report, name: string): FeatureShown[] {
  return report.offer
    .flatMap((feature) => {
      const listers = Object.keys(feature.claimIdByCompetitor).length;
      const claimId = feature.claimIdByCompetitor[name];
      return claimId && listers >= 2 && report.competitors.length - listers >= 2 ? [{ name: feature.name, claimId, listers }] : [];
    })
    .sort((a, b) => a.listers - b.listers || a.name.localeCompare(b.name))
    .slice(0, CARD_FEATURES)
    .map(({ name: feature, claimId }) => ({ name: feature, claimId }));
}

export type Profile = {
  name: string;
  domain: string;
  audience: Claim | null;
  promise: Claim | null;
  entry: EntryPrice | null;
  /** The claim that shows it, or null: not found on the pages read. */
  freePlan: string | null;
  freeTrial: string | null;
  buy: Buy | null;
  level: Level | null;
  change: Change | null;
  features: FeatureShown[];
};

export const CURRENCY_OF: Record<Country, string> = { US: "$", IN: "₹", GB: "£" };

export function profilesOf(report: Report): Profile[] {
  const claims = new Map(report.claims.map((c) => [c.id, c]));
  return report.competitors.map((competitor) => {
    const position = report.positioning.find((p) => p.competitor === competitor.name);
    const pricing = report.pricing.find((p) => p.competitor === competitor.name);
    const selling = report.selling.find((s) => s.competitor === competitor.name);
    const plans = (pricing?.plans ?? []).flatMap((p) => claims.get(p.claimId) ?? []);
    const audience = position?.audience ?? null;
    return {
      name: competitor.name,
      domain: competitor.domain,
      audience,
      promise: position?.promise ?? null,
      entry: entryPriceOf(plans, CURRENCY_OF[report.countries[0]]),
      freePlan: pricing?.freeTier === "yes" ? pricing.freeTierClaimId : null,
      freeTrial: pricing?.trial === "yes" ? pricing.trialClaimId : null,
      buy: buyOf(selling, claims),
      level: audience ? levelOfClaim(audience) : null,
      change: newestChange([...(position?.changes ?? []), ...(pricing?.priceMoves ?? [])]),
      features: featuresOf(report, competitor.name),
    };
  });
}
