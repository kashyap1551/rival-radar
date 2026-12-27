import type { FactClaim, FactsOutcome, PageRecord } from "@/lib/facts/types";
import type { HistoryChange, HistoryOutcome } from "@/lib/history/types";
import type { OfferOutcome } from "@/lib/offer/types";
import { assembleReport } from "@/lib/report/assemble";
import { exportReportJson } from "@/lib/report/file";
import type { LessonsResult } from "@/lib/report/lessons";
import type { Report, Topic, VoiceCounts } from "@/lib/report/types";
import { newRun } from "@/lib/run/runner";
import type { RunRecord } from "@/lib/run/types";
import type { SellingOutcome } from "@/lib/selling/types";
import type { VoiceRead, VoiceTagged } from "@/lib/voice/types";

// Three invented reports in the saved format (the night plan of 27 December 2026): one with rich evidence, one where almost nothing could be read, and one whose
// evidence contradicts itself. Every company, person and address is invented and uses the reserved addresses. They go through the same assembler as a real report,
// so code does its own counting and checking.

export const INVENTED_NOW = Date.parse("2026-12-20T12:00:00Z");
const AT = "2026-12-20T10:00:00.000Z";

type Spec = {
  name: string;
  domain: string;
  /** Claims the pages hold; the quote of each is written into its page, so that the verifier finds it. */
  audience?: [text: string, quote: string];
  promise?: [text: string, quote: string];
  plans?: { plan: string; text: string; quote: string }[];
  free?: [text: string, quote: string];
  trial?: [text: string, quote: string];
  motion?: [text: string, quote: string];
  changes?: { kind: HistoryChange["kind"]; text: string; before: string; after: string; on: [string, string] }[];
  features?: [name: string, text: string, quote: string][];
  roles?: [title: string, team: string][];
  voice?: { read: number; tagged: number; topics: [topic: Topic, count: number, lowStar: number][]; example?: string };
  /** Nothing at all could be read, and why. */
  unreadable?: string;
  notes?: string[];
};

const urlOf = (domain: string, kind: "home" | "product" | "pricing") => `https://${domain}/${kind === "home" ? "" : kind}`;

function pagesOf(spec: Spec): PageRecord[] {
  if (spec.unreadable) return [];
  const text = (parts: (string | undefined)[]) => parts.filter(Boolean).join("\n");
  const home = text([spec.audience?.[1], spec.promise?.[1], spec.motion?.[1]]);
  const pricing = text([...(spec.plans ?? []).map((p) => p.quote), spec.free?.[1], spec.trial?.[1], "Plans"]);
  const product = text([...(spec.features ?? []).map((f) => f[2]), "Features"]);
  return [
    { kind: "home", url: urlOf(spec.domain, "home"), capturedAt: AT, text: home || "Home", fromArchive: false, lang: "en" },
    { kind: "product", url: urlOf(spec.domain, "product"), capturedAt: AT, text: product, fromArchive: false, lang: "en" },
    { kind: "pricing", url: urlOf(spec.domain, "pricing"), capturedAt: AT, text: pricing, fromArchive: false, lang: "en" },
  ];
}

function factsOf(spec: Spec): FactsOutcome {
  const claim = (field: FactClaim["field"], [text, quote]: [string, string], page: "home" | "product" | "pricing", plan?: string): FactClaim => ({
    field,
    text,
    ...(plan ? { plan } : {}),
    quote,
    sourceUrl: urlOf(spec.domain, page),
    capturedAt: AT,
    page,
    fromArchive: false,
    lines: [1, 1],
    kind: "fact",
  });
  const claims: FactClaim[] = spec.unreadable
    ? []
    : [
        ...(spec.audience ? [claim("audience", spec.audience, "home")] : []),
        ...(spec.promise ? [claim("promise", spec.promise, "home")] : []),
        ...(spec.plans ?? []).map((p) => claim("plan", [p.text, p.quote], "pricing", p.plan)),
        ...(spec.free ? [claim("free_tier", spec.free, "pricing")] : []),
        ...(spec.trial ? [claim("trial", spec.trial, "pricing")] : []),
        ...(spec.motion ? [claim("sales_motion", spec.motion, "home")] : []),
      ];
  const missing = spec.unreadable
    ? []
    : [
        ...(spec.free ? [] : [{ what: "a free plan", text: "Not found on the pages read: a free plan (pricing page, read on 20 December 2026)." }]),
        ...(spec.trial ? [] : [{ what: "a free trial", text: "Not found on the pages read: a free trial (pricing page, read on 20 December 2026)." }]),
      ];
  return { competitor: spec.name, domain: spec.domain, claims, notFound: missing, dropped: [], counts: { aiClaims: claims.length, refusedByCode: 0, movedToNotFound: 0, support: { yes: claims.length, partly: 0, no: 0, unanswered: 0 }, kept: claims.length }, notes: [] };
}

function historyOf(spec: Spec): HistoryOutcome {
  const changes: HistoryChange[] = (spec.changes ?? []).map((c) => {
    const page = c.kind === "promise" || c.kind === "audience" ? "home" : "pricing";
    const archive = (day: string) => `https://web.archive.org/web/${day.replaceAll("-", "")}000000/${urlOf(spec.domain, page)}`;
    const side = (day: string, quote: string) => ({ quote, sourceUrl: archive(day), capturedAt: `${day}T00:00:00Z`, fromArchive: true, lines: [1, 1] as [number, number] });
    return { kind: c.kind, text: c.text, page, before: side(c.on[0], c.before), after: side(c.on[1], c.after) };
  });
  const copies = changes.flatMap((c) => [c.before, c.after].map((s) => ({ page: c.page, capturedAt: s.capturedAt, url: s.sourceUrl, fromArchive: true })));
  const unreadable = Boolean(spec.unreadable);
  return {
    competitor: spec.name,
    domain: spec.domain,
    result: unreadable ? "unreadable" : changes.length ? "changes" : "unchanged",
    summary: unreadable ? "No history could be read." : changes.length ? "Changes found." : "No change was found.",
    changes,
    held: [],
    dropped: [],
    copies,
    counts: { aiChanges: changes.length, refusedByCode: 0, held: 0, kept: changes.length, pairs: changes.length, pairsChanged: changes.length, pairsAsked: changes.length },
    notes: unreadable ? [`home page: ${spec.unreadable}`] : [],
  };
}

function offerOf(spec: Spec): OfferOutcome {
  const claims = spec.unreadable
    ? []
    : (spec.features ?? []).map(([name, text, quote]) => ({ name, text, quote, sourceUrl: urlOf(spec.domain, "product"), capturedAt: AT, page: "product" as const, fromArchive: false, lines: [1, 1] as [number, number], kind: "fact" as const }));
  return { competitor: spec.name, domain: spec.domain, claims, dropped: [], counts: { aiClaims: claims.length, refusedByCode: 0, movedToNotFound: 0, support: { yes: claims.length, partly: 0, no: 0, unanswered: 0 }, kept: claims.length }, notes: [] };
}

function sellingOf(spec: Spec): SellingOutcome {
  const roles = (spec.roles ?? []).map(([title, team]) => ({ title, team, quote: title }));
  const base = { competitor: spec.name, domain: spec.domain, dropped: [], counts: { aiRoles: roles.length, refusedByCode: 0, kept: roles.length } };
  if (spec.unreadable || roles.length === 0) return { ...base, page: null, roles: [], notes: ["No careers page was found. The links of the home page, /careers, /jobs and /about/careers were tried."] };
  return { ...base, page: { url: `https://${spec.domain}/careers`, capturedAt: AT, text: ["Careers", ...roles.map((r) => r.quote)].join("\n") }, roles, notes: [] };
}

function voiceOf(spec: Spec, appId: number): { read: VoiceRead; tagged: VoiceTagged } | null {
  const v = spec.voice;
  if (!v) return null;
  const counts: VoiceCounts = {
    source: "appstore",
    read: v.read,
    tagged: v.tagged,
    notAbout: 0,
    untagged: 0,
    ...(v.read > v.tagged ? { notTagged: v.read - v.tagged } : {}),
    sentiments: { positive: Math.ceil(v.tagged / 3), mixed: Math.floor(v.tagged / 6), negative: v.tagged - Math.ceil(v.tagged / 3) - Math.floor(v.tagged / 6) },
    topics: v.topics.map(([topic, count, lowStar], i) => ({
      topic,
      count,
      lowStar,
      examples:
        i === 0 && v.example
          ? [{ id: `ex${appId}`, text: `${topic}: an example`, competitor: spec.name, sourceUrl: `https://apps.apple.com/us/app/id${appId}?see-all=reviews#review-${appId}1`, quote: v.example, capturedAt: AT, kind: "fact" as const }]
          : [],
    })),
  };
  const read: VoiceRead = {
    competitor: spec.name,
    domain: spec.domain,
    apps: [{ country: "US", id: appId, name: `${spec.name}: the app`, seller: `${spec.name} Labs`, matchedBy: "domain", reviewsUrl: `https://apps.apple.com/us/app/id${appId}?see-all=reviews`, read: v.read }],
    noApp: [],
    texts: [],
    notes: [],
  };
  return { read, tagged: { competitor: spec.name, domain: spec.domain, tags: [], batches: { tried: [], failed: [] }, done: true, counts: [counts], notes: [] } };
}

type ReportSpec = { id: string; idea: string; specs: Spec[]; lessons: LessonsResult["lessons"]; players?: LessonsResult["players"]; summary?: LessonsResult["summary"]; lessonsDropped?: LessonsResult["rejected"] };

function build(input: ReportSpec): { run: RunRecord; report: Report } {
  const base = newRun({ id: input.id, idea: input.idea, countries: ["US"], mode: "full", now: INVENTED_NOW });
  const done = { status: "done" as const, startedAt: INVENTED_NOW, finishedAt: INVENTED_NOW, message: "", sources: [], tokens: 0 };
  const steps = Object.fromEntries(Object.keys(base.steps).map((id) => [id, done])) as unknown as RunRecord["steps"];
  const of = <T>(fn: (s: Spec, i: number) => T) => Object.fromEntries(input.specs.map((s, i) => [s.domain, fn(s, i)]));
  const voices = input.specs.map((s, i) => ({ s, v: voiceOf(s, 100 + i) })).filter((x) => x.v);
  const run: RunRecord = {
    ...base,
    steps,
    confirmed: input.specs.map((s) => ({ company: `${s.name} Labs`, product: s.name, domain: s.domain, productPage: urlOf(s.domain, "product"), reason: `${s.name} also serves this market.` })),
    evidence: {
      pages: of((s) => ({ domain: s.domain, pages: pagesOf(s), notes: s.unreadable ? [`${s.name}: ${s.unreadable}`] : (s.notes ?? []) })),
      facts: of((s) => factsOf(s)),
      history: of((s) => historyOf(s)),
      offer: of((s) => offerOf(s)),
      selling: of((s) => sellingOf(s)),
      reviews: Object.fromEntries(voices.map(({ s, v }) => [s.domain, v!.read])),
      voice: Object.fromEntries(voices.map(({ s, v }) => [s.domain, v!.tagged])),
    },
  };
  const lessons: LessonsResult = {
    lessons: input.lessons,
    rejected: input.lessonsDropped ?? [],
    written: input.lessons.length + (input.lessonsDropped?.length ?? 0),
    rewritten: false,
    rewriteNote: null,
    players: input.players ?? input.specs.map((s) => ({ competitor: s.name, role: null, claimIds: [] })),
    summary: input.summary ?? [],
    summaryDropped: 0,
    shownIds: [],
  };
  const report = assembleReport({ ...run, evidence: { ...run.evidence!, lessons } });
  return { run, report };
}

// ── 1. Rich evidence ────────────────────────────────────────────────────────────────────────────────────────────────

const RICH: ReportSpec = {
  id: "invented-rich",
  idea: "A booking app for independent dog groomers in the United States that takes a deposit and sends reminders before each visit.",
  specs: [
    {
      name: "Pawbook",
      domain: "pawbook.example.com",
      audience: ["It is built for independent groomers.", "Built for independent groomers and small salons"],
      promise: ["It promises fewer no-shows.", "Cut no-shows with deposits and reminders"],
      plans: [
        { plan: "Solo", text: "The Solo plan costs $19 per month.", quote: "Solo $19 per month" },
        { plan: "Salon", text: "The Salon plan costs $49 per month.", quote: "Salon $49 per month" },
      ],
      trial: ["A 14 day free trial is offered.", "Start your 14 day free trial"],
      motion: ["Anyone can sign up and pay online.", "Sign up online in two minutes"],
      changes: [
        { kind: "price", text: "The Solo plan went from $15 to $19 per month.", before: "Solo $15 per month", after: "Solo $19 per month", on: ["2026-03-04", "2026-09-02"] },
        { kind: "promise", text: "The headline changed from “Booking made simple” to “Fewer no-shows, more dogs”.", before: "Booking made simple", after: "Fewer no-shows, more dogs", on: ["2026-03-04", "2026-09-02"] },
      ],
      features: [
        ["online booking", "Owners book online.", "Online booking around the clock"],
        ["deposits", "It takes a deposit at booking.", "Take a deposit when they book"],
        ["text reminders", "It sends text reminders.", "Automatic text reminders"],
      ],
      roles: [
        ["Support Specialist", "Support"],
        ["Backend Engineer", "Engineering"],
      ],
      voice: { read: 84, tagged: 50, topics: [["bugs", 14, 11], ["price", 9, 7], ["ease of use", 18, 2]], example: "The calendar loses bookings when my phone goes offline." },
    },
    {
      name: "Groomly",
      domain: "groomly.example.com",
      audience: ["It is for salons of all sizes.", "Grooming software for salons of all sizes"],
      promise: ["It promises one place for the whole salon.", "Run your whole salon in one place"],
      plans: [{ plan: "Pro", text: "The Pro plan costs $39 per month.", quote: "Pro $39 per month" }],
      free: ["There is a free plan for one groomer.", "Free plan for one groomer"],
      motion: ["Anyone can sign up and pay online, or talk to sales.", "Sign up online or talk to our sales team"],
      changes: [{ kind: "free_tier", text: "A free plan for one groomer was added.", before: "Plans start at $29", after: "Free plan for one groomer", on: ["2025-11-10", "2026-05-18"] }],
      features: [
        ["online booking", "Owners book online.", "Clients book online"],
        ["point of sale", "It takes card payments at the desk.", "Card payments at the front desk"],
      ],
      voice: { read: 31, tagged: 31, topics: [["support", 9, 8], ["bugs", 5, 3], ["ease of use", 7, 1]], example: "Support took nine days to answer when my payouts stopped." },
    },
    {
      name: "TailTime",
      domain: "tailtime.example.com",
      audience: ["It is for mobile groomers.", "Made for mobile groomers on the road"],
      plans: [{ plan: "Van", text: "The Van plan costs $25 per month.", quote: "Van $25 per month" }],
      trial: ["A free trial is offered.", "Try it free for 30 days"],
      motion: ["Anyone can sign up and pay online.", "Sign up and start today"],
      features: [["route planning", "It plans the route between visits.", "Plan your route between visits"]],
      voice: { read: 12, tagged: 12, topics: [["missing features", 6, 4], ["bugs", 3, 2]] },
    },
    {
      name: "Fetchdesk",
      domain: "fetchdesk.example.com",
      audience: ["It is for multi-site grooming chains.", "For grooming chains with many sites"],
      promise: ["It promises control over every site.", "Control every location from one screen"],
      motion: ["Customers book a demo to get a price.", "Book a demo to get your price"],
      features: [["online booking", "Owners book online.", "Booking pages for every location"]],
      roles: [
        ["Account Executive", "Sales"],
        ["Sales Development Representative", "Sales"],
        ["Customer Success Manager", "Support"],
      ],
    },
    {
      name: "Washbay",
      domain: "washbay.example.com",
      audience: ["It is for self-service dog wash shops.", "Software for self-service dog wash shops"],
      free: ["It is free for up to 50 bookings a month.", "Free for up to 50 bookings a month"],
      motion: ["Anyone can sign up online.", "Create a free account"],
      features: [["deposits", "It takes a deposit at booking.", "Deposits stop empty slots"]],
      voice: { read: 7, tagged: 7, topics: [["price", 3, 2]] },
    },
    {
      name: "Snoutly",
      domain: "snoutly.example.com",
      unreadable: "its robots.txt asks us not to read it.",
    },
  ],
  lessons: [
    { id: "l1", kind: "gap", text: "Pawbook raised its Solo plan from $15 to $19 per month, so a solo groomer who wants deposits has a reason to look around.", claimIds: ["c003", "c008"] },
    { id: "l2", kind: "avoid", text: "Bugs are the most named topic in Pawbook's 1 and 2 star reviews, so test the calendar offline before you launch.", claimIds: ["n002", "n003"] },
    { id: "l3", kind: "copy", text: "Offer a 14 day free trial, as Pawbook does.", claimIds: ["c005", "c001"] },
  ],
  players: [
    { competitor: "Pawbook", role: "leader", claimIds: ["c001", "n002"] },
    { competitor: "Groomly", role: "challenger", claimIds: ["c010", "c011"] },
    { competitor: "TailTime", role: null, claimIds: [] },
    { competitor: "Fetchdesk", role: null, claimIds: [] },
    { competitor: "Washbay", role: "newcomer", claimIds: [] },
    { competitor: "Snoutly", role: null, claimIds: [] },
  ],
  summary: [{ text: "Pawbook moved a price up.", claimIds: ["n001"] }],
  lessonsDropped: [{ text: "Focus on user experience.", reasons: ["it cites fewer than 2 ids from the list"] }],
};

// ── 2. Almost nothing could be read ─────────────────────────────────────────────────────────────────────────────────

const THIN: ReportSpec = {
  id: "invented-thin",
  idea: "A service that matches retired engineers with small factories that need a few days of help each month.",
  specs: [
    { name: "Gearhand", domain: "gearhand.example.com", unreadable: "the site answered with an error (403)." },
    { name: "Oldhands", domain: "oldhands.example.com", unreadable: "its robots.txt asks us not to read it." },
    { name: "Millwise", domain: "millwise.example.com", audience: ["It is for factories.", "Advice for factories"] },
  ],
  lessons: [],
};

// ── 3. Evidence that contradicts itself ─────────────────────────────────────────────────────────────────────────────

const CONTRADICT: ReportSpec = {
  id: "invented-contradict",
  idea: "A shift rota app for small cafés that lets staff swap shifts and see their pay before the week starts.",
  specs: [
    {
      name: "Shiftnook",
      domain: "shiftnook.example.com",
      audience: ["It is for independent cafés.", "For independent cafés with a handful of staff"],
      promise: ["It promises an enterprise workforce platform.", "The enterprise workforce platform for large chains"],
      plans: [
        { plan: "Team", text: "The Team plan costs $4 per user per month.", quote: "Team $4 per user per month" },
        { plan: "Team", text: "The Team plan costs $6 per user per month.", quote: "Team plan: $6 per user per month, billed monthly" },
      ],
      free: ["It is free forever for small teams.", "Free forever for small teams"],
      trial: ["A 14 day free trial is offered.", "14 day free trial"],
      motion: ["Customers can sign up or talk to sales.", "Sign up online or talk to sales"],
      changes: [
        { kind: "price", text: "The Team plan went from $4 to $6 per user per month.", before: "Team $4 per user per month", after: "Team $6 per user per month", on: ["2026-02-01", "2026-07-01"] },
        { kind: "price", text: "The Team plan went from $6 to $4 per user per month.", before: "Team $6 per user per month", after: "Team $4 per user per month", on: ["2026-07-01", "2026-11-01"] },
      ],
      features: [["shift swaps", "Staff swap shifts.", "Staff swap shifts in a tap"]],
      voice: { read: 40, tagged: 40, topics: [["ease of use", 22, 9], ["bugs", 11, 10]], example: "Very easy to use until the rota vanished on a Saturday." },
    },
    {
      name: "Rotaleaf",
      domain: "rotaleaf.example.com",
      audience: ["It is for startups and enterprises alike.", "Rotas for startups and enterprises alike"],
      plans: [{ plan: "Basic", text: "The Basic plan costs $2 per user per month.", quote: "Basic $2 per user per month" }],
      trial: ["A 30 day free trial is offered.", "Free for your first 30 days"],
      motion: ["Customers book a demo.", "Book a demo"],
      features: [["shift swaps", "Staff swap shifts.", "Swap shifts with a teammate"]],
      voice: { read: 9, tagged: 9, topics: [["bugs", 9, 0]] },
    },
    {
      name: "Clockbarn",
      domain: "clockbarn.example.com",
      audience: ["It is for restaurants.", "Scheduling for restaurants"],
      promise: ["It promises payroll in one click.", "Payroll in one click"],
      features: [["payroll", "It runs payroll.", "Run payroll from the rota"]],
    },
  ],
  lessons: [
    { id: "l1", kind: "gap", text: "Shiftnook's pages show both $4 and $6 per user per month, so publish one clear price.", claimIds: ["c003", "c004"] },
    { id: "l2", kind: "avoid", text: "A price that goes up and down again is noticed; keep your first price steady.", claimIds: ["c008", "c009"] },
  ],
};

export const INVENTED = { rich: () => build(RICH), thin: () => build(THIN), contradict: () => build(CONTRADICT) } as const;
export type InventedName = keyof typeof INVENTED;

/** The saved file of an invented report, as "Download as JSON" writes it. */
export const inventedFile = (name: InventedName) => exportReportJson(INVENTED[name]().report, new Date(INVENTED_NOW));
