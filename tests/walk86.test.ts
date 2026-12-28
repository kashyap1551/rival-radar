import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Before } from "@/app/run/[id]/Before";
import { Matters } from "@/app/run/[id]/Matters";
import { BEFORE_VIEW, BRIEF_VIEW, UNKNOWN_VIEW } from "@/app/wording";
import { buildBrief } from "@/lib/brief/brief";
import { nextSteps } from "@/lib/brief/next";
import { unknownsOf } from "@/lib/brief/unknowns";
import { parseReportFile } from "@/lib/report/file";
import type { Report } from "@/lib/report/types";
import { sampleFile } from "@/lib/samples/list";

// RR-86: what three invented founders found when they walked through a sample each. The list is in docs/rounds/RR-86.md. The data is the saved samples.

const sample = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};
const US = sample("us-meeting-notes");
const IN = sample("in-gst-billing");
const UK = sample("uk-mtd-bookkeeping");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
const matters = (report: Report, id: string) => text(renderToStaticMarkup(createElement(Matters, { report, brief: buildBrief(report), id })));
const unknown = (report: Report, id: string) => unknownsOf(report).filter((u) => u.id === id).map((u) => u.text).join(" ");

describe("what the walk found", () => {
  it("does not say that pounds on a British page may be another country's prices", () => {
    expect(unknown(UK, "country")).not.toContain("FreeAgent");
  });

  it("does not name a company among those with no entry price and then give what was found for it", () => {
    const step = nextSteps(US).find((s) => s.id === "price")!.text;
    expect(step.split(". No entry price")[0]).toBe("Look up what Gong.io and Chorus charge before you set a price");
    expect(step).toContain(BRIEF_VIEW.enterpriseOnly("Avoma"));
  });

  it("says on the price card how many companies the two ends come from, and where the top one is an Enterprise plan", () => {
    const card = (report: Report) => buildBrief(report).cards.find((c) => c.id === "price")!.caption;
    expect(card(US)).toBe("cheapest price found at each of 3 companies, lowest to highest, a year; the highest is an Enterprise plan");
    expect(card(IN)).toBe("cheapest price found at each of 2 companies, lowest to highest, a year");
  });

  it("counts the tallies a lesson cites among what it rests on, and says where the large price is an offer", () => {
    expect(matters(US, "screen")).toContain("Rests on 2 quoted App Store reviews and 2 counts of this report.");
    const card = buildBrief(UK).cards.find((c) => c.id === "price")!;
    expect(card.caption).toBe("a year, at the one company whose price is tied to a plan; £97 is a price on offer, not the usual one");
  });

  it("says where a company with no fact is spoken of after all", () => {
    expect(unknown(US, "nothing")).toContain(UNKNOWN_VIEW.butSaid);
    expect(unknown(UK, "nothing")).not.toContain(UNKNOWN_VIEW.butSaid);
  });

  it("says on the screen how far the list of companies goes and what a lesson rests on, and leaves the paper as it was", () => {
    expect(matters(IN, "screen")).toContain(UNKNOWN_VIEW.onlyThese(5));
    expect(matters(IN, "screen")).toContain("Rests on 1 quoted App Store review and 1 quote from company pages or comments.");
    for (const words of [UNKNOWN_VIEW.onlyThese(5), "Rests on"]) expect(matters(IN, "paper")).not.toContain(words);
  });

  it("heads the searched words as what they are where nothing is missing", () => {
    const shown = text(renderToStaticMarkup(createElement(Before, { report: IN })));
    expect(shown).toContain(BEFORE_VIEW.unseenNoneTitle);
    expect(shown).not.toContain(BEFORE_VIEW.unseenTitle);
  });
});
