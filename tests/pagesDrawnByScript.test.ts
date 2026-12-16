import { describe, expect, it } from "vitest";
import { NO_BODY_NOTE, readCompetitorPages } from "@/lib/facts/pages";
import { readHtml } from "@/lib/sources/html";
import { hasNoBody, createWebsiteReader } from "@/lib/sources/website";
import { createWaybackClient } from "@/lib/sources/wayback";
import { createMemoryCache } from "@/lib/sources/cache";
import { fakeClock, fakeFetch, fakeResolver, htmlResponse, jsonResponse, textResponse } from "./helpers/fakeNet";

// RR-61, part (c): a US report asks for the page meant for the United States (/us/...). When the site draws that page in the browser with a script, its saved text is only its title and its
// description. The reader used to take it in place of the page that has the prices. An invented site shaped like the one the US sample read (Otter's); no real page.

const HOST = "acme.example.com";
const at = (path: string) => `https://${HOST}${path}`;

const full = `<html lang="en"><head><title>Pricing | Acme</title><meta name="description" content="Acme has plans."></head><body><h1>Pricing</h1><h2>Business</h2><p>$20 per user per month, billed annually</p></body></html>`;
// A page of a script app: a head, a large script, and a body with nothing to read.
const drawn = (title: string) => `<html lang="en"><head><title>${title}</title><meta name="description" content="Acme records calls."></head><body><div hidden=""><!--$--><!--/$--></div><script>${"x".repeat(5000)}</script></body></html>`;
const home = `<html lang="en"><head><title>Acme</title></head><body><h1>Acme records calls</h1><p>Built for teams.</p><a href="/pricing">Pricing</a></body></html>`;

function world(routes: Record<string, () => Response>) {
  const time = fakeClock();
  const net = fakeFetch((url) => (url.startsWith("https://web.archive.org/cdx/search/cdx") ? jsonResponse([]) : routes[url]?.()), time.clock.now);
  const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver({ [HOST]: ["93.184.216.34"], [`www.${HOST}`]: ["93.184.216.34"] }).resolver, minIntervalMs: 0 });
  const wayback = createWaybackClient({ fetcher: net.fetcher, clock: time.clock, cache: createMemoryCache(), minIntervalMs: 0, retryDelaysMs: [] });
  return { web, wayback };
}
const robots = { [at("/robots.txt")]: () => textResponse("User-agent: *\nAllow: /\n") };

describe("a page drawn in the browser", () => {
  it("has no body when its text is only its title and description", () => {
    const page = readHtml(drawn("Acme - calls"), at("/us/pricing"));
    expect(page.text).toBe("Acme - calls\nAcme records calls.");
    expect(hasNoBody(page)).toBe(true);
    expect(hasNoBody(readHtml(full, at("/pricing")))).toBe(false);
  });

  it("is not taken in place of the page that has the prices, for a US report", async () => {
    const { web, wayback } = world({ ...robots, [at("/")]: () => htmlResponse(home), [at("/us/")]: () => htmlResponse(drawn("Acme - US")), [at("/pricing")]: () => htmlResponse(full), [at("/us/pricing")]: () => htmlResponse(drawn("Acme - US")) });
    const out = await readCompetitorPages({ domain: HOST, productPage: at("/"), country: "US" }, { web, wayback });
    expect(out.pages.map((p) => [p.kind, p.url])).toEqual([["home", at("/")], ["pricing", at("/pricing")]]);
    expect(out.pages[1].text).toContain("$20 per user per month");
    // The default pages have text, so nothing is said about a page drawn by script.
    expect(out.notes.filter((n) => n.includes("draws the page"))).toEqual([]);
  });

  it("still takes the page for the country when it has text of its own", async () => {
    const usPricing = full.replace("$20", "$25");
    const { web, wayback } = world({ ...robots, [at("/")]: () => htmlResponse(home), [at("/us/")]: () => htmlResponse(home.replace("<h1>Acme records calls</h1>", "<h1>Acme records calls in the US</h1>")), [at("/pricing")]: () => htmlResponse(full), [at("/us/pricing")]: () => htmlResponse(usPricing) });
    const out = await readCompetitorPages({ domain: HOST, productPage: at("/"), country: "US" }, { web, wayback });
    expect(out.pages.find((p) => p.kind === "pricing")?.url).toBe(at("/us/pricing"));
  });

  it("says so in one line when the page it reads is itself drawn in the browser and there is no better one", async () => {
    const { web, wayback } = world({ ...robots, [at("/")]: () => htmlResponse(home), [at("/pricing")]: () => htmlResponse(drawn("Acme pricing")) });
    const out = await readCompetitorPages({ domain: HOST, productPage: at("/") }, { web, wayback });
    expect(out.pages.map((p) => p.kind)).toEqual(["home", "pricing"]);
    expect(out.notes).toEqual([NO_BODY_NOTE("pricing page")]);
    expect(NO_BODY_NOTE("pricing page")).toBe("pricing page: almost no text could be read from it, because the site draws the page in the browser.");
  });
});
