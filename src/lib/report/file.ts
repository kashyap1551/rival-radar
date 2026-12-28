import { z } from "zod";
import { battlecardsSchema } from "../battlecards/types";
import { PAGE_KINDS } from "../facts/types";
import { emptySteps } from "../run/steps";
import type { RunRecord } from "../run/types";
import { STEP_IDS } from "../run/types";
import { CHANGE_FIELDS, claimSchema, COUNTRIES, LESSON_KINDS, PLAYER_ROLES, REPORT_VERSION, SALES_MOTIONS, SENTIMENTS, TOPICS, type Report } from "./types";

// The saved report (RR-05, part E1): the whole report as one JSON file with a version number. "Open a saved report" reads it back and checks it with this schema, so that a file
// that is not a report, is from another version, or has been broken by hand is refused with a sentence, and nothing half-read is shown.

export const REPORT_FILE_APP = "rival-radar";

/** The biggest file that is read, so that opening a wrong file cannot hang the page. */
export const MAX_REPORT_FILE_BYTES = 20 * 1024 * 1024;

export const FILE_PROBLEM = {
  tooBig: "This file is too big to be a saved report.",
  notJson: "This file is not a saved report. Choose a file you saved with \"Download as JSON\".",
  notOurs: "This file is not a saved report from Rival Radar.",
  version: (found: unknown) => `This saved report is from another version (${typeof found === "number" ? found : "unknown"}). This page opens versions 1 to ${REPORT_VERSION}.`,
  damaged: (where: string, why: string) => `This saved report is damaged or has been changed by hand, so it was not opened. First problem: ${where || "the file"}: ${why}.`,
} as const;

const text = z.string();
/** A saved file is opened from anywhere: only web addresses are taken from it (RR-71). */
const url = z.url({ protocol: /^https?$/ });
const yesNoUnknown = z.enum(["yes", "no", "unknown"]);
const evidence = z.object({ sourceUrl: url, quote: text.min(1), capturedAt: text.min(1) });
const change = claimSchema.extend({ field: z.enum(CHANGE_FIELDS), before: evidence });
const count = z.number().int().min(0);

const topicCount = z.object({ topic: z.enum(TOPICS), count, lowStar: count.nullable(), examples: z.array(claimSchema), each: z.array(z.object({ url, rating: z.number().nullable(), date: text.optional(), quote: text.optional() })).optional() });
const voiceCounts = z.object({
  source: z.enum(["appstore", "hn"]),
  read: count,
  tagged: count,
  notAbout: count,
  untagged: count,
  notTagged: count.optional(),
  byCode: count.optional(),
  sentiments: z.object(Object.fromEntries(SENTIMENTS.map((s) => [s, count])) as Record<(typeof SENTIMENTS)[number], typeof count>),
  topics: z.array(topicCount),
});
const usage = z.object({ calls: count, promptTokens: count, completionTokens: count, guessed: count.optional() });

const recheckPage = z.object({
  page: z.enum(PAGE_KINDS),
  url,
  savedUrl: url.nullable(),
  savedAt: text.nullable(),
  readAt: text.nullable(),
  lines: z.array(z.object({ before: text.nullable(), after: text.nullable() })),
  otherLines: count,
  problem: text.nullable(),
  cut: z.literal(true).optional(),
});
const recheck = z.object({ checkedAt: text.min(1), competitors: z.array(z.object({ competitor: text.min(1), pages: z.array(recheckPage) })) });

export const reportSchema = z.object({
  mode: z.enum(["full", "brief"]),
  idea: text.min(1),
  countries: z.array(z.enum(COUNTRIES)).min(1).max(3),
  createdAt: text.min(1),
  competitors: z.array(z.object({ name: text.min(1), domain: text.min(1), reason: text })),
  claims: z.array(claimSchema),
  sums: z.array(evidence.extend({ competitor: text.min(1) })).optional(),
  searched: z.object({ parts: z.array(text), missing: z.array(text), pages: count, companies: count }).optional(),
  counted: z.array(z.object({ id: z.string().regex(/^n\d{3}$/), competitor: text.nullable(), text: text.min(1), example: z.literal(true).optional() })),
  market: z.object({
    players: z.array(z.object({ competitor: text, role: z.enum(PLAYER_ROLES).nullable(), claimIds: z.array(text) })),
    summary: z.array(z.object({ text: text.min(1), claimIds: z.array(text) })),
  }),
  positioning: z.array(z.object({ competitor: text, audience: claimSchema.nullable(), promise: claimSchema.nullable(), changes: z.array(change), notFound: z.array(text) })),
  pricing: z.array(
    z.object({
      competitor: text,
      plans: z.array(z.object({ name: text, claimId: text })),
      freeTier: yesNoUnknown,
      freeTierClaimId: text.nullable(),
      trial: yesNoUnknown,
      trialClaimId: text.nullable(),
      priceMoves: z.array(change),
      notFound: z.array(text),
      olderFreeTier: text.nullable().optional(),
      olderTrial: text.nullable().optional(),
      severalProducts: z.literal(true).optional(),
    }),
  ),
  offer: z.array(z.object({ name: text, claimIdByCompetitor: z.record(text, text), onlyOne: text.nullable() })),
  offerRead: z.boolean().optional(),
  verdict: text.nullable().optional(),
  recheck: recheck.optional(),
  battlecards: battlecardsSchema.optional(),
  selling: z.array(
    z.object({
      competitor: text,
      motion: z.enum(SALES_MOTIONS),
      freeTrial: yesNoUnknown,
      demoCall: yesNoUnknown,
      openRoles: z.array(z.object({ team: text, count, claimIds: z.array(text) })),
      motionClaimId: text.nullable().optional(),
      trialClaimId: text.nullable().optional(),
      demoClaimId: text.nullable().optional(),
      rolesCountId: text.nullable().optional(),
      careers: z.object({ url, capturedAt: text }).nullable().optional(),
      roles: z.array(z.object({ title: text, team: text, quote: text })).optional(),
      notes: z.array(text).optional(),
    }),
  ),
  voice: z.array(
    z.object({
      competitor: text,
      counts: z.array(voiceCounts),
      whyPay: z.array(claimSchema),
      whyLeave: z.array(claimSchema),
      apps: z.array(z.object({ country: z.enum(COUNTRIES), id: z.number(), name: text, seller: text, matchedBy: z.enum(["domain", "name"]), reviewsUrl: url, read: count })),
      noApp: z.array(z.object({ country: z.enum(COUNTRIES), reason: text, considered: z.array(text).optional() })),
      notes: z.array(text),
    }),
  ),
  lessons: z.array(z.object({ id: text, kind: z.enum(LESSON_KINDS), text: text.min(1), claimIds: z.array(text), reading: z.boolean().optional(), ourSuggestion: z.boolean().optional() })),
  sources: z.object({
    used: z.array(z.object({ url, what: text, capturedAt: text, readFromArchive: z.boolean() })),
    couldNotRead: z.array(z.object({ what: text, reason: text })),
    claimsDropped: count,
    lessonsDropped: z.array(z.object({ text, reasons: z.array(text) })),
    tokens: z.record(text, usage),
  }),
});

// A compile-time check that what the schema accepts is a `Report`: a field added to the type and not to the schema fails the build here.
const _schemaIsAReport: z.infer<typeof reportSchema> extends Report ? true : never = true;
void _schemaIsAReport;

/** The file, as text. `exportedAt` is when it was saved. */
export function exportReportJson(report: Report, exportedAt: Date): string {
  return `${JSON.stringify({ app: REPORT_FILE_APP, version: REPORT_VERSION, exportedAt: exportedAt.toISOString(), report }, null, 2)}\n`;
}

/** Version 1 is version 2 without a re-check, which the schema leaves optional. */
const OPENS: readonly number[] = [1, REPORT_VERSION];

export type OpenedFile = { ok: true; report: Report } | { ok: false; message: string };

/** Reads a saved file. Anything that is not exactly a saved report of this version is refused with a sentence. */
export function parseReportFile(content: string): OpenedFile {
  if (content.length > MAX_REPORT_FILE_BYTES) return { ok: false, message: FILE_PROBLEM.tooBig };
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return { ok: false, message: FILE_PROBLEM.notJson };
  }
  if (typeof parsed !== "object" || parsed === null || (parsed as { app?: unknown }).app !== REPORT_FILE_APP) return { ok: false, message: FILE_PROBLEM.notOurs };
  const version = (parsed as { version?: unknown }).version;
  if (!OPENS.includes(version as number)) return { ok: false, message: FILE_PROBLEM.version(version) };
  const checked = reportSchema.safeParse((parsed as { report?: unknown }).report);
  if (!checked.success) {
    const issue = checked.error.issues[0];
    return { ok: false, message: FILE_PROBLEM.damaged(issue.path.join("."), issue.message) };
  }
  return { ok: true, report: checked.data };
}

export const OPENED_FROM_FILE = "Opened from a saved file.";

/** A report opened from a file, as a finished run that the page can show: every step done, nothing to resume. */
export function runFromReport(report: Report, id: string, now: number): RunRecord {
  const steps = emptySteps();
  for (const step of STEP_IDS) steps[step] = { ...steps[step], status: "done", startedAt: null, finishedAt: now, message: step === "assemble" ? OPENED_FROM_FILE : "" };
  const created = Date.parse(report.createdAt);
  return {
    version: 1,
    id,
    createdAt: Number.isNaN(created) ? now : created,
    idea: report.idea,
    countries: report.countries,
    mode: report.mode,
    steps,
    proposals: [],
    confirmed: report.competitors.map((c) => ({ company: c.name, product: c.name, domain: c.domain, productPage: `https://${c.domain}/`, reason: c.reason })),
    report,
    openedFromFile: true,
  };
}
