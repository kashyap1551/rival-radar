import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildBrief } from "../src/lib/brief/brief";
import { enoughCompanies, openingsOf, type Opening } from "../src/lib/brief/openings";
import { parseReportFile } from "../src/lib/report/file";
import type { Report, Topic } from "../src/lib/report/types";
import { SAMPLES, sampleFile } from "../src/lib/samples/list";

// Three ways a report could begin (RR-88): each sum of money, count and quote is held against the sample's own saved evidence, counted again here.

const load = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};
const reports = SAMPLES.map((s) => ({ id: s.id, report: load(s.id) }));
const openings = (report: Report): Opening[] => {
  const o = openingsOf(report);
  return [o.today, o.prices, ...(o.complaint ? [o.complaint] : [])];
};
const key = (p: { competitor: string; quote: string }) => `${p.competitor}|${p.quote}`;

/** Poor app reviews of one topic at each company, counted from the report's rows. */
const poor = (report: Report, topic: Topic) =>
  report.voice.flatMap((v) => v.counts.filter((c) => c.source === "appstore").flatMap((c) => c.topics.filter((t) => t.topic === topic && t.lowStar).map((t) => ({ name: v.competitor, n: t.lowStar! }))));

describe("the three openings", () => {
  it.each(reports)("$id: every proof is a quote the report carries", ({ report }) => {
    const there = new Set([
      ...report.claims.map(key),
      ...(report.sums ?? []).map(key),
      ...report.voice.flatMap((v) => v.counts.flatMap((c) => c.topics.flatMap((t) => t.examples.map(key)))),
    ]);
    for (const opening of openings(report)) {
      expect(opening.line).not.toBe("");
      expect(opening.proofs.length).toBeGreaterThan(0);
      for (const proof of opening.proofs) expect(there.has(key(proof)), key(proof)).toBe(true);
    }
  });

  it.each(reports)("$id: every sum of money written is in a quote, or is twelve times one", ({ report }) => {
    for (const opening of openings(report)) {
      // Read as written, so that a list price ("RRP: £162") counts too.
      const sums = (text: string) => [...text.matchAll(/([$£₹€])\s?(\d[\d,]*(?:\.\d+)?)/g)].map(([, sign, n]) => ({ sign, value: Number(n.replace(/,/g, "")) }));
      const quoted = opening.proofs.flatMap((p) => sums(p.quote)).flatMap((a) => [`${a.sign}${a.value}`, `${a.sign}${Math.round(a.value * 1200) / 100}`]);
      const written = sums(`${opening.line} ${opening.from}`);
      for (const a of written) expect(quoted, `${a.sign}${a.value} in ${opening.line}`).toContain(`${a.sign}${a.value}`);
    }
  });

  it.each(reports)("$id: today's line is the one the page shows", ({ report }) => {
    expect(openingsOf(report).today.line).toBe(buildBrief(report).headline);
  });

  it.each(reports)("$id: a company is named either with a price or as one without", ({ report }) => {
    const { prices } = openingsOf(report);
    const without = /No price was found for ([^.]*(?:\.io)?[^.]*)\./.exec(prices.from)?.[1] ?? "";
    for (const c of report.competitors) expect(without.includes(c.name), c.name).toBe(!prices.proofs.some((p) => p.competitor === c.name));
  });

  it("names on the US sample the thing most poor app reviews name, with its count and companies", () => {
    const report = load("us-meeting-notes");
    const { complaint, counted, none } = openingsOf(report);
    const bugs = poor(report, "bugs");
    const total = bugs.reduce((sum, c) => sum + c.n, 0);
    expect(none).toBeNull();
    expect(counted).toMatchObject({ topics: ["bugs"], reviews: total, of: report.competitors.length });
    expect(counted!.companies.map((c) => c.name)).toEqual(bugs.map((c) => c.name));
    expect(complaint!.line).toBe(`In 1 and 2 star app reviews, the most frequent complaint is bugs: ${total} reviews, at ${bugs.length} of ${report.competitors.length} competitors.`);
    for (const c of bugs) expect(complaint!.from).toContain(`${c.name} (${c.n})`);
    // no other topic has as many
    const others = new Set(report.voice.flatMap((v) => v.counts.flatMap((c) => c.topics.map((t) => t.topic))).filter((t) => t !== "other" && t !== "bugs"));
    for (const topic of others) expect(poor(report, topic).reduce((sum, c) => sum + c.n, 0)).toBeLessThan(total);
  });

  it.each(["in-gst-billing", "uk-mtd-bookkeeping"])("%s: says there is no honest line where poor reviews are of too few companies", (id) => {
    const report = load(id);
    const { complaint, counted, none } = openingsOf(report);
    expect(complaint).toBeNull();
    expect(counted!.companies.length * 2).toBeLessThan(report.competitors.length);
    expect(none).toContain(`only at ${counted!.companies.length} of the ${report.competitors.length} competitors`);
  });

  it("asks that at least half of the companies have poor reviews about the thing", () => {
    expect([enoughCompanies(2, 5), enoughCompanies(3, 5), enoughCompanies(2, 4), enoughCompanies(0, 5)]).toEqual([false, true, true, false]);
  });
});
