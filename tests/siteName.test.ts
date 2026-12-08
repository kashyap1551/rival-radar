import { describe, expect, it } from "vitest";
import { aiName, registeredLabel, shownNameOf, siteNameOf } from "@/lib/intake/siteName";
import { readHtml } from "@/lib/sources/html";

// RR-14, part E3: a competitor is shown under its site's own name. Invented pages only.

const ai = { company: "Acme Inc", product: "Acme Insight Suite" };

describe("the name a site gives itself", () => {
  it("is the og:site_name, before anything the title or the AI says", () => {
    const page = readHtml('<html><head><meta property="og:site_name" content="Acme"><title>Acme Cloud | Feedback in one place</title></head></html>', "https://acme.example.com/");
    expect(page.siteName).toBe("Acme");
    expect(siteNameOf(page, "acme.com", ai)).toBe("Acme");
  });

  it("is else the title before its first separator", () => {
    expect(siteNameOf({ title: "Acme | Product feedback in one place" }, "acme.com", ai)).toBe("Acme");
    expect(siteNameOf({ title: "Acme – the board your users write on" }, "acme.io", ai)).toBe("Acme");
    expect(siteNameOf({ title: "Acme: ranked feedback" }, "acme.co.uk", ai)).toBe("Acme");
    expect(siteNameOf({ title: "ProductDesk - Roadmaps" }, "getproductdesk.com", { company: "ProductDesk", product: "ProductDesk" })).toBe("ProductDesk");
  });

  it("is not a slogan that stands where the name should", () => {
    expect(siteNameOf({ title: "Feedback that runs itself | Acme" }, "acme.com", ai)).toBeNull();
    expect(siteNameOf({ title: "Home" }, "acme.com", ai)).toBeNull();
    expect(siteNameOf({ title: "" }, "acme.com", ai)).toBeNull();
    expect(siteNameOf({ siteName: "The one place for everything your customers have ever told you about it", title: "" }, "acme.com", ai)).toBeNull();
  });
});

describe("a competitor whose address is a product page (RR-14b, part C)", () => {
  const square = { company: "Square", product: "Square Appointments" };
  const home = { siteName: "Square", title: "Square | Payments for small businesses" };

  it("takes the name from that page's title, before the site's og:site_name", () => {
    const product = { title: "Square Appointments | Booking software" };
    expect(shownNameOf({ product, home }, "squareup.com", square)).toBe("Square Appointments");
  });

  it("takes the site's name when the competitor is its home page", () => {
    expect(shownNameOf({ home }, "squareup.com", square)).toBe("Square");
  });

  it("takes the site's name when the product page's title begins with something else than a name", () => {
    for (const title of ["Pricing | Square", "Take bookings around the clock", ""]) expect(shownNameOf({ product: { title }, home }, "squareup.com", square), title).toBe("Square");
    expect(shownNameOf({ product: { title: "Home" } }, "squareup.com", square)).toBeNull();
  });
});

describe("the AI's name, when the site gives none", () => {
  it("drops a suffix the AI added to the company's name", () => {
    expect(aiName("Acme", "Acme Insight Suite")).toBe("Acme");
    expect(aiName("Acme", "Acme")).toBe("Acme");
    expect(aiName("Zed Software", "Ledgerly")).toBe("Ledgerly"); // a product with a name of its own
    expect(aiName("Acme", "Acmeville Notes")).toBe("Acmeville Notes"); // only whole words are the company's name
    expect(aiName("Acme", " ")).toBe("Acme");
  });

  it("reads the registered name of a domain", () => {
    expect(registeredLabel("www.acme.co.uk")).toBe("acme");
    expect(registeredLabel("app.acme.com")).toBe("acme");
  });
});
