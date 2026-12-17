import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { factNamesProduct, fitHistory, fitOffer, namedLine, type ProductSubject } from "@/lib/facts/fit";
import { OTHER_PRODUCT_PAGE, readCompetitorPages } from "@/lib/facts/pages";
import type { PageRecord } from "@/lib/facts/types";
import type { PairResult } from "@/lib/history/find";
import type { HistoryChange } from "@/lib/history/types";
import type { OfferOutcome } from "@/lib/offer/types";
import { parseReportFile } from "@/lib/report/file";
import type { Claim, Report } from "@/lib/report/types";
import { withoutOtherLineFacts } from "@/lib/samples/lineFit";
import { sampleFile } from "@/lib/samples/list";
import { otherCurrencies, periodProblems } from "@/lib/samples/priceChecks";
import { createWebsiteReader } from "@/lib/sources/website";
import { fakeClock, fakeFetch, fakeResolver, htmlResponse, textResponse } from "./helpers/fakeNet";

// RR-46: the same kind of mistake as ClearTax's filing prices, in what is not a price: a company's other product line, another currency, another billing period.

const IDEA = "A GST billing and invoicing app for small shops and traders in India.";
const CLEARTAX: ProductSubject = { product: "ClearTax GST", company: "ClearTax", domain: "cleartax.in", idea: IDEA };
const FILING = { kind: "home", url: "https://cleartax.in/", text: "Income Tax efiling in India | ClearTax ITR Filing\nFile Income Tax Returns online." };

describe("a fact that is not a price", () => {
  it("is asked about only for a product that is one named line of its company", () => {
    expect(namedLine(CLEARTAX)).toBe(true);
    for (const [product, company] of [["Avoma", "Avoma"], ["Xero Accounting", "Xero"], ["Otter Business", "Otter.ai"], ["Gong.io", "Gong"], ["Sage Business Cloud Accounting", "Sage"]]) {
      expect(namedLine({ product, company, domain: "x.example.com", idea: IDEA }), product).toBe(false);
      expect(factNamesProduct({ product, company, domain: "x.example.com", idea: IDEA }, FILING, ["Self ITR Filing"]), product).toBe(true);
    }
  });

  it("is kept when its page or its own words name the product, and not otherwise", () => {
    expect(factNamesProduct(CLEARTAX, FILING, ["Self ITR Filing Hire an Expert for Tax Filing"])).toBe(false);
    expect(factNamesProduct(CLEARTAX, FILING, ["File GST returns in minutes"])).toBe(true);
    expect(factNamesProduct(CLEARTAX, { kind: "home", url: "https://cleartax.in/", text: "GST software | ClearTax" }, ["Start today"])).toBe(true);
  });

  const side = (quote: string) => ({ quote, sourceUrl: FILING.url, capturedAt: "2026-12-07T00:00:00Z", fromArchive: false, lines: [1, 1] as [number, number] });
  const change: HistoryChange = { kind: "promise", text: "The headline changed.", page: "home", before: side("File taxes fast"), after: side("File taxes faster") };
  const results: PairResult[] = [{ key: "k", note: null, tooSlow: false, items: [{ text: change.text, judged: { kind: "kept", change } }] }];

  it("refuses a change of another line's page", () => {
    expect(fitHistory(results, [FILING], CLEARTAX)[0].items[0].judged).toEqual({ kind: "refused", reason: "other_line", before: "File taxes fast", after: "File taxes faster" });
  });

  it("leaves a feature of another line's page out, and counts it", () => {
    const feature = { name: "e-filing", text: "Files returns.", quote: "File Income Tax Returns online.", sourceUrl: FILING.url, capturedAt: "2026-12-07T00:00:00Z", page: "home" as const, fromArchive: false, lines: [1, 1] as [number, number], kind: "fact" as const };
    const outcome: OfferOutcome = { competitor: "ClearTax GST", domain: "cleartax.in", claims: [feature], dropped: [], counts: { aiClaims: 1, refusedByCode: 0, movedToNotFound: 0, support: { yes: 1, partly: 0, no: 0, unanswered: 0 }, kept: 1 }, notes: [] };
    const fitted = fitOffer(outcome, [FILING], CLEARTAX);
    expect(fitted.claims).toEqual([]);
    expect(fitted.counts).toMatchObject({ refusedByCode: 1, kept: 0 });
  });
});

describe("a pricing page of another of the company's products", () => {
  const HOST = "acme.example.com";
  const OTHER = `accountants.${HOST}`;
  const OWN = `books.${HOST}`;
  const page = (title: string, body = "") => () => htmlResponse(`<html lang="en"><head><title>${title}</title></head><body><h1>${title}</h1>${body}</body></html>`);
  const none = () => textResponse("User-agent: *\n");
  function reader(routes: Record<string, () => Response>) {
    const time = fakeClock();
    const net = fakeFetch((url) => (url.endsWith("/robots.txt") ? none() : routes[url]?.()), time.clock.now);
    return createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver({ [HOST]: ["93.184.216.34"], [OTHER]: ["93.184.216.34"], [OWN]: ["93.184.216.34"] }).resolver, minIntervalMs: 0 });
  }
  const home = page("Acme", `<p>Money tools for everyone.</p><a href="https://${OTHER}/pricing">Pricing</a>`);
  const tax = page("Tax software for accountants", "<p>Professional income tax software, $500 a year.</p>");
  const ledger = { product: "Acme Ledger", company: "Acme" };

  it("is not used, and the report says why", async () => {
    const web = reader({ [`https://${HOST}/`]: home, [`https://${OTHER}/pricing`]: tax });
    const out = await readCompetitorPages({ domain: HOST, productPage: `https://${HOST}/`, ...ledger }, { web });
    expect(out.pages.map((p) => p.kind)).toEqual(["home"]);
    expect(out.notes).toEqual([OTHER_PRODUCT_PAGE]);
  });

  it("gives way to the pricing page the product's own page links to", async () => {
    const web = reader({
      [`https://${HOST}/`]: home,
      [`https://${OTHER}/pricing`]: tax,
      [`https://${OWN}/`]: page("Acme Ledger", `<p>Books for sole traders.</p><a href="https://${OWN}/pricing">Pricing</a>`),
      [`https://${OWN}/pricing`]: page("Ledger pricing", "<p>Starter, $9 a month.</p>"),
    });
    const out = await readCompetitorPages({ domain: HOST, productPage: `https://${OWN}/`, ...ledger }, { web });
    expect(out.pages.map((p) => [p.kind, p.url])).toEqual([["home", `https://${HOST}/`], ["product", `https://${OWN}/`], ["pricing", `https://${OWN}/pricing`]]);
    expect(out.notes).toEqual([]);
  });

  it("is used as before for a product named only by its company, or when no name is given", async () => {
    for (const names of [{ product: "Acme", company: "Acme" }, {}]) {
      const web = reader({ [`https://${HOST}/`]: home, [`https://${OTHER}/pricing`]: tax });
      const out = await readCompetitorPages({ domain: HOST, productPage: `https://${HOST}/`, ...names }, { web });
      expect(out.pages.map((p) => p.kind)).toEqual(["home", "pricing"]);
    }
  });
});

const sample = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};

describe("a saved report put through the rule", () => {
  const india = sample("in-gst-billing");
  const selfServe: Claim = { id: "c005", text: "It offers self-serve filing.", competitor: "ClearTax GST", sourceUrl: FILING.url, quote: "Self ITR Filing", capturedAt: "2026-12-07T01:12:26.470Z", kind: "fact" };
  const only: Report = {
    ...india,
    competitors: india.competitors.filter((c) => c.name === "ClearTax GST"),
    claims: [selfServe],
    market: { players: [{ competitor: "ClearTax GST", role: "challenger", claimIds: ["c005"] }], summary: [{ text: "One sells itself.", claimIds: ["c005"] }] },
    pricing: india.pricing.filter((row) => row.competitor === "ClearTax GST"),
    selling: india.selling!.filter((row) => row.competitor === "ClearTax GST").map((row) => ({ ...row, motion: "self-serve" as const, motionClaimId: "c005" })),
    lessons: [],
  };
  const pages: PageRecord[] = [{ kind: "home", url: FILING.url, capturedAt: "2026-12-07T01:12:26.470Z", text: FILING.text, fromArchive: false, lang: "en" }];
  const saved = { "ClearTax GST": { company: "ClearTax", pages } };

  it("takes the fact out with what rests on it, and says so", () => {
    const { report, removed } = withoutOtherLineFacts(only, saved);
    expect(removed.map((c) => c.id)).toEqual(["c005"]);
    expect(report.claims).toEqual([]);
    expect(report.market.players[0]).toEqual({ competitor: "ClearTax GST", role: null, claimIds: [] });
    expect(report.market.summary).toEqual([]);
    expect(report.selling![0]).toMatchObject({ motion: "unknown", motionClaimId: null });
    expect(report.sources.couldNotRead.map((n) => n.reason)).toContain("1 was left out: neither its page nor its words name this product.");
  });

  it("stops when a lesson rests on the fact, or the page was not kept", () => {
    expect(() => withoutOtherLineFacts({ ...only, lessons: [{ id: "l1", kind: "price", text: "Charge less.", claimIds: ["c005"] }] }, saved)).toThrow("Lesson l1");
    expect(() => withoutOtherLineFacts(only, { "ClearTax GST": { company: "ClearTax", pages: [] } })).toThrow("is not in the saved run");
  });
});

describe("a price's currency and period", () => {
  const report = (text: string, quote: string): Report => {
    const uk = sample("uk-mtd-bookkeeping");
    const row = uk.pricing.find((r) => r.competitor === "KashFlow Accounting")!;
    return { ...uk, claims: [{ id: "c001", text, quote, competitor: row.competitor, sourceUrl: "https://a.example.com/", capturedAt: "2026-12-07T00:00:00Z", kind: "fact" }], pricing: [{ ...row, plans: [{ name: "Starter", claimId: "c001" }], freeTierClaimId: null }] };
  };

  it("finds a price in another currency than the report's country", () => {
    expect(otherCurrencies(report("The Starter plan costs $10 per month.", "Starter $10 per month"))).toEqual([{ id: "c001", competitor: "KashFlow Accounting", currency: "$" }]);
    expect(otherCurrencies(report("The Starter plan costs £10 per month.", "Starter £10 per month"))).toEqual([]);
  });

  it("finds a yearly price shown as monthly, and a period the quote does not give", () => {
    expect(periodProblems(report("The Starter plan costs £97 per month.", "Starter £97 per year"))).toMatchObject([{ problem: "contradicted", period: "month", value: 97 }]);
    expect(periodProblems(report("The Starter plan costs £97 per month.", "Starter £97"))).toMatchObject([{ problem: "not_quoted" }]);
    expect(periodProblems(report("The Starter plan costs £97 per year.", "Starter £97 /year"))).toEqual([]);
    // "1 Month £97": the period stands before the amount.
    expect(periodProblems(report("The Starter plan costs £97 for one month.", "Starter 1 Month £ 97"))).toEqual([]);
  });
});

describe("the published samples (RR-46)", () => {
  const all = ["in-gst-billing", "uk-mtd-bookkeeping", "us-meeting-notes"];

  it("show no fact or change from another of the company's product lines", () => {
    expect(sample("in-gst-billing").claims.some((c) => c.competitor === "ClearTax GST")).toBe(false);
    expect(sample("uk-mtd-bookkeeping").claims.some((c) => c.sourceUrl === "https://www.intuit.com/")).toBe(false);
  });

  it("show every price in the country's own currency, and none for another period than its words give", () => {
    for (const id of all) {
      expect(otherCurrencies(sample(id)), id).toEqual([]);
      expect(periodProblems(sample(id)).filter((p) => p.problem === "contradicted"), id).toEqual([]);
    }
  });

  it("rest two periods on the page around the quote, both checked against the saved page", () => {
    // KashFlow's pricing page puts "Monthly" above the two plans; the quotes do not take it in. Otter's pricing page puts "Monthly | Annual" above its plans (RR-62): Business shows "$30 $24 /user/month,
    // 20% off for 3 months+", and the claim's $30 per user per month is the monthly price; the quote gives the period after the second amount only.
    expect(all.flatMap((id) => periodProblems(sample(id)).map((p) => [id, p.id]))).toEqual([["uk-mtd-bookkeeping", "c049"], ["uk-mtd-bookkeeping", "c050"], ["us-meeting-notes", "c035"]]);
  });
});
