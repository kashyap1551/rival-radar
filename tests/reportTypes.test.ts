import { describe, expect, it } from "vitest";
import {
  claimSchema,
  featuresAnswerSchema,
  historyAnswerSchema,
  lessonsAnswerSchema,
  marketSummaryAnswerSchema,
  openRolesAnswerSchema,
  pageFactsAnswerSchema,
  proposalsAnswerSchema,
  reasonsAnswerSchema,
  taggingAnswerSchema,
} from "@/lib/report/types";

describe("the claim", () => {
  const claim = {
    id: "us-c001",
    text: "The Team plan costs $19 a user a month",
    competitor: "Notewell",
    sourceUrl: "https://notewell.example.com/pricing",
    quote: "$19 per user a month",
    capturedAt: "2026-12-06T12:00:00Z",
    kind: "fact",
  };

  it("has the shape of docs/PRD.md section 5", () => {
    expect(claimSchema.parse(claim)).toEqual(claim);
    // The seven of the PRD, and from RR-49 one that may be left out: the language of a quote from a page that is not in English.
    expect(Object.keys(claimSchema.shape)).toEqual(["id", "text", "competitor", "sourceUrl", "quote", "capturedAt", "kind", "quoteLanguage"]);
    expect(claimSchema.parse({ ...claim, quoteLanguage: "German" }).quoteLanguage).toBe("German");
  });

  it("is refused without a quote, a real address or a known kind", () => {
    expect(claimSchema.safeParse({ ...claim, quote: "" }).success).toBe(false);
    expect(claimSchema.safeParse({ ...claim, sourceUrl: "somewhere" }).success).toBe(false);
    expect(claimSchema.safeParse({ ...claim, kind: "guess" }).success).toBe(false);
  });
});

describe("the AI's answers", () => {
  it("leaves out one badly shaped entry, and refuses a list with none that fits", () => {
    const good = { field: "price", text: "Team went from $15 to $19", before_quote: "$15 per user", after_quote: "$19 per user" };
    expect(historyAnswerSchema.parse({ changes: [good, { field: "price" }] }).changes).toEqual([good]);
    expect(historyAnswerSchema.safeParse({ changes: [{ field: "price" }] }).success).toBe(false);
    expect(historyAnswerSchema.parse({ changes: [] }).changes).toEqual([]);
    expect(historyAnswerSchema.safeParse({}).success).toBe(false);
  });

  it("forgives the spelling of a fixed word", () => {
    const facts = pageFactsAnswerSchema.parse({ facts: [{ field: "Free Tier", text: "There is a free plan", quote: "$0 forever", page: "Pricing", value: "yes", price: 0 }] });
    expect(facts.facts[0]).toMatchObject({ field: "free_tier", page: "pricing", price: "0" });
  });

  it("counts a topic off the list as 'other', and a topic named twice once", () => {
    const tags = taggingAnswerSchema.parse({ items: [{ n: "2", topics: ["Ease_Of_Use", "ease of use", "vibes", "Price"], sentiment: "Negative" }] });
    expect(tags.items[0]).toEqual({ n: 2, topics: ["ease of use", "other", "price"], sentiment: "negative", about: true });
  });

  it("asks for at least one tag, one competitor and one lesson", () => {
    expect(taggingAnswerSchema.safeParse({ items: [] }).success).toBe(false);
    expect(proposalsAnswerSchema.safeParse({ competitors: [] }).success).toBe(false);
    expect(lessonsAnswerSchema.safeParse({ lessons: [] }).success).toBe(false);
    expect(lessonsAnswerSchema.parse({ lessons: [{ kind: "idea", text: "Do this" }] }).lessons[0]).toEqual({ kind: "gap", text: "Do this", claim_ids: [] });
  });

  it("has a shape for the later sections too", () => {
    expect(marketSummaryAnswerSchema.parse({ summary: [], players: [{ competitor: "Notewell", role: "Leader" }] }).players[0].role).toBe("leader");
    expect(reasonsAnswerSchema.parse({ why_pay: [{ text: "saves time", claim_ids: ["c1"] }], why_leave: [] }).why_pay).toHaveLength(1);
    expect(featuresAnswerSchema.parse({ features: [{ name: "CRM sync", quote: "Fills your CRM fields", page: "home" }] }).features).toHaveLength(1);
    expect(openRolesAnswerSchema.parse({ roles: [] }).roles).toEqual([]);
  });
});
