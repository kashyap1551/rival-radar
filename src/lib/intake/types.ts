import { COUNTRIES, type Country } from "../report/types";

// What a user gives (the idea and the countries), what is proposed (competitors), what is confirmed, and the limits for each.
// No server-only imports: the start page and the confirm page use this in the browser too. The wording here was approved by the owner, 2026-12-09 (RR-23).

export type Mode = "full" | "brief";

export const IDEA_MIN = 20;
export const IDEA_MAX = 600;

export const COUNTRY_NAMES: Record<Country, string> = { US: "United States", IN: "India", GB: "United Kingdom" };

/** How many competitors a user confirms: a full report 5 to 8, the free brief exactly 3 (docs/PRD.md sections 3 and 4). */
export const CONFIRM_RANGE: Record<Mode, { min: number; max: number }> = { full: { min: 5, max: 8 }, brief: { min: 3, max: 3 } };

/** The most proposals shown: the AI's, and then the products only the App Store search found. */
export const MAX_PROPOSALS: Record<Mode, number> = { full: 16, brief: 10 };

/** How many proposals must pass their checks before the AI is not asked for more names. */
export const ENOUGH_PASSING: Record<Mode, number> = { full: CONFIRM_RANGE.full.min, brief: CONFIRM_RANGE.brief.min };

/** How many the AI is asked for. The brief asks for 5 so that 3 are likely to pass the checks; a full report asks for the most it may show. */
export const PROPOSE_COUNT: Record<Mode, number> = { full: 8, brief: 5 };

/** The most tokens one report may use, over all its steps (docs/PRD.md section 7). */
export const TOKEN_CAP: Record<Mode, number> = { full: 150_000, brief: 30_000 };

/** What the free brief says when the day's allowance of its one model is used up (docs/PRD.md section 4). The page offers the sample reports beside it. */
export const FREE_CAPACITY_USED_UP = "Today's free capacity is used up. Read a sample report, or come back tomorrow.";
/** Approved by the owner, 2026-12-09 (RR-23): the AI service refused us or no longer has the model. What has to be done about it is for whoever runs the site, so it goes to the server's log and never to the page (src/lib/ai/log.ts). */
export const AI_SERVICE_UNAVAILABLE = "The AI service is not available right now. Try again later, or open a sample report.";
/** Approved by the owner, 2026-12-09 (RR-14, part E7, approved in RR-23): the report's own cap. Asking again would meet the same cap, so no button offers it. */
export const TOKEN_LIMIT_REACHED = "This report reached its token limit. What was done is kept below.";

const length = (text: string) => [...text.trim()].length;

export function ideaProblem(idea: string): string | null {
  const n = length(idea);
  if (n < IDEA_MIN) return `Write at least ${IDEA_MIN} characters about your idea.`;
  if (n > IDEA_MAX) return `Keep your idea to ${IDEA_MAX} characters or fewer.`;
  return null;
}

export function countriesProblem(countries: readonly string[]): string | null {
  return countries.length === 0 ? "Pick at least one country." : null;
}

export const isCountry = (code: string): code is Country => (COUNTRIES as readonly string[]).includes(code);

export const countryNames = (codes: readonly Country[]) => codes.map((code) => COUNTRY_NAMES[code]);

// ── Competitors ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type SourceNote = { url: string; what: string };

/**
 * What the checks found out about one proposal. `fallback`: the AI's product page was not found, so the code found one from a link on
 * the home page ("link"), or used the home page ("home"). A note then says so.
 */
export type PageCheck =
  | { ok: true; sources: SourceNote[]; note?: string; fallback?: "link" | "home" }
  | { ok: false; reason: string; where: "domain" | "home page" | "product page" };

/** The App Store app behind a proposal: found by an App Store search, not only named by the AI. */
export type AppStoreNote = { name: string; ratingCount: number; url: string };

/** A competitor is a product (RR-01): the company, the product, the domain and a product page on that domain. */
export type Proposal = {
  company: string;
  product: string;
  domain: string;
  productPage: string;
  reason: string;
  /** "ai": named by the AI. "app_store": found only by the App Store search. "added": typed by the user. */
  origin: "ai" | "app_store" | "added";
  /** Set when the App Store search found this product too. */
  appStore?: AppStoreNote;
  check: PageCheck;
  /** Chosen by the user. Only a proposal whose check passed can be chosen. */
  ticked: boolean;
};

export type Confirmed = Pick<Proposal, "company" | "product" | "domain" | "productPage" | "reason">;

export const confirmedOf = (p: Proposal): Confirmed => ({ company: p.company, product: p.product, domain: p.domain, productPage: p.productPage, reason: p.reason });

export function confirmProblem(mode: Mode, chosen: number): string | null {
  const { min, max } = CONFIRM_RANGE[mode];
  if (chosen >= min && chosen <= max) return null;
  return mode === "brief"
    ? `Pick exactly ${min} competitors. You have picked ${chosen}.`
    : `Pick ${min} to ${max} competitors. You have picked ${chosen}.`;
}

/** The sentence a failed check shows: where it went wrong, and why. */
export function failureText(check: Extract<PageCheck, { ok: false }>): string {
  const where = check.where === "domain" ? "" : `${check.where[0].toUpperCase()}${check.where.slice(1)}: `;
  return `${where}${check.reason}`;
}
