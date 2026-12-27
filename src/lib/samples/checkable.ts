import { countsOf } from "../run/executors";
import type { CustomerVoice, Report, TopicCount } from "../report/types";
import type { RunRecord } from "../run/types";
import { otherNameComments, type SavedVoice } from "./commentFit";

// RR-77: which texts each published count of a sample counts, from the sample's saved run. Only the address, stars and day are taken. Pure.

export const LOW_STAR = 2;

/** `left`: the counts that did not come out as published; they get no list. */
export function countedInSample(report: Report, run: RunRecord): { voice: CustomerVoice[]; listed: number; left: string[] } {
  const reads = Object.values(run.evidence?.reviews ?? {});
  const tagged = Object.values(run.evidence?.voice ?? {});
  const left: string[] = [];
  let listed = 0;
  const voice = report.voice.map((row) => {
    const read = reads.find((r) => r.competitor === row.competitor);
    const saved = tagged.find((r) => r.competitor === row.competitor);
    const confirmed = (run.confirmed ?? []).find((c) => c.product === row.competitor);
    if (!read || !saved || !confirmed) return row;
    const again = countsOf(row.competitor, read, saved, report.createdAt);
    // A comment about another product of the same name was taken out of the published counts after the run (src/lib/samples/commentFit.ts).
    const audience = report.positioning.find((p) => p.competitor === row.competitor)?.audience?.text ?? "";
    const own: SavedVoice = { company: confirmed.company, domain: confirmed.domain, audience, texts: read.texts, tags: saved.tags };
    const other = new Set(otherNameComments(row.competitor, own, report.idea).map((textId) => read.texts.find((t) => t.id === textId)!.url));
    return {
      ...row,
      counts: row.counts.map((counts) => ({
        ...counts,
        topics: counts.topics.map((topic): TopicCount => {
          const all = again.find((c) => c.source === counts.source)?.topics.find((t) => t.topic === topic.topic)?.each ?? [];
          let each = all.map(({ url, rating, date }) => ({ url, rating, date }));
          if (each.length !== topic.count && counts.source === "hn") each = each.filter((one) => !other.has(one.url));
          const urls = new Set(each.map((one) => one.url));
          const poor = each.filter((one) => one.rating !== null && one.rating <= LOW_STAR).length;
          if (each.length !== topic.count || (topic.lowStar !== null && poor !== topic.lowStar) || !topic.examples.every((e) => urls.has(e.sourceUrl))) {
            left.push(`${row.competitor} | ${counts.source} | ${topic.topic}: published ${topic.count}, the saved run gives ${each.length}`);
            return topic;
          }
          listed += 1;
          return { ...topic, each };
        }),
      })),
    };
  });
  return { voice, listed, left };
}
