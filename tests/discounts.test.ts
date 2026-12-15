import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { statsOf } from "@/lib/brief/screen";
import { parseReportFile } from "@/lib/report/file";
import type { Change, Report } from "@/lib/report/types";
import { withoutDiscountPrices } from "@/lib/samples/discounts";
import { sampleFile, SAMPLES } from "@/lib/samples/list";

// RR-16b, part C: a saved report put through today's discount rule.

const sample = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};

/** Every id that something in the report cites. */
const cited = (r: Report) => [
  ...r.market.players.flatMap((p) => p.claimIds),
  ...r.market.summary.flatMap((s) => s.claimIds),
  ...r.lessons.flatMap((l) => l.claimIds),
  ...r.pricing.flatMap((p) => [...p.plans.map((x) => x.claimId), p.freeTierClaimId, p.trialClaimId].filter((id): id is string => id !== null)),
  ...r.offer.flatMap((f) => Object.values(f.claimIdByCompetitor)),
];

const move = (id: string, before: string, quote: string): Change => ({ id, text: "Pro price increased from $5 to $10. Seen on 9 December 2024, then on 4 March 2025.", competitor: "Acme", sourceUrl: "https://acme.example.com/new", quote, capturedAt: "2025-03-04T00:00:00Z", kind: "fact", field: "price", before: { sourceUrl: "https://acme.example.com/old", quote: before, capturedAt: "2024-12-09T00:00:00Z" } });
const MOVED = "Acme moved a price: Pro price increased from $5 to $10. It was seen on 9 December 2024 and again on 4 March 2025.";

function made(change: Change): Report {
  const base = sample("uk-mtd-bookkeeping");
  const claim = { id: change.id, text: change.text, competitor: change.competitor, sourceUrl: change.sourceUrl, quote: change.quote, capturedAt: change.capturedAt, kind: change.kind };
  return {
    ...base,
    claims: [claim],
    counted: [{ id: "n001", competitor: "Acme", text: MOVED }, { id: "n002", competitor: "Acme", text: "Acme: 3 reviews were tagged." }],
    market: {
      players: [{ competitor: "Acme", role: "leader", claimIds: [change.id] }],
      summary: [{ text: "Acme raised its price.", claimIds: [change.id, "n002"] }, { text: "Reviews were read.", claimIds: ["n002"] }],
    },
    pricing: [{ competitor: "Acme", plans: [], freeTier: "unknown", freeTierClaimId: null, trial: "unknown", trialClaimId: null, priceMoves: [change], notFound: [] }],
    lessons: [],
    sources: { ...base.sources, couldNotRead: [{ what: "Pages of Acme", reason: "A note." }, { what: "Careers page of Acme", reason: "A note." }, { what: "Pages of Bolt", reason: "A note." }] },
  };
}

describe("a saved report put through today's discount rule", () => {
  it("takes out a price change that is the end of a discount, with all that rests on it", () => {
    const report = made(move("c001", "Pro Usually $10 Now $5", "Pro $10"));
    const result = withoutDiscountPrices(report);
    expect(result.changes.map((c) => c.id)).toEqual(["c001"]);
    expect(result.counted).toEqual([MOVED]);
    expect(result.summary).toEqual(["Acme raised its price."]);
    expect(result.report.claims).toEqual([]);
    expect(result.report.counted.map((n) => n.id)).toEqual(["n002"]);
    expect(result.report.market.summary.map((s) => s.text)).toEqual(["Reviews were read."]);
    // A role that cites nothing any more is not shown.
    expect(result.report.market.players).toEqual([{ competitor: "Acme", role: null, claimIds: [] }]);
    expect(result.report.pricing[0].priceMoves).toEqual([]);
    expect(result.report.sources.claimsDropped).toBe(report.sources.claimsDropped + 1);
    // It is said under what could not be read, where a new report would say it (RR-17b, part D).
    expect(result.report.sources.couldNotRead.map((n) => n.what)).toEqual(["Pages of Acme", "Price changes of Acme", "Careers page of Acme", "Pages of Bolt"]);
    expect(result.report.sources.couldNotRead[1].reason).toBe("1 was left out: its words show a discount or an offer, so it cannot be told whether the usual price changed.");
  });

  it("takes out a price change between two ways of billing, and says so (RR-17b, part B)", () => {
    const result = withoutDiscountPrices(made(move("c001", "Pro $10 per month", "Pro $5 per month billed annually")));
    expect(result.changes.map((c) => c.id)).toEqual(["c001"]);
    expect(result.report.sources.couldNotRead[1]).toEqual({ what: "Price changes of Acme", reason: "1 was left out: its two copies do not name the same billing, so it cannot be told whether the price changed." });
  });

  it("leaves a plain price change as it is", () => {
    const report = made(move("c001", "Pro $5 a month", "Pro $10 a month"));
    expect(withoutDiscountPrices(report)).toEqual({ report, changes: [], counted: [], summary: [] });
  });

  it("stops when a lesson rests on what is to be taken out", () => {
    const report = made(move("c001", "Pro Usually $10 Now $5", "Pro $10"));
    expect(() => withoutDiscountPrices({ ...report, lessons: [{ id: "l1", kind: "price", text: "Charge more.", claimIds: ["n001"] }] })).toThrow("Lesson l1");
  });

  it("finds nothing left to take out of any published sample, and every id a sample cites is in it", () => {
    for (const { id } of SAMPLES) {
      const report = sample(id);
      expect(withoutDiscountPrices(report).changes, id).toEqual([]);
      const known = new Set([...report.claims.map((c) => c.id), ...report.counted.map((n) => n.id)]);
      expect(cited(report).filter((x) => !known.has(x)), id).toEqual([]);
    }
  });

  it("leaves the UK sample with no price change, so that its first number is the competitors compared", () => {
    const report = sample("uk-mtd-bookkeeping");
    expect(report.pricing.flatMap((p) => p.priceMoves.filter((c) => c.field === "price"))).toEqual([]);
    expect(statsOf(report)[0]).toEqual({ id: "competitors", figure: 5 });
    expect(JSON.stringify(report)).not.toMatch(/price increased|moved a price|significantly increased its pricing/);
  });

  it("says in the UK sample that four price changes of Xero were left out (RR-17b, part D)", () => {
    const { couldNotRead } = sample("uk-mtd-bookkeeping").sources;
    // 23 since RR-46: one line says that a fact of QuickBooks Self-Employed was left out as another product's.
    expect(couldNotRead).toHaveLength(23);
    expect(couldNotRead.filter((n) => n.what.startsWith("Price changes"))).toEqual([
      { what: "Price changes of Xero Accounting", reason: "4 were left out: their words show a discount or an offer, so it cannot be told whether the usual price changed." },
    ]);
  });
});
