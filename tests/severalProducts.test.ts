import { describe, expect, it } from "vitest";
import { mayCoverSeveral, namedByCompany, productsNamed, sellsSeveral, type ProductSubject, type SubjectPage } from "@/lib/facts/fit";
import { assembleReport } from "@/lib/report/assemble";
import { exportReportJson, parseReportFile } from "@/lib/report/file";
import { reportToMarkdown } from "@/lib/report/markdown";
import { REPORT_VIEW } from "@/app/wording";
import { LESSONS, page, readRun } from "./helpers/reportRun";

// RR-55: a product named only by its company, whose company sells several products. Every name and page here is invented, except that the ClearTax case follows the one that RR-45 was made from.

const IDEA = "A GST billing and invoicing app for small shops and traders in India, with e-invoices, e-way bills and payment reminders on WhatsApp.";
/** The brand is the product: "ClearTax" read from cleartax.in, whose home page sells income tax filing, beside GST. */
const CLEARTAX_BRAND: ProductSubject = { product: "ClearTax", company: "ClearTax", domain: "cleartax.in", idea: IDEA };
const FILING_HOME: SubjectPage = { kind: "home", url: "https://cleartax.in/", text: "Income Tax efiling in India for FY 2025-26 | ClearTax ITR Filing\nLogin to File Income Tax Returns (ITR) online.\nClearTax Income Tax for salaried people. ClearTax GST for businesses. ClearTax Invest for mutual funds." };
const GST_PRICING: SubjectPage = { kind: "pricing", url: "https://cleartax.in/gst/pricing", text: "Pricing\nPlans for every business" };
const FILING_PRICING: SubjectPage = { kind: "pricing", url: "https://cleartax.in/s/pricing", text: "Pricing | ClearTax\nPlans for every taxpayer" };

describe("which products a company sells, from its pages", () => {
  it("names the products that a page gives with the company's brand, one of each", () => {
    expect(productsNamed(CLEARTAX_BRAND, [FILING_HOME.text, "ClearTax GST again. ClearTax Income again."])).toEqual(["ClearTax ITR", "ClearTax Income", "ClearTax GST", "ClearTax Invest"]);
  });

  it("does not take a verb or a common word after the brand for a product", () => {
    expect(productsNamed({ product: "Avoma", company: "Avoma", domain: "avoma.com", idea: IDEA }, ["Avoma accelerates growth. Avoma is built for teams. Avoma Platform for sales teams."])).toEqual([]);
  });

  it("does not take a page of the site, as a menu or a footer names it, for a product", () => {
    const gong: ProductSubject = { product: "Gong.io", company: "Gong", domain: "gong.io", idea: IDEA };
    expect(productsNamed(gong, ["Gong Academy\nGong Community\nGong Careers\nGong Labs\nGong Engage for sales teams"])).toEqual(["Gong Engage"]);
    expect(sellsSeveral(gong, ["Gong Academy\nGong Community\nGong Engage"])).toBe(false);
  });

  it("says a company sells several when its pages name two or more", () => {
    expect(sellsSeveral(CLEARTAX_BRAND, [FILING_HOME.text])).toBe(true);
    expect(sellsSeveral(CLEARTAX_BRAND, ["ClearTax GST is billing software."])).toBe(false);
  });

  it("knows a product named only by its company", () => {
    expect(namedByCompany(CLEARTAX_BRAND)).toBe(true);
    expect(namedByCompany({ ...CLEARTAX_BRAND, product: "ClearTax GST" })).toBe(false);
    expect(namedByCompany({ product: "Gong.io", company: "Gong", domain: "gong.io", idea: IDEA })).toBe(true);
  });
});

describe("whether a price may cover several products", () => {
  const pages = [FILING_HOME, FILING_PRICING, GST_PRICING];

  it("does, for a brand-named product whose company sells several and whose page does not name the product", () => {
    expect(mayCoverSeveral(CLEARTAX_BRAND, pages, FILING_PRICING, "Basic")).toBe(true);
    expect(mayCoverSeveral(CLEARTAX_BRAND, pages, FILING_HOME, "Premium")).toBe(true);
  });

  it("does not, when the page's address, title or description names the product, or the plan's name does", () => {
    expect(mayCoverSeveral(CLEARTAX_BRAND, pages, GST_PRICING, "Basic")).toBe(false);
    expect(mayCoverSeveral(CLEARTAX_BRAND, pages, { kind: "pricing", url: "https://cleartax.in/p", text: "Billing software | ClearTax\nPlans" }, "Basic")).toBe(false);
    expect(mayCoverSeveral(CLEARTAX_BRAND, pages, FILING_PRICING, "GST Basic")).toBe(false);
  });

  it("does not, for a company whose pages name one product only", () => {
    const one = [{ kind: "home", url: "https://cleartax.in/", text: "ClearTax GST is billing software." }, FILING_PRICING];
    expect(mayCoverSeveral(CLEARTAX_BRAND, one, FILING_PRICING, "Basic")).toBe(false);
  });

  it("does not, for a product that is a named line of its company (RR-45 judges those)", () => {
    expect(mayCoverSeveral({ ...CLEARTAX_BRAND, product: "ClearTax GST" }, pages, FILING_PRICING, "Basic")).toBe(false);
  });
});

describe("the mark in the report", () => {
  /** Acme's pages name two products of its own; its pricing page names none of the idea's words. */
  const several = () => {
    const run = readRun();
    const acme = "acme.example.com";
    const pages = run.evidence!.pages;
    return {
      ...run,
      evidence: { ...run.evidence!, pages: { ...pages, [acme]: { ...pages[acme], pages: [page(acme, { kind: "home", url: `https://${acme}/`, text: "Acme\nAcme Engage for sales. Acme Forecast for managers." }), ...pages[acme].pages] } }, lessons: LESSONS },
    };
  };

  it("is on the row of a competitor whose price may cover several products, and only there", () => {
    const report = assembleReport(several());
    expect(report.pricing.find((r) => r.competitor === "Acme")?.severalProducts).toBe(true);
    expect(report.pricing.find((r) => r.competitor === "Bolt")?.severalProducts).toBeUndefined();
  });

  it("is not there when the company's pages name one product, so that a report like the one before this round is the same", () => {
    const report = assembleReport({ ...readRun(), evidence: { ...readRun().evidence!, lessons: LESSONS } });
    for (const row of report.pricing) expect(row.severalProducts).toBeUndefined();
  });

  it("is not there when the plan's own name names the product", () => {
    const run = several();
    const acme = "acme.example.com";
    const facts = run.evidence.facts[acme];
    const named = { ...run, evidence: { ...run.evidence, facts: { ...run.evidence.facts, [acme]: { ...facts, claims: facts.claims.map((c) => (c.field === "plan" ? { ...c, plan: "Invoicing Pro" } : c)) } } } };
    expect(assembleReport(named).pricing.find((r) => r.competitor === "Acme")?.severalProducts).toBeUndefined();
  });

  it("is kept in the saved file and read back, and an older file without it still opens", () => {
    const report = assembleReport(several());
    const opened = parseReportFile(exportReportJson(report, new Date("2026-12-16T00:00:00Z")));
    expect(opened.ok && opened.report.pricing.find((r) => r.competitor === "Acme")?.severalProducts).toBe(true);
    const old = JSON.parse(exportReportJson(assembleReport({ ...readRun(), evidence: { ...readRun().evidence!, lessons: LESSONS } }), new Date("2026-12-16T00:00:00Z")));
    expect(parseReportFile(JSON.stringify(old)).ok).toBe(true);
  });

  it("is said in the Markdown, beside the price", () => {
    const text = reportToMarkdown(assembleReport(several()));
    expect(text).toContain(REPORT_VIEW.severalProducts);
    expect(reportToMarkdown(assembleReport({ ...readRun(), evidence: { ...readRun().evidence!, lessons: LESSONS } }))).not.toContain(REPORT_VIEW.severalProducts);
  });
});
