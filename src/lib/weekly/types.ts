import { z } from "zod";
import { PAGE_KINDS, type PageKind } from "../facts/types";
import { recheckPage } from "../report/file";
import type { RecheckPage } from "../report/types";

// RR-21: public/samples/changes.json, the file of the weekly check of the samples' pages. The script writes it, the sample pages read it. Both check it with this schema, so a file
// that is broken or of another version is said to be so, and nothing half-read is shown. No server code here: the page imports this.

export const CHANGES_FILE = "public/samples/changes.json";
/** Where the file is served from. */
export const CHANGES_URL = "/samples/changes.json";
export const CHANGES_VERSION = 1;

/** Why a page was not compared, beside the reasons of a re-check. DRAFT. */
export const WEEKLY_PROBLEM = { first: "This is its first reading. It is compared from the next run." } as const;

/** What is kept of a page for next week's comparison: its lines in order, most of them as fingerprints (src/lib/weekly/watch.ts). Never the page itself. */
export type Watched = { page: PageKind; url: string; readAt: string; lines: string[]; cut?: true };
/** One competitor: what this run found, and what the next run compares with. */
export type CompetitorChanges = { competitor: string; domain: string; pages: RecheckPage[]; watched: Watched[] };
export type SampleChanges = { id: string; competitors: CompetitorChanges[] };
/** `ranAt` is null until the first run. */
export type Changes = { version: typeof CHANGES_VERSION; ranAt: string | null; samples: SampleChanges[] };

const text = z.string().min(1);
// A page that was compared has both dates: the section writes them beside its lines.
const page = recheckPage.refine((p) => p.problem !== null || (p.savedAt !== null && p.readAt !== null), "a compared page without its two dates");
const watched = z.object({ page: z.enum(PAGE_KINDS), url: z.url(), readAt: text, lines: z.array(z.string()), cut: z.literal(true).optional() });

export const changesSchema = z.object({
  version: z.literal(CHANGES_VERSION),
  ranAt: text.nullable(),
  samples: z.array(z.object({ id: text, competitors: z.array(z.object({ competitor: text, domain: text, pages: z.array(page), watched: z.array(watched) })) })),
});

// A compile-time check that what the schema accepts is a `Changes`.
const _schemaIsChanges: z.infer<typeof changesSchema> extends Changes ? true : never = true;
void _schemaIsChanges;

export type ReadChanges = { ok: true; changes: Changes } | { ok: false };

export function parseChanges(source: string): ReadChanges {
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    return { ok: false };
  }
  const parsed = changesSchema.safeParse(value);
  return parsed.success ? { ok: true, changes: parsed.data } : { ok: false };
}
