import type { CustomerVoice, Report } from "./types";

/** The counts without the words of every text counted (RR-76): those stay in the reader's own report. The public repository holds no run data beyond the examples. */
export const voiceWithoutCountedTexts = <V extends Pick<CustomerVoice, "counts">>(voice: readonly V[]): V[] =>
  voice.map((row) => ({ ...row, counts: row.counts.map((c) => ({ ...c, topics: c.topics.map((topic) => ({ ...topic, each: undefined })) })) }));

export const withoutCountedTexts = (report: Report): Report => ({ ...report, voice: voiceWithoutCountedTexts(report.voice) });
