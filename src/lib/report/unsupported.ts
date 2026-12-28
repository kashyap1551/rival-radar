import { CARE_VIEW, SET_ASIDE } from "../../app/wording";
import { lackUnproven, listsTheGap, priceUnproven, reviewedBy } from "../brief/care";
import { printedPrices } from "../brief/printed";
import { profilesOf } from "../brief/profile";
import { featureLabel } from "../brief/featureLabel";
import type { Lesson, Report } from "./types";

// Two kinds of lesson that the evidence a report holds cannot carry, seen in the saved samples (RR-75). Code sets them aside where lessons are shown and lists each among the
// lessons that were dropped, with why. The saved report, its quotes and its counts are not changed. Pure.

const GOOD_REVIEW = /\b[45]-star App Store review\b/;
const FREE_WAY = /\bfree (?:plan|tier|version)\b/i;
/** A free offer that only some people can have: "If you have a business account with …", "for as long as you retain the account". */
export const ONLY_SOME = /\bif you (?:have|hold|are)\b|\bfor as long as you\b/i;

/** Why this lesson may not be shown, or null. */
export function whySetAside(report: Report, lesson: Lesson): string | null {
  // A gap is something nobody does well. A review of four or five stars among what it rests on praises the thing instead.
  if (lesson.kind === "gap" && report.counted.some((n) => lesson.claimIds.includes(n.id) && GOOD_REVIEW.test(n.text))) return SET_ASIDE.praise;
  const unpriced = lesson.kind === "gap" ? priceUnproven(profilesOf(report), lesson.text, new Set(printedPrices(report).map((p) => p.name))) : null;
  if (unpriced) return SET_ASIDE.noPrice(unpriced);
  // RR-76: a gap resting on something only not found is no gap that the evidence shows.
  const lacking = lesson.kind === "gap" ? lackUnproven(profilesOf(report), lesson.text, reviewedBy(report, lesson.claimIds)) : null;
  if (lacking) return SET_ASIDE.notShown(lacking);
  const has = lesson.kind === "gap" ? listsTheGap(report, lesson.text) : null;
  if (has) return CARE_VIEW.listsIt(has.name, has.features.map(featureLabel).join(", "));
  if (lesson.kind !== "price" && FREE_WAY.test(lesson.text) && report.claims.some((c) => lesson.claimIds.includes(c.id) && ONLY_SOME.test(c.quote))) return SET_ASIDE.onlySome;
  return null;
}

/** The report as it is shown: the same, without those lessons, which stand among the dropped ones. Doing it twice changes nothing more. */
export function checkedReport(report: Report): Report {
  const aside = report.lessons.flatMap((lesson) => {
    const why = whySetAside(report, lesson);
    return why ? [{ lesson, why }] : [];
  });
  if (aside.length === 0) return report;
  const out = new Set(aside.map((a) => a.lesson));
  return {
    ...report,
    lessons: report.lessons.filter((lesson) => !out.has(lesson)),
    sources: { ...report.sources, lessonsDropped: [...report.sources.lessonsDropped, ...aside.map(({ lesson, why }) => ({ text: lesson.text, reasons: [why] }))] },
  };
}
