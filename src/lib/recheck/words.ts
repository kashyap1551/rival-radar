// The sentences of "Re-check now" (RR-20) that the code writes: the ones saved with a report, and the server's refusal. All approved by the owner, 2026-12-09 (RR-23). The page's own words are in src/app/wording.ts. No imports.

export const RECHECK_NEEDS_CODE = "Checking a full report again needs the access code.";

/** Why a page was not compared. */
export const RECHECK_PROBLEM = {
  unread: (reason: string) => `It was not read now: ${reason}.`,
  archived: (reason: string) => `It was not read now: ${reason}. A web archive copy is not compared.`,
  unreadNoReason: "It was not read this time.",
  noHome: "It was not read now: it is found through the home page, which was not read.",
  moved: (address: string) => `It is now at ${address}, so it was not compared.`,
  notThen: "It was not read for the report, so there is nothing to compare.",
} as const;
