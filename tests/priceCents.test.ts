import { describe, expect, it } from "vitest";
import { hasAmount } from "@/lib/facts/rules";
import { htmlToText, readHtml } from "@/lib/sources/html";

// RR-65, part 4: a site that sets the cents of a price as a small raised number ("$2" then a superscript "50") was read as "$2 50", and the report showed "$2 $2 50" for $2.50.
// The markup below is a few invented lines of that shape, not a copy of any site's page.

const card = (inner: string) => `<html><body><div class='price'>${inner}</div></body></html>`;
const lines = (html: string) => readHtml(html, "https://shop.example.com/pricing").text.split("\n");

describe("the cents of a price", () => {
  it("are joined to the dollars when they are a superscript in a span (the shape of the real run)", () => {
    const text = lines(card(`<span class='annual-price'>$2</span>\n<span class='month-price d-none'>$2<span class='super'>50</span></span>`));
    expect(text).toEqual(["$2 $2.50"]);
  });

  it("are joined when they are a <sup>", () => {
    expect(lines(card("<span>$19<sup>99</sup></span> <span>per user per month</span>"))).toEqual(["$19.99 per user per month"]);
  });

  it("are joined after a pound, a euro or a rupee sign, and after thousands", () => {
    expect(htmlToText("<p>£7<sup>25</sup></p>")).toBe("£7.25");
    expect(htmlToText("<p>€12<sup class='cents'>00</sup></p>")).toBe("€12.00");
    expect(htmlToText("<p>₹1,499<span class='decimal'>50</span></p>")).toBe("₹1,499.50");
  });

  it("make an amount of money that code finds, once", () => {
    const [line] = lines(card("<span>$2<sup>50</sup></span> per user"));
    expect(line).toBe("$2.50 per user");
    expect(hasAmount(line)).toBe(true);
    expect(line.match(/\$\d/g)).toHaveLength(1);
  });

  it("are left alone when the raised number is a footnote, or does not follow an amount", () => {
    expect(htmlToText("<p>Price $19<sup>1</sup> per month</p>")).toBe("Price $19 1 per month");
    expect(htmlToText("<p>Pro<sup>50</sup> plan</p>")).toBe("Pro 50 plan");
    expect(htmlToText("<p>Used by 2<sup>10</sup> teams</p>")).toBe("Used by 2 10 teams");
    // A decimal that is already written is not given a second one.
    expect(htmlToText("<p>$2.50<sup>50</sup></p>")).toBe("$2.50 50");
  });

  it("do not run into the words after them", () => {
    expect(htmlToText("<p>$2<sup>50</sup>per user</p>")).toBe("$2.50 per user");
  });
});
