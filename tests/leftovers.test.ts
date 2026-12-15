import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { SavedText, Tag } from "@/lib/day0/types";
import { countVoice } from "@/lib/day0/voice";
import { entryPriceOf, forOtherCustomers } from "@/lib/brief/money";
import { languageOfQuote } from "@/lib/report/evidence";
import { parseReportFile } from "@/lib/report/file";
import { reportToMarkdown } from "@/lib/report/markdown";
import { sampleFile } from "@/lib/samples/list";
import type { Report } from "@/lib/report/types";
import { rolesAreCompanys } from "@/lib/report/assemble";
import { withCompanyRolesSaid } from "@/lib/samples/careersFit";
import { withQuoteLanguages } from "@/lib/samples/languageFit";
import { otherNameComments, withoutOtherNameComments, type SavedVoice } from "@/lib/samples/commentFit";
import { namesAnotherLine } from "@/lib/facts/fit";
import { categoryWords, isAboutProduct } from "@/lib/voice/about";

// RR-49: the five things RR-46 saw and left as they were. Every text here is invented, in the shape of what the saved samples held.

describe("1. a comment about another product with the same name", () => {
  const IDEA = "An app that records sales calls and meetings, writes the notes and lists the action items.";
  const CHORUS = { name: "Chorus", domain: "chorus.ai" };
  const words = categoryWords(IDEA, "Chorus records sales calls for revenue teams.", CHORUS);
  const about = (text: string, storyTitle?: string) => isAboutProduct({ text, storyTitle }, CHORUS, words);

  it("is not counted when it only uses the name", () => {
    expect(about("Motivation for combining Chorus and SlateDB for NFS: durable storage that is cheap and fast.")).toBe(false);
    expect(about("The largest fibre provider here is Chorus, with a few that are very localised.")).toBe(false);
  });

  it("is counted when it names the product's address, or the name beside a word of the idea", () => {
    expect(about("We moved our sales calls to Chorus and the notes are good.")).toBe(true);
    expect(about("Skills: Salesforce, Zoominfo, Chorus.ai Analytics")).toBe(true);
  });

  it("is counted when its thread's title is about the product", () => {
    const title = "Chorus.ai, the call recorder, is acquired";
    expect(about("They never fixed the login.")).toBe(false);
    expect(about("They never fixed the login.", title)).toBe(true);
    expect(about("They never fixed the login.", "Combining Chorus and SlateDB for NFS")).toBe(false);
  });

  it("is counted when a name of two words or more is written in full", () => {
    const books = { name: "Zoho Books", domain: "zoho.com" };
    const w = categoryWords("GST billing and invoicing for shops", "", books);
    expect(isAboutProduct({ text: "Zoho Books is an alternative to Wave in Europe." }, books, w)).toBe(true);
    expect(isAboutProduct({ text: "My zoho books are in a pile on the shelf" }, books, w)).toBe(true);
    expect(isAboutProduct({ text: "I use Zoho for mail." }, books, w)).toBe(false);
  });

  const text = (n: number, body: string): SavedText => ({ id: `hn-${n}`, url: `https://news.ycombinator.com/item?id=${n}`, text: body, body, rating: null, date: `2026-10-0${n}T00:00:00Z` });
  const tags = (ids: number[]): Tag[] => ids.map((n) => ({ textId: `hn-${n}`, topics: ["integrations"], sentiment: "positive", about: true }));
  const texts = [text(1, "We moved our sales calls to Chorus and the notes are good."), text(2, "Combining Chorus and SlateDB for NFS is a neat idea."), text(3, "Look at the [link removed] for Chorus."), text(4, "The Chorus fibre network reached our street.")];
  const saved: SavedVoice = { company: "Chorus.ai", domain: "chorus.ai", audience: "Chorus records sales calls.", texts, tags: tags([1, 2, 3, 4]) };
  const counts = countVoice("hn", "Chorus", texts, saved.tags, "2026-12-06T00:00:00Z");
  const report = {
    idea: IDEA,
    createdAt: "2026-12-07T00:00:00Z",
    lessons: [],
    market: { players: [], summary: [] },
    voice: [{ competitor: "Chorus", counts: [counts], whyPay: [], whyLeave: [], apps: [], noApp: [], notes: [] }],
    counted: [{ id: "n001", competitor: "Chorus", text: "Chorus: 4 Hacker News comments about the product were tagged (only 4 texts). By topic: 4 about integrations. By tone: 0 negative, 0 mixed and 4 positive." }],
  } as unknown as Report;

  it("is found among saved texts, and a text that had a link is kept, since the link was not saved", () => {
    expect(otherNameComments("Chorus", saved, IDEA)).toEqual(["hn-2", "hn-4"]);
  });

  it("is counted again from the saved tags, as set aside by code, with its sentence", () => {
    const out = withoutOtherNameComments(report, { Chorus: saved });
    expect(out.setAside.map((c) => c.id)).toEqual(["hn-2", "hn-4"]);
    expect(out.report.voice[0].counts[0]).toMatchObject({ read: 4, tagged: 2, notAbout: 2, byCode: 2 });
    expect(out.report.counted[0].text).toBe("Chorus: 2 Hacker News comments about the product were tagged (only 2 texts). By tone: 0 negative, 0 mixed and 2 positive.");
    // Fewer than 5 comments are counted by no topic (RR-14), so the sentence has none.
  });

  it("stops for a person when a lesson cites the sentence that changes", () => {
    const cited = { ...report, lessons: [{ id: "l1", kind: "price", text: "x", claimIds: ["n001"] }] } as unknown as Report;
    expect(() => withoutOtherNameComments(cited, { Chorus: saved })).toThrow(/stop and look/);
  });

  it("stops when the saved counts cannot be made again from the saved tags", () => {
    expect(() => withoutOtherNameComments(report, { Chorus: { ...saved, tags: tags([1, 2]) } })).toThrow(/cannot be made again/);
  });

  it("changes nothing when every comment is about the product", () => {
    const fine = { ...saved, texts: texts.slice(0, 1), tags: tags([1]) };
    const one = { ...report, voice: [{ ...report.voice[0], counts: [countVoice("hn", "Chorus", fine.texts, fine.tags, "2026-12-06T00:00:00Z")] }] } as Report;
    expect(withoutOtherNameComments(one, { Chorus: fine }).report).toBe(one);
  });
});

describe("2. an entry price for another kind of customer", () => {
  const plan = (id: string, text: string, quote: string) => ({ id, text, competitor: "Busy GST", sourceUrl: "https://busy.example.com/pricing/", quote, capturedAt: "2026-12-07T00:00:00Z", kind: "fact" as const });
  const basic = plan("c039", "The Basic plan costs ₹11,000.", "Basic Billing, Accounting for Non-GST Business ₹11,000");
  const enterprise = plan("c040", "The Enterprise plan costs ₹22,000.", "Enterprise Tailored for Multi Branch Operations ₹22,000");

  it("is not the entry price: the next plan that fits is", () => {
    expect(entryPriceOf([basic, enterprise], "₹")).toMatchObject({ claimId: "c040", value: 22000 });
    expect(entryPriceOf([enterprise, basic], "₹")).toMatchObject({ claimId: "c040" });
  });

  it("leaves no entry price when every plan is for other customers", () => {
    expect(entryPriceOf([basic], "₹")).toBeNull();
  });

  it("is told by the words 'for non' and 'not for' only", () => {
    expect(forOtherCustomers(basic)).toBe(true);
    expect(forOtherCustomers({ quote: "Starter, not for teams ₹500" })).toBe(true);
    expect(forOtherCustomers(enterprise)).toBe(false);
    expect(forOtherCustomers({ quote: "Basic for small shops ₹11,000" })).toBe(false);
    expect(forOtherCustomers({ quote: "Free for nonprofits $0" })).toBe(true);
  });
});

describe("3. a quote from a page in another language", () => {
  const pages = [
    { url: "https://books.example.com/de/", text: "Leistungsstarke Finanzplattform", lang: "de" },
    { url: "https://books.example.com/in/", text: "Powerful finance platform", lang: "en-IN" },
    { url: "https://books.example.com/x/", text: "Platform", lang: "" },
  ];

  it("says its language, as the page said it, and says nothing for English or for a page that does not say", () => {
    expect(languageOfQuote(pages, pages[0].url)).toEqual({ quoteLanguage: "German" });
    expect(languageOfQuote(pages, pages[1].url)).toEqual({});
    expect(languageOfQuote(pages, pages[2].url)).toEqual({});
    expect(languageOfQuote(undefined, pages[0].url)).toEqual({});
  });

  const claim = (id: string, sourceUrl: string) => ({ id, text: "Zoho Books is designed for growing businesses.", competitor: "Zoho Books", sourceUrl, quote: "Leistungsstarke Finanzplattform", capturedAt: "2026-12-07T00:00:00Z", kind: "fact" as const });
  const german = claim("c006", pages[0].url);
  const report = { claims: [german, claim("c007", pages[1].url)], positioning: [{ competitor: "Zoho Books", audience: german, promise: null, changes: [], notFound: [] }] } as unknown as Report;
  const saved = { "Zoho Books": { company: "Zoho", pages: pages.map((p) => ({ ...p, kind: "home", capturedAt: "2026-12-07T00:00:00Z", fromArchive: false, signature: "" })) as never } };

  it("is added to every copy of the claim in a saved report, and to no other", () => {
    const out = withQuoteLanguages(report, saved);
    expect(out.noted).toEqual([{ id: "c006", competitor: "Zoho Books", language: "German" }]);
    expect(out.report.claims.map((c) => c.quoteLanguage)).toEqual(["German", undefined]);
    expect(out.report.positioning[0].audience?.quoteLanguage).toBe("German");
    // Run again, it changes nothing more.
    expect(withQuoteLanguages(out.report, saved).report).toEqual(out.report);
  });

  it("is said in the saved India sample, on the screen's claim and in the Markdown copy", () => {
    const opened = parseReportFile(readFileSync(`public${sampleFile("in-gst-billing")}`, "utf8"));
    if (!opened.ok) throw new Error(opened.message);
    const german = opened.report.claims.filter((c) => c.quoteLanguage);
    expect(german.map((c) => [c.id, c.competitor, c.quoteLanguage])).toEqual([["c006", "Zoho Books", "German"]]);
    expect(reportToMarkdown(opened.report)).toContain("the quote is in German");
  });
});

describe("4. open roles that are the whole company's", () => {
  const role = { title: "Engineer", team: "Engineering", quote: "Engineer - Remote" };
  const row = (competitor: string, roles = [role]) => ({ competitor, motion: "unknown", freeTrial: "unknown", demoCall: "unknown", openRoles: [], roles, notes: ["Read the careers page."] });
  const report = {
    idea: "A GST billing app for shops in India.",
    competitors: [{ name: "ClearTax GST", domain: "cleartax.in", reason: "" }, { name: "Avoma", domain: "avoma.com", reason: "" }, { name: "Zoho Books", domain: "zoho.com", reason: "" }],
    selling: [row("ClearTax GST"), row("Avoma"), row("Zoho Books", [])],
  } as unknown as Report;
  const saved = { "ClearTax GST": { company: "ClearTax" }, Avoma: { company: "Avoma" }, "Zoho Books": { company: "Zoho" } };

  it("is said plainly for a product that is one line of its company, when roles were counted", () => {
    const out = withCompanyRolesSaid(report, saved);
    expect(out.noted).toEqual(["ClearTax GST"]);
    expect(out.report.selling[0].notes).toEqual(["Read the careers page.", "These open roles are the whole company's: the careers page belongs to ClearTax, not to ClearTax GST."]);
    expect(rolesAreCompanys("ClearTax GST", "ClearTax")).toBe(out.report.selling[0].notes?.[1]);
  });

  it("is not said for a product that is its company, or when no role was counted, and only once", () => {
    const out = withCompanyRolesSaid(report, saved);
    expect(out.report.selling[1].notes).toEqual(["Read the careers page."]);
    expect(out.report.selling[2].notes).toEqual(["Read the careers page."]);
    expect(withCompanyRolesSaid(out.report, saved).noted).toEqual([]);
  });
});

describe("5. a comment that praises another product of the same company", () => {
  const BOOKS = { product: "Zoho Books", company: "Zoho", domain: "zoho.com", idea: "GST billing and invoicing for shops in India." };
  const target = { name: "Zoho Books", domain: "zoho.com", company: "Zoho" };
  const words = categoryWords(BOOKS.idea, "", target);

  it("is told by the company's name followed by a word that is not this product's", () => {
    expect(namesAnotherLine("Zoho invoice is a good one: [link removed]", BOOKS)).toBe(true);
    expect(namesAnotherLine("We moved to Zoho CRM last year.", BOOKS)).toBe(true);
    expect(namesAnotherLine("Zoho Books is an alternative to Wave in Europe.", BOOKS)).toBe(false);
    expect(namesAnotherLine("Zoho Books is cheaper than Zoho Invoice.", BOOKS)).toBe(false);
    expect(namesAnotherLine("Zoho is dirt cheap, and good for small shops.", BOOKS)).toBe(false);
    expect(namesAnotherLine("Nothing here.", BOOKS)).toBe(false);
  });

  it("is asked only of a product that is one named line of its company", () => {
    expect(namesAnotherLine("Avoma notes are good, and Avoma is not Otter.", { product: "Avoma", company: "Avoma", domain: "avoma.com", idea: "x" })).toBe(false);
    expect(namesAnotherLine("Xero payroll is slow.", { product: "Xero Accounting", company: "Xero", domain: "xero.com", idea: "x" })).toBe(false);
  });

  it("is not about this product, even when it links to the company's site", () => {
    expect(isAboutProduct({ text: "Zoho invoice is a good one", links: ["https://www.zoho.com/invoice/"] }, target, words)).toBe(false);
    expect(isAboutProduct({ text: "Zoho Books and Zoho invoice are both fine", links: [] }, target, words)).toBe(true);
    // Without the company given, as in the checks that have none, the comment is judged as before.
    expect(isAboutProduct({ text: "Zoho invoice is a good one", links: ["https://www.zoho.com/invoice/"] }, { name: "Zoho Books", domain: "zoho.com" }, words)).toBe(true);
  });

  it("is found among saved comments even when it had a link, and a comment that names the product is kept", () => {
    const text = (n: number, body: string): SavedText => ({ id: `hn-${n}`, url: `https://news.ycombinator.com/item?id=${n}`, text: body, body, rating: null, date: `2026-10-0${n}T00:00:00Z` });
    const saved: SavedVoice = { company: "Zoho", domain: "zoho.com", audience: "", tags: [], texts: [text(1, "Zoho invoice is a good one: [link removed]"), text(2, "Zoho Books worked for our GST returns: [link removed]")] };
    expect(otherNameComments("Zoho Books", saved, BOOKS.idea)).toEqual(["hn-1"]);
  });
});
