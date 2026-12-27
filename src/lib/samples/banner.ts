import { SAMPLES_VIEW } from "../../app/wording";
import { pagesSpan } from "../brief/unknowns";
import { dateInWords } from "../facts/words";
import type { Report } from "../report/types";

/** A second sentence when the pages were not all read on the day the report was made (RR-71). */
function readOnOtherDays(report: Report): string {
  const read = pagesSpan(report);
  if (!read) return "";
  const [from, to, made] = [read.from, read.to, report.createdAt].map(dateInWords);
  if (from === made && to === made) return "";
  return ` ${Date.parse(read.to) > Date.parse(report.createdAt) && to !== made ? SAMPLES_VIEW.readLater(to) : SAMPLES_VIEW.readBetween(from, to)}`;
}

/** What a sample says of itself: when it was made, and when its pages were read. */
export const sampleBanner = (report: Report) => `${SAMPLES_VIEW.banner(dateInWords(report.createdAt))}${readOnOtherDays(report)}`;
