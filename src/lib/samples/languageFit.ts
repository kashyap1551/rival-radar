import type { PageRecord } from "../facts/types";
import type { Claim, Report } from "../report/types";
import { languageName, languageOf } from "../sources/language";
import type { SavedCompetitor } from "./priceFit";

// A saved report whose quotes from a page in another language say so (RR-49): the language of each page was saved with it, and a claim holds its page's address. Nothing is read or asked again.
// A claim is shown in more than one place (the list of claims, a row of positioning), so every copy of it is given the same note. Pure.

export type LanguageNoted = { report: Report; noted: { id: string; competitor: string; language: string }[] };

const isClaim = (value: unknown): value is Claim => typeof value === "object" && value !== null && "id" in value && "quote" in value && "sourceUrl" in value && "competitor" in value;

export function withQuoteLanguages(report: Report, saved: Readonly<Record<string, SavedCompetitor>>): LanguageNoted {
  const found = new Map<string, { competitor: string; language: string }>();
  for (const claim of report.claims) {
    const pages: readonly PageRecord[] = saved[claim.competitor]?.pages ?? [];
    const code = languageOf(pages.find((p) => p.url === claim.sourceUrl)?.lang);
    if (code && code !== "en" && !claim.quoteLanguage) found.set(claim.id, { competitor: claim.competitor, language: languageName(code) });
  }
  if (found.size === 0) return { report, noted: [] };
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (typeof value !== "object" || value === null) return value;
    const entries = Object.entries(value).map(([key, inner]) => [key, walk(inner)] as const);
    const out = Object.fromEntries(entries);
    return isClaim(value) && found.has(value.id) ? { ...out, quoteLanguage: found.get(value.id)!.language } : out;
  };
  return { report: walk(report) as Report, noted: [...found].map(([id, v]) => ({ id, ...v })) };
}
