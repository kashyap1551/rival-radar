import { describe, expect, it } from "vitest";
import { numberPages } from "@/lib/facts/lines";
import type { PairResult } from "@/lib/history/find";
import type { CopyInfo } from "@/lib/history/types";
import type { RunRecord } from "@/lib/run/types";
import { readRunWithOfferAndSelling } from "./helpers/reportRun";
import { barTwoAfter, guessPlan, locate, recheckRun, refusedByPlan, standsNow } from "@/lib/samples/recheck";

// RR-07, part B1: the post hoc re-check of the plan rule on saved runs, on invented copies. No network, no AI.

const at = (date: string) => `${date}T10:00:00Z`;
const copyInfo = (date: string, page: "pricing" | "home" = "pricing", fromArchive = true): CopyInfo => ({ page, capturedAt: at(date), url: `https://web.archive.org/web/${date.replace(/-/g, "")}100000/https://acme.example.com/pricing`, fromArchive });
const TEXTS: Record<string, string> = {
  "2025-01-10": "Plans\nPro\n$10 per user per month\nTeam\n$25 per user per month",
  "2025-04-10": "Plans\nPro\n$10 per user per month\nTeam\n$25 per user per month",
  "2025-07-10": "Plans\nPro\n$12 per user per month\nTeam\n$25 per user per month",
  "2025-10-10": "Plans\nPro\n$12 per user per month\nTeam\n$25 per user per month",
};

const refused = (text: string, before: string, after: string, key = `pricing|${at("2025-04-10")}|${at("2025-07-10")}`): PairResult => ({
  key,
  note: null,
  tooSlow: false,
  items: [{ text, judged: { kind: "refused", reason: "plan_not_in_quote", before, after } }],
});

const run = (results: PairResult[]): RunRecord =>
  ({
    idea: "An idea for the test of the re-check.",
    mode: "full",
    confirmed: [{ company: "Acme Inc", product: "Acme", domain: "acme.example.com", productPage: "https://acme.example.com/", reason: "x" }],
    steps: {},
    evidence: { historyWork: { "acme.example.com": { plan: { copies: Object.keys(TEXTS).map((d) => copyInfo(d)) }, results } } },
  }) as unknown as RunRecord;

const textOf = async (copy: CopyInfo) => TEXTS[copy.capturedAt.slice(0, 10)] ?? null;

describe("the re-check of the plan rule on a saved run (post hoc)", () => {
  it("finds the changes that were refused for the plan's name, and no other refusal", () => {
    const other: PairResult = { key: `pricing|${at("2025-01-10")}|${at("2025-04-10")}`, note: null, tooSlow: false, items: [{ text: "x", judged: { kind: "refused", reason: "promotion", before: "a", after: "b" } }] };
    const found = refusedByPlan(run([other, refused("Pro went from $10 to $12.", "$10 per user per month", "$12 per user per month")]), "US");
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ sample: "US", competitor: "Acme", page: "pricing", older: at("2025-04-10"), newer: at("2025-07-10") });
  });

  it("finds a quote again in its copy, as the first and last line it stands on", () => {
    const n = numberPages([{ kind: "pricing", url: "u", capturedAt: at("2025-01-10"), text: TEXTS["2025-01-10"], fromArchive: true, lang: "en" }])[0];
    expect(locate(n, "$10 per user per month")).toEqual([3, 3]);
    expect(locate(n, "Pro $10 per user per month")).toEqual([2, 3]);
    expect(locate(n, "words that are nowhere")).toBeNull();
    expect(guessPlan(n, 3, "Pro went from $10 to $12.")).toBe("Pro");
    expect(guessPlan(n, 3, "The price went from $10 to $12.")).toBeNull();
    expect(guessPlan(n, 5, "Pro went from $10 to $12 and Team too.")).toBe("Team");
    // A line with an amount stops the search: the heading above it is another plan's.
    expect(guessPlan(n, 4, "Pro costs $10.")).toBeNull();
  });

  it("counts a change as standing when the heading above the price names the plan and every other rule is met", async () => {
    const results = [refused("Pro went from $10 to $12 per user per month.", "$10 per user per month", "$12 per user per month")];
    const [one] = await recheckRun(run(results), "US", textOf);
    expect(one).toMatchObject({ outcome: "kept", plan: "Pro", beforeQuote: "Pro $10 per user per month", afterQuote: "Pro $12 per user per month" });
    expect(standsNow(one)).toBe(true);
    // Bar 2 is as it was, and as it would be without the drops that would now stand.
    const base = readRunWithOfferAndSelling();
    const bar = barTwoAfter(base, "US", [one, { ...one, outcome: "refused" }]);
    expect(bar.standing).toBe(1);
    expect(bar.droppedAfter).toBe(Math.max(0, bar.dropped - 1));
    expect(bar.written).toBeGreaterThan(0);
  });

  it("says when the sentence names no plan, when a copy cannot be read again, and when a quote is not in its copy", async () => {
    const results = [
      refused("The price went from $10 to $12 per user per month.", "$10 per user per month", "$12 per user per month"),
      refused("Pro went from $10 to $12.", "words that are nowhere", "$12 per user per month"),
    ];
    const [noPlan, notFound] = await recheckRun(run(results), "US", textOf);
    expect(noPlan).toMatchObject({ outcome: "refused", why: "no plan name stands as a heading within 3 lines above the price" });
    expect(standsNow(noPlan)).toBe(false);
    expect(notFound).toMatchObject({ outcome: "not_rechecked", why: "its saved quote was not found again in the copy" });
    const [gone] = await recheckRun(run(results.slice(0, 1)), "US", async (copy) => (copy.capturedAt.startsWith("2025-07") ? null : TEXTS[copy.capturedAt.slice(0, 10)]));
    expect(gone.outcome).toBe("not_rechecked");
    expect(gone.why).toContain("could not be read again (pricing 2025-07-10)");
  });
});
