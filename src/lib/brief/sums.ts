import type { Report, Sum } from "../report/types";
import { profilesOf } from "./profile";

/** The companies no price at all was matched for, whose page showed sums that name no plan, with those sums, in the report's order (RR-77). */
export function unmatchedSums(report: Report): { name: string; sums: Sum[] }[] {
  if (!report.sums?.length) return [];
  return profilesOf(report).flatMap((r) => {
    const sums = r.entry && r.entry.value > 0 ? [] : report.sums!.filter((s) => s.competitor === r.name);
    return sums.length > 0 ? [{ name: r.name, sums }] : [];
  });
}
