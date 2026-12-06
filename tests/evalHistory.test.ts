import { describe, expect, it } from "vitest";
import { Ledger } from "@/lib/ai/ledger";
import { HISTORY_CAP, HISTORY_CHECKS, historyBarsOf, renderHistoryResults, runHistoryEval, TALLY, tallyCheck, type HistoryCompetitor, type HistoryDeps } from "@/lib/eval/history";
import { numberPages } from "@/lib/facts/lines";
import type { PageRecord } from "@/lib/facts/types";

// RR-03, part D5: the history check's code, on an invented archive and an invented AI. No network, no AI.

const page = (kind: "home" | "pricing", date: string, text: string, fromArchive = false, host = "tallysolutions.com"): PageRecord => ({
  kind,
  url: fromArchive ? `https://web.archive.org/web/${date.replace(/-/g, "")}100000/https://${host}/${kind === "home" ? "" : "pricing"}` : `https://${host}/${kind === "home" ? "" : "pricing"}`,
  capturedAt: `${date}T10:00:00.000Z`,
  text,
  fromArchive,
  lang: "en",
});
const archived = (date: string, text: string, host: string) => {
  const p = page("pricing", date, text, true, host);
  return { text, lang: "en", capturedAt: p.capturedAt, timestamp: `${date.replace(/-/g, "")}100000`, original: `https://${host}/pricing`, snapshotUrl: p.url };
};

const silver = (price: string) => `Buy TallyPrime\nTallyPrime Silver\n1 Month\n${price}`;

function setUp(over: { answer?: (user: string) => unknown } = {}) {
  const ledger = new Ledger();
  const asked: string[] = [];
  const ai = {
    chat: async (request: { user: string; schema: { parse: (v: unknown) => unknown } }) => {
      asked.push(request.user);
      ledger.record("openai/gpt-oss-120b", 1_000, 100);
      return { data: request.schema.parse(over.answer?.(request.user) ?? { changes: [] }), model: "m", attempts: 1 };
    },
  };
  // The archive: Tally has the Day 0 shape (the quarterly copies miss 2025-06-10), Acme has two identical copies, Ghost has none.
  const wayback = {
    history: async (address: string) => {
      if (address.includes("tallysolutions")) return { ok: true as const, pages: [archived("2025-01-10", silver("₹ 750"), "tallysolutions.com"), archived("2025-12-07", silver("₹ 750"), "tallysolutions.com")], failed: [] };
      if (address.includes("acme")) return { ok: true as const, pages: [archived("2026-03-10", "Plans\nPro\n$10", "acme.example.com"), archived("2026-06-10", "Plans\nPro\n$10", "acme.example.com")], failed: [] };
      return { ok: true as const, pages: [], failed: [] };
    },
  };
  const web = { allowed: async () => true };
  return { ledger, asked, deps: { ai, ledger, now: () => Date.parse("2026-12-06T12:00:00Z"), web, wayback } as unknown as HistoryDeps };
}

describe("the history check", () => {
  const tally: HistoryCompetitor = {
    name: "Tally",
    domain: TALLY.domain,
    from: "day0",
    notes: [],
    pages: [page("pricing", "2026-12-06", silver("₹ 750"))],
    // The copy of Day 0 that showed ₹285.
    extraCopies: [page("pricing", TALLY.date, silver("₹ 285"), true)],
  };
  const acme: HistoryCompetitor = { name: "Acme", domain: "acme.example.com", from: "day0", notes: [], pages: [page("pricing", "2026-12-06", "Plans\nPro\n$10", false, "acme.example.com")] };
  const ghost: HistoryCompetitor = { name: "Ghost", domain: "ghost.example.com", from: "day0", notes: [], pages: [page("home", "2026-12-06", "Ghost home", false, "ghost.example.com")] };

  it("adds the Day 0 copy of 2025-06-10 for Tally, compares it, and never counts a change that stands on it", async () => {
    const w = setUp({
      answer: (user) => {
        // The AI points at the ₹285 copy, as Day 0's AI did: ₹750 -> ₹285 and ₹285 -> ₹750.
        const n = numberPages([page("pricing", "2025-01-10", silver("₹ 750"), true), page("pricing", TALLY.date, silver("₹ 285"), true), page("pricing", "2025-12-07", silver("₹ 750"), true), page("pricing", "2026-12-06", silver("₹ 750"))]);
        const at = (i: number, needle: string) => n[i].first + n[i].lines.findIndex((l) => l.includes(needle));
        expect(user).toContain("2025-06-10");
        // Each pair is a call of its own (RR-04): the AI answers the change that belongs to the pair it is shown.
        const all = [
            { kind: "price", plan: "TallyPrime Silver", text: "The 1 month price fell from ₹750 to ₹285.", before_text: "TallyPrime Silver 1 Month costs ₹750", after_text: "TallyPrime Silver 1 Month costs ₹285", before_first: at(0, "TallyPrime Silver"), before_last: at(0, "₹ 750"), after_first: at(1, "TallyPrime Silver"), after_last: at(1, "₹ 285") },
            { kind: "price", plan: "TallyPrime Silver", text: "The 1 month price rose from ₹285 to ₹750.", before_text: "TallyPrime Silver 1 Month costs ₹285", after_text: "TallyPrime Silver 1 Month costs ₹750", before_first: at(1, "TallyPrime Silver"), before_last: at(1, "₹ 285"), after_first: at(2, "TallyPrime Silver"), after_last: at(2, "₹ 750") },
        ];
        return { changes: user.includes("taken 2025-01-10 (older)") ? [all[0]] : user.includes("taken 2025-06-10 (older)") ? [all[1]] : [] };
      },
    });
    const run = await runHistoryEval(w.deps, [{ id: "in", name: "India", competitors: [tally, acme, ghost] }]);
    const india = run.markets[0];
    const t = india.runs[0];
    expect(t.extraAdded).toEqual([TALLY.date]);
    expect(t.archivedCopies).toBe(2 + 0);
    expect(t.outcome!.copies.map((c) => c.capturedAt.slice(0, 10))).toEqual(["2025-01-10", "2025-06-10", "2025-12-07", "2026-12-06"]);
    expect(tallyCheck(india)).toEqual({ exercised: true, counted: 0, held: 2, refused: 0 });
    const bars = historyBarsOf(india);
    expect(bars.bar1).toBe(true);
    // Both of the AI's changes were held back, none refused; the one competitor with no change and the one with no history are the others.
    expect(bars).toMatchObject({ aiChanges: 2, refusedByCode: 0, keptChanges: 0, complete: true });
    expect(india.runs[1].outcome).toMatchObject({ result: "unchanged" });
    expect(india.runs[2].outcome).toMatchObject({ result: "unreadable" });
    // No change was kept, so the quote bar was not tested, and the bar that needs two decided competitors is not met (Tally is "not confirmed").
    expect(bars.bar3).toBe(false);
    expect(bars.bar4).toBe(false);
    expect(bars.decided).toBe(1);
  });

  it("fails bar 1 when the copy of 2025-06-10 was not one of the copies compared", async () => {
    const w = setUp();
    const without = { ...tally, extraCopies: [] };
    const run = await runHistoryEval(w.deps, [{ id: "in", name: "India", competitors: [without] }]);
    expect(tallyCheck(run.markets[0])).toMatchObject({ exercised: false, counted: 0 });
    expect(historyBarsOf(run.markets[0]).bar1).toBe(false);
  });

  it("has no bar 1 for a market without Tally, and counts the refusals, the kept changes and the quotes found again", async () => {
    const w = setUp({
      answer: () => ({
        changes: [
          // Kept: a trial that grew.
          { kind: "trial", text: "The trial grew from 14 to 30 days.", before_text: "Trial for 14 days", after_text: "Trial for 30 days", before_first: 2, after_first: 4 },
          // Refused: lines that are in no copy.
          { kind: "trial", text: "The trial grew from 14 to 90 days.", before_text: "Trial for 14 days", after_text: "Trial for 90 days", before_first: 900, after_first: 901 },
        ],
      }),
    });
    const copies = [archived("2026-03-10", "Home\nTrial for 14 days", "acme.example.com"), archived("2026-06-10", "Home\nTrial for 30 days", "acme.example.com")];
    const deps = { ...w.deps, wayback: { history: async () => ({ ok: true as const, pages: copies, failed: [] }) } } as unknown as HistoryDeps;
    const pages = [page("pricing", "2026-12-06", "Home\nTrial for 30 days", false, "acme.example.com")];
    const run = await runHistoryEval(deps, [{ id: "us", name: "US", competitors: [{ ...acme, pages }, { ...acme, name: "Acme two", pages }] }]);
    const bars = historyBarsOf(run.markets[0]);
    expect(bars.bar1).toBeNull();
    expect(bars.tally).toBeNull();
    expect(bars).toMatchObject({ aiChanges: 4, refusedByCode: 2, keptChanges: 2, quotesNotFound: 0, bar3: true });
    expect(bars.refusedRate).toBe(0.5);
    expect(bars.bar2).toBe(false);
    expect(bars.decided).toBe(2);
    expect(bars.bar4).toBe(true);
  });

  it("records the tokens of each competitor, stops at the cap, and says which competitors were not run", async () => {
    const w = setUp();
    const { TokenCapError } = await import("@/lib/ai/budget");
    let calls = 0;
    const deps = {
      ...w.deps,
      ai: {
        chat: async () => {
          if (++calls === 2) throw new TokenCapError("the history check", 60_000, 59_900);
          w.ledger.record("openai/gpt-oss-120b", 500, 100);
          return { data: { changes: [] }, model: "m", attempts: 1 } as never;
        },
      },
    } as unknown as HistoryDeps;
    const changing = (name: string, domain: string): HistoryCompetitor => ({ name, domain, from: "day0", notes: [], pages: [page("pricing", "2026-12-06", "Plans\nPro\n$12", false, domain)] });
    const archive = { history: async (a: string) => ({ ok: true as const, pages: [archived("2026-03-10", "Plans\nPro\n$10", new URL(a).host)], failed: [] }) };
    const run = await runHistoryEval({ ...deps, wayback: archive } as unknown as HistoryDeps, [{ id: "us", name: "US", competitors: [changing("One", "one.example.com"), changing("Two", "two.example.com"), changing("Three", "three.example.com")] }]);
    expect(run.markets[0].runs.map((r) => [r.name, r.outcome?.result ?? "not run"])).toEqual([["One", "unchanged"], ["Two", "not run"], ["Three", "not run"]]);
    expect(run.markets[0].runs[0].tokens).toBe(600);
    expect(run.stopped).toBe("The token cap for the history check would be passed: 59900 of 60000 tokens are used or set aside. Nothing more was sent.");
    expect(historyBarsOf(run.markets[0]).complete).toBe(false);
    expect(HISTORY_CAP).toBe(60_000);
  });

  it("writes the results with the bars, the Tally case, how each competitor ended and no page text", async () => {
    const w = setUp();
    const run = await runHistoryEval(w.deps, [{ id: "in", name: "India", competitors: [tally, acme, ghost] }]);
    const text = renderHistoryResults(run);
    expect(text).toContain("# History check 1: results");
    expect(text).toContain("| India | 3 of 3 | PASS |");
    expect(text).toContain("The copy was one of the copies compared: yes (it was not among the quarterly copies, so the copy Day 0 saved was added: 2025-06-10).");
    expect(text).toContain("| India | Acme | no change |");
    expect(text).toContain("| India | Ghost | no history |");
    expect(text).toContain("a bar that was not tested is not passed");
    expect(text).not.toContain("Buy TallyPrime");
  });

  it("writes the results of check 2 under its own name and document, and shows the pairs asked about", async () => {
    const w = setUp();
    const run = await runHistoryEval(w.deps, [{ id: "in", name: "India", competitors: [tally, acme, ghost] }]);
    const text = renderHistoryResults(run, HISTORY_CHECKS.history2);
    expect(text).toContain("# History check 2: results");
    expect(text).toContain("npm run eval -- history2");
    expect(text).toContain("docs/evals/HISTORY-2.md");
    expect(text).toContain("Pairs compared (changed, asked about)");
    expect(HISTORY_CHECKS.history2).toMatchObject({ results: "docs/evals/HISTORY-2-results.md", raw: "day0/raw/history-2.json" });
  });
});

describe("bar 2 as it is read after HISTORY-2 (RR-05, answer 4)", () => {
  it("allows one refusal when the AI gives fewer than 10 changes, and 10% otherwise", async () => {
    const { bar2Holds, HISTORY_CHECKS } = await import("@/lib/eval/history");
    // HISTORY-2's own reading: 1 refusal of 7 changes is 14.3%, a fail. It stays so for HISTORY-1 and HISTORY-2.
    expect(bar2Holds("ten_percent", 7, 1)).toBe(false);
    expect(HISTORY_CHECKS.history1.bar2).toBe("ten_percent");
    expect(HISTORY_CHECKS.history2.bar2).toBe("ten_percent");
    // The reading for later checks.
    expect(bar2Holds("one_refusal_under_ten", 7, 1)).toBe(true);
    expect(bar2Holds("one_refusal_under_ten", 7, 2)).toBe(false);
    expect(bar2Holds("one_refusal_under_ten", 9, 1)).toBe(true);
    expect(bar2Holds("one_refusal_under_ten", 10, 1)).toBe(true);
    expect(bar2Holds("one_refusal_under_ten", 10, 2)).toBe(false);
    expect(bar2Holds("one_refusal_under_ten", 20, 2)).toBe(true);
    expect(bar2Holds("one_refusal_under_ten", 20, 3)).toBe(false);
    // The AI gave nothing: the bar cannot be shown, under either reading.
    expect(bar2Holds("one_refusal_under_ten", 0, 0)).toBe(false);
    expect(bar2Holds("ten_percent", 0, 0)).toBe(false);
  });
});
