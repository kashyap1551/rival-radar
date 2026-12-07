import { describe, expect, it } from "vitest";
import { describeLayout, planLayout } from "@/lib/samples/layout";

// RR-09, part C: where a plan's name stands against the price a claim cites. An invented page; counts only.

const filler = (n: number, word = "Feature") => Array.from({ length: n }, (_, i) => `${word} ${i + 1}`);
const page = (parts: string[][]) => parts.flat().join("\n");

describe("the layout around a quote", () => {
  it("counts the lines between a plan's name and a price far below it, with the other prices in the way", () => {
    const text = page([["Pro"], filler(5), ["Billing and more", "₹5,000/year"], filler(3), ["Gold"], filler(2), ["Reports for shops", "₹9,000/year"]]);
    const layout = planLayout(text, "Reports for shops ₹9,000/year", "Pro")!;
    expect(layout).toMatchObject({ quoteAt: [15, 16], nameLines: 1, inQuote: false, nearestAbove: 14, nearestBelow: null, amountsBetween: 1, lineAbove: { chars: 9, amount: false } });
    expect(describeLayout(layout)).toBe("the name stands on 1 line of the page's 16 (nearest above: 14 lines up, with 1 other amount between it and the quote)");
  });

  it("says when the name stands in the quote, or right above it", () => {
    const text = page([filler(2), ["Starter", "₹499/month"], filler(2)]);
    expect(planLayout(text, "Starter ₹499/month", "Starter")).toMatchObject({ inQuote: true });
    expect(describeLayout(planLayout(text, "Starter ₹499/month", "Starter"))).toBe("the plan's name stands in the quote");
    const above = planLayout(page([["Starter"], ["Billing for shops", "₹499/month"]]), "Billing for shops ₹499/month", "Starter")!;
    expect(above).toMatchObject({ nearestAbove: 1, amountsBetween: 0 });
  });

  it("says when the name is not on the page at all, or the quote is not found", () => {
    const text = page([filler(3), ["Billing for shops", "₹499/month"]]);
    expect(describeLayout(planLayout(text, "Billing for shops ₹499/month", "Enterprise"))).toBe("the plan's name is not on the page");
    expect(planLayout(text, "A line the page does not hold", "Pro")).toBeNull();
    expect(describeLayout(null)).toContain("not found");
  });

  it("finds a name that stands below the quote, and ignores blank lines in its counts", () => {
    const text = ["Billing for shops", "₹499/month", "", "", "Details", "Pro"].join("\n");
    expect(planLayout(text, "Billing for shops ₹499/month", "Pro")).toMatchObject({ nearestAbove: null, nearestBelow: 2, amountsBetween: null });
  });

  it("never returns a word of the page", () => {
    const layout = planLayout(page([["Pro"], ["Billing for shops", "₹499/month"]]), "Billing for shops ₹499/month", "Pro")!;
    expect(JSON.stringify(layout)).not.toContain("Billing");
    expect(JSON.stringify(layout)).not.toContain("shops");
  });
});
