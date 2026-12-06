import { COUNTRIES, type Country } from "../report/types";

// What a user gives (the idea and the countries), what is proposed (competitors), what is confirmed, and the limits for each.
// No server-only imports: the start page and the confirm page use this in the browser too. Wording here is DRAFT (RR-01 report).

export type Mode = "full" | "brief";

export const IDEA_MIN = 20;
export const IDEA_MAX = 600;

export const COUNTRY_NAMES: Record<Country, string> = { US: "United States", IN: "India", GB: "United Kingdom" };

/** How many competitors a user confirms: a full report 5 to 8, the free brief exactly 3 (docs/PRD.md sections 3 and 4). */
export const CONFIRM_RANGE: Record<Mode, { min: number; max: number }> = { full: { min: 5, max: 8 }, brief: { min: 3, max: 3 } };

/** How many the AI is asked for. The brief asks for 5 so that 3 are likely to pass the checks; a full report asks for the most it may show. */
export const PROPOSE_COUNT: Record<Mode, number> = { full: 8, brief: 5 };

/** The most tokens one report may use, over all its steps (docs/PRD.md section 7). */
export const TOKEN_CAP: Record<Mode, number> = { full: 150_000, brief: 30_000 };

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

/** What the checks found out about one proposal. */
export type PageCheck =
  | { ok: true; sources: SourceNote[]; note?: string }
  | { ok: false; reason: string; where: "domain" | "home page" | "product page" };

/** A competitor is a product (RR-01): the company, the product, the domain and a product page on that domain. */
export type Proposal = {
  company: string;
  product: string;
  domain: string;
  productPage: string;
  reason: string;
  origin: "ai" | "added";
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
