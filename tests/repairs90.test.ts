import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { beforeYouBuild } from "../src/lib/brief/before";
import { parseReportFile } from "../src/lib/report/file";
import type { Report } from "../src/lib/report/types";
import { checkedReport } from "../src/lib/report/unsupported";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";

// RR-90: "Before you build" said that the AI's ideas about gaps to take are on the brief, also for a sample whose gap ideas had all been set aside.

const load = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};

describe("Before you build points to the brief for gaps only where the brief shows one", () => {
  it("says so for no sample whose gap ideas are all set aside", () => {
    for (const sample of SAMPLES) {
      const report = load(sample.id);
      expect(beforeYouBuild(report).gapsOnBrief, sample.id).toBe(checkedReport(report).lessons.some((l) => l.kind === "gap"));
    }
    const us = load("us-meeting-notes");
    expect(us.lessons.some((l) => l.kind === "gap"), "the saved report holds gap ideas").toBe(true);
    expect(beforeYouBuild(us).gapsOnBrief).toBe(false);
  });

  it("says so where a gap idea is left", () => {
    const us = load("us-meeting-notes");
    const left = { ...us, lessons: [{ kind: "gap" as const, text: "Nobody here speaks to tutors.", claimIds: [], id: "l1" }] };
    expect(beforeYouBuild(left as unknown as Report).gapsOnBrief).toBe(true);
  });
});
