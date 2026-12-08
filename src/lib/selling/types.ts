// How they sell (RR-06, part C2; docs/PRD.md section 5.5): a competitor's open roles by team, from its careers page. The AI reads the page and names each role and its team; code
// checks that each role's title stands in the line it cites, copies the quote from that line, and counts the roles by team. Plain data, so that the browser can keep it.

export type OpenRole = { title: string; team: string; /** The line of the careers page that lists the role, copied by code. */ quote: string };

/** The careers page as it was read, kept so that every role's quote can be found in it again. */
export type CareersPage = { url: string; capturedAt: string; text: string };

export type SellingOutcome = {
  competitor: string;
  domain: string;
  /** Null when no careers page was found or it could not be read: the notes say why. */
  page: CareersPage | null;
  roles: OpenRole[];
  dropped: { title: string; reason: string }[];
  counts: { aiRoles: number; refusedByCode: number; kept: number };
  notes: string[];
  /** The hiring service whose public job board the roles were read from (RR-14, part E2). Left out: from the careers page itself. */
  board?: string;
};

export type TeamCount = { team: string; count: number };
