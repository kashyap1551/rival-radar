import { exportReportJson } from "../src/lib/report/file";
import type { Change, Claim, Report } from "../src/lib/report/types";

// A full report that is as full as one can be, for the layout tests of RR-14: 8 competitors with long names, long sentences, prices far apart, changes, features and long lessons.
// Everything in it is invented. It stands for the report of a full live run (docs/rounds/RR-14-report.md says why the real one is not used).

const AT = "2026-12-07T10:00:00.000Z";

const NAMES = ["Northwind Meeting Notes", "Lumenfold Revenue Intelligence", "Quillbridge Assistant", "Harbourline Conversation Hub", "Tessellate Call Recorder", "Marigold Team Memory", "Copperfield Voice Desk", "Sandpiper Summaries"];
const AUDIENCES = [
  "The platform is designed for large enterprise revenue organisations that need governance across many regions and languages.",
  "It is for sales leaders and revenue operations teams at scale.",
  "The product is designed for freelancers, individuals and very small teams who take their own notes.",
  "It is built for customer success teams.",
  "The software is designed for small businesses and startups that sell by phone.",
  "It is for teams of all sizes, from individuals to large enterprises.",
  "The tool is designed for field service companies with call centres.",
  "",
];
const PRICES = ["The Starter plan costs $8 per user per month, billed annually.", "The Core plan costs $1,600 per seat per year.", "The Pro plan costs $12.99 per month.", "", "The Team plan costs $29 per recorder seat per month when billed annually.", "The Basic plan is priced at $240.", "", "The Business plan costs $18,500 per year."];
const LONG = "Offer one flat price for a whole team, say it on the first screen, and let a new customer record a first meeting before anyone asks for a card or a call, because most of the pages read hide the price behind a form.";

export function fullReport(): Report {
  const claims: Claim[] = [];
  const add = (competitor: string, text: string): Claim => {
    const domain = `${competitor.split(" ")[0].toLowerCase()}.example.com`;
    const claim: Claim = { id: `c${String(claims.length + 1).padStart(3, "0")}`, text, competitor, sourceUrl: `https://${domain}/pricing-and-plans/for-teams`, quote: `${text} ${text}`, capturedAt: AT, kind: claims.length % 7 === 3 ? "reading" : "fact" };
    claims.push(claim);
    return claim;
  };
  const changeOf = (competitor: string, i: number): Change => ({
    ...add(competitor, `The main headline changed from "Notes that write themselves for every meeting you have" to "The revenue platform your whole company can trust with its conversations". Seen on 1 March 2026, then on 7 December 2026.`),
    field: "headline",
    capturedAt: `2026-1${i % 3}-01T00:00:00.000Z`,
    before: { quote: "Notes that write themselves", sourceUrl: "https://web.archive.org/web/20260301000000/https://northwind.example.com/", capturedAt: "2026-03-01T00:00:00.000Z" },
  });

  const rows = NAMES.map((name, i) => {
    const audience = AUDIENCES[i] ? add(name, AUDIENCES[i]) : null;
    const promise = add(name, "It promises that every conversation becomes a searchable record with the next step written down for the person who has to take it.");
    const plan = PRICES[i] ? add(name, PRICES[i]) : null;
    const free = i % 3 === 0 ? add(name, "There is a free plan for up to three people.") : null;
    const trial = i % 2 === 0 ? add(name, "A 14 day free trial is offered.") : null;
    const motion = (["talk to sales", "both", "self-serve", "unknown", "self-serve", "both", "talk to sales", "unknown"] as const)[i];
    const motionClaim = motion === "unknown" ? null : add(name, `Customers buy this way: ${motion}.`);
    const demo = i === 3 ? add(name, "Visitors are asked to book a demo.") : null;
    const change = i < 4 ? changeOf(name, i) : null;
    return { name, audience, promise, plan, free, trial, motion, motionClaim, demo, change };
  });

  const features = ["call recording", "crm integration", "automatic summaries", "live coaching", "custom vocabulary", "single sign-on", "mobile app", "calendar sync", "speaker analytics", "translation"];
  const offer = features.map((feature, f) => {
    const listers = rows.filter((_, i) => (i + f) % (2 + (f % 3)) === 0);
    return { name: feature, claimIdByCompetitor: Object.fromEntries(listers.map((r) => [r.name, add(r.name, `Lists ${feature}: the page names ${feature} among what every plan includes.`).id])), onlyOne: listers.length === 1 ? listers[0].name : null };
  });

  return {
    mode: "full",
    idea: "A meeting notes and call recording tool for small sales teams that want to see what was promised on every call, without buying a large revenue platform or hiring someone to run it.",
    countries: ["US", "IN", "GB"],
    createdAt: AT,
    competitors: rows.map((r) => ({ name: r.name, domain: `${r.name.split(" ")[0].toLowerCase()}.example.com`, reason: "It records and summarises calls." })),
    claims,
    counted: [],
    market: { players: rows.map((r) => ({ competitor: r.name, role: null, claimIds: [] })), summary: [] },
    positioning: rows.map((r) => ({ competitor: r.name, audience: r.audience, promise: r.promise, changes: r.change ? [r.change] : [], notFound: [] })),
    pricing: rows.map((r) => ({ competitor: r.name, plans: r.plan ? [{ name: "Plan", claimId: r.plan.id }] : [], freeTier: r.free ? "yes" : "unknown", freeTierClaimId: r.free?.id ?? null, trial: r.trial ? "yes" : "unknown", trialClaimId: r.trial?.id ?? null, priceMoves: [], notFound: [] })),
    offer,
    offerRead: true,
    selling: rows.map((r) => ({ competitor: r.name, motion: r.motion, motionClaimId: r.motionClaim?.id ?? null, freeTrial: r.trial ? "yes" : "unknown", trialClaimId: r.trial?.id ?? null, demoCall: r.demo ? "yes" : "unknown", demoClaimId: r.demo?.id ?? null, openRoles: [] })),
    voice: rows.map((r) => ({ competitor: r.name, counts: [], whyPay: [], whyLeave: [], apps: [], noApp: [], notes: ["Too little talk was found to count."] })),
    lessons: (["gap", "copy", "avoid", "pitch", "price", "gap"] as const).map((kind, i) => ({ id: `L${i + 1}`, kind, text: LONG, claimIds: [claims[i].id, claims[i + 1].id], reading: i === 0 })),
    sources: { used: rows.map((r) => ({ url: r.promise.sourceUrl, what: `${r.name}: pricing page`, capturedAt: AT, readFromArchive: false })), couldNotRead: rows.map((r) => ({ what: r.name, reason: "no careers page was found among the links of the home page" })), claimsDropped: 3, lessonsDropped: [], tokens: {} },
  };
}

export const fullReportFile = () => exportReportJson(fullReport(), new Date(AT));
