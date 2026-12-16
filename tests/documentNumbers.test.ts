import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PLANS } from "@/app/wording";
import { MAX_PAGE_CHARS } from "@/lib/facts/types";
import { MAX_PAIRS_ASKED } from "@/lib/history/find";
import { DEFAULT_BRIEFS_DAILY_CAP, DEFAULT_RECHECKS_DAILY_CAP, DEFAULT_REPORTS_DAILY_CAP } from "@/lib/intake/dailyCap";
import { IDEA_MAX, IDEA_MIN, PROPOSE_COUNT, TOKEN_CAP } from "@/lib/intake/types";
import { MAX_FEATURES } from "@/lib/offer/prompts";
import { LESSONS_STEP } from "@/lib/report/lessons";
import { STEPS, USUAL_COMPETITORS } from "@/lib/run/steps";
import { WRONG_CODES_BEFORE_LOCK } from "@/lib/access/lockout";
import { MAX_COMMENTS, MAX_REVIEWS } from "@/lib/voice/read";
import { TAGGING } from "@/lib/day0/prompts";
import { SAMPLES, sampleFile } from "@/lib/samples/list";
import { positioningOf } from "@/lib/map/map";
import { parseReportFile } from "@/lib/report/file";

// RR-57: the numbers that the README and the PRD give, and that the code decides, are read from the code. A number in a document that no longer matches fails here, with the sentence to change.

const PRD = readFileSync("docs/PRD.md", "utf8");
const README = readFileSync("README.md", "utf8");
const comma = (n: number) => n.toLocaleString("en-US");

describe("the PRD's numbers that the code decides", () => {
  it("the length of an idea", () => expect(PRD).toContain(`${IDEA_MIN} to ${IDEA_MAX} characters`));
  it("the daily caps of full reports, free briefs and re-checks", () => {
    expect(PRD).toContain(`\`REPORTS_DAILY_CAP\`, default ${DEFAULT_REPORTS_DAILY_CAP}`);
    expect(PRD).toContain(`\`BRIEFS_DAILY_CAP\`, default ${DEFAULT_BRIEFS_DAILY_CAP}`);
    expect(PRD).toContain(`\`RECHECKS_DAILY_CAP\`, default ${DEFAULT_RECHECKS_DAILY_CAP}`);
    expect(PRD).toContain(`about 4 full reports a day`);
    expect(DEFAULT_REPORTS_DAILY_CAP).toBe(4);
    expect(README).toContain(`about ${DEFAULT_REPORTS_DAILY_CAP} full reports and ${DEFAULT_BRIEFS_DAILY_CAP} free briefs a day`);
  });
  it("the token caps", () => {
    expect(PRD).toContain(`at most ${comma(TOKEN_CAP.full)} tokens in total`);
    expect(PRD).toContain(`at most ${comma(TOKEN_CAP.brief)} tokens`);
  });
  it("the competitors asked for", () => {
    expect(PROPOSE_COUNT.full).toBe(8);
    expect(PRD).toContain("AI proposes up to 8");
  });
  it("the reviews, comments and page text read", () => {
    expect(PRD).toContain(`Version 1 reads up to ${MAX_REVIEWS} per competitor in total`);
    expect(PRD).toContain(`up to ${MAX_COMMENTS} comments from the last 2 years`);
    expect(PRD).toContain(`at most ${comma(MAX_PAGE_CHARS)} characters of each kept`);
  });
  it("the tagging batch sizes", () => expect(PRD).toContain(`groups of ${TAGGING.batchSize.appstore} reviews or ${TAGGING.batchSize.hn} comments`));
  it("the features and price-change pairs asked about", () => {
    expect(PRD).toContain(`up to ${MAX_FEATURES} features`);
    expect(PRD).toContain(`at most ${MAX_PAIRS_ASKED} pairs for a competitor`);
  });
  it("the lessons: 5 to 10", () => {
    expect(PRD).toContain(`${LESSONS_STEP.minimum} to ${LESSONS_STEP.count} lessons`);
  });
  it("the wrong codes before the lock", () => {
    expect(PRD).toContain("a lock after ten wrong codes");
    expect(WRONG_CODES_BEFORE_LOCK).toBe(10);
  });
  it("the planned prices", () => {
    const price = (id: string) => PLANS.plans.find((p) => p.id === id)!.price;
    expect(PRD).toContain(`Full report ${price("full")}`);
    expect(PRD).toContain(`Radar ${price("radar")}`);
  });
  it("the time estimates of a full report and a free brief", () => {
    const total = (mode: "full" | "brief") => STEPS.filter((s) => !(mode === "brief" && s.skippedInBrief)).reduce((a, s) => a + s.seconds[mode] + (s.each ? s.each.seconds[mode] * USUAL_COMPETITORS[mode] : 0), 0);
    expect(PRD).toContain(`${comma(total("full"))} seconds for a full report of ${USUAL_COMPETITORS.full} competitors and ${total("brief")} for a free brief of ${USUAL_COMPETITORS.brief}`);
  });
});

describe("the README's price-map numbers", () => {
  it("how many of 5 competitors have a price that can stand on the scale, in each sample", () => {
    const placed = SAMPLES.map((sample) => {
      const opened = parseReportFile(readFileSync(`public${sampleFile(sample.id)}`, "utf8"));
      if (!opened.ok) throw new Error(opened.message);
      const all = positioningOf(opened.report).groups.flatMap((g) => g.points);
      return { of: all.length, placed: all.filter((p) => p.price.kind === "placed").length };
    });
    expect(placed.map((p) => p.of)).toEqual([5, 5, 5]);
    // The order of the samples is the US, India and the UK.
    expect(SAMPLES.map((s) => s.id)).toEqual(["us-meeting-notes", "in-gst-billing", "uk-mtd-bookkeeping"]);
    expect(README).toContain(`of 5 competitors, only ${placed[0].placed} (US), ${placed[1].placed} (India) and ${placed[2].placed} (UK) have one`);
  });
});
