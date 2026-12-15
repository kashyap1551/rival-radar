import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fitFacts, fitHistory, isPrice, namesProduct, type ProductSubject } from "@/lib/facts/fit";
import type { FactClaim, FactsOutcome, PageRecord } from "@/lib/facts/types";
import type { PairResult } from "@/lib/history/find";
import type { HistoryChange } from "@/lib/history/types";
import { assembleReport } from "@/lib/report/assemble";
import { parseReportFile } from "@/lib/report/file";
import type { Report } from "@/lib/report/types";
import type { Api } from "@/lib/run/api";
import { createExecutors } from "@/lib/run/executors";
import { createRunner } from "@/lib/run/runner";
import { createMemoryStore } from "@/lib/run/store";
import { sampleFile, SAMPLES } from "@/lib/samples/list";
import { withoutOtherProductPrices } from "@/lib/samples/priceFit";
import { readRun } from "./helpers/reportRun";

// RR-45: a price is kept only when its page or its plan's name names the product the report is about. The case that made the rule: ClearTax GST was read from cleartax.in, whose home page sells
// income tax filing, and its filing prices were shown as GST billing prices.

const IDEA = "A GST billing and invoicing app for small shops and traders in India, with e-invoices, e-way bills and payment reminders on WhatsApp.";
const CLEARTAX: ProductSubject = { product: "ClearTax GST", company: "ClearTax", domain: "cleartax.in", idea: IDEA };
/** The home page's title and description, and one of its price lines. */
const FILING_PAGE = "Income Tax Login | Income Tax efiling in India for FY 2025-26 (AY 2026-27) | ClearTax ITR Filing\nLogin to File Income Tax Returns (ITR) online. Trusted by 8 Million + of users for filing taxes and TDS.\nGST\nBasic\n₹5,000 ₹2,499";
const filing = { kind: "home", url: "https://cleartax.in/", text: FILING_PAGE };

describe("whether a price is for the product", () => {
  it("is not, on ClearTax's income tax filing page, for any of the plans read there", () => {
    for (const plan of ["Basic", "Premium", "Business Income > 50 L", "Year-Round Peace of mind"]) expect(namesProduct(CLEARTAX, filing, plan), plan).toBe(false);
  });

  it("is, when the page's address, title or description, or the plan's name, names it", () => {
    expect(namesProduct(CLEARTAX, { kind: "pricing", url: "https://cleartax.in/gst/pricing", text: "Pricing\nPlans for every business" }, "Basic")).toBe(true);
    expect(namesProduct(CLEARTAX, { kind: "home", url: "https://cleartax.in/p", text: "GST Software | ClearTax\nPlans" }, "Basic")).toBe(true);
    expect(namesProduct(CLEARTAX, { kind: "home", url: "https://cleartax.in/p", text: "Pricing | ClearTax\nFile GST returns and raise invoices." }, "Basic")).toBe(true);
    expect(namesProduct(CLEARTAX, filing, "GST Basic")).toBe(true);
  });

  it("does not count a word far down the page, such as a menu's", () => {
    expect(namesProduct(CLEARTAX, { kind: "home", url: "https://cleartax.in/", text: "Income Tax efiling\nFile your return.\nProducts\nGST billing software" })).toBe(false);
  });

  it("does not count the company's own name, which is on every page it has", () => {
    expect(namesProduct({ ...CLEARTAX, product: "ClearTax" }, filing, "Basic")).toBe(false);
  });

  it("reads the address a web archive copy had, not the archive's", () => {
    expect(namesProduct(CLEARTAX, { kind: "home", url: "https://web.archive.org/web/20241201124831/https://cleartax.in/gst-software", text: "Pricing" })).toBe(true);
  });

  it("tells one company's two sites apart by the product's own words", () => {
    const quickbooks: ProductSubject = { product: "QuickBooks Self-Employed", company: "Intuit", domain: "intuit.com", idea: "Bookkeeping software for sole traders that sends income tax updates." };
    expect(namesProduct(quickbooks, { kind: "product", url: "https://quickbooks.intuit.com/uk/self-employed/", text: "Self Employed Accounting | QuickBooks UK" })).toBe(true);
    expect(namesProduct(quickbooks, { kind: "pricing", url: "https://accountants.intuit.com/", text: "Tax Business Software | Intuit Accountants\nProfessional income tax software." })).toBe(false);
  });

  const avoma: ProductSubject = { product: "Avoma", company: "Avoma", domain: "avoma.com", idea: "An app that records sales calls and meetings and writes the notes." };

  it("is, on the site's own pricing page, for a product named only by its company", () => {
    expect(namesProduct(avoma, { kind: "pricing", url: "https://www.avoma.com/pricing", text: "Avoma Pricing\nFair, flexible plans." }, "Enterprise")).toBe(true);
    // Another site's pricing page is not the product's.
    expect(namesProduct(avoma, { kind: "pricing", url: "https://other.example.com/pricing", text: "Pricing" }, "Enterprise")).toBe(false);
  });

  it("goes by the idea's words on any other page of such a product", () => {
    expect(namesProduct(avoma, { kind: "home", url: "https://www.avoma.com/", text: "Avoma\nRecording and notes for every call." }, "Enterprise")).toBe(true);
    expect(namesProduct(avoma, { kind: "home", url: "https://www.avoma.com/", text: "Avoma\nFair, flexible plans." }, "Enterprise")).toBe(false);
  });

  it("is not, on a pricing page about something else, for a product whose name says what it is", () => {
    const sage: ProductSubject = { product: "Sage Accounting", company: "Sage", domain: "sage.com", idea: "Bookkeeping for sole traders." };
    expect(namesProduct(sage, { kind: "pricing", url: "https://www.sage.com/pricing", text: "Payroll pricing | Sage\nPay your staff." })).toBe(false);
    expect(namesProduct(CLEARTAX, { kind: "pricing", url: "https://cleartax.in/pricing", text: "ITR filing plans | ClearTax" }, "Basic")).toBe(false);
  });

  it("asks only of prices: a plan, and a free plan or trial that states an amount", () => {
    expect(isPrice("plan", "The Basic plan is priced at ₹2,499.")).toBe(true);
    expect(isPrice("free_tier", "The free plan costs ₹0.")).toBe(true);
    expect(isPrice("free_tier", "There is a free plan.")).toBe(false);
    expect(isPrice("audience", "For shops that sell ₹5 lakh a year.")).toBe(false);
  });
});

const claim = (over: Partial<FactClaim>): FactClaim => ({ field: "plan", text: "The Basic plan is priced at ₹2,499.", plan: "Basic", quote: "Basic ₹5,000 ₹2,499", sourceUrl: filing.url, capturedAt: "2026-12-07T01:12:26.470Z", page: "home", fromArchive: false, lines: [5, 6], kind: "fact", ...over });
const SELF_SERVE = claim({ field: "sales_motion", text: "It offers self-serve filing.", plan: undefined, quote: "Self ITR Filing" });
/** A fact from the same page whose own words name the product. */
const FOR_SHOPS = claim({ field: "audience", text: "It is for shops that file GST.", plan: undefined, quote: "GST returns for shops" });
const outcome: FactsOutcome = {
  competitor: "ClearTax GST",
  domain: "cleartax.in",
  claims: [claim({}), claim({ text: "The Premium plan is priced at ₹3,799.", plan: "Premium", quote: "Premium ₹7,598 ₹3,799" }), SELF_SERVE, FOR_SHOPS],
  notFound: [],
  dropped: [],
  counts: { aiClaims: 4, refusedByCode: 0, movedToNotFound: 0, support: { yes: 4, partly: 0, no: 0, unanswered: 0 }, kept: 4 },
  notes: [],
};

describe("a competitor's facts", () => {
  it("leaves the filing prices and the filing fact out and counts them, with the reason; a fact that names the product stays", () => {
    const fitted = fitFacts(outcome, [filing], CLEARTAX);
    expect(fitted.claims).toEqual([FOR_SHOPS]);
    expect(fitted.dropped.map((d) => [d.text, d.reason])).toEqual([
      ["The Basic plan is priced at ₹2,499.", "other_product"],
      ["The Premium plan is priced at ₹3,799.", "other_product"],
      ["It offers self-serve filing.", "other_line"],
    ]);
    expect(fitted.counts).toMatchObject({ refusedByCode: 3, kept: 1 });
  });

  it("is left as it is when everything is for the product", () => {
    expect(fitFacts(outcome, [{ kind: "home", url: filing.url, text: "GST billing software | ClearTax" }], CLEARTAX)).toBe(outcome);
  });
});

describe("a price that moved", () => {
  const side = (quote: string) => ({ quote, sourceUrl: filing.url, capturedAt: "2026-12-07T00:00:00Z", fromArchive: false, lines: [1, 1] as [number, number] });
  const change: HistoryChange = { kind: "price", text: "Basic went from ₹1,999 to ₹2,499.", plan: "Basic", page: "home", before: side("Basic ₹1,999"), after: side("Basic ₹2,499") };
  const results: PairResult[] = [{ key: "k", note: null, tooSlow: false, items: [{ text: change.text, judged: { kind: "kept", change } }] }];

  it("is refused when today's page of its kind and its plan's name say nothing of the product", () => {
    expect(fitHistory(results, [filing], CLEARTAX)[0].items[0].judged).toEqual({ kind: "refused", reason: "other_product", before: "Basic ₹1,999", after: "Basic ₹2,499" });
    expect(fitHistory(results, [{ kind: "home", url: filing.url, text: "GST billing | ClearTax" }], CLEARTAX)).toEqual(results);
  });
});

describe("the report made from such a run", () => {
  it("shows no filing price, counts the two and says why", async () => {
    const run = readRun();
    const domain = "cleartax.in";
    const home: PageRecord = { kind: "home", url: filing.url, capturedAt: "2026-12-07T01:12:26.470Z", text: `${FILING_PAGE}\nPremium\n₹7,598 ₹3,799\nBasic ₹5,000 ₹2,499\nPremium ₹7,598 ₹3,799\nSelf ITR Filing\nGST returns for shops`, fromArchive: false, lang: "en" };
    const before = {
      ...run,
      idea: IDEA,
      steps: { ...run.steps, facts: { ...run.steps.facts, status: "waiting" as const } },
      confirmed: [{ company: "ClearTax", product: "ClearTax GST", domain, productPage: filing.url, reason: "GST invoicing." }],
      evidence: { pages: { [domain]: { domain, pages: [home], notes: [] } }, facts: {} },
    };
    const api = { facts: async () => ({ ok: true, mode: "full", outcome, tokens: 10 }) } as unknown as Api;
    const facts = createExecutors(api).facts!;
    const runner = createRunner({ store: createMemoryStore(), executors: { facts } });
    const report = assembleReport(await runner.advance(before));
    expect(report.claims.map((c) => c.text)).toEqual(["It is for shops that file GST."]);
    expect(report.pricing[0].plans).toEqual([]);
    expect(report.pricing[0].notFound).toContain("Not found on the pages read: a price for this product (home page, read on 7 December 2026).");
    expect(report.sources.claimsDropped).toBe(3);
    expect(report.sources.couldNotRead).toContainEqual({ what: "Facts of ClearTax GST", reason: "1 was left out: neither its page nor its words name this product." });
    expect(report.sources.couldNotRead).toContainEqual({ what: "Prices of ClearTax GST", reason: "2 were left out: neither their page nor their plan's name says they are for this product." });
  });
});

const sample = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};

describe("a saved report put through the rule", () => {
  const india = sample("in-gst-billing");
  const planClaim = { id: "c001", text: "The Basic plan is priced at ₹2,499.", competitor: "ClearTax GST", sourceUrl: filing.url, quote: "Basic ₹5,000 ₹2,499", capturedAt: "2026-12-07T01:12:26.470Z", kind: "fact" as const };
  // The India sample as it was: the price back in its place.
  const was: Report = { ...india, claims: [planClaim, ...india.claims], pricing: india.pricing.map((row) => (row.competitor === "ClearTax GST" ? { ...row, plans: [{ name: "Basic", claimId: "c001" }], notFound: [] } : row)), lessons: [] };
  const saved = Object.fromEntries(india.competitors.map((c) => [c.name, { company: c.name === "ClearTax GST" ? "ClearTax" : c.name, pages: [] as PageRecord[] }]));
  // Only the ClearTax price is asked about here: the others are taken out of the pricing, so that no other page is needed.
  const only: Report = { ...was, pricing: was.pricing.filter((row) => row.competitor === "ClearTax GST") };
  const pages: PageRecord[] = [{ kind: "home", url: filing.url, capturedAt: "2026-12-07T01:12:26.470Z", text: FILING_PAGE, fromArchive: false, lang: "en" }];
  const withPage = { ...saved, "ClearTax GST": { company: "ClearTax", pages } };

  it("takes the price out with its plan, and says so", () => {
    const { report, removed } = withoutOtherProductPrices(only, withPage);
    expect(removed.map((c) => [c.id, c.plan])).toEqual([["c001", "Basic"]]);
    expect(report.claims.some((c) => c.id === "c001")).toBe(false);
    expect(report.pricing[0].plans).toEqual([]);
    expect(report.sources.claimsDropped).toBe(only.sources.claimsDropped + 1);
    expect(report.sources.couldNotRead.map((n) => n.reason)).toContain("1 was left out: neither its page nor its plan's name says it is for this product.");
  });

  it("stops when a lesson rests on the price, or the page was not kept", () => {
    expect(() => withoutOtherProductPrices({ ...only, lessons: [{ id: "l1", kind: "price", text: "Charge less.", claimIds: ["c001"] }] }, withPage)).toThrow("Lesson l1");
    expect(() => withoutOtherProductPrices(only, saved)).toThrow("is not in the saved run");
  });
});

describe("the published samples", () => {
  it("show no price for ClearTax GST, and nothing cites a claim that is gone", () => {
    const india = sample("in-gst-billing");
    expect(india.pricing.find((row) => row.competitor === "ClearTax GST")!.plans).toEqual([]);
    expect(india.claims.filter((c) => c.competitor === "ClearTax GST" && /₹/.test(c.text))).toEqual([]);
    for (const { id } of SAMPLES) {
      const report = sample(id);
      const known = new Set([...report.claims.map((c) => c.id), ...report.counted.map((n) => n.id)]);
      const cited = [
        ...report.market.players.flatMap((p) => p.claimIds),
        ...report.market.summary.flatMap((s) => s.claimIds),
        ...report.lessons.flatMap((l) => l.claimIds),
        ...report.pricing.flatMap((p) => [...p.plans.map((x) => x.claimId), p.freeTierClaimId, p.trialClaimId].filter((x): x is string => x !== null)),
      ];
      expect(cited.filter((x) => !known.has(x)), id).toEqual([]);
    }
  });
});
