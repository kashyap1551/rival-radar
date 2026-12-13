import { describe, expect, it } from "vitest";
import type { GroqClient } from "@/lib/ai/groq";
import { askCard, askOpenings, isShowable, judgeCard, judgeOpenings } from "@/lib/battlecards/ask";
import { cardLines, complaintTotals, isFound } from "@/lib/battlecards/lines";
import { hasEnough, makeBattlecards, type Asker } from "@/lib/battlecards/make";
import { battlecardsSchema } from "@/lib/battlecards/types";
import { REPORT, SOURCES } from "./helpers/battleData";

// RR-39: battlecards and open ground. The data is invented and the AI is a stand-in.

const built = () => cardLines(REPORT, SOURCES);
const acme = () => built().cards[0];

describe("the lines code writes", () => {
  it("takes the promise, the price and the counted complaints, each with its quote, page and date", () => {
    expect(acme().lines.map((l) => [l.kind, l.id])).toEqual([
      ["promise", "c001"],
      ["price", "c002"],
      ["complaint", "complaint:bugs"],
      ["complaint", "complaint:price"],
    ]);
    for (const line of built().cards.flatMap((c) => c.lines)) {
      expect(line.quote).not.toBe("");
      expect(line.sourceUrl).toMatch(/^https:/);
      expect(line.capturedAt).toMatch(/^2026-/);
      expect(isFound(line, SOURCES)).toBe(true);
    }
    expect(acme().lines[2]).toMatchObject({ topic: "bugs", count: 2, of: 18 });
  });

  it("drops a line whose quote is not on its saved page, and says how many", () => {
    const { cards, dropped } = built();
    expect(cards[1].lines.map((l) => l.id)).not.toContain("c004");
    expect(dropped).toBe(1);
  });

  it("drops every line when the saved texts are not there", () => {
    const { cards, dropped } = cardLines(REPORT, new Map());
    expect(cards.flatMap((c) => c.lines)).toEqual([]);
    expect(dropped).toBe(8);
  });

  it("adds up complaints across competitors, and keeps only topics with 3 or more", () => {
    // bugs: 2 + 4 = 6. price: 1 + 1 = 2, too few.
    expect(complaintTotals(built().cards).map((t) => [t.topic, t.count, t.by.map((b) => [b.competitor, b.count])])).toEqual([["bugs", 6, [["Borel", 4], ["Acme", 2]]]]);
  });
});

describe("what code does with the AI's suggestions", () => {
  const lines = () => acme().lines;

  it("keeps a suggestion that names a line it was shown", () => {
    const out = judgeCard({ win: [{ text: "Keep working when the connection drops.", evidence: "e3" }], objections: [{ objection: "Acme already writes notes.", answer: "Ours also work offline.", evidence: "e1" }] }, lines(), REPORT.idea);
    expect(out).toEqual({ win: [{ text: "Keep working when the connection drops.", lineId: "complaint:bugs" }], objections: [{ objection: "Acme already writes notes.", answer: "Ours also work offline.", lineId: "c001" }], dropped: 0 });
  });

  it("drops one that names no line, or writes a number the line does not hold, or holds an address", () => {
    const out = judgeCard(
      {
        win: [
          { text: "A line that does not exist.", evidence: "e9" },
          { text: "Charge $5 a month instead.", evidence: "e2" },
          { text: "See https://example.com for more.", evidence: "e1" },
          { text: "Their $12 plan leaves room underneath.", evidence: "e2" },
        ],
        objections: [{ objection: "It crashes.", answer: "Ours crashed 0 times.", evidence: "e3" }],
      },
      lines(),
      REPORT.idea,
    );
    expect(out.win.map((w) => w.text)).toEqual(["Their $12 plan leaves room underneath."]);
    expect(out.objections).toEqual([]);
    expect(out.dropped).toBe(4);
  });

  it("shows at most three of each, and never the same one twice", () => {
    const five = ["One.", "Two.", "Three.", "Four.", "One."].map((text) => ({ text, evidence: "e1" }));
    const out = judgeCard({ win: five, objections: [] }, lines(), REPORT.idea);
    expect(out.win.map((w) => w.text)).toEqual(["One.", "Two.", "Three."]);
    expect(out.dropped).toBe(1);
  });

  it("refuses a very long sentence", () => {
    expect(isShowable("a".repeat(281), "")).toBe(false);
    expect(isShowable("Room for 1,000 users.", "up to 1000 users")).toBe(true);
  });

  it("counts an opening only when no company is said to answer it, and takes no number from the AI", () => {
    const totals = complaintTotals(built().cards);
    const names = ["Acme", "Borel"];
    expect(judgeOpenings({ topics: [{ topic: "bugs", answeredBy: [], opportunity: "A recorder that saves as it goes." }] }, totals, names)).toEqual({ found: [{ topic: "bugs", text: "A recorder that saves as it goes." }], dropped: 0 });
    expect(judgeOpenings({ topics: [{ topic: "bugs", answeredBy: ["borel"], opportunity: "x" }] }, totals, names).found).toEqual([]);
    expect(judgeOpenings({ topics: [{ topic: "bugs", answeredBy: [], opportunity: "Win the 6 people who complain." }] }, totals, names)).toEqual({ found: [], dropped: 1 });
    expect(judgeOpenings({ topics: [{ topic: "bugs", answeredBy: [], opportunity: "Do better than Acme." }] }, totals, names)).toEqual({ found: [], dropped: 1 });
    // A topic that was not asked about (price has too few) is never an opening.
    expect(judgeOpenings({ topics: [{ topic: "price", answeredBy: [], opportunity: "A fair price." }] }, totals, names).found).toEqual([]);
  });
});

describe("a report's battlecards", () => {
  function asker() {
    const asked: string[] = [];
    const stand: Asker = {
      card: async ({ competitor }) => {
        asked.push(competitor);
        return { win: [{ text: "Work offline.", lineId: "c001" }], objections: [], dropped: 1 };
      },
      openings: async ({ totals }) => {
        asked.push(`openings: ${totals.map((t) => t.topic).join()}`);
        return { found: [{ topic: "bugs", text: "A recorder that saves as it goes." }], dropped: 0 };
      },
    };
    return { stand, asked };
  }

  it("asks once for each competitor and once for the openings, and writes the counts itself", async () => {
    const { stand, asked } = asker();
    const progress: string[] = [];
    const set = await makeBattlecards(REPORT, SOURCES, stand, { now: () => Date.parse("2026-12-11T10:00:00Z"), onProgress: (d, t) => progress.push(`${d}/${t}`) });
    expect(asked).toEqual(["Acme", "Borel", "openings: bugs"]);
    expect(progress).toEqual(["0/2", "1/2", "2/2"]);
    expect(set.openings).toEqual([{ topic: "bugs", text: "A recorder that saves as it goes.", count: 6, by: [{ competitor: "Borel", count: 4, lineId: "complaint:bugs" }, { competitor: "Acme", count: 2, lineId: "complaint:bugs" }] }]);
    expect(set.noOpenings).toBeNull();
    expect(set.dropped).toBe(3);
    expect(battlecardsSchema.parse(set)).toEqual(set);
  });

  it("asks the AI nothing when there is nothing to rest a suggestion on", async () => {
    const { stand, asked } = asker();
    const set = await makeBattlecards(REPORT, new Map(), stand, { now: () => 0 });
    expect(asked).toEqual([]);
    expect(set.cards).toEqual([]);
    expect(set.noOpenings).toBe("too_few");
    expect(hasEnough(acme().lines.slice(0, 1))).toBe(false);
  });

  it("sends the AI the numbered evidence and the idea, under the two step names", async () => {
    const sent: { job: string; user: string }[] = [];
    const ai = {
      chat: async (request: { job: string; user: string; schema: { parse: (v: unknown) => unknown } }) => {
        sent.push(request);
        return { data: request.schema.parse(request.job === "battlecards" ? { win: [], objections: [] } : { topics: [{ topic: "bugs", answeredBy: [], opportunity: "Save as you go." }] }), model: "stand-in", attempts: 1 };
      },
    } as unknown as Pick<GroqClient, "chat">;
    await askCard(ai, { idea: REPORT.idea, competitor: "Acme", lines: acme().lines });
    await askOpenings(ai, { idea: REPORT.idea, totals: complaintTotals(built().cards), companies: [{ name: "Acme", says: ["notes"] }] });
    expect(sent.map((s) => s.job)).toEqual(["battlecards", "white_space"]);
    expect(sent[0].user).toContain("[e1]");
    expect(sent[0].user).toContain("2 of 18 tagged App Store reviews");
    expect(sent[1].user).toContain("It froze and lost the whole recording.");
  });
});
