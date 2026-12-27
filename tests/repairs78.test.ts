import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CARE_VIEW, REPORT_VIEW } from "@/app/wording";
import { printPageCss } from "@/lib/brief/print";
import { reportToMarkdown } from "@/lib/report/markdown";
import { exampleText, lessonLabel } from "@/lib/report/shownWords";
import type { Report } from "@/lib/report/types";

const sample = (id: string) => (JSON.parse(readFileSync(`public/samples/${id}.json`, "utf8")) as { report: Report }).report;

describe("small faults left after the night's walks", () => {
  it("does not put a lesson's label before a sentence that begins with the same word", () => {
    expect(lessonLabel("avoid", "Avoid shipping a buggy app.")).toBeNull();
    expect(lessonLabel("copy", "Copy their free trial.")).toBeNull();
    expect(lessonLabel("copy", "Include a free trial.")).toBe(REPORT_VIEW.lessonKind.copy);
    expect(lessonLabel("gap", "Avoid nothing.")).toBe(REPORT_VIEW.lessonKind.gap);
  });

  it("says a review is about something else instead of mentioning 'other'", () => {
    expect(exampleText("A 1-star App Store review that mentions other.")).toBe(`A 1-star App Store review ${CARE_VIEW.aboutElse}`);
    expect(exampleText("A 1-star App Store review that mentions bugs.")).toBe("A 1-star App Store review that mentions bugs.");
  });

  it("gives the download a page's sums, and no line saying no plan price was published beside them", () => {
    const text = reportToMarkdown(sample("uk-mtd-bookkeeping"));
    const xero = text.slice(text.indexOf("## 3. "), text.indexOf("## 4. ")).split("### ").find((part) => part.startsWith("Xero"))!;
    expect(xero).toContain("£7 per month excl. VAT for the first 6 months Then £70 per month");
    expect(xero).toContain(CARE_VIEW.sumsTitle);
    expect(xero).not.toMatch(/published plan prices/i);
  });

  it("numbers a printed evidence page out of all of them", () => {
    expect(printPageCss("An idea.")).toContain('counter(page) " of " counter(pages)');
  });
});
