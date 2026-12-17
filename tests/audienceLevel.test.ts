import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { levelOf, levelOfClaim } from "@/lib/brief/profile";
import { positioningOf } from "@/lib/map/map";
import { parseReportFile } from "@/lib/report/file";

// RR-61, part (a): the price map puts a competitor under "For small ones", "Both sizes, or no size named" or "For large organisations" by what it says it is for. The rule reads the
// competitor's own words (the quote); the AI's sentence is read only when the quote names no size.

const FIREFLIES = "Teams of all sizes, including individuals, small teams, fast-growing businesses, and large-scale enterprises.";

describe("the level of who it is for", () => {
  it("puts 'teams of all sizes, including individuals, small teams' under both sizes, even when the AI's sentence kept only the large end", () => {
    expect(levelOfClaim({ quote: "Teams of all sizes, including individuals, small teams", text: "Built for large-scale enterprises." })).toBe("middle");
    expect(levelOfClaim({ quote: FIREFLIES, text: "Built for large-scale enterprises." })).toBe("middle");
  });

  it("takes the words 'all sizes' as both, even with a large word beside them", () => {
    expect(levelOf("Flexible plans for teams of all sizes. Upgrade to get unlimited transcription.")).toBe("middle");
    expect(levelOf("Companies of any size, from the largest enterprises.")).toBe("middle");
    expect(levelOf("Built for every size of company, including large enterprises.")).toBe("middle");
  });

  it("lets the quote win over the sentence: the page says small, the AI's sentence says large", () => {
    expect(levelOfClaim({ quote: "Made for freelancers and solopreneurs.", text: "Made for large enterprises." })).toBe("small");
    expect(levelOfClaim({ quote: "Governance for enterprises.", text: "Made for freelancers." })).toBe("large");
  });

  it("reads the AI's sentence only when the quote names no size", () => {
    expect(levelOfClaim({ quote: "Built for the whole go-to-market team", text: "It is for enterprises." })).toBe("large");
    expect(levelOfClaim({ quote: "Built for the whole go-to-market team", text: "It is for flatmates." })).toBe("middle");
  });

  it("keeps the old reading of a plain sentence", () => {
    expect(levelOf("It is for enterprises.")).toBe("large");
    expect(levelOf("It is for start-ups and freelancers.")).toBe("small");
    expect(levelOf("It is for individuals and large enterprises.")).toBe("middle");
  });
});

describe("the three published samples' price maps", () => {
  const groups = (id: string) => {
    const opened = parseReportFile(readFileSync(`public/samples/${id}.json`, "utf8"));
    if (!opened.ok) throw new Error(id);
    return Object.fromEntries(positioningOf(opened.report).groups.map((g) => [g.group, g.points.map((p) => p.name)]));
  };

  it("has Fireflies AI under both sizes, and no one under large in the US sample", () => {
    const us = groups("us-meeting-notes");
    expect(us.middle).toContain("Fireflies AI");
    expect(us.large).toEqual([]);
  });

  it("keeps the groups of the India and UK samples as RR-61 found them (no competitor moved)", () => {
    expect(groups("in-gst-billing")).toEqual({ small: ["myBillBook GST", "TallyPrime", "Busy GST"], middle: ["Zoho Books"], large: [], unknown: ["ClearTax GST"] });
    expect(groups("uk-mtd-bookkeeping")).toEqual({ small: ["KashFlow Accounting", "QuickBooks Self-Employed", "FreeAgent Accounting", "Xero Accounting"], middle: [], large: [], unknown: ["Sage Business Cloud Accounting"] });
  });
});
