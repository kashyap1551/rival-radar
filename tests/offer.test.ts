import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { containsQuote } from "@/lib/evidence/verify";
import { SUPPORT_UNUSABLE_NOTE } from "@/lib/facts/find";
import type { PageRecord } from "@/lib/facts/types";
import { emptyOffer, featureKey, findOffer, MORE_THAN_MAX_NOTE, NO_OFFER_PAGES_NOTE, offerPages } from "@/lib/offer/find";
import { MAX_FEATURES, OFFER, offerJob } from "@/lib/offer/prompts";
import { OFFER_AI_LIMITS, OFFER_DEADLINE_MS, OFFER_ROUTE_SECONDS, OFFER_SUPPORT_DEADLINE_MS } from "@/lib/offer/serve";
import { fakeGroq } from "./helpers/fakeGroq";

// RR-06, part C1: the offer step on invented pages and invented AI answers. No network, no AI.

const AT = "2026-12-06T10:00:00.000Z";
const page = (kind: PageRecord["kind"], lines: string[]): PageRecord => ({ kind, url: `https://acme.example.com/${kind === "home" ? "" : kind}`, capturedAt: AT, fromArchive: false, lang: "en", text: lines.join("\n") });

const home = page("home", ["Acme: sales calls, recorded", "Know what your customers say"]);
const product = page("product", [
  "Product", // 1
  "Call recording: every sales call is recorded and stored for 90 days", // 2
  "Transcripts and summaries for every call", // 3
  "Integrates with Salesforce and HubSpot", // 4
  "Team folders to share the best calls", // 5
]);
const pricing = page("pricing", [
  "Pricing", // 6
  "Starter", // 7
  "$19 per user per month", // 8
  "Unlimited call recording on every plan", // 9
]);

const input = (pages: PageRecord[] = [home, product, pricing]) => ({ competitor: "Acme", domain: "acme.example.com", mode: "full" as const, pages });
const features = (list: object[]) => ({ features: list });
const supports = (...answers: string[]) => ({ checks: answers.map((answer, i) => ({ n: i + 1, answer })) });

describe("the pages the offer is read from", () => {
  it("are the product page and the pricing page, and the home page only when there is no product page", () => {
    expect(offerPages([home, product, pricing]).map((p) => p.kind)).toEqual(["product", "pricing"]);
    expect(offerPages([home, pricing]).map((p) => p.kind)).toEqual(["home", "pricing"]);
    expect(offerPages([home]).map((p) => p.kind)).toEqual(["home"]);
    expect(offerPages([{ ...product, text: "  " }, home]).map((p) => p.kind)).toEqual(["home"]);
  });

  it("write one feature one way", () => {
    expect(featureKey("Call recording")).toBe(featureKey("call-recordings"));
    expect(featureKey("CRM integration")).toBe("crm integration");
    expect(featureKey("Analysis")).toBe("analysis");
    expect(featureKey("   ")).toBe("");
  });
});

describe("finding the features", () => {
  const answer = [
    { name: "Call recording", text: "It records every sales call and keeps it for 90 days.", first: 2 },
    { name: "transcripts", text: "It writes a transcript and a summary of every call.", first: 3 },
    { name: "Call-recordings", text: "It records calls on every plan.", first: 9 },
    { name: "crm integration", text: "It works with Salesforce and HubSpot.", first: 4 },
    { name: "team folders", text: "It lets a team share the best calls.", first: 5 },
  ];

  it("asks Qwen for the features and the small model to check each quote, and files each answer where it belongs", async () => {
    const { ai, sent } = setUp([features(answer), supports("yes", "partly", "no", "yes")]);
    const outcome = await findOffer(input(), { ai });

    expect(sent.map((s) => s.model)).toEqual(["qwen/qwen3.8-27b", "openai/gpt-oss-20b"]);
    // The AI was shown the numbered lines of the product page and the pricing page, and not the home page.
    expect(sent[0].user).toContain("[2] Call recording: every sales call is recorded and stored for 90 days");
    expect(sent[0].user).toContain("[8] $19 per user per month");
    expect(sent[0].user).not.toContain("Know what your customers say");
    expect(sent[0].system).toContain("Copy no words from the pages except in \"text\"");
    expect(sent[0].system).toContain("Never say that a feature is missing or not offered");
    // The check was given the sentence and the quote that code copied. "Call-recordings" is the same feature as "Call recording", so it is not asked about twice.
    expect(sent[1].user).toContain("1. CLAIM: It records every sales call and keeps it for 90 days.");
    expect(sent[1].user).toContain("QUOTE: Call recording: every sales call is recorded and stored for 90 days");
    expect(sent[1].user).not.toContain("on every plan");

    // yes: a fact. partly: a reading. no: dropped and listed.
    expect(outcome.claims.map((c) => [c.name, c.kind])).toEqual([["call recording", "fact"], ["transcripts", "reading"], ["team folders", "fact"]]);
    expect(outcome.claims[0]).toMatchObject({ quote: "Call recording: every sales call is recorded and stored for 90 days", sourceUrl: product.url, page: "product", lines: [2, 2], capturedAt: AT, fromArchive: false });
    expect(outcome.dropped).toEqual([{ text: "It works with Salesforce and HubSpot.", reason: "not_supported", quote: "Integrates with Salesforce and HubSpot", cited: [4, 4] }]);
    expect(outcome.counts).toEqual({ aiClaims: 5, refusedByCode: 0, movedToNotFound: 0, support: { yes: 2, partly: 1, no: 1, unanswered: 0 }, kept: 3 });
    expect(outcome.notes).toEqual([]);
  });

  it("keeps every quote it shows in the saved page it names", async () => {
    const { ai } = setUp([features(answer), supports("yes", "yes", "yes", "yes")]);
    const outcome = await findOffer(input(), { ai });
    expect(outcome.claims.length).toBe(4);
    for (const claim of outcome.claims) {
      const source = [home, product, pricing].find((p) => p.url === claim.sourceUrl)!;
      expect(containsQuote(source.text, claim.quote)).toBe(true);
      expect(claim.capturedAt).toBe(source.capturedAt);
    }
  });

  it("refuses by the rules of the facts: a line that is not shown, a number the quote does not hold, and something said to be missing", async () => {
    const bad = [
      { name: "sso", text: "It has single sign-on.", first: 99 },
      { name: "retention", text: "It keeps calls for 365 days.", first: 2 },
      { name: "video", text: "It does not offer video calls.", first: 3 },
      { name: "transcripts", text: "It writes a transcript of every call.", first: 3 },
    ];
    const { ai, sent } = setUp([features(bad), supports("yes")]);
    const outcome = await findOffer(input(), { ai });
    expect(outcome.dropped.map((d) => [d.text, d.reason])).toEqual([
      ["It has single sign-on.", "lines_not_found"],
      ["It keeps calls for 365 days.", "number_not_in_quote"],
      ["It does not offer video calls.", "states_absence"],
    ]);
    // The lines the AI cited are kept on each refusal (RR-12, part D), also the line that is not on any page.
    expect(outcome.dropped.map((d) => d.cited)).toEqual([[99, 99], [2, 2], [3, 3]]);
    expect(outcome.claims.map((c) => c.name)).toEqual(["transcripts"]);
    expect(outcome.counts).toMatchObject({ aiClaims: 4, refusedByCode: 3, kept: 1 });
    expect(sent[1].user).toContain("1. CLAIM: It writes a transcript of every call.");
  });

  it("keeps the features as readings, and says so, when the check cannot be used", async () => {
    const { ai } = setUp([features(answer.slice(0, 2)), "unusable"]);
    const outcome = await findOffer(input(), { ai });
    expect(outcome.claims.map((c) => c.kind)).toEqual(["reading", "reading"]);
    expect(outcome.counts.support).toEqual({ yes: 0, partly: 0, no: 0, unanswered: 2 });
    expect(outcome.notes).toEqual([SUPPORT_UNUSABLE_NOTE]);
  });

  it("checks only the first 12 features, and says how many the AI gave", async () => {
    const many = Array.from({ length: 15 }, (_, i) => ({ name: `feature number ${i}`, text: "It transcribes every call.", first: 3 }));
    const { ai } = setUp([features(many), supports("yes")]);
    const outcome = await findOffer(input(), { ai });
    expect(outcome.counts.aiClaims).toBe(MAX_FEATURES);
    expect(outcome.notes).toContain(MORE_THAN_MAX_NOTE(15));
    expect(MORE_THAN_MAX_NOTE(15)).toBe("The AI gave 15 features; the first 12 were checked.");
  });

  it("does not ask the AI when no page was read, and says so", async () => {
    const { ai, sent } = setUp([features([])]);
    const outcome = await findOffer(input([{ ...home, text: "   " }]), { ai });
    expect(sent).toHaveLength(0);
    expect(outcome).toEqual(emptyOffer("Acme", "acme.example.com"));
    expect(outcome.notes).toEqual([NO_OFFER_PAGES_NOTE]);
  });

  it("uses the home page when there is no product page", async () => {
    const { ai, sent } = setUp([features([{ name: "recording", text: "The calls are recorded.", first: 1 }]), supports("yes")]);
    const outcome = await findOffer(input([home, pricing]), { ai });
    expect(sent[0].user).toContain("Acme: sales calls, recorded");
    expect(outcome.claims[0]).toMatchObject({ page: "home", sourceUrl: home.url });
  });

  it("leaves the model to the job, and a free brief to its one model", () => {
    expect(offerJob("full")).toBe("offer_features");
    expect(offerJob("brief")).toBe("free_brief");
    expect(OFFER.maxCompletionTokens).toBeGreaterThan(MAX_FEATURES * 40);
  });
});

describe("the time limits of the offer route", () => {
  it("fit in the route's life, and the route file says the same number", () => {
    expect(OFFER_ROUTE_SECONDS).toBe(180);
    expect(new RegExp(`export const maxDuration = ${OFFER_ROUTE_SECONDS};`).test(readFileSync("src/app/api/run/offer/route.ts", "utf8"))).toBe(true);
    expect(OFFER_DEADLINE_MS).toBeLessThan(OFFER_SUPPORT_DEADLINE_MS);
    expect(OFFER_ROUTE_SECONDS * 1000 - OFFER_SUPPORT_DEADLINE_MS).toBeGreaterThanOrEqual(20_000);
    expect(OFFER_AI_LIMITS.timeoutMs).toBeLessThanOrEqual(OFFER_DEADLINE_MS);
  });
});

function setUp(answers: Parameters<typeof fakeGroq>[0]) {
  return fakeGroq(answers);
}
