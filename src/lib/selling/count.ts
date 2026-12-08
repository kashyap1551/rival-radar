import { dateInWords } from "../facts/words";
import { MAX_ROLES } from "./prompts";
import type { OpenRole, SellingOutcome, TeamCount } from "./types";

// The counts of open roles (RR-06, part C2): pure, so that the report's evidence and the browser use the same code as the step.

/** The roles counted by team, the biggest team first (then by name). Teams that differ only in case are one team. Pure. */
export function countByTeam(roles: readonly Pick<OpenRole, "team">[]): TeamCount[] {
  const counts = new Map<string, TeamCount>();
  for (const role of roles) {
    const key = role.team.toLowerCase();
    const known = counts.get(key);
    if (known) known.count++;
    else counts.set(key, { team: role.team, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.team.localeCompare(b.team));
}

/** "Acme lists 12 open roles on its careers page (read on 6 December 2026): Engineering 7, Sales 3, Support 2." One counted number for a competitor. */
export function rolesCountText(name: string, outcome: Pick<SellingOutcome, "roles" | "page" | "board">): string {
  const n = outcome.roles.length;
  const teams = countByTeam(outcome.roles)
    .map((t) => `${t.team} ${t.count}`)
    .join(", ");
  const at = outcome.page ? ` (read on ${dateInWords(outcome.page.capturedAt)})` : "";
  const where = outcome.board ? `its ${outcome.board} job board` : "its careers page";
  const what = n >= MAX_ROLES ? `at least ${n} open roles on ${where}, of which the first ${MAX_ROLES} were counted` : `${n} open ${n === 1 ? "role" : "roles"} on ${where}`;
  return `${name} lists ${what}${at}: ${teams}.`;
}
