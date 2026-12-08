import { describe, expect, it } from "vitest";
import { countryAddresses, countryPagesOn, currenciesIn, currencyNote, isForCountry, MAX_COUNTRY_TRIES, NOT_FOUND_COUNTRY_NOTE } from "@/lib/facts/country";
import { readHtml } from "@/lib/sources/html";

// RR-03, part B3 (answer 3): the page meant for the report's country. Pure; the reading on an invented network is in factsPages.test.ts.

const page = (finalUrl: string, over: { locale?: string; alternates?: { hreflang: string; url: string }[] } = {}) => ({ finalUrl, locale: over.locale ?? "en", alternates: over.alternates ?? [] });

describe("the alternate versions a page points at", () => {
  it("are read from its link entries, with the address made whole and the language in lower case", () => {
    const html = `<html lang="en_GB"><head>
      <link rel="alternate" hreflang="en-GB" href="/uk/">
      <link rel="ALTERNATE" hreflang="en_IN" href="https://acme.example.com/in/#top">
      <link rel="alternate" hreflang="x-default" href="https://acme.example.com/">
      <link rel="stylesheet" hreflang="fr" href="/style.css">
      <link rel="alternate" hreflang="de" href="javascript:alert(1)">
      <link rel="alternate" hreflang="" href="/nothing">
      </head><body>Hello</body></html>`;
    const read = readHtml(html, "https://acme.example.com/pricing");
    expect(read.locale).toBe("en-gb");
    expect(read.lang).toBe("en");
    expect(read.alternates).toEqual([
      { hreflang: "en-gb", url: "https://acme.example.com/uk/" },
      { hreflang: "en-in", url: "https://acme.example.com/in/" },
      { hreflang: "x-default", url: "https://acme.example.com/" },
    ]);
  });

  it("are none, and the locale empty, on a page that says nothing", () => {
    const read = readHtml("<html><body>Hello</body></html>", "https://acme.example.com/");
    expect(read.alternates).toEqual([]);
    expect(read.locale).toBe("");
  });
});

describe("is a page already the one meant for the country", () => {
  it("is when its own language names the country, or its address starts with the country's part", () => {
    expect(isForCountry(page("https://acme.example.com/", { locale: "en-gb" }), "GB")).toBe(true);
    expect(isForCountry(page("https://acme.example.com/uk/pricing"), "GB")).toBe(true);
    expect(isForCountry(page("https://acme.example.com/en-in/"), "IN")).toBe(true);
    expect(isForCountry(page("https://acme.example.com/"), "GB")).toBe(false);
    expect(isForCountry(page("https://acme.example.com/", { locale: "en-us" }), "GB")).toBe(false);
    expect(isForCountry(page("https://acme.example.com/in/"), "GB")).toBe(false);
  });
});

describe("the addresses tried for a country's page", () => {
  it("are, first, the alternates the page points at for the country, on the same domain only", () => {
    const home = page("https://acme.example.com/", {
      alternates: [
        { hreflang: "en-us", url: "https://acme.example.com/us/" },
        { hreflang: "en-gb", url: "https://acme.example.com/gb-version/" },
        { hreflang: "en-gb", url: "https://elsewhere.example.net/uk/" },
        { hreflang: "en-gb", url: "https://uk.acme.example.com/" },
      ],
    });
    // The other domain is left out; a subdomain of the same site is allowed.
    expect(countryAddresses(home, "GB")).toEqual(["https://acme.example.com/gb-version/", "https://uk.acme.example.com/"]);
  });

  it("are then the usual paths of the country, in front of the page's own path, and never more than two", () => {
    expect(countryAddresses(page("https://acme.example.com/"), "GB")).toEqual(["https://acme.example.com/uk/", "https://acme.example.com/en-gb/"]);
    expect(countryAddresses(page("https://acme.example.com/pricing"), "IN")).toEqual(["https://acme.example.com/in/pricing", "https://acme.example.com/en-in/pricing"]);
    expect(countryAddresses(page("https://acme.example.com/"), "US")).toEqual(["https://acme.example.com/us/", "https://acme.example.com/en-us/"]);
    const many = page("https://acme.example.com/", { alternates: [{ hreflang: "en-gb", url: "https://acme.example.com/a/" }] });
    expect(countryAddresses(many, "GB")).toHaveLength(MAX_COUNTRY_TRIES);
    expect(countryAddresses(many, "GB")[0]).toBe("https://acme.example.com/a/");
  });

  it("are not made from the path of a page that is already in a part of the site for another language or country", () => {
    expect(countryAddresses(page("https://acme.example.com/de/preise"), "GB")).toEqual([]);
    expect(countryAddresses(page("https://acme.example.com/en-us/pricing"), "GB")).toEqual([]);
  });

  it("never include the page itself", () => {
    const home = page("https://acme.example.com/", { alternates: [{ hreflang: "en-gb", url: "https://acme.example.com/" }, { hreflang: "en-gb", url: "https://acme.example.com/uk/" }] });
    expect(countryAddresses(home, "GB")).toEqual(["https://acme.example.com/uk/", "https://acme.example.com/en-gb/"]);
  });
});

describe("the currency of the prices on a page", () => {
  it("is found from a sign before a number, or a code", () => {
    expect(currenciesIn("Pro $19 a month")).toEqual(["USD"]);
    expect(currenciesIn("From £9.99, or 12 USD")).toEqual(["USD", "GBP"]);
    expect(currenciesIn("₹1,100 a month, Rs. 900 a year")).toEqual(["INR"]);
    expect(currenciesIn("Pay in EUR or €20")).toEqual(["EUR"]);
    expect(currenciesIn("No prices here, only a $ sign and 5 users")).toEqual([]);
  });

  it("is said when the prices are not in the country's currency, and not when any of them is", () => {
    expect(currencyNote("pricing", "Pro $19 a month", "GB")).toBe("pricing page: its prices are in dollars, not pounds (the currency of United Kingdom).");
    expect(currencyNote("home", "From ₹500", "US")).toBe("home page: its prices are in rupees, not dollars (the currency of United States).");
    expect(currencyNote("pricing", "Pro £19 a month", "GB")).toBeNull();
    expect(currencyNote("pricing", "Pro £19 or $24 a month", "GB")).toBeNull();
    expect(currencyNote("pricing", "Contact us for a quote", "GB")).toBeNull();
  });

  it("has a note for a page that is not found", () => {
    expect(NOT_FOUND_COUNTRY_NOTE("GB")).toBe("page for United Kingdom not found; prices may be for another country.");
    expect(NOT_FOUND_COUNTRY_NOTE("IN")).toBe("page for India not found; prices may be for another country.");
  });
});

describe("whether a site has pages for countries (RR-14, part E5)", () => {
  const page = (alternates: string[], links: string[] = [], finalUrl = "https://acme.example.com/") => ({ finalUrl, alternates: alternates.map((hreflang) => ({ hreflang, url: "https://acme.example.com/x" })), links: links.map((url) => ({ url, text: "x" })) });

  it("reads hreflang entries with a country, and links into a country's part of the same domain", () => {
    expect(countryPagesOn(page(["de-ch", "x-default", "fr"]), "US")).toEqual({ other: true, own: false });
    expect(countryPagesOn(page(["en-gb"]), "GB")).toEqual({ other: false, own: true });
    expect(countryPagesOn(page([], ["https://acme.example.com/uk/", "https://acme.example.com/en-au/pricing"]), "GB")).toEqual({ other: true, own: true });
    expect(countryPagesOn(page([], [], "https://acme.example.com/in/pricing"), "US")).toEqual({ other: true, own: false });
  });

  it("does not take a language, a word or another site for a country", () => {
    expect(countryPagesOn(page(["en", "de"], ["https://acme.example.com/de/", "https://acme.example.com/about-us", "https://other.example.net/au/"]), "US")).toEqual({ other: false, own: false });
  });
});
