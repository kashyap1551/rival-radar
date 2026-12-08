import { describe, expect, it } from "vitest";
import { ACCESS_HEADER } from "@/lib/access/header";
import { GROQ_URL } from "@/lib/ai/groq";
import { cutPageText, readCompetitorPages } from "@/lib/facts/pages";
import { handleFacts, handlePages, PAGES_TOO_SLOW_NOTE } from "@/lib/facts/serve";
import { PAGE_CHANGED, signPage, signingKey } from "@/lib/facts/sign";
import { MAX_PAGE_CHARS, type PageRecord } from "@/lib/facts/types";
import { createRateLimiter } from "@/lib/intake/rateLimit";
import { TOKEN_CAP } from "@/lib/intake/types";
import type { ServeDeps } from "@/lib/intake/serve";
import { createWaybackClient } from "@/lib/sources/wayback";
import { createMemoryCache } from "@/lib/sources/cache";
import { createWebsiteReader } from "@/lib/sources/website";
import { fakeClock, fakeFetch, fakeResolver, htmlResponse, jsonResponse, textResponse } from "./helpers/fakeNet";

// RR-02, part C1 and the two routes of part C: reading a competitor's pages and finding its facts, on an invented network. No real site, no AI.

const CODE = "invented-access-code-for-tests-0000";
const HOST = "acme.example.com";
const REPORT = "report-0001";
const GROQ_KEY = "invented-groq-key";

const home = (extra = "") => `<html lang="en"><head><title>Acme</title></head><body><h1>Acme records sales calls</h1><p>Built for sales leaders.</p><a href="/pricing">Pricing</a><a href="/product/calls">Call recording</a>${extra}</body></html>`;
const pricing = `<html lang="en"><head><title>Acme pricing</title></head><body><h1>Pricing</h1><h2>Starter</h2><p>$19.99 per user per month, billed annually</p></body></html>`;
const product = `<html lang="en"><head><title>Call recording</title></head><body><h1>Call recording</h1><p>Record every call and keep the words.</p></body></html>`;

type Routes = Record<string, () => Response | Promise<Response>>;

const SNAPSHOT = "20261001000000";
function setUp(routes: Routes, options: { archive?: boolean; answer?: unknown } = {}) {
  const time = fakeClock();
  const archive = new Map<string, string>();
  const net = fakeFetch((url) => {
    if (url.startsWith("https://web.archive.org/cdx/search/cdx")) {
      const page = new URL(url).searchParams.get("url")!;
      return options.archive && archive.has(page) ? jsonResponse([["timestamp", "original", "statuscode"], [SNAPSHOT, page, "200"]]) : jsonResponse([]);
    }
    const copy = /^https:\/\/web\.archive\.org\/web\/(\d{14})id_\/(.+)$/.exec(url);
    if (copy) return archive.has(copy[2]) ? htmlResponse(archive.get(copy[2])!) : undefined;
    return routes[url]?.();
  }, time.clock.now);
  const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver({ [HOST]: ["93.184.216.34"], [`www.${HOST}`]: ["93.184.216.34"] }).resolver, minIntervalMs: 0 });
  const wayback = createWaybackClient({ fetcher: net.fetcher, clock: time.clock, cache: createMemoryCache(), minIntervalMs: 0, retryDelaysMs: [] });
  return { web, wayback, calls: net.calls, archive, time, fetcher: net.fetcher };
}

const robots = (rules = "User-agent: *\nDisallow: /admin\n"): Routes => ({ [`https://${HOST}/robots.txt`]: () => textResponse(rules) });

describe("reading a competitor's pages (part C1)", () => {
  it("reads the home page, the product page and the pricing page, each as it was", async () => {
    const { web, wayback } = setUp({ ...robots(), [`https://${HOST}/`]: () => htmlResponse(home()), [`https://${HOST}/pricing`]: () => htmlResponse(pricing), [`https://${HOST}/product/calls`]: () => htmlResponse(product) });
    const out = await readCompetitorPages({ domain: HOST, productPage: `https://${HOST}/product/calls` }, { web, wayback });
    expect(out.pages.map((p) => [p.kind, p.url, p.fromArchive])).toEqual([["home", `https://${HOST}/`, false], ["product", `https://${HOST}/product/calls`, false], ["pricing", `https://${HOST}/pricing`, false]]);
    expect(out.pages[2].text).toContain("$19.99 per user per month, billed annually");
    expect(out.pages[0].capturedAt).toMatch(/^2026-12-06T/);
    expect(out.sources).toEqual([{ url: `https://${HOST}/`, what: "home page" }, { url: `https://${HOST}/product/calls`, what: "product page" }, { url: `https://${HOST}/pricing`, what: "pricing page" }]);
    expect(out.notes).toEqual([]);
  });

  it("does not read the home page twice when the product page is the home page", async () => {
    const { web, wayback, calls } = setUp({ ...robots(), [`https://${HOST}/`]: () => htmlResponse(home()), [`https://${HOST}/pricing`]: () => htmlResponse(pricing) });
    const out = await readCompetitorPages({ domain: HOST, productPage: `https://${HOST}/` }, { web, wayback });
    expect(out.pages.map((p) => p.kind)).toEqual(["home", "pricing"]);
    expect(calls.filter((c) => c.url === `https://${HOST}/`)).toHaveLength(1);
  });

  it("says so when the product page is the same as the home page under another address, or has gone", async () => {
    const same = setUp({ ...robots(), [`https://${HOST}/`]: () => htmlResponse(home()), [`https://${HOST}/product`]: () => htmlResponse(home()), [`https://${HOST}/pricing`]: () => htmlResponse(pricing) });
    const out = await readCompetitorPages({ domain: HOST, productPage: `https://${HOST}/product` }, { web: same.web, wayback: same.wayback });
    expect(out.pages.map((p) => p.kind)).toEqual(["home", "pricing"]);
    expect(out.notes).toEqual(["product page: the same as the home page, so it is not read twice."]);
    const gone = setUp({ ...robots(), [`https://${HOST}/`]: () => htmlResponse(home()), [`https://${HOST}/pricing`]: () => htmlResponse(pricing) });
    const out2 = await readCompetitorPages({ domain: HOST, productPage: `https://${HOST}/missing` }, { web: gone.web, wayback: gone.wayback });
    expect(out2.notes).toEqual(["product page: the page was not found."]);
  });

  it("never reads a page that robots.txt asks us not to read, live or from the web archive", async () => {
    const { web, wayback, calls, archive } = setUp(
      { ...robots("User-agent: *\nDisallow: /pricing\nDisallow: /product\n"), [`https://${HOST}/`]: () => htmlResponse(home()), [`https://${HOST}/pricing`]: () => htmlResponse(pricing), [`https://${HOST}/product/calls`]: () => htmlResponse(product) },
      { archive: true },
    );
    archive.set(`https://${HOST}/pricing`, pricing);
    archive.set(`https://${HOST}/product/calls`, product);
    const out = await readCompetitorPages({ domain: HOST, productPage: `https://${HOST}/product/calls` }, { web, wayback });
    expect(out.pages.map((p) => p.kind)).toEqual(["home"]);
    expect(out.notes).toEqual(["product page: its robots.txt asks us not to read it.", "pricing page: its robots.txt asks us not to read it."]);
    expect(calls.filter((c) => /pricing|product/.test(c.url) && !c.url.endsWith("robots.txt"))).toEqual([]);
  });

  it("falls back to the newest archived copy when a site turned our reader away, and says so", async () => {
    const { web, wayback, archive } = setUp({ ...robots(), [`https://${HOST}/`]: () => htmlResponse(home()), [`https://${HOST}/pricing`]: () => htmlResponse("no", 403) }, { archive: true });
    archive.set(`https://${HOST}/pricing`, pricing);
    const out = await readCompetitorPages({ domain: HOST, productPage: `https://${HOST}/` }, { web, wayback });
    const priced = out.pages.find((p) => p.kind === "pricing")!;
    expect(priced).toMatchObject({ fromArchive: true, capturedAt: "2026-10-01T00:00:00Z" });
    expect(priced.url).toContain(`web.archive.org/web/${SNAPSHOT}/`);
    expect(priced.text).toContain("$19.99");
    expect(out.notes).toContain("pricing page: read from the web archive (the site turned our reader away).");
    expect(out.sources.at(-1)?.what).toBe("pricing page (web archive copy)");
  });

  it("reads the home page from the archive when the live site cannot be reached, and its pricing page too", async () => {
    const { web, wayback, archive } = setUp({ ...robots(), [`https://${HOST}/`]: () => htmlResponse("no", 403) }, { archive: true });
    archive.set(`https://${HOST}/`, home());
    archive.set(`https://${HOST}/pricing`, pricing);
    const out = await readCompetitorPages({ domain: HOST, productPage: `https://${HOST}/` }, { web, wayback });
    expect(out.pages.map((p) => [p.kind, p.fromArchive])).toEqual([["home", true], ["pricing", true]]);
    expect(out.notes).toEqual(["home page: read from the web archive (the site turned our reader away).", "pricing page: read from the web archive (the home page was read from there too)."]);
  });

  it("says what could not be read when neither the site nor the archive has it", async () => {
    const { web, wayback } = setUp({ ...robots(), [`https://${HOST}/`]: () => htmlResponse("no", 403) }, { archive: true });
    const out = await readCompetitorPages({ domain: HOST, productPage: "" }, { web, wayback });
    expect(out.pages).toEqual([]);
    expect(out.notes).toEqual(["home page: the site turned our reader away, and the web archive had no copy."]);
    const bad = await readCompetitorPages({ domain: "not a domain", productPage: "" }, { web, wayback });
    expect(bad.notes).toEqual(["home page: not a usable domain."]);
  });

  it("says when a page is in another language, and when a long page was cut at a line", async () => {
    const german = `<html lang="de"><head><title>Acme</title></head><body><h1>Acme</h1><a href="/pricing">Preise</a></body></html>`;
    const { web, wayback } = setUp({ ...robots(), [`https://${HOST}/`]: () => htmlResponse(german), [`https://${HOST}/pricing`]: () => htmlResponse(`<html lang="en"><body>${"<p>A line of the pricing page, which is long.</p>".repeat(1_500)}</body></html>`) });
    const out = await readCompetitorPages({ domain: HOST, productPage: "" }, { web, wayback });
    expect(out.notes).toContain("home page served in German.");
    expect(out.notes).toContain("pricing page: long, so only its first part is kept.");
    expect(out.pages[1].text.length).toBeLessThanOrEqual(MAX_PAGE_CHARS);
    expect(out.pages[1].text.endsWith("long.")).toBe(true);
  });

  it("cuts a text at a line and not in the middle of one", () => {
    expect(cutPageText("short")).toEqual({ text: "short", cut: false });
    const cut = cutPageText("aaaa\nbbbb\ncccc", 12);
    expect(cut).toEqual({ text: "aaaa\nbbbb", cut: true });
  });
});

const post = (body: unknown, code: string | null = CODE, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/run/x", { method: "POST", headers: { "Content-Type": "application/json", ...(code ? { [ACCESS_HEADER]: code } : {}), ...headers }, body: JSON.stringify(body) });

function deps(world: ReturnType<typeof setUp>, over: Partial<ServeDeps> = {}): ServeDeps {
  return { accessCode: CODE, groqKey: GROQ_KEY, tavilyKey: undefined, web: world.web, wayback: world.wayback, clock: world.time.clock, fetcher: world.fetcher, ...over };
}

describe("the page meant for the report's country (RR-03, answer 3)", () => {
  const ukHome = `<html lang="en-GB"><head><title>Acme UK</title></head><body><h1>Acme records sales calls</h1><p>Built for UK sales leaders.</p><a href="/uk/pricing">Pricing</a></body></html>`;
  const ukPricing = `<html lang="en-GB"><head><title>Acme pricing</title></head><body><h1>Pricing</h1><h2>Starter</h2><p>£15.99 per user per month, billed annually</p></body></html>`;
  const homeWith = (head: string, body = "") => `<html lang="en"><head><title>Acme</title>${head}</head><body><h1>Acme records sales calls</h1><p>Built for sales leaders.</p><a href="/pricing">Pricing</a>${body}</body></html>`;
  const at = (path: string) => `https://${HOST}${path}`;
  const reads = (calls: { url: string }[]) => calls.map((c) => c.url).filter((u) => !u.endsWith("robots.txt"));

  it("uses the page its own hreflang entry points at, for the home page and then the pricing page found from it", async () => {
    const { web, wayback, calls } = setUp({
      ...robots(),
      [at("/")]: () => htmlResponse(homeWith(`<link rel="alternate" hreflang="en-gb" href="/uk/"><link rel="alternate" hreflang="en-us" href="/">`)),
      [at("/uk/")]: () => htmlResponse(ukHome),
      [at("/uk/pricing")]: () => htmlResponse(ukPricing),
    });
    const out = await readCompetitorPages({ domain: HOST, productPage: at("/"), country: "GB" }, { web, wayback });
    expect(out.pages.map((p) => [p.kind, p.url])).toEqual([["home", at("/uk/")], ["pricing", at("/uk/pricing")]]);
    expect(out.pages[1].text).toContain("£15.99");
    // No note: the pages are for the country and in its currency.
    expect(out.notes).toEqual([]);
    expect(reads(calls)).toEqual([at("/"), at("/uk/"), at("/uk/pricing")]);
  });

  it("tries the usual addresses when there is no hreflang entry: /uk/ first, then /en-gb/, on the same domain", async () => {
    const { web, wayback, calls } = setUp({
      ...robots(),
      [at("/")]: () => htmlResponse(homeWith("")),
      // The first usual address answers with the default page again: it is not a page for the country.
      [at("/uk/")]: () => htmlResponse(homeWith("")),
      [at("/en-gb/")]: () => htmlResponse(ukHome.replace("/uk/pricing", "/pricing")),
      [at("/pricing")]: () => htmlResponse(pricing),
      [at("/en-gb/pricing")]: () => htmlResponse(ukPricing),
    });
    const out = await readCompetitorPages({ domain: HOST, productPage: at("/"), country: "GB" }, { web, wayback });
    expect(out.pages[0].url).toBe(at("/en-gb/"));
    expect(reads(calls).slice(0, 3)).toEqual([at("/"), at("/uk/"), at("/en-gb/")]);
    // The pricing page was found from the country's home page as /pricing, and its own country version was then looked for in turn.
    expect(out.pages.find((p) => p.kind === "pricing")?.url).toBe(at("/en-gb/pricing"));
    expect(out.notes).toEqual([]);
  });

  it("ignores an hreflang entry for another domain and a page in another language", async () => {
    const german = `<html lang="de"><head><title>Acme DE</title></head><body><h1>Acme</h1><p>Preise ab 12 Euro</p></body></html>`;
    const { web, wayback, calls } = setUp({
      ...robots(),
      [at("/")]: () => htmlResponse(homeWith(`<link rel="alternate" hreflang="en-gb" href="https://elsewhere.example.net/uk/">`)),
      [at("/uk/")]: () => htmlResponse(german),
      [at("/en-gb/")]: () => htmlResponse("gone", 404),
      [at("/pricing")]: () => htmlResponse(pricing),
    });
    const out = await readCompetitorPages({ domain: HOST, productPage: at("/"), country: "GB" }, { web, wayback });
    expect(out.pages[0].url).toBe(at("/"));
    expect(reads(calls).some((u) => u.includes("elsewhere"))).toBe(false);
    // The site says it has a page for the United Kingdom (on another domain, which is not read), so it is not said to be missing one.
    expect(out.notes).not.toContain("page for United Kingdom not found; prices may be for another country.");
  });

  it("keeps the default page and says so when the site has pages for other countries and none for this one, and says when its prices are in another currency", async () => {
    const { web, wayback } = setUp({ ...robots(), [at("/")]: () => htmlResponse(homeWith("", `<a href="/au/">Australia</a>`)), [at("/pricing")]: () => htmlResponse(pricing), [at("/uk/")]: () => htmlResponse("gone", 404), [at("/en-gb/")]: () => htmlResponse("gone", 404), [at("/uk/pricing")]: () => htmlResponse("gone", 404), [at("/en-gb/pricing")]: () => htmlResponse("gone", 404) });
    const out = await readCompetitorPages({ domain: HOST, productPage: at("/"), country: "GB" }, { web, wayback });
    expect(out.pages.map((p) => p.url)).toEqual([at("/"), at("/pricing")]);
    expect(out.notes).toEqual(["page for United Kingdom not found; prices may be for another country.", "pricing page: its prices are in dollars, not pounds (the currency of United Kingdom)."]);
  });

  it("says nothing about a country page when the site has no pages for countries at all (RR-14)", async () => {
    const { web, wayback } = setUp({ ...robots(), [at("/")]: () => htmlResponse(homeWith("", `<a href="/about-us">About us</a><a href="/de/">Deutsch</a>`)), [at("/pricing")]: () => htmlResponse(pricing), [at("/uk/")]: () => htmlResponse("gone", 404), [at("/en-gb/")]: () => htmlResponse("gone", 404), [at("/uk/pricing")]: () => htmlResponse("gone", 404), [at("/en-gb/pricing")]: () => htmlResponse("gone", 404) });
    const out = await readCompetitorPages({ domain: HOST, productPage: at("/"), country: "GB" }, { web, wayback });
    expect(out.notes).toEqual(["pricing page: its prices are in dollars, not pounds (the currency of United Kingdom)."]);
  });

  it("does not look again when the page already says it is for the country", async () => {
    const { web, wayback, calls } = setUp({ ...robots(), [at("/")]: () => htmlResponse(ukHome.replace("/uk/pricing", "/pricing")), [at("/pricing")]: () => htmlResponse(ukPricing) });
    const out = await readCompetitorPages({ domain: HOST, productPage: at("/"), country: "GB" }, { web, wayback });
    expect(out.notes).toEqual([]);
    expect(reads(calls)).toEqual([at("/"), at("/pricing")]);
  });

  it("never reads a country address that robots.txt asks us not to read", async () => {
    const { web, wayback, calls } = setUp({ ...robots("User-agent: *\nDisallow: /uk/\nDisallow: /en-gb/\n"), [at("/")]: () => htmlResponse(homeWith("")), [at("/uk/")]: () => htmlResponse(ukHome), [at("/en-gb/")]: () => htmlResponse(ukHome), [at("/pricing")]: () => htmlResponse(pricing) });
    const out = await readCompetitorPages({ domain: HOST, productPage: at("/"), country: "GB" }, { web, wayback });
    expect(out.pages[0].url).toBe(at("/"));
    expect(reads(calls).filter((u) => u.includes("/uk/") || u.includes("/en-gb/"))).toEqual([]);
  });

  it("reads the default pages, with no country note, when no country is given", async () => {
    const { web, wayback, calls } = setUp({ ...robots(), [at("/")]: () => htmlResponse(homeWith("")), [at("/pricing")]: () => htmlResponse(pricing) });
    const out = await readCompetitorPages({ domain: HOST, productPage: at("/") }, { web, wayback });
    expect(out.notes).toEqual([]);
    expect(reads(calls)).toEqual([at("/"), at("/pricing")]);
  });

  it("takes the country from the request of the pages route", async () => {
    const world = setUp({ ...robots(), [at("/")]: () => htmlResponse(homeWith(`<link rel="alternate" hreflang="en-in" href="/in/">`)), [at("/in/")]: () => htmlResponse(homeWith("").replace("<h1>Acme records sales calls</h1>", "<h1>Acme India</h1>").replace("/pricing", "/in/pricing")), [at("/in/pricing")]: () => htmlResponse(pricing.replace("$19.99", "₹1,100")) });
    const response = await handlePages(post({ reportId: REPORT, domain: HOST, productPage: at("/"), country: "IN" }), deps(world));
    const body = await response.json();
    expect(body.pages.map((p: PageRecord) => p.url)).toEqual([at("/in/"), at("/in/pricing")]);
    expect(body.notes).toEqual([]);
    // A country that is not one of ours is refused.
    expect((await handlePages(post({ reportId: REPORT, domain: HOST, productPage: at("/"), country: "FR" }), deps(world))).status).toBe(400);
  });
});


describe("the pages route", () => {
  const routes = (): Routes => ({ ...robots(), [`https://${HOST}/`]: () => htmlResponse(home()), [`https://${HOST}/pricing`]: () => htmlResponse(pricing) });

  it("answers with the pages, the notes and the sources, and makes no AI call", async () => {
    const world = setUp(routes());
    const response = await handlePages(post({ reportId: REPORT, domain: "WWW.Acme.example.com", productPage: `https://${HOST}/` }), deps(world));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const answer = await response.json();
    expect(answer).toMatchObject({ ok: true, mode: "full", domain: HOST });
    expect(answer.pages.map((p: PageRecord) => p.kind)).toEqual(["home", "pricing"]);
    expect(world.calls.some((c) => c.url === GROQ_URL)).toBe(false);
  });

  it("signs each page for this report, and nothing it answers holds the key (RR-03, part C)", async () => {
    const world = setUp(routes());
    const ask = async (reportId: string) => {
      const text = await (await handlePages(post({ reportId, domain: HOST, productPage: `https://${HOST}/` }), deps(world))).text();
      return { text, pages: JSON.parse(text).pages as PageRecord[] };
    };
    const first = await ask(REPORT);
    const key = signingKey(GROQ_KEY);
    expect(first.pages).toHaveLength(2);
    for (const page of first.pages) {
      expect(page.signature).toMatch(/^[0-9a-f]{64}$/);
      expect(page.signature).toBe(signPage(key, { reportId: REPORT, url: page.url, text: page.text, capturedAt: page.capturedAt }));
    }
    expect(new Set(first.pages.map((p) => p.signature)).size).toBe(2);
    // The same pages, read for another report, are signed differently.
    const second = await ask("report-0002");
    expect(second.pages.map((p) => p.url)).toEqual(first.pages.map((p) => p.url));
    expect(second.pages.map((p) => p.signature)).not.toEqual(first.pages.map((p) => p.signature));
    // The key, in any form it could take, is not in what was sent.
    for (const form of [GROQ_KEY, key.toString("hex"), key.toString("base64"), key.toString("base64url")]) {
      expect(first.text).not.toContain(form);
      expect(second.text).not.toContain(form);
    }
  });

  it("needs a report id, and a key to sign with", async () => {
    const world = setUp(routes());
    expect((await handlePages(post({ domain: HOST }), deps(world))).status).toBe(400);
    expect((await handlePages(post({ reportId: "", domain: HOST }), deps(world))).status).toBe(400);
    const none = await handlePages(post({ reportId: REPORT, domain: HOST }), deps(world, { groqKey: undefined }));
    expect(none.status).toBe(503);
    expect(world.calls).toHaveLength(0);
  });

  it("serves the free brief without a code, and refuses a code that is wrong", async () => {
    const world = setUp(routes());
    expect((await (await handlePages(post({ reportId: REPORT, domain: HOST }, null), deps(world))).json()).mode).toBe("brief");
    const wrong = await handlePages(post({ reportId: REPORT, domain: HOST }, "wrong"), deps(world));
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toMatchObject({ ok: false, kind: "access", message: "That access code is not right." });
  });

  it("turns away a visitor who asks too often, and a request it cannot read", async () => {
    const world = setUp(routes());
    const pagesLimiter = createRateLimiter({ limit: 2, windowMs: 60_000 });
    const d = deps(world, { pagesLimiter });
    const same = { "x-forwarded-for": "203.0.113.9" };
    expect((await handlePages(post({ reportId: REPORT, domain: HOST }, CODE, same), d)).status).toBe(200);
    expect((await handlePages(post({ reportId: REPORT, domain: HOST }, CODE, same), d)).status).toBe(200);
    const third = await handlePages(post({ reportId: REPORT, domain: HOST }, CODE, same), d);
    expect(third.status).toBe(429);
    expect(third.headers.get("retry-after")).toBeTruthy();
    expect((await handlePages(post({ reportId: REPORT, nonsense: true }), deps(world))).status).toBe(400);
    expect((await handlePages(post({ reportId: REPORT, domain: "not a domain" }), deps(world))).status).toBe(400);
  });

  it("answers with what was read when the time is up, and says so", async () => {
    const world = setUp({ ...routes(), [`https://${HOST}/pricing`]: () => new Promise<Response>(() => undefined) });
    const response = await handlePages(post({ reportId: REPORT, domain: HOST, productPage: "" }), deps(world, { pagesBudgetMs: 30 }));
    const answer = await response.json();
    expect(answer.pages.map((p: PageRecord) => p.kind)).toEqual(["home"]);
    expect(answer.notes).toEqual([PAGES_TOO_SLOW_NOTE]);
  });
});

describe("the facts route", () => {
  const unsigned: PageRecord[] = [
    { kind: "home", url: `https://${HOST}/`, capturedAt: "2026-12-06T10:00:00.000Z", fromArchive: false, lang: "en", text: "Acme records sales calls\nBuilt for sales leaders" },
    { kind: "pricing", url: `https://${HOST}/pricing`, capturedAt: "2026-12-06T10:00:05.000Z", fromArchive: false, lang: "en", text: "Pricing\nStarter\n$19.99 per user per month, billed annually" },
  ];
  // As the pages route signs them (part C of RR-03).
  const signedFor = (reportId: string, key = GROQ_KEY) => unsigned.map((page) => ({ ...page, signature: signPage(signingKey(key), { reportId, url: page.url, text: page.text, capturedAt: page.capturedAt }) }));
  const pages = signedFor(REPORT);
  const answers = [
    { claims: [{ field: "audience", text: "It is for sales leaders.", first: 2 }, { field: "plan", text: "Starter costs $19.99 per user per month.", first: 4, last: 5, plan: "Starter" }], notFound: [{ what: "a free plan" }] },
    { checks: [{ n: 1, answer: "yes" }, { n: 2, answer: "yes" }] },
  ];

  function world(over: { answers?: unknown[]; groq?: () => Response } = {}) {
    const time = fakeClock();
    let next = 0;
    const list = over.answers ?? answers;
    const net = fakeFetch((url) => {
      if (url !== GROQ_URL) return undefined;
      return over.groq?.() ?? jsonResponse({ choices: [{ message: { content: JSON.stringify(list[Math.min(next++, list.length - 1)]) }, finish_reason: "stop" }], usage: { prompt_tokens: 700, completion_tokens: 200 } });
    }, time.clock.now);
    const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: null, minIntervalMs: 0 });
    return { deps: { accessCode: CODE, groqKey: GROQ_KEY, tavilyKey: undefined, web, clock: time.clock, fetcher: net.fetcher } satisfies ServeDeps, calls: net.calls };
  }

  const body = (over: object = {}) => ({ reportId: REPORT, competitor: "Acme", domain: HOST, pages, usedTokens: 0, ...over });

  it("finds the facts of one competitor from the pages the browser sends, and reports the tokens of both requests", async () => {
    const w = world();
    const response = await handleFacts(post(body()), w.deps);
    expect(response.status).toBe(200);
    const answer = await response.json();
    expect(answer.ok).toBe(true);
    expect(answer.mode).toBe("full");
    expect(answer.tokens).toBe(1_800);
    expect(answer.outcome.claims.map((c: { field: string; kind: string; quote: string }) => [c.field, c.kind, c.quote])).toEqual([["audience", "fact", "Built for sales leaders"], ["plan", "fact", "Starter $19.99 per user per month, billed annually"]]);
    expect(answer.outcome.notFound[0].text).toBe("Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).");
    expect(answer.usage["qwen/qwen3.8-27b"].calls).toBe(1);
    expect(answer.usage["openai/gpt-oss-20b"].calls).toBe(1);
  });

  it("uses the brief's own model and the brief's cap when there is no code", async () => {
    const w = world();
    const answer = await (await handleFacts(post(body(), null), w.deps)).json();
    expect(answer.mode).toBe("brief");
    expect(Object.keys(answer.usage)).toEqual(["openai/gpt-oss-120b"]);
  });

  it("sends nothing to the AI when the report's cap would be passed, and says how many tokens it used", async () => {
    const w = world();
    const response = await handleFacts(post(body({ usedTokens: TOKEN_CAP.full - 500 })), w.deps);
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ ok: false, kind: "cap", tokens: 0 });
    expect(w.calls).toHaveLength(0);
  });

  it("passes on how long Groq asked to wait, so that the browser can wait and ask again", async () => {
    const w = world({ groq: () => jsonResponse({ error: { message: "Rate limit reached" } }, 429, { "retry-after": "45" }) });
    const response = await handleFacts(post(body()), { ...w.deps });
    const answer = await response.json();
    expect(response.status).toBe(429);
    expect(answer).toMatchObject({ ok: false, kind: "capacity" });
    expect(answer.retryAfterMs).toBe(45_000);
  });

  it("refuses a wrong code, a request it cannot read, pages that are too many, and a server with no key", async () => {
    const w = world();
    expect((await handleFacts(post(body(), "wrong"), w.deps)).status).toBe(401);
    expect((await handleFacts(post({ competitor: "Acme" }), w.deps)).status).toBe(400);
    expect((await handleFacts(post(body({ pages: [...pages, ...pages] })), w.deps)).status).toBe(400);
    expect((await handleFacts(post(body({ pages: [{ ...pages[0], text: "x".repeat(MAX_PAGE_CHARS + 1) }] })), w.deps)).status).toBe(400);
    expect((await handleFacts(post(body({ pages: [{ ...pages[0], kind: "blog" }] })), w.deps)).status).toBe(400);
    const none = await handleFacts(post(body()), { ...w.deps, groqKey: undefined });
    expect(none.status).toBe(503);
  });

  describe("pages signed by the server (RR-03, part C)", () => {
    const refused = async (over: object) => {
      const w = world();
      const response = await handleFacts(post(body(over)), w.deps);
      const answer = await response.json();
      return { status: response.status, answer, aiCalls: w.calls.length };
    };
    const changeAt = (index: number, change: (page: PageRecord) => Partial<PageRecord>) => pages.map((page, i) => (i === index ? { ...page, ...change(page) } : page));

    it("accepts pages that the pages route signed for this report, from one end to the other", async () => {
      const read = setUp({ ...robots(), [`https://${HOST}/`]: () => htmlResponse(home()), [`https://${HOST}/pricing`]: () => htmlResponse(pricing) });
      const fromRoute = (await (await handlePages(post({ reportId: REPORT, domain: HOST, productPage: `https://${HOST}/` }), deps(read))).json()).pages as PageRecord[];
      expect(fromRoute.length).toBeGreaterThan(0);
      const w = world();
      const response = await handleFacts(post(body({ pages: fromRoute })), w.deps);
      expect(response.status).toBe(200);
      expect((await response.json()).ok).toBe(true);
      expect(w.calls.length).toBeGreaterThan(0);
    });

    it("refuses text that has changed by one character, before the AI is asked", async () => {
      const edits: ((text: string) => string)[] = [
        (text) => text.replace("$19.99", "$19.98"),
        (text) => `${text} `,
        (text) => text.replace("Starter", "Starters"),
        (text) => text.replace("Pricing", "pricing"),
        (text) => text.slice(0, -1),
      ];
      for (const edit of edits) {
        const result = await refused({ pages: changeAt(1, (page) => ({ text: edit(page.text) })) });
        expect(result.status).toBe(400);
        expect(result.answer).toMatchObject({ ok: false, kind: "invalid", message: PAGE_CHANGED });
        expect(result.aiCalls).toBe(0);
      }
      // A page that was not touched is not enough: one bad page among good ones is refused.
      expect((await refused({ pages: changeAt(0, (page) => ({ text: page.text.replace("Acme", "Acne") })) })).answer.message).toBe(PAGE_CHANGED);
    });

    it("refuses a page signed for another report, in either direction", async () => {
      const otherPages = await refused({ pages: signedFor("report-0002") });
      expect(otherPages.status).toBe(400);
      expect(otherPages.answer.message).toBe(PAGE_CHANGED);
      expect(otherPages.aiCalls).toBe(0);
      const otherReport = await refused({ reportId: "report-0002" });
      expect(otherReport.answer.message).toBe(PAGE_CHANGED);
      expect(otherReport.aiCalls).toBe(0);
      // One page from each report is refused too.
      const mixed = [pages[0], signedFor("report-0002")[1]];
      expect((await refused({ pages: mixed })).answer.message).toBe(PAGE_CHANGED);
    });

    it("refuses a page whose address or read time was changed, or that was signed with another key", async () => {
      expect((await refused({ pages: changeAt(0, (page) => ({ url: `${page.url}?x=1` })) })).answer.message).toBe(PAGE_CHANGED);
      expect((await refused({ pages: changeAt(0, (page) => ({ capturedAt: page.capturedAt.replace("10:00:00", "10:00:01") })) })).answer.message).toBe(PAGE_CHANGED);
      expect((await refused({ pages: signedFor(REPORT, "another-groq-key") })).answer.message).toBe(PAGE_CHANGED);
    });

    it("refuses a missing, empty or malformed signature", async () => {
      const without = pages.map((page) => ({ ...page, signature: undefined }));
      expect((await refused({ pages: without })).status).toBe(400);
      for (const signature of ["", "zz".repeat(32), pages[0].signature!.slice(0, 62), `${pages[0].signature}00`, pages[0].signature!.toUpperCase().replace(/[0-9]/g, "g")]) {
        const result = await refused({ pages: changeAt(0, () => ({ signature })) });
        expect(result.status).toBe(400);
        expect(result.aiCalls).toBe(0);
      }
    });

    it("never shows the key, in any form, in what it answers", async () => {
      const key = signingKey(GROQ_KEY);
      const forms = [GROQ_KEY, key.toString("hex"), key.toString("base64"), key.toString("base64url")];
      const answers = [
        await (await handleFacts(post(body()), world().deps)).text(),
        await (await handleFacts(post(body({ pages: changeAt(0, (page) => ({ text: `${page.text}!` })) })), world().deps)).text(),
        await (await handleFacts(post(body()), { ...world().deps, groqKey: undefined })).text(),
        await (await handleFacts(post({ nonsense: true }), world().deps)).text(),
      ];
      for (const answer of answers) for (const form of forms) expect(answer).not.toContain(form);
    });
  });

  it("limits a visitor who asks too often", async () => {
    const w = world();
    const factsLimiter = createRateLimiter({ limit: 1, windowMs: 60_000 });
    expect((await handleFacts(post(body()), { ...w.deps, factsLimiter })).status).toBe(200);
    expect((await handleFacts(post(body()), { ...w.deps, factsLimiter })).status).toBe(429);
  });
});
