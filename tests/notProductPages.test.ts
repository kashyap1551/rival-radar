import { describe, expect, it } from "vitest";
import { readCompetitorPages } from "@/lib/facts/pages";
import { checkCompetitor, linksForProduct } from "@/lib/intake/check";
import { candidatesFrom } from "@/lib/intake/candidates";
import { shownNameOf, titleNameOf } from "@/lib/intake/siteName";
import { readHtml } from "@/lib/sources/html";
import { isNotProductPath, titleNamesAPage } from "@/lib/sources/notProduct";
import { createWebsiteReader, pageCandidates, type Page } from "@/lib/sources/website";
import { fakeClock, fakeFetch, fakeResolver, htmlResponse, textResponse } from "./helpers/fakeNet";

// RR-65, part 1: in the first real run of the restaurant-scheduling idea, 7shifts' product page was its partner programme (/become-a-7shifts-partner/) and the competitor was shown
// as "7shifts Partner Program". A partner, careers, blog or legal page is never the product page or the pricing page, and a competitor is named by its product, not by a page's title.
// Invented sites, no network, no AI.

const HOST = "shifts.example.com";
const PARTNER = `https://${HOST}/become-a-shifts-partner/`;

const homeHtml = `<html lang="en"><head><title>Shifts: scheduling for restaurants</title><meta property="og:site_name" content="Shifts"></head><body>
<h1>Schedule your restaurant team</h1>
<a href="/become-a-shifts-partner/">Shifts Partner Program</a>
<a href="/careers/">Shifts careers</a>
<a href="/blog/shifts-scheduling-tips">Shifts scheduling tips</a>
<a href="/legal/shifts-terms">Shifts terms</a>
<a href="/restaurant-scheduling/">Shifts restaurant scheduling</a>
<a href="/pricing/">Pricing</a>
<a href="/partners/pricing">Partner pricing</a>
</body></html>`;
const partnerHtml = `<html lang="en"><head><title>Shifts Partner Program</title></head><body><h1>Become a partner</h1><p>Earn when you refer restaurants.</p></body></html>`;
const productHtml = `<html lang="en"><head><title>Restaurant scheduling | Shifts</title></head><body><h1>Restaurant scheduling</h1><p>Build a schedule in minutes.</p></body></html>`;
const pricingHtml = `<html lang="en"><head><title>Pricing | Shifts</title></head><body><h1>Pricing</h1><h2>Comp</h2><p>$29.99 per location per month</p></body></html>`;

function world() {
  const time = fakeClock();
  const asked: string[] = [];
  const routes: Record<string, string> = {
    [`https://${HOST}/`]: homeHtml,
    [PARTNER]: partnerHtml,
    [`https://${HOST}/restaurant-scheduling/`]: productHtml,
    [`https://${HOST}/pricing/`]: pricingHtml,
  };
  const net = fakeFetch((url) => {
    asked.push(url);
    if (url === `https://${HOST}/robots.txt`) return textResponse("User-agent: *\nAllow: /\n");
    return routes[url] ? htmlResponse(routes[url]) : undefined;
  });
  const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver({ [HOST]: ["93.184.216.34"] }).resolver, minIntervalMs: 0 });
  return { web, asked, clock: time.clock };
}

const raw = (productPage: string) => ({ company: "Shifts", product: "Shifts", domain: HOST, productPage, reason: "Schedules restaurant staff.", origin: "ai" as const });

describe("which pages are not product pages", () => {
  it("knows partner, careers, blog and legal pages, at any depth and in any spelling of the address", () => {
    for (const path of ["/become-a-7shifts-partner/", "/partners", "/partner-program", "/partnership/apply", "/affiliates", "/resellers", "/company/careers/engineering", "/careers", "/jobs", "/blog/scheduling-tips", "/legal/terms", "/privacy-policy", "/terms-of-service", "/cookie-policy", "/help", "/contact.html"]) {
      expect(isNotProductPath(path), path).toBe(true);
    }
  });

  it("leaves the pages of the product alone", () => {
    for (const path of ["/", "/pricing", "/pricing/", "/features/scheduling", "/products/team-scheduling", "/restaurant-scheduling/", "/solutions/restaurants", "/time-clock", "/tip-pooling", "/integrations/toast"]) {
      expect(isNotProductPath(path), path).toBe(false);
    }
  });

  it("knows a title that names a kind of page", () => {
    for (const title of ["7shifts Partner Program", "Careers at Acme", "Acme Pricing", "Acme Blog", "Privacy Policy"]) expect(titleNamesAPage(title), title).toBe(true);
    for (const title of ["7shifts", "Homebase", "When I Work", "ZoomShift"]) expect(titleNamesAPage(title), title).toBe(false);
  });
});

describe("the product page of a competitor", () => {
  it("is not the partner programme the AI named: the best link of the home page is used", async () => {
    const { web, asked } = world();
    const { proposal } = await checkCompetitor(raw(PARTNER), web, { sleep: async () => {} });
    expect(proposal.check.ok).toBe(true);
    expect(proposal.productPage).toBe(`https://${HOST}/restaurant-scheduling/`);
    expect(proposal.productPage).not.toContain("partner");
    // The partner page is never asked for.
    expect(asked).not.toContain(PARTNER);
  });

  it("falls back to the home page when no link of it is a product page", async () => {
    const { web } = world();
    const noLinks = createWebsiteReader({
      fetcher: fakeFetch((url) => (url.endsWith("/robots.txt") ? textResponse("") : url === `https://${HOST}/` ? htmlResponse(`<html><head><title>Shifts</title></head><body><a href="/become-a-shifts-partner/">Shifts partner</a></body></html>`) : undefined)).fetcher,
      clock: fakeClock().clock,
      resolver: fakeResolver({ [HOST]: ["93.184.216.34"] }).resolver,
      minIntervalMs: 0,
    });
    void web;
    const { proposal } = await checkCompetitor(raw(PARTNER), noLinks, { sleep: async () => {} });
    expect(proposal.check.ok).toBe(true);
    expect(proposal.productPage).toBe(`https://${HOST}/`);
  });

  it("is not a page that the AI's address leads on to (a redirect to the partner page)", async () => {
    const time = fakeClock();
    const net = fakeFetch((url) => {
      if (url.endsWith("/robots.txt")) return textResponse("");
      if (url === `https://${HOST}/`) return htmlResponse(homeHtml);
      if (url === `https://${HOST}/product`) return new Response(null, { status: 301, headers: { location: PARTNER } });
      if (url === PARTNER) return htmlResponse(partnerHtml);
      if (url === `https://${HOST}/restaurant-scheduling/`) return htmlResponse(productHtml);
      return undefined;
    });
    const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver({ [HOST]: ["93.184.216.34"] }).resolver, minIntervalMs: 0 });
    const { proposal } = await checkCompetitor(raw(`https://${HOST}/product`), web, time.clock);
    expect(proposal.productPage).toBe(`https://${HOST}/restaurant-scheduling/`);
  });

  it("is never taken from a link to such a page", () => {
    const home = { ...readHtml(homeHtml, `https://${HOST}/`), url: `https://${HOST}/`, finalUrl: `https://${HOST}/`, status: 200, fetchedAt: "2026-12-17T00:00:00Z", truncated: false } as Page;
    const links = linksForProduct(home, "Shifts", "Shifts");
    expect(links).toEqual([`https://${HOST}/restaurant-scheduling/`]);
  });

  it("is not a partner page when the App Store's seller gives one", () => {
    const [candidate] = candidatesFrom([{ country: "US", app: { id: 1, name: "Shifts", seller: "Shifts, Inc.", sellerUrl: PARTNER, ratingCount: 10 } as never }]);
    expect(candidate.productPage).toBe(`https://${HOST}/`);
  });
});

describe("the pricing page of a competitor", () => {
  it("is never a partner, careers, blog or legal page, even when its link says pricing", () => {
    const home = { ...readHtml(homeHtml, `https://${HOST}/`), url: `https://${HOST}/`, finalUrl: `https://${HOST}/`, status: 200, fetchedAt: "2026-12-17T00:00:00Z", truncated: false } as Page;
    expect(pageCandidates("pricing", home)).toEqual([`https://${HOST}/pricing/`]);
    // The careers and blog kinds look for exactly such pages.
    expect(pageCandidates("careers", home)).toContain(`https://${HOST}/careers/`);
    expect(pageCandidates("updates", home)).toContain(`https://${HOST}/blog/shifts-scheduling-tips`);
  });

  it("is read from the usual address when the only link that says pricing is a partner page", async () => {
    const { web } = world();
    const out = await readCompetitorPages({ domain: HOST, productPage: PARTNER }, { web, wayback: null });
    expect(out.pages.map((p) => p.kind)).toEqual(["home", "pricing"]);
    expect(out.pages.find((p) => p.kind === "pricing")?.url).toBe(`https://${HOST}/pricing/`);
    // The partner page is not read as the product page either.
    expect(out.pages.some((p) => p.url === PARTNER)).toBe(false);
  });
});

describe("the name of a competitor", () => {
  const ai = { company: "Shifts", product: "Shifts" };
  // A domain whose own name is in the title, as 7shifts.com's is in "7shifts Partner Program".
  const DOMAIN = "shifts.com";

  it("is the product's, not the title of a page", () => {
    expect(titleNameOf("Shifts Partner Program", DOMAIN, ai)).toBeNull();
    expect(shownNameOf({ product: { title: "Shifts Partner Program" }, home: { siteName: "Shifts", title: "Shifts: scheduling for restaurants" } }, DOMAIN, ai)).toBe("Shifts");
  });

  it("is still the product page's title when that is a name", () => {
    expect(titleNameOf("Shifts Books | Accounting", DOMAIN, { company: "Shifts", product: "Shifts Books" })).toBe("Shifts Books");
  });

  it("is the product's when the partner page was named as the product page", async () => {
    const { web, clock } = world();
    const { proposal } = await checkCompetitor(raw(PARTNER), web, clock);
    expect(proposal.product).toBe("Shifts");
  });
});
