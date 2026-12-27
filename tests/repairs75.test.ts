import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildBrief, lackUnproven, reviewedBy } from "@/lib/brief/brief";
import { profilesOf } from "@/lib/brief/profile";
import { namesIt } from "@/lib/brief/featureLabel";
import { nextSteps } from "@/lib/brief/next";
import { whyNothing } from "@/lib/brief/unknowns";
import { reportToMarkdown } from "@/lib/report/markdown";
import type { Report } from "@/lib/report/types";
import { checkedReport } from "@/lib/report/unsupported";
import { nearEntry } from "@/lib/brief/care";
import { CARE_VIEW, NEXT_VIEW, SET_ASIDE } from "@/app/wording";

// RR-75: the problems the second walk left open, repaired in code. The three samples are read as they are saved; nothing in them is changed.

const sample = (name: string): Report => {
  const file = JSON.parse(readFileSync(`public/samples/${name}.json`, "utf8")) as { report?: Report };
  return file.report ?? (file as unknown as Report);
};
const uk = sample("uk-mtd-bookkeeping");
const india = sample("in-gst-billing");
const us = sample("us-meeting-notes");

describe("lessons the evidence cannot carry", () => {
  it("sets aside a gap that rests on praise and a free plan only some can have, and says why", () => {
    const shown = checkedReport(uk);
    expect(shown.lessons).toHaveLength(uk.lessons.length - 3);
    expect(shown.lessons.some((l) => l.text.startsWith("Position the product explicitly"))).toBe(false);
    expect(shown.lessons.some((l) => l.text.startsWith("Offer a free plan"))).toBe(false);
    // RR-76: the gap that rests on a thing only not found goes too.
    expect(shown.sources.lessonsDropped.slice(-3).map((d) => d.reasons)).toEqual([[SET_ASIDE.praise], [SET_ASIDE.notShown("QuickBooks Self-Employed")], [SET_ASIDE.onlySome]]);
    expect(checkedReport(india).lessons.some((l) => l.text.startsWith("Focus on ease of use"))).toBe(false);
  });

  it("sets aside a gap that a company's own feature list fills", () => {
    const shown = checkedReport(us);
    expect(shown.lessons).toHaveLength(us.lessons.length - 2);
    expect(shown.sources.lessonsDropped.slice(-2).map((d) => d.reasons[0])).toEqual([SET_ASIDE.noPrice("Gong.io"), expect.stringContaining("Fireflies AI’s pages list what it calls a gap")]);
  });

  it("changes nothing saved, and doing it again changes nothing more", () => {
    const once = checkedReport(uk);
    expect(checkedReport(once)).toBe(once);
    expect(uk.lessons).toHaveLength(8);
  });

  it("holds on the first screen and in the download", () => {
    expect(buildBrief(uk).lessons.some((l) => l.text.startsWith("Position the product"))).toBe(false);
    expect(reportToMarkdown(uk)).toContain(SET_ASIDE.praise);
    expect(reportToMarkdown(uk).split("## 7.")[1].split("## 8.")[0]).not.toContain("Position the product explicitly");
  });
});

describe("what to do next", () => {
  it("starts with the prices that were not found, with the one that was, then the complaint, then what no report can answer", () => {
    const steps = nextSteps(uk);
    expect(steps.map((s) => s.id)).toEqual(["price", "complaint", "people"]);
    expect(steps[0].text).toContain("KashFlow Accounting from £97 a year plus VAT");
    expect(steps[0].sites.map((s) => s.name)).toEqual(uk.competitors.map((c) => c.name).filter((n) => n !== "KashFlow Accounting"));
    expect(steps[1].text).toContain("Xero Accounting");
    expect(steps[2].text).toBe(NEXT_VIEW.people);
  });
});

describe("a company with nothing, and a feature named elsewhere", () => {
  it("says why nothing is known of a company, and nothing for a company that is known", () => {
    expect(whyNothing(india, "ClearTax GST").join(" ")).toContain("robots.txt");
    expect(whyNothing(india, "Busy GST")).toEqual([]);
  });

  it("knows when a line names what a feature is about", () => {
    expect(namesIt("automatic CRM updates", "CRM integration")).toBe(true);
    expect(namesIt("automatic notes", "CRM integration")).toBe(false);
    expect(namesIt("AI notes", "AI summaries")).toBe(false);
  });
});

describe("what a figure alone leaves out (third walk)", () => {
  it("says a price is an offer, and leaves an Enterprise price and a price with no period out of what was found", () => {
    const price = buildBrief(uk).cards.find((c) => c.id === "price")!;
    expect(price.links[0].detail).toContain("the page gives £162 as the usual price");
    expect(nextSteps(uk)[0].text).toContain("as the usual price");
    expect(nextSteps(us)[0]?.text ?? "").not.toContain("Avoma from");
    expect(nextSteps(india)[0].text).not.toContain("Busy GST from");
  });

  it("says when a free plan is only for viewing, and when monthly prices are billed in different ways", () => {
    const cards = buildBrief(us).cards;
    expect(cards.find((c) => c.id === "free")!.note).toBe(CARE_VIEW.viewersNote("Avoma"));
    expect(buildBrief(us).viewers).toEqual(["Avoma"]);
    expect(cards.find((c) => c.id === "price")!.note).toContain("Billed by the year: Fireflies AI");
    expect(buildBrief(us).ladder.enterprise).toEqual(["Avoma"]);
  });

  it("says in the headline that some of those who sell by a call also let you sign up", () => {
    expect(buildBrief(us).headline).toContain("of them also");
  });

  it("points to a company's entry under a nearby name, and to nothing where there is none", () => {
    const row = (name: string) => us.offer.find((f) => f.name.toLowerCase() === name)!;
    expect(nearEntry(us.offer, "Avoma", row("call recording"))?.name.toLowerCase()).toBe("meeting recording");
    expect(nearEntry(us.offer, "Avoma", row("meeting recording"))).toBeNull();
    expect(nearEntry(us.offer, "Chorus", row("call recording"))).toBeNull();
  });
});

describe("a thing not found is not a thing missing", () => {
  it("writes the doubt under a lesson that says a company lacks something, unless its users said so", () => {
    // RR-76: such a gap is set aside (above); a lesson of another kind that says so carries the doubt.
    const gap = uk.lessons.find((l) => l.text.startsWith("Target sole traders"))!;
    const kept = buildBrief({ ...uk, lessons: [{ ...gap, kind: "copy" }] }).lessons[0]!;
    expect(kept.unproven).toContain("That QuickBooks Self-Employed lacks this is not shown");
    const gong = us.lessons.find((l) => l.text.startsWith("Avoid a poor mobile experience"))!;
    expect(lackUnproven(profilesOf(us), gong.text, reviewedBy(us, gong.claimIds))).toBeNull();
    expect(buildBrief(uk).offers).toEqual(["KashFlow Accounting"]);
  });
});

describe("a free brief with nothing missing", () => {
  it("still says what no report can answer", () => {
    const priced = us.competitors.filter((c) => ["Fireflies AI", "Otter Business"].includes(c.name));
    const steps = nextSteps({ ...us, mode: "brief", competitors: priced, voice: [], lessons: [] });
    expect(steps.map((s) => s.text)).toEqual([NEXT_VIEW.peopleAlone]);
  });
});

describe("what a reviewer says they pay (RR-76)", () => {
  it("is quoted for a company with no price found, with the review to read", () => {
    const step = nextSteps(uk).find((s) => s.id === "price")!;
    expect(step.text).toContain("writes that it “costs me £50 a month”");
    expect(step.text).toContain("not a list price");
    expect(step.review).toMatch(/^https:\/\/apps\.apple\.com\//);
    expect(nextSteps(us).find((s) => s.id === "price")!.review).toBeUndefined();
  });
});
