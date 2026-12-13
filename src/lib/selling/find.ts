import { SHAPES } from "../ai/shapes";
import type { GroqClient } from "../ai/groq";
import { containsQuote, isLongEnough, normalize } from "../evidence/verify";
import { cutAtWord, excerptAround } from "../day0/text";
import { cutPageText } from "../facts/pages";
import type { SourceNote } from "../intake/types";
import { normalizeDomain } from "../sources/address";
import { FAILURE_REASON } from "../sources/reasons";
import { boardOf, PROVIDER_NAMES, type Board, type BoardRole, type JobBoardClient } from "../sources/jobBoards";
import type { WebsiteReader } from "../sources/website";
import { rolesAnswerSchema } from "./answer";
import { CAREERS_LINE_CHARS, CAREERS_SHOWN_CHARS, MAX_ROLES, ROLES, rolesJob } from "./prompts";
import { countByTeam, rolesCountText } from "./count";
import type { CareersPage, SellingOutcome } from "./types";

export { countByTeam, rolesCountText };

// Reading a competitor's careers page and its open roles (RR-06, part C2). The page is read with the same robots.txt and address rules as every page (the website reader); the AI
// groups the roles by team; code counts them. No role is shown without the line of the page that lists it.

export const NO_CAREERS_NOTE = "No careers page was found. The links of the home page, /careers, /jobs and /about/careers were tried.";
export const NO_HOME_NOTE = (why: string) => `The careers page was not looked for, because the home page could not be read (${why}).`;
export const CAREERS_CUT_NOTE = "The careers page is long, so only its first part is kept.";
export const NO_ROLES_NOTE = "The careers page was read, and the AI found no open role on it. The page may load its roles with scripts, which are not run.";
export const EMPTY_BOARD_NOTE = (provider: string) => `The company's ${provider} job board lists no open role.`;
export const BOARD_FAILED_NOTE = (provider: string, why: string) => `The careers page links to a ${provider} job board, which could not be read (${why}).`;
export const MORE_BOARD_ROLES_NOTE = (given: number) => `The job board lists ${given} roles; the first ${MAX_ROLES} are counted.`;
export const NO_TEAM = "Team not given";
export const MORE_ROLES_NOTE = (given: number) => `The AI gave ${given} roles; the first ${MAX_ROLES} were checked, so the counts are of those.`;

/** `board`: what the company's public job board lists, when its careers page links to one and it could be read. */
export type CareersRead = { page: CareersPage | null; notes: string[]; sources: SourceNote[]; board?: { found: Board; roles: BoardRole[]; readAt: string } };

/** Finds and reads the careers page: from the links of the home page, then /careers, /jobs and /about/careers. robots.txt is obeyed. A job board that it links to is read too. */
export async function readCareers(input: { domain: string }, deps: { web: WebsiteReader; boards?: Pick<JobBoardClient, "read"> | null; now?: () => number }, into: CareersRead = { page: null, notes: [], sources: [] }): Promise<CareersRead> {
  const domain = normalizeDomain(input.domain);
  if (!domain) {
    into.notes.push("The careers page was not looked for: that is not a usable domain.");
    return into;
  }
  const home = await deps.web.readHome(domain);
  if (!home.ok) {
    into.notes.push(NO_HOME_NOTE(FAILURE_REASON[home.reason]));
    return into;
  }
  const found = await deps.web.find("careers", home.page);
  const readBoard = async (board: Board | null) => {
    if (!board || !deps.boards) return;
    const read = await deps.boards.read(board);
    const provider = PROVIDER_NAMES[board.provider];
    if (!read.ok) {
      into.notes.push(BOARD_FAILED_NOTE(provider, read.reason));
      return;
    }
    into.board = { found: board, roles: read.roles, readAt: new Date((deps.now ?? Date.now)()).toISOString() };
    into.sources.push({ url: board.url, what: `${provider} job board` });
  };
  if (!found.page) {
    // A home page whose "Careers" link leads straight to a board that our reader may not open as a page.
    await readBoard(boardOf(home.page.links.map((link) => link.url)));
    if (into.board) return into;
    // A robots.txt that forbids the page is said so; a page that was only not there is "not found".
    const robots = found.tried.find((t) => t.reason === "robots");
    const turned = found.tried.find((t) => t.reason === "blocked");
    into.notes.push(robots && !found.tried.some((t) => t.reason === "not_this_page" || t.reason === "not_found") ? `The careers page was not read: ${FAILURE_REASON.robots}.` : turned ? `The careers page was not read: ${FAILURE_REASON.blocked}.` : NO_CAREERS_NOTE);
    return into;
  }
  const { text, cut } = cutPageText(found.page.text);
  into.page = { url: found.page.finalUrl, capturedAt: found.page.fetchedAt, text };
  into.sources.push({ url: found.page.finalUrl, what: "careers page" });
  if (cut) into.notes.push(CAREERS_CUT_NOTE);
  await readBoard(boardOf([found.page.finalUrl, ...found.page.links.map((link) => link.url)]));
  return into;
}

/** The open roles of a public job board, taken as the board gives them: no AI. Each is quoted by its line in the saved list, and counted by code like any role. */
export function boardOutcome(input: { competitor: string; domain: string; board: NonNullable<CareersRead["board"]>; notes: readonly string[] }): SellingOutcome {
  const { found, roles, readAt } = input.board;
  const provider = PROVIDER_NAMES[found.provider];
  const listed = roles
    .map((role) => {
      const title = role.title.replace(/\s+/g, " ").trim();
      const team = tidyTeam(role.team) || NO_TEAM;
      return { title, team, quote: `${title} | ${team}` };
    })
    .filter((role) => role.title && isLongEnough(role.quote));
  const kept = listed.slice(0, MAX_ROLES);
  const page: CareersPage = { url: found.url, capturedAt: readAt, text: kept.map((role) => role.quote).join("\n") };
  const outcome = emptySelling(input.competitor, input.domain, [...input.notes], page);
  if (listed.length > MAX_ROLES) outcome.notes.push(MORE_BOARD_ROLES_NOTE(listed.length));
  if (listed.length === 0) outcome.notes.push(EMPTY_BOARD_NOTE(provider));
  return { ...outcome, roles: kept, board: provider, counts: { aiRoles: 0, refusedByCode: 0, kept: kept.length } };
}

/** The lines of the page the AI is shown: non-blank, cut at 160 characters, in order, up to the character budget. Each is `[n] text`, n counting every line of the saved text from 1. */
export function showCareers(text: string): string {
  const out: string[] = [];
  let used = 0;
  for (const [i, line] of text.split("\n").entries()) {
    const clean = line.replace(/\s+/g, " ").trim();
    if (!clean) continue;
    const shown = `[${i + 1}] ${cutAtWord(clean, CAREERS_LINE_CHARS)}`;
    if (used + shown.length + 1 > CAREERS_SHOWN_CHARS) break;
    out.push(shown);
    used += shown.length + 1;
  }
  return out.join("\n");
}

const tidyTeam = (team: string) => {
  const clean = team.replace(/\s+/g, " ").trim().replace(/[.;:,]+$/, "").slice(0, 40);
  return clean ? `${clean[0].toUpperCase()}${clean.slice(1)}` : "";
};

export const emptySelling = (competitor: string, domain: string, notes: string[], page: CareersPage | null = null): SellingOutcome => ({ competitor, domain, page, roles: [], dropped: [], counts: { aiRoles: 0, refusedByCode: 0, kept: 0 }, notes });

export type RolesLimits = { timeoutMs?: number; deadlineAt?: number };

/** One call to the AI for the roles on a careers page that was read. Code checks each one. */
export async function findRoles(input: { competitor: string; domain: string; page: CareersPage; notes?: string[] }, deps: { ai: Pick<GroqClient, "chat">; limits?: RolesLimits }): Promise<SellingOutcome> {
  const { competitor, domain, page } = input;
  const outcome = emptySelling(competitor, domain, [...(input.notes ?? [])], page);
  const { data } = await deps.ai.chat({
    job: rolesJob(),
    label: `open roles for ${competitor}`,
    system: ROLES.system,
    user: ROLES.user(competitor, showCareers(page.text)),
    schema: rolesAnswerSchema,
    shape: SHAPES.roles,
    maxCompletionTokens: ROLES.maxCompletionTokens,
    requireComplete: true,
    timeoutMs: deps.limits?.timeoutMs,
    deadlineAt: deps.limits?.deadlineAt,
  });

  const asked = data.roles.slice(0, MAX_ROLES);
  if (data.roles.length > MAX_ROLES) outcome.notes.push(MORE_ROLES_NOTE(data.roles.length));
  outcome.counts.aiRoles = asked.length;
  const lines = page.text.split("\n");
  const used = new Set<number>();
  const refuse = (title: string, reason: string) => {
    outcome.counts.refusedByCode++;
    outcome.dropped.push({ title, reason });
  };
  for (const role of asked) {
    const line = lines[role.line - 1]?.replace(/\s+/g, " ").trim();
    if (!line) refuse(role.title, "the line it names is not on the page");
    else if (used.has(role.line)) refuse(role.title, "another role already stands on that line");
    else if (!normalize(line).includes(normalize(role.title))) refuse(role.title, "the title is not in the line it names");
    else {
      const quote = excerptAround(line, role.title, 200);
      const team = tidyTeam(role.team);
      if (!team) refuse(role.title, "it names no team");
      // The verifier, as for every quote: the line must stand in the saved page, and say something.
      else if (!isLongEnough(quote) || !containsQuote(page.text, quote)) refuse(role.title, "its line was not found again in the saved page");
      else {
        used.add(role.line);
        outcome.roles.push({ title: role.title.replace(/\s+/g, " ").trim(), team, quote });
      }
    }
  }
  // Teams that differ only in case are one team, written as the first of them was.
  const first = new Map<string, string>();
  outcome.roles = outcome.roles.map((r) => ({ ...r, team: first.get(r.team.toLowerCase()) ?? (first.set(r.team.toLowerCase(), r.team), r.team) }));
  outcome.counts.kept = outcome.roles.length;
  if (outcome.roles.length === 0 && asked.length === 0) outcome.notes.push(NO_ROLES_NOTE);
  return outcome;
}
