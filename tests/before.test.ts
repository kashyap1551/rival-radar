import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Before } from "@/app/run/[id]/Before";
import { BEFORE_VIEW } from "@/app/wording";
import { beforeYouBuild, MOST, type Point } from "@/lib/brief/before";
import { buildBrief } from "@/lib/brief/brief";
import { companiesAsking } from "@/lib/brief/printed";
import { namedIn, namesOfIdea, speaksOf, writesName } from "@/lib/brief/ideaWords";
import { parseReportFile } from "@/lib/report/file";
import type { Claim, Report } from "@/lib/report/types";
import { placeOf } from "@/lib/report/views";
import { SAMPLES, sampleFile } from "@/lib/samples/list";
import { INVENTED, inventedFile, type InventedName } from "./helpers/inventedReports";

// RR-81: "Before you build". The data is the three saved samples and the three invented reports of tests/helpers.

const open = (text: string): Report => {
  const opened = parseReportFile(text);
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};
const sample = (id: string) => open(readFileSync(`public${sampleFile(id)}`, "utf8"));
const ALL: [string, Report][] = [...SAMPLES.map((s) => [s.id, sample(s.id)] as [string, Report]), ...(Object.keys(INVENTED) as InventedName[]).map((n) => [n, open(inventedFile(n))] as [string, Report])];

/** Every set of words the report holds that was found in a saved source: its claims, both sides of its changes, the examples of its counts and the reasons users give. */
function saved(report: Report): Claim[] {
  const changes = [...report.positioning.flatMap((p) => p.changes), ...report.pricing.flatMap((p) => p.priceMoves)];
  return [
    ...report.claims,
    ...changes,
    ...changes.map((c) => ({ ...c, ...c.before })),
    ...report.voice.flatMap((v) => [...v.whyPay, ...v.whyLeave, ...v.counts.flatMap((c) => c.topics.flatMap((t) => t.examples))]),
    // RR-84: the words of a price that names no plan were found on the page too (src/lib/report/sums.ts).
    ...((report.sums ?? []) as unknown as Claim[]),
  ];
}

const pointsOf = (report: Report): Point[] => {
  const found = beforeYouBuild(report);
  return [...found.speaksFor, ...found.speaksAgainst];
};
const keyOf = (p: { competitor: string; quote: string; sourceUrl: string; capturedAt: string }) => [p.competitor, p.quote, p.sourceUrl, p.capturedAt].join("|");
const drawn = (report: Report) => renderToStaticMarkup(createElement(Before, { report }));

describe("what speaks for and against", () => {
  it.each(ALL)("every point carries words that the report found in a source: %s", (_, report) => {
    const known = new Set(saved(report).map(keyOf));
    for (const point of pointsOf(report)) {
      expect(point.proofs.length, point.id).toBeGreaterThan(0);
      for (const proof of point.proofs) {
        expect(proof.quote.trim(), point.id).not.toBe("");
        expect(proof.sourceUrl, point.id).toMatch(/^https?:\/\//);
        expect(known.has(keyOf(proof)), `${point.id}: ${proof.quote}`).toBe(true);
        if (proof.claimId) expect([...report.claims, ...report.positioning.flatMap((p) => p.changes), ...report.pricing.flatMap((p) => p.priceMoves)].find((c) => c.id === proof.claimId)?.quote, point.id).toBe(proof.quote);
      }
    }
  });

  it.each(ALL)("at most three a side, and three unknowns, each with a test: %s", (_, report) => {
    const found = beforeYouBuild(report);
    expect(found.speaksFor.length).toBeLessThanOrEqual(MOST);
    expect(found.speaksAgainst.length).toBeLessThanOrEqual(MOST);
    expect(found.unknowns).toHaveLength(report.claims.length > 0 ? MOST : 0);
    for (const { test } of found.unknowns) for (const words of [test.title, test.do, test.forIt, test.against]) expect(words).not.toBe("");
    expect(new Set(found.unknowns.map((u) => u.id)).size).toBe(found.unknowns.length);
  });

  it.each(ALL)("names as many companies as it quotes, where it names them: %s", (_, report) => {
    for (const point of pointsOf(report).filter((p) => ["paid", "large", "sales", "free", "same", "crowded"].includes(p.id))) {
      const named = report.competitors.filter((c) => point.text.includes(c.name));
      expect(point.proofs.map((p) => p.competitor).sort(), point.text).toEqual(named.map((c) => c.name).sort());
      if (point.id === "crowded") expect(Number(point.text.split(" ")[0])).toBe(point.proofs.length);
    }
  });

  it.each(ALL)("never counts one sentence of a page twice: %s", (_, report) => {
    const points = pointsOf(report);
    for (const point of points) {
      const others = new Set(points.filter((p) => p !== point).flatMap((p) => p.proofs.map((q) => `${q.sourceUrl} ${q.quote}`)));
      expect(point.proofs.some((p) => !others.has(`${p.sourceUrl} ${p.quote}`)), point.id).toBe(true);
    }
  });

  it.each(ALL)("says nothing about whether to build, and gives no score or chance: %s", (_, report) => {
    const found = beforeYouBuild(report);
    const ours = [...pointsOf(report).flatMap((p) => [p.text, p.why]), ...found.unknowns.flatMap((u) => [u.text, ...Object.values(u.test)])].join(" ");
    expect(ours).not.toMatch(/\b(?:you should|do not build|don’t build|score|chance|likely|unlikely|success|\d+%)/i);
  });

  it("has something on both sides in all three samples", () => {
    for (const { id } of SAMPLES) {
      const found = beforeYouBuild(sample(id));
      expect(found.speaksFor.length, id).toBeGreaterThan(0);
      expect(found.speaksAgainst.length, id).toBeGreaterThan(0);
    }
  });

  it.each(ALL)("marks the words that only partly say it: %s", (_, report) => {
    const readings = new Set(saved(report).filter((c) => c.kind === "reading").map(keyOf));
    for (const point of pointsOf(report)) for (const proof of point.proofs) expect(Boolean(proof.reading), `${point.id}: ${proof.quote}`).toBe(readings.has(keyOf(proof)));
  });

  it("counts every company the brief found a price for among those that ask money", () => {
    const paid = pointsOf(sample("us-meeting-notes")).find((p) => p.id === "paid")!;
    expect(paid.text).toBe("Fireflies AI, Otter Business and Avoma ask money for this.");
  });

  it("says of every price that it is per seat and how a year was made of it", () => {
    const price = beforeYouBuild(sample("us-meeting-notes")).unknowns.find((u) => u.id === "price")!;
    expect(price.test.do).toContain("Fireflies AI at $120 a year per seat, billed yearly");
    expect(price.test.do).toContain("12 times the monthly price");
  });

  it("says that a free plan is only for some where the page's own words say so", () => {
    const free = pointsOf(sample("uk-mtd-bookkeeping")).find((p) => p.id === "free")!;
    expect(free.text).toBe("FreeAgent Accounting has a free plan, but only for some buyers.");
    expect(free.proofs[0].quote).toMatch(/if you have a business current account/i);
  });

  it("does not say twice that the same companies sell this", () => {
    for (const [, report] of ALL) {
      const points = pointsOf(report);
      const same = points.find((p) => p.id === "same");
      const crowded = points.find((p) => p.id === "crowded");
      if (same && crowded) expect(crowded.proofs.some((c) => !same.proofs.some((s) => s.competitor === c.competitor))).toBe(true);
    }
    expect(pointsOf(sample("uk-mtd-bookkeeping")).map((p) => p.id)).not.toContain("crowded");
  });

  it("does not say a company sells through a sales call where its own words also offer to sign up", () => {
    const report = open(inventedFile("contradict"));
    for (const point of pointsOf(report).filter((p) => p.id === "sales")) for (const proof of point.proofs) expect(proof.quote).not.toMatch(/sign up/i);
    expect(report.claims.some((c) => /sign up online or talk to sales/i.test(c.quote))).toBe(true);
  });
});

describe("the page", () => {
  it.each(ALL)("draws every point with its words: %s", (_, report) => {
    const html = drawn(report);
    expect(html.match(/data-point=/g)?.length ?? 0).toBe(pointsOf(report).length);
    for (const item of html.split("data-point=").slice(1)) expect(item).toContain("before-quote");
  });

  it("says when a side has fewer than three points, and shows no more than it has", () => {
    const thin = open(inventedFile("thin"));
    const found = beforeYouBuild(thin);
    const html = drawn(thin);
    for (const side of [found.speaksFor, found.speaksAgainst]) if (side.length < MOST && found.unknowns.length > 0) expect(html).toContain(BEFORE_VIEW.fewer(side.length).replace(/’/g, "’").slice(0, 30));
  });

  it("says there is nothing to weigh when the report holds nothing to quote", () => {
    const report = sample(SAMPLES[0].id);
    const nothing: Report = { ...report, claims: [], positioning: [], pricing: [], voice: [], selling: [] };
    expect(beforeYouBuild(nothing)).toEqual({ speaksFor: [], speaksAgainst: [], unknowns: [], gapsOnBrief: false });
    expect(drawn(nothing)).toContain(BEFORE_VIEW.nothing);
  });

  it("has an address of its own", () => {
    expect(placeOf("?view=before", false, false).view).toBe("before");
  });
});

// RR-82: what the three invented founders' walk asked for (docs/rounds/RR-82.md).
describe("what the walk asked for", () => {
  const point = (id: string, name: string) => pointsOf(sample(id)).find((p) => p.id === name);
  const price = (id: string) => beforeYouBuild(sample(id)).unknowns.find((u) => u.id === "price")!;

  it("says which parts of the idea are already on rivals’ pages, counting what their quoted words say as well as their feature lists", () => {
    expect(point("us-meeting-notes", "yours")!.items?.join(" ")).toContain("“CRM integration” by Gong.io, Fireflies AI and Avoma.");
    expect(point("us-meeting-notes", "yours")!.items?.join(" ")).toContain("“Meeting notes” by Otter Business and Avoma.");
    // Two names for one thing are one, and a name the idea writes with capitals is looked for in the quotes.
    const india = point("in-gst-billing", "yours")!.items!.join(" ");
    expect(india).toContain("“WhatsApp” by TallyPrime and myBillBook GST");
    expect(india).toContain("“E-invoicing” by Zoho Books, TallyPrime, Busy GST and myBillBook GST");
    expect(india).toContain("“E-way bill” by Zoho Books, TallyPrime and Busy GST");
    expect(india).not.toContain("Auto");
    expect(point("uk-mtd-bookkeeping", "yours")!.items?.join(" ")).toContain("“Making Tax Digital” by FreeAgent Accounting");
  });

  it.each(SAMPLES.map((s) => s.id))("shows no quote of one company twice under one point: %s", (id) => {
    for (const p of pointsOf(sample(id))) expect(new Set(p.proofs.map((q) => `${q.competitor}|${q.quote}`)).size).toBe(p.proofs.length);
  });

  it("finds a feature in an idea only when the idea names the whole of it, and in a quote only when its words stand together", () => {
    expect(namedIn("records sales calls and meetings and writes the notes", "meeting notes")).toBe(true);
    expect(namedIn("an app with payment reminders on WhatsApp", "whatsapp marketing")).toBe(false);
    expect(namedIn("sends updates to HMRC", "ai assistant")).toBe(false);
    expect(speaksOf("automated transcripts, meeting notes and summaries", "meeting notes")).toBe(true);
    expect(speaksOf("Join any meeting. It is not a recorder of what you say in private, nor does it keep notes", "meeting notes")).toBe(false);
    expect(namesOfIdea("Bookkeeping for UK traders that sends updates to HMRC for Making Tax Digital.")).toEqual(["HMRC", "Making Tax Digital"]);
    expect(writesName("Ready for MTD.", "Making Tax Digital")).toBe(true);
  });

  it("does not call it a point for the idea that a rival sells through a sales team, where others let a buyer sign up", () => {
    const ids = beforeYouBuild(sample("us-meeting-notes")).speaksFor.map((p) => p.id);
    expect(ids).not.toContain("sales");
    expect(ids).not.toContain("large");
  });

  // RR-84 (the reviewer's choice): a company asks money when its page prints a price, whether or not the price card can compare it.
  it.each(SAMPLES.map((s) => s.id))("names as asking money every company whose page prints a price, the price card's among them: %s", (id) => {
    const card = buildBrief(sample(id)).cards.find((c) => c.id === "price")!;
    const asked = point(id, "paid")!.proofs.map((p) => p.competitor);
    expect([...asked].sort()).toEqual([...companiesAsking(sample(id))].sort());
    for (const { label } of card.links) expect(asked).toContain(label);
  });

  it("says that other pages show sums that name no plan, beside the one price found", () => {
    expect(price("uk-mtd-bookkeeping").note).toContain("FreeAgent Accounting and Xero Accounting also show sums");
    const card = buildBrief(sample("uk-mtd-bookkeeping")).cards.find((c) => c.id === "price")!;
    expect(card.note).toContain("FreeAgent Accounting and Xero Accounting also show sums");
    expect(card.paperNote).toBe("");
    expect(drawn(sample("uk-mtd-bookkeeping"))).toContain(BEFORE_VIEW.sumsLink);
    expect(price("us-meeting-notes").note).toBeUndefined();
  });

  it("gives the highest price of a plan that is not only for large firms", () => {
    expect(price("us-meeting-notes").test.do).toContain("The highest that is not an Enterprise plan is Otter Business");
  });
});
