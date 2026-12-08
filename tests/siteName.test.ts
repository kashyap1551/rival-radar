import { describe, expect, it } from "vitest";
import { aiName, registeredLabel, siteNameOf } from "@/lib/intake/siteName";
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
