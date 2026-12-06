import type { FactClaim, FactsOutcome, PageRecord } from "@/lib/facts/types";
import type { HistoryChange, HistoryOutcome } from "@/lib/history/types";
import type { LessonsResult } from "@/lib/report/lessons";
import type { VoiceCounts } from "@/lib/report/types";
import { newRun } from "@/lib/run/runner";
import type { RunRecord } from "@/lib/run/types";
import type { VoiceRead, VoiceTagged } from "@/lib/voice/types";

// A report in progress that has every step before "Check the evidence" done, for two invented competitors: the same invented world in every test of the report.

export const NOW = Date.parse("2026-12-06T12:00:00Z");

const PRICING_TEXT = "Plans\nPro $19 per user per month\nStart a free trial\nFree plan for one user\nBuilt for small shops";

export const page = (domain: string, over: Partial<PageRecord> = {}): PageRecord => ({ kind: "pricing", url: `https://${domain}/pricing`, capturedAt: "2026-12-06T10:00:00.000Z", text: PRICING_TEXT, fromArchive: false, lang: "en", ...over });

const fact = (domain: string, over: Partial<FactClaim> = {}): FactClaim => ({
  field: "plan",
  text: "The Pro plan costs $19 a user a month.",
  plan: "Pro",
  quote: "Pro $19 per user per month",
  sourceUrl: `https://${domain}/pricing`,
  capturedAt: "2026-12-06T10:00:00.000Z",
  page: "pricing",
  fromArchive: false,
  lines: [2, 2],
  kind: "fact",
  ...over,
});

const factsOf = (name: string, domain: string, claims: FactClaim[], notFound: FactsOutcome["notFound"] = []): FactsOutcome => ({
  competitor: name,
  domain,
  claims,
  notFound,
  dropped: [],
  counts: { aiClaims: claims.length + 1, refusedByCode: 1, movedToNotFound: 0, support: { yes: claims.length, partly: 0, no: 0, unanswered: 0 }, kept: claims.length },
  notes: [],
});

const change = (domain: string, over: Partial<HistoryChange> = {}): HistoryChange => ({
  kind: "price",
  text: "Pro went from $15 to $19 a user a month.",
  plan: "Pro",
  page: "pricing",
  before: { quote: "Pro $15 per user per month", sourceUrl: `https://web.archive.org/web/20250601000000/https://${domain}/pricing`, capturedAt: "2025-06-01T00:00:00Z", fromArchive: true, lines: [2, 2] },
  after: { quote: "Pro $19 per user per month", sourceUrl: `https://${domain}/pricing`, capturedAt: "2026-12-06T10:00:00Z", fromArchive: false, lines: [2, 2] },
  ...over,
});

const historyOf = (name: string, domain: string, changes: HistoryChange[]): HistoryOutcome => ({
  competitor: name,
  domain,
  result: changes.length ? "changes" : "unchanged",
  summary: changes.length ? "1 change found." : "No change was found.",
  changes,
  held: [],
  dropped: [],
  copies: [{ page: "pricing", capturedAt: "2025-06-01T00:00:00Z", url: `https://web.archive.org/web/20250601000000/https://${domain}/pricing`, fromArchive: true }],
  counts: { aiChanges: changes.length, refusedByCode: 0, held: 0, kept: changes.length, pairs: 2, pairsChanged: 1, pairsAsked: 1 },
  notes: [],
});

export const VOICE_COUNTS: VoiceCounts = {
  source: "appstore",
  read: 100,
  tagged: 50,
  notAbout: 0,
  untagged: 0,
  notTagged: 50,
  sentiments: { positive: 20, mixed: 5, negative: 25 },
  topics: [
    { topic: "bugs", count: 16, lowStar: 15, examples: [{ id: "ex1", text: "Bugs: the app crashes", competitor: "Acme", sourceUrl: "https://apps.apple.com/us/app/id1?see-all=reviews#review-1", quote: "It keeps crashing on my phone.", capturedAt: "2026-11-01T10:00:00Z", kind: "fact" }] },
    { topic: "ease of use", count: 21, lowStar: 6, examples: [] },
  ],
};

const readOf = (name: string, domain: string, withApp: boolean): VoiceRead => ({
  competitor: name,
  domain,
  apps: withApp ? [{ country: "US", id: 1, name: `${name}: Invoices`, seller: `${name} Inc.`, matchedBy: "domain", reviewsUrl: "https://apps.apple.com/us/app/id1?see-all=reviews", read: 100 }] : [],
  noApp: withApp ? [] : [{ country: "US", reason: "no app that is clearly theirs was found" }],
  texts: [],
  notes: [],
});

export const LESSONS: LessonsResult = {
  lessons: [
    { id: "l1", kind: "gap", text: "Acme's Pro plan is $19 and 16 of its reviews are about bugs, so price below it and fix the bugs.", claimIds: ["c001", "n002"] },
    { id: "l2", kind: "copy", text: "Acme shows a free trial, a reading, so offer one too.", claimIds: ["c001", "c003"] },
  ],
  rejected: [{ text: "Focus on user experience.", reasons: ["it cites fewer than 2 ids from the list"] }],
  written: 3,
  rewritten: false,
  rewriteNote: null,
  players: [{ competitor: "Acme", role: "leader", claimIds: ["c001"] }, { competitor: "Bolt", role: null, claimIds: [] }],
  summary: [{ text: "Acme moved a price up.", claimIds: ["n001"] }],
  summaryDropped: 0,
  shownIds: ["c001", "c002", "c003", "c004", "c005", "n001", "n002", "n003", "n004", "n005"],
};

/** Two competitors confirmed and read, up to and including the tags; nothing of the last three steps. */
export function readRun(mode: "full" | "brief" = "full"): RunRecord {
  const run = newRun({ id: "report-run", idea: "An invoicing app for small shops that sell on credit.", countries: ["US"], mode, now: NOW });
  const done = (tokens = 0, usage?: RunRecord["steps"]["propose"]["usage"]) => ({ status: "done" as const, startedAt: NOW, finishedAt: NOW, message: "", sources: [], tokens, ...(usage ? { usage } : {}) });
  const acme = "acme.example.com";
  const bolt = "bolt.example.com";
  const voice: VoiceTagged = { competitor: "Acme", domain: acme, tags: [], batches: { tried: [], failed: [] }, done: true, counts: [VOICE_COUNTS], notes: [] };
  return {
    ...run,
    steps: {
      ...run.steps,
      propose: done(2_000, { "openai/gpt-oss-120b": { calls: 1, promptTokens: 1_500, completionTokens: 500 } }),
      confirm: done(),
      pages: done(),
      history: done(1_000, { "openai/gpt-oss-120b": { calls: 2, promptTokens: 700, completionTokens: 300 } }),
      facts: done(3_000, { "qwen/qwen3.8-27b": { calls: 2, promptTokens: 2_000, completionTokens: 500 }, "openai/gpt-oss-20b": { calls: 2, promptTokens: 400, completionTokens: 100 } }),
      reviews: done(),
      offer: done(),
      selling: done(),
      tags: done(1_000, { "openai/gpt-oss-20b": { calls: 3, promptTokens: 700, completionTokens: 300 } }),
    },
    confirmed: [
      { company: "Acme Inc.", product: "Acme", domain: acme, productPage: `https://${acme}/`, reason: "Invoicing for small shops." },
      { company: "Bolt Ltd", product: "Bolt", domain: bolt, productPage: `https://${bolt}/`, reason: "Billing for traders." },
    ],
    evidence: {
      pages: { [acme]: { domain: acme, pages: [page(acme)], notes: [] }, [bolt]: { domain: bolt, pages: [page(bolt, { text: "Plans\nBolt $9 per month" })], notes: ["Bolt: its robots.txt asks us not to read the product page."] } },
      facts: {
        [acme]: factsOf("Acme", acme, [
          fact(acme),
          fact(acme, { field: "free_tier", text: "There is a free plan for one user.", plan: undefined, quote: "Free plan for one user", lines: [4, 4] }),
          fact(acme, { field: "trial", text: "A free trial is offered.", plan: undefined, quote: "Start a free trial", lines: [3, 3], kind: "reading" }),
          fact(acme, { field: "audience", text: "It is built for small shops.", plan: undefined, quote: "Built for small shops", lines: [5, 5] }),
        ]),
        [bolt]: factsOf("Bolt", bolt, [fact(bolt, { text: "Bolt's plan costs $9 a month.", plan: "Bolt", quote: "Bolt $9 per month" })], [{ what: "a free plan", text: "Not found on the pages read: a free plan (pricing page, read on 6 December 2026)." }]),
      },
      history: { [acme]: historyOf("Acme", acme, [change(acme)]), [bolt]: historyOf("Bolt", bolt, []) },
      reviews: { [acme]: readOf("Acme", acme, true), [bolt]: readOf("Bolt", bolt, false) },
      voice: { [acme]: voice },
    },
  };
}

// ── The offer and how they sell (RR-06, part C): the same invented world, with the two steps done ──────────────────────────────────────────────────────────

const productText = (lines: string[]) => ["Features", ...lines].join("\n");
const ACME_PRODUCT = productText(["Call recording for every call", "Team folders to share calls", "Invoice reminders by email", "Sign up and pay online or talk to sales", "Book a demo with our team"]);
const BOLT_PRODUCT = productText(["Call recording on every plan", "Payment links for customers"]);
export const ACME_CAREERS = "Careers at Acme\nEngineering\nSenior Backend Engineer\nFrontend Engineer\nSales\nAccount Executive";

const feature = (domain: string, name: string, text: string, quote: string, line: number, kind: "fact" | "reading" = "fact") => ({
  name,
  text,
  quote,
  sourceUrl: `https://${domain}/product`,
  capturedAt: "2026-12-06T10:00:00.000Z",
  page: "product" as const,
  fromArchive: false,
  lines: [line, line] as [number, number],
  kind,
});

const offerOf = (competitor: string, domain: string, claims: ReturnType<typeof feature>[], dropped = 0) => ({
  competitor,
  domain,
  claims,
  dropped: [],
  counts: { aiClaims: claims.length + dropped, refusedByCode: dropped > 0 ? 1 : 0, movedToNotFound: 0, support: { yes: claims.length, partly: 0, no: Math.max(dropped - 1, 0), unanswered: 0 }, kept: claims.length },
  notes: [],
});

/** The report in progress with the offer and how they sell found: Acme lists 3 features and has a careers page with 3 roles; Bolt lists 2 and has no careers page. */
export function readRunWithOfferAndSelling(): RunRecord {
  const run = readRun();
  const acme = "acme.example.com";
  const bolt = "bolt.example.com";
  const evidence = run.evidence!;
  const acmeFacts = evidence.facts[acme];
  return {
    ...run,
    evidence: {
      ...evidence,
      pages: {
        [acme]: { ...evidence.pages[acme], pages: [...evidence.pages[acme].pages, page(acme, { kind: "product", url: `https://${acme}/product`, text: ACME_PRODUCT })] },
        [bolt]: { ...evidence.pages[bolt], pages: [...evidence.pages[bolt].pages, page(bolt, { kind: "product", url: `https://${bolt}/product`, text: BOLT_PRODUCT })] },
      },
      facts: {
        ...evidence.facts,
        [acme]: {
          ...acmeFacts,
          claims: [
            ...acmeFacts.claims,
            fact(acme, { field: "sales_motion", text: "Anyone can sign up and pay online, or talk to sales.", plan: undefined, quote: "Sign up and pay online or talk to sales", sourceUrl: `https://${acme}/product`, page: "product", lines: [5, 5] }),
            fact(acme, { field: "sales_motion", text: "Customers can book a demo.", plan: undefined, quote: "Book a demo with our team", sourceUrl: `https://${acme}/product`, page: "product", lines: [6, 6] }),
          ],
        },
      },
      offer: {
        [acme]: offerOf("Acme", acme, [
          feature(acme, "call recording", "It records every call.", "Call recording for every call", 2),
          feature(acme, "team folders", "It lets a team share calls.", "Team folders to share calls", 3, "reading"),
          feature(acme, "invoice reminders", "It sends invoice reminders by email.", "Invoice reminders by email", 4),
        ], 2),
        [bolt]: offerOf("Bolt", bolt, [feature(bolt, "call recording", "It records calls on every plan.", "Call recording on every plan", 2), feature(bolt, "payment links", "It makes payment links for customers.", "Payment links for customers", 3)]),
      },
      selling: {
        [acme]: {
          competitor: "Acme",
          domain: acme,
          page: { url: `https://${acme}/careers`, capturedAt: "2026-12-06T10:30:00.000Z", text: ACME_CAREERS },
          roles: [
            { title: "Senior Backend Engineer", team: "Engineering", quote: "Senior Backend Engineer" },
            { title: "Frontend Engineer", team: "Engineering", quote: "Frontend Engineer" },
            { title: "Account Executive", team: "Sales", quote: "Account Executive" },
          ],
          dropped: [{ title: "Chief Executive", reason: "the title is not in the line it names" }],
          counts: { aiRoles: 4, refusedByCode: 1, kept: 3 },
          notes: [],
        },
        [bolt]: { competitor: "Bolt", domain: bolt, page: null, roles: [], dropped: [], counts: { aiRoles: 0, refusedByCode: 0, kept: 0 }, notes: ["No careers page was found. The links of the home page, /careers, /jobs and /about/careers were tried."] },
      },
    },
  };
}
