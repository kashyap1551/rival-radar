import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseReportFile } from "@/lib/report/file";
import { proofsOf, sectionListOf } from "@/lib/report/proof";
import type { Report } from "@/lib/report/types";
import { placeOf, SECTION_VIEWS, viewHref, VIEWS } from "@/lib/report/views";
import { SAMPLES, sampleFile } from "@/lib/samples/list";

// The views of a report and the proof beside a claim (RR-24): what an address means, and that every claim of every sample has a proof to open.

describe("what an address of a report shows", () => {
  it("opens on the brief, and follows ?view=", () => {
    expect(placeOf("", true)).toEqual({ view: "brief", claim: null, target: null });
    for (const view of VIEWS) expect(placeOf(viewHref(view), true).view, view).toBe(view);
    expect(placeOf("?view=nonsense", true).view).toBe("brief");
  });

  it("opens a claim's proof over the view it was opened on", () => {
    expect(placeOf("#claim-c004", true)).toEqual({ view: "brief", claim: "c004", target: null });
    expect(placeOf("?view=pricing#claim-c004", true)).toEqual({ view: "pricing", claim: "c004", target: null });
  });

  it("still follows the addresses of the one long page", () => {
    for (const view of SECTION_VIEWS) expect(placeOf(`#section-${view}`, true).view, view).toBe(view);
    expect(placeOf("#battlecards", true).view).toBe("battlecards");
    expect(placeOf("#prices", true).view).toBe("changes");
    expect(placeOf("#lesson-l1", true)).toEqual({ view: "lessons", claim: null, target: "lesson-l1" });
    expect(placeOf("#recheck", true)).toEqual({ view: "brief", claim: null, target: "recheck" });
    // An old anchor says more than a view left in the address before it.
    expect(placeOf("?view=voice#section-pricing", true).view).toBe("pricing");
    expect(placeOf("#section-nothing", true).view).toBe("brief");
  });

  it("has no view of the changes where there are none", () => {
    expect(placeOf("?view=changes", false).view).toBe("brief");
  });
});

const reports: [string, Report][] = SAMPLES.map((sample) => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(sample.id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return [sample.id, opened.report];
});

describe("the proof of a claim", () => {
  it.each(reports)("every claim of %s has its words, its source, its competitor and its field", (_, report) => {
    const proofs = proofsOf(report);
    expect(proofs.size).toBe(report.claims.length);
    for (const { claim, change, field } of proofs.values()) {
      expect(claim.quote.trim(), claim.id).not.toBe("");
      expect(claim.sourceUrl, claim.id).toMatch(/^https?:\/\//);
      expect(claim.competitor, claim.id).not.toBe("");
      expect(field, claim.id).not.toBeNull();
      if (change) {
        expect(change.before.quote.trim(), claim.id).not.toBe("");
        expect(change.before.sourceUrl, claim.id).toMatch(/^https?:\/\//);
      }
    }
  });

  it.each(reports)("every claim of %s stands in a list that Up and Down can move along", (_, report) => {
    for (const claim of report.claims) expect(sectionListOf(report, claim.id), claim.id).toContain(claim.id);
  });
});
