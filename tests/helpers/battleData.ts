import type { Claim, Report, TopicCount } from "@/lib/report/types";
import type { Sources } from "@/lib/battlecards/lines";

// An invented report with two competitors, and the saved texts its quotes come from. No real company, page or review.

const AT = "2026-12-01T09:00:00.000Z";
const HOME = (name: string) => `https://${name.toLowerCase()}.example.com/`;
const REVIEW = (id: string) => `https://apps.example.com/reviews#${id}`;

const claim = (id: string, competitor: string, text: string, quote: string, sourceUrl = HOME(competitor)): Claim => ({ id, text, competitor, sourceUrl, quote, capturedAt: AT, kind: "fact" });

const complaint = (competitor: string, topic: TopicCount["topic"], lowStar: number, id: string, quote: string): TopicCount => ({
  topic,
  count: lowStar + 1,
  lowStar,
  examples: [claim(`${id}/${topic}`, competitor, `A 1-star App Store review that mentions ${topic}.`, quote, REVIEW(id))],
});

const claims = [
  claim("c001", "Acme", "Acme writes your meeting notes for you.", "Acme writes your meeting notes for you."),
  claim("c002", "Acme", "The Pro plan costs $12 a month.", "Pro $12 per month"),
  claim("c003", "Borel", "Borel records every sales call.", "Borel records every sales call."),
  claim("c004", "Borel", "A quote that is on no saved page.", "This sentence was never on the page."),
];

export const REPORT = {
  mode: "full",
  idea: "Meeting notes for small clinics that work without an internet connection.",
  countries: ["US"],
  createdAt: AT,
  competitors: [
    { name: "Acme", domain: "acme.example.com", reason: "invented" },
    { name: "Borel", domain: "borel.example.com", reason: "invented" },
  ],
  claims,
  counted: [],
  market: { players: [], summary: [] },
  positioning: [
    { competitor: "Acme", audience: null, promise: claims[0], changes: [], notFound: [] },
    { competitor: "Borel", audience: claims[3], promise: claims[2], changes: [], notFound: [] },
  ],
  pricing: [{ competitor: "Acme", plans: [{ name: "Pro", claimId: "c002" }], freeTier: "unknown", freeTierClaimId: null, trial: "unknown", trialClaimId: null, priceMoves: [], notFound: [] }],
  offer: [],
  selling: [],
  voice: [
    { competitor: "Acme", counts: [{ source: "appstore", read: 20, tagged: 18, notAbout: 2, untagged: 0, sentiments: { positive: 10, mixed: 2, negative: 6 }, topics: [complaint("Acme", "bugs", 2, "r1", "The app crashes in the middle of every meeting."), complaint("Acme", "price", 1, "r2", "Far too expensive for what it does.")] }], whyPay: [], whyLeave: [], apps: [], noApp: [], notes: [] },
    { competitor: "Borel", counts: [{ source: "appstore", read: 9, tagged: 9, notAbout: 0, untagged: 0, sentiments: { positive: 3, mixed: 1, negative: 5 }, topics: [complaint("Borel", "bugs", 4, "r3", "It froze and lost the whole recording."), complaint("Borel", "price", 1, "r4", "The price went up again without warning.")] }], whyPay: [], whyLeave: [], apps: [], noApp: [], notes: [] },
  ],
  lessons: [],
  sources: { used: [], couldNotRead: [], claimsDropped: 0, lessonsDropped: [], tokens: {} },
} as unknown as Report;

export const SOURCES: Sources = new Map([
  [HOME("Acme"), ["Acme writes your meeting notes for you. Pricing. Pro $12 per month, billed monthly."]],
  [HOME("Borel"), ["Borel records every sales call. Book a demo."]],
  [REVIEW("r1"), ["Awful. The app crashes in the middle of every meeting."]],
  [REVIEW("r2"), ["Far too expensive for what it does."]],
  [REVIEW("r3"), ["It froze and lost the whole recording. Never again."]],
  [REVIEW("r4"), ["The price went up again without warning."]],
]);
