import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Matters } from "@/app/run/[id]/Matters";
import { CARE_VIEW, BRIEF_VIEW, REPORT_VIEW } from "@/app/wording";
import { buildBrief, lessonDoubt, priceUnproven } from "@/lib/brief/brief";
import { unknownsOf } from "@/lib/brief/unknowns";
import { heroPieceOf } from "@/lib/home/facts";
import { PROPOSE_LIMIT } from "@/lib/intake/rateLimit";
import { handlePropose, type ServeDeps } from "@/lib/intake/serve";
import { realServeDeps } from "@/lib/intake/deps";
import { savedSamples } from "@/lib/home/samples";
import { parseReportFile } from "@/lib/report/file";
import { reportToMarkdown } from "@/lib/report/markdown";
import type { Report } from "@/lib/report/types";

// RR-73: one test for each repair of behaviour from the second walk (docs/rounds/RR-73.md). The data is the three saved samples.

const sample = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public/samples/${id}.json`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};
const US = sample("us-meeting-notes");
const IN = sample("in-gst-billing");
const UK = sample("uk-mtd-bookkeeping");
const priceCard = (report: Report) => buildBrief(report).cards.find((c) => c.id === "price")!;
const unknown = (report: Report, id: string) => unknownsOf(report).filter((u) => u.id === id).map((u) => u.text).join(" ");

describe("a company with reviews counted and no fact on its pages", () => {
  it("is not said to have had nothing found about it", () => {
    const said = unknown(US, "nothing");
    expect(said).toContain("No fact was found on Chorus's pages");
    expect(said).not.toContain("Nothing was found about");
  });
});

describe("lessons that rest on something not found", () => {
  const rows = () => buildBrief(US).rows;

  it("are marked in the full list, with what was not found", () => {
    const pricedOut = US.lessons.find((l) => l.text.startsWith("Small teams are priced out of Gong"))!;
    expect(priceUnproven(rows(), pricedOut.text)).toBe("Gong.io");
    expect(lessonDoubt(rows(), pricedOut.text)).toBe(REPORT_VIEW.priceUnproven("Gong.io"));
    const text = reportToMarkdown(US);
    // RR-75: a gap that says someone is priced out, with no price found, is now set aside with that reason, not listed with a doubt.
    expect(text).toContain("no price was found for Gong.io, so it cannot be said that anyone is priced out");
    expect(text).toContain("No fact on how Fireflies AI");
  });

  it("give way on the first screen to a lesson of the same kind with no such doubt", () => {
    const lessons = buildBrief(US).lessons;
    // RR-75: both of the US sample's gap lessons are set aside (no price of Gong was found; a company's own pages list the other "gap"), so the first screen holds no gap lesson.
    expect(lessons.map((l) => l.lesson.kind)).toEqual(["copy", "avoid"]);
    expect(lessons.every((l) => l.unproven === null)).toBe(true);
  });

  it("say nothing of a company whose price was found", () => {
    expect(priceUnproven(rows(), "Small teams are priced out of Avoma.")).toBeNull();
  });
});

describe("the price card", () => {
  it("says how each monthly price is billed, where the plan's words say it", () => {
    const detail = (name: string) => priceCard(US).links.find((l) => l.label === name)!.detail;
    expect(detail("Fireflies AI")).toContain(BRIEF_VIEW.billedYearly);
    expect(detail("Otter Business")).toContain(BRIEF_VIEW.billedMonthly);
  });

  it("says when the only price of a company is its Enterprise plan's", () => {
    expect(priceCard(US).note).toContain(BRIEF_VIEW.enterpriseOnly("Avoma"));
  });

  it("says that tax comes on top, and does not call one price a range", () => {
    const card = priceCard(UK);
    expect(card.links[0].detail).toContain(BRIEF_VIEW.plusVat);
    expect(card.title).toBe(BRIEF_VIEW.priceTitleOne);
    // RR-84: two more companies print a price that names no plan, so the one here is the one whose price is tied to a plan.
    expect(card.caption).toBe(`${CARE_VIEW.tiedOne(1)}${BRIEF_VIEW.onOffer("£97")}`);
  });
});

describe("prices that may be for another country", () => {
  it("are not said of a company priced in rupees or pounds", () => {
    for (const name of ["TallyPrime", "Busy GST", "myBillBook GST"]) expect(unknown(IN, "country")).not.toContain(name);
    expect(unknown(UK, "country")).not.toContain("KashFlow");
  });

  it("are still said of dollar prices, since the dollar is many countries' money", () => {
    expect(unknown(US, "country")).toContain("Fireflies AI");
  });
});

describe("the card on how customers buy", () => {
  it("says how many of those with a sales call also let you sign up yourself", () => {
    const card = buildBrief(US).cards.find((c) => c.id === "buy")!;
    expect(card.note).toContain(BRIEF_VIEW.buyAlsoSelf(2, 3));
  });
});

describe("smaller repairs", () => {
  it("does not write 'Demo: not found' under words that offer a demo", () => {
    const selling = reportToMarkdown(US).split(`## 5. ${REPORT_VIEW.sections.selling}`)[1]!;
    const gong = selling.split("### Gong.io")[1]!.split("### ")[0]!;
    expect(gong).toContain("book a demo");
    expect(gong).not.toContain(`**${REPORT_VIEW.demoCall}:** ${REPORT_VIEW.notFound}`);
  });

  it("calls a newer side that came from the web archive a copy, not a page read that day", () => {
    expect(heroPieceOf(savedSamples())!.after.archived).toBe(true);
  });

  it.each([
    ["n005", "view=voice"],
    ["n015", "view=battlecards"],
  ])("sends a lesson that rests on counts alone to where they are counted: %s", (id, view) => {
    const brief = buildBrief(US);
    const counted = { ...brief, lessons: [{ ...brief.lessons[0], lesson: { ...brief.lessons[0].lesson, claimIds: [id] } }] };
    const drawn = renderToStaticMarkup(createElement(Matters, { report: US, brief: counted, id: "t" }));
    expect(drawn).toContain(">See the counts</a>");
    expect(drawn).toContain(view);
    expect(drawn).not.toContain(">See the proof</a>");
  });
});

describe("the step that proposes competitors", () => {
  it("has its own limit for each visitor, on the live server too", async () => {
    expect(PROPOSE_LIMIT).toEqual({ limit: 20, windowMs: 600_000 });
    expect(realServeDeps().proposeLimiter).toBeDefined();
    const refusing = { take: () => ({ ok: false as const, retryAfterMs: 60_000 }) };
    const deps = { groqKey: undefined, proposeLimiter: refusing } as unknown as ServeDeps;
    const request = new Request("http://localhost/api/run/propose", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    expect((await handlePropose(request, deps)).status).toBe(429);
  });
});
