import { REPORT_VIEW } from "../../app/wording";
import type { Player, Report } from "./types";

// What a player's label says (RR-17, part D; RR-17b, part C). The AI names a role and the code's only demand of it is one cited entry (`judgePlayers`), so a role
// could rest on one count. "Leader" and "Challenger" are shown only when what the role cites about that competitor is of two or more different kinds; otherwise
// the label says what it rests on. "Newcomer" claims an age and no step reads one, so it is never shown. Worked out when the report is shown, so that a saved
// report is read the same way. Pure.

export const SIGNALS = ["appstore", "hn", "roles", "prices", "features"] as const;
export type Signal = (typeof SIGNALS)[number];

/** Reviews and comments are both what customers say, so they are one kind. */
const KIND: Record<Signal, string> = { appstore: "customers", hn: "customers", roles: "hiring", prices: "prices", features: "features" };

type Evidence = Pick<Report, "counted" | "pricing" | "offer" | "selling">;

/** The signals among what a player cites about itself. What its pages say about it (audience, promise) and what is counted across the market are not signals. */
export function signalsOf(report: Evidence, player: Player): Signal[] {
  const cited = new Set(player.claimIds);
  const any = (ids: readonly (string | null | undefined)[]) => ids.some((id) => !!id && cited.has(id));
  const found = new Set<Signal>();

  // Code wrote these sentences. In an example, the review's own words come after the first quote mark and are not read.
  for (const n of report.counted) {
    if (n.competitor !== player.competitor || !cited.has(n.id)) continue;
    const own = n.text.split('"')[0];
    if (/App Store review/.test(own)) found.add("appstore");
    if (/Hacker News comment/.test(own)) found.add("hn");
    if (own.includes(" moved a price: ")) found.add("prices");
  }
  const selling = report.selling.find((s) => s.competitor === player.competitor);
  if (selling && any([selling.rolesCountId, ...selling.openRoles.flatMap((r) => r.claimIds)])) found.add("roles");
  const pricing = report.pricing.find((p) => p.competitor === player.competitor);
  if (pricing && any([...pricing.plans.map((p) => p.claimId), pricing.freeTierClaimId, pricing.trialClaimId, ...pricing.priceMoves.map((c) => c.id)])) found.add("prices");
  if (any(report.offer.map((f) => f.claimIdByCompetitor[player.competitor]))) found.add("features");

  return SIGNALS.filter((s) => found.has(s));
}

const list = (words: readonly string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

export function playerLabel(report: Evidence, player: Player): string {
  if (!player.role) return REPORT_VIEW.noRole;
  const signals = signalsOf(report, player);
  if (signals.length === 0) return REPORT_VIEW.noRole;
  const words = list(signals.map((s) => REPORT_VIEW.signals[s]));
  // When a step reads a launch or founding date, "Newcomer" can be shown for a role that cites one.
  if (player.role === "newcomer" || new Set(signals.map((s) => KIND[s])).size < 2) return REPORT_VIEW.judgedOnly(words);
  return player.role === "leader" ? REPORT_VIEW.leaderOn(words) : REPORT_VIEW.challengerOn(words);
}
