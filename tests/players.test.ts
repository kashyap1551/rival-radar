import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { REPORT_VIEW } from "@/app/wording";
import { parseReportFile } from "@/lib/report/file";
import { reportToMarkdown } from "@/lib/report/markdown";
import { playerLabel } from "@/lib/report/players";
import type { Player, Report } from "@/lib/report/types";
import { sampleFile } from "@/lib/samples/list";

// RR-17, part D: "Leader" is shown only when what the AI cited is of two or more different kinds; otherwise the label says what it rests on.
// RR-17b, part C: "Challenger" follows the same rule. "Newcomer" claims an age that no step reads, so it is never shown.
// RR-18, part B: a challenger says what it was judged on, as a leader does; and the line above the players is the owner's, word for word.

const sample = (id: string): Report => {
  const opened = parseReportFile(readFileSync(`public${sampleFile(id)}`, "utf8"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};

const claim = (id: string, competitor: string) => ({ id, text: "A claim.", competitor, sourceUrl: "https://acme.example.com/", quote: "Some words of the page", capturedAt: "2026-12-01T00:00:00Z", kind: "fact" as const });

/** Acme has one of everything a role can cite; Bolt has reviews of its own. */
const report: Report = {
  ...sample("us-meeting-notes"),
  claims: [claim("c001", "Acme"), claim("c002", "Acme"), claim("c003", "Acme"), claim("c004", "Acme")],
  counted: [
    { id: "n001", competitor: "Acme", text: "Acme: 50 App Store reviews about the product were tagged. By topic: 9 about bugs. By tone: 20 negative, 4 mixed and 26 positive." },
    { id: "n002", competitor: "Acme", text: "Acme: 9 of the 13 App Store reviews about bugs gave 1 or 2 stars." },
    { id: "n003", competitor: "Acme", text: "Acme: 7 Hacker News comments about the product were tagged (only 7 texts). By topic: 6 about other." },
    { id: "n004", competitor: "Acme", text: "Acme lists 3 open roles on its careers page (read on 7 December 2026): Sales 3." },
    { id: "n005", competitor: "Acme", text: 'Acme: a recent Hacker News comment about price, 2026-09-01: "Their App Store reviews are bad"' },
    { id: "n006", competitor: "Bolt", text: "Bolt: 20 App Store reviews about the product were tagged. By topic: 9 about bugs." },
    { id: "n007", competitor: null, text: "2 of 4 competitors show a free plan on the pages read: Acme, Bolt." },
  ],
  pricing: [{ competitor: "Acme", plans: [{ name: "Pro", claimId: "c001" }], freeTier: "yes", freeTierClaimId: "c002", trial: "unknown", trialClaimId: null, priceMoves: [], notFound: [] }],
  offer: [{ name: "invoicing", claimIdByCompetitor: { Acme: "c003" }, onlyOne: null }],
  selling: [{ competitor: "Acme", motion: "unknown", freeTrial: "unknown", demoCall: "unknown", openRoles: [{ team: "Sales", count: 3, claimIds: ["n004"] }], rolesCountId: "n004" }],
};

const leader = (...claimIds: string[]): Player => ({ competitor: "Acme", role: "leader", claimIds });
const label = (player: Player) => playerLabel(report, player);

describe("the label of a leader", () => {
  it("says what it rests on when that is one kind of thing, and does not say leader", () => {
    expect(label(leader("n001"))).toBe("Judged on App Store reviews only");
    expect(label(leader("n001", "n002"))).toBe("Judged on App Store reviews only");
    expect(label(leader("c001", "c002"))).toBe("Judged on published prices only");
    expect(label(leader("c003"))).toBe("Judged on listed features only");
    expect(label(leader("n004"))).toBe("Judged on open roles only");
    // What its pages say about itself is no count of anything.
    expect(label(leader("c001", "c004"))).toBe("Judged on published prices only");
    // Reviews and comments are both what customers say: one kind. The words quoted in an example are not read.
    expect(label(leader("n005"))).toBe("Judged on Hacker News comments only");
    expect(label(leader("n001", "n003"))).toBe("Judged on App Store reviews and Hacker News comments only");
  });

  it("says leader, and what it is judged on, when two or more different kinds are cited", () => {
    expect(label(leader("n001", "n004"))).toBe("Leader, judged on App Store reviews and open roles");
    expect(label(leader("c001", "c003", "n003"))).toBe("Leader, judged on Hacker News comments, published prices and listed features");
  });

  it("does not count what is said about the market or about another competitor, and says not enough evidence when nothing is left", () => {
    expect(label(leader("c001", "n006"))).toBe("Judged on published prices only");
    expect(label(leader("c004"))).toBe("Not enough evidence");
    expect(label(leader("n006", "n007"))).toBe("Not enough evidence");
  });

  it("says not enough evidence where the AI named no role", () => {
    expect(label({ competitor: "Acme", role: null, claimIds: [] })).toBe("Not enough evidence");
  });
});

describe("the label of a challenger (RR-17b, part C)", () => {
  const challenger = (...claimIds: string[]) => label({ competitor: "Acme", role: "challenger", claimIds });

  it("says challenger, and what it is judged on, when two or more different kinds are cited", () => {
    expect(challenger("n001", "n004")).toBe("Challenger, judged on App Store reviews and open roles");
    expect(challenger("c001", "c003")).toBe("Challenger, judged on published prices and listed features");
  });

  it("says what it rests on when that is one kind of thing, and not enough evidence when it is nothing", () => {
    expect(challenger("n001")).toBe("Judged on App Store reviews only");
    expect(challenger("n001", "n003")).toBe("Judged on App Store reviews and Hacker News comments only");
    expect(challenger("c001", "c004")).toBe("Judged on published prices only");
    expect(challenger("c004", "n006")).toBe("Not enough evidence");
  });
});

describe("the label of a newcomer (RR-17b, part C)", () => {
  const newcomer = (...claimIds: string[]) => label({ competitor: "Acme", role: "newcomer", claimIds });

  it("is never newcomer, however much is cited: nothing that is read says how old a product is", () => {
    expect(newcomer("c001")).toBe("Judged on published prices only");
    expect(newcomer("c001", "c003")).toBe("Judged on published prices and listed features only");
    expect(newcomer("n001", "n004", "c001", "c003")).toBe("Judged on App Store reviews, open roles, published prices and listed features only");
    expect(newcomer("c004")).toBe("Not enough evidence");
  });
});

describe("the labels of the three samples", () => {
  const labels = (id: string) => {
    const r = sample(id);
    return r.market.players.map((p) => `${p.competitor}: ${playerLabel(r, p)}`);
  };

  it("are these", () => {
    expect(labels("us-meeting-notes")).toEqual([
      "Gong.io: Judged on App Store reviews only",
      "Chorus: Judged on App Store reviews and Hacker News comments only",
      "Fireflies AI: Challenger, judged on App Store reviews, published prices and listed features",
      "Otter Business: Challenger, judged on Hacker News comments and published prices",
      "Avoma: Challenger, judged on published prices and listed features",
    ]);
    expect(labels("in-gst-billing")).toEqual([
      "ClearTax GST: Judged on open roles only",
      "Zoho Books: Judged on App Store reviews only",
      "TallyPrime: Judged on published prices only",
      "Busy GST: Judged on App Store reviews only",
      "myBillBook GST: Judged on published prices only",
    ]);
    expect(labels("uk-mtd-bookkeeping")).toEqual([
      "QuickBooks Self-Employed: Challenger, judged on published prices and listed features",
      "FreeAgent Accounting: Challenger, judged on published prices and listed features",
      "Xero Accounting: Judged on App Store reviews only",
      "Sage Business Cloud Accounting: Not enough evidence",
      "KashFlow Accounting: Judged on published prices only",
    ]);
  });

  it("are the same in the Markdown file", () => {
    const markdown = reportToMarkdown(sample("uk-mtd-bookkeeping"));
    expect(markdown).toContain("- **Xero Accounting:** Judged on App Store reviews only. It rests on:");
    expect(markdown).toContain("- **KashFlow Accounting:** Judged on published prices only. It rests on:");
    expect(markdown).not.toContain("Newcomer");
  });
});

describe("the line above the players (RR-18, part B)", () => {
  it("is the owner's approved words, word for word", () => {
    expect(REPORT_VIEW.playersIntro).toBe("A role is the AI's reading of the evidence. Where it rests on too little, the label says what it was judged on instead.");
  });
});
