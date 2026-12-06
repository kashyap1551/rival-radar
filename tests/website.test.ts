import { describe, expect, it } from "vitest";
import { checkAddress, isOnDomain, normalizeDomain } from "@/lib/sources/address";
import { readHtml } from "@/lib/sources/html";
import { servedInNote } from "@/lib/sources/language";
import { createThrottle, USER_AGENT } from "@/lib/sources/http";
import { pathAllowed, rulesFor } from "@/lib/sources/robots";
import { createWebsiteReader, domainAnswers, pageCandidates, type Page } from "@/lib/sources/website";
import { fakeClock, fakeFetch, fixture, htmlResponse, networkError, redirectTo, textResponse, timeoutError } from "./helpers/fakeNet";

const HOME = fixture("website/home.html");
const PRICING = fixture("website/pricing.html");
const ROBOTS = fixture("website/robots.txt");
const BASE = "https://notewell.example.com";

type Routes = Record<string, () => Response | Promise<Response>>;

function setUp(routes: Routes) {
  const time = fakeClock();
  const net = fakeFetch((url) => routes[url]?.(), time.clock.now);
  const reader = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock });
  return { reader, calls: net.calls, time };
}

const usual: Routes = {
  [`${BASE}/robots.txt`]: () => textResponse(ROBOTS),
  [`${BASE}/`]: () => htmlResponse(HOME),
  [`${BASE}/pricing`]: () => htmlResponse(PRICING),
};

describe("which addresses may be read", () => {
  it("takes a domain however it is typed", () => {
    expect(normalizeDomain(" https://www.Notewell.example.com/pricing?x=1 ")).toBe("notewell.example.com");
    expect(normalizeDomain("notewell.example.com")).toBe("notewell.example.com");
    expect(normalizeDomain("app.notewell.example.com")).toBe("app.notewell.example.com");
  });

  it.each(["", "notewell", "two words.com", "127.0.0.1", "http://0x7f.1/", "http://[::1]/", "localhost", "printer.local", "db.internal", "ftp://example.com", "https://user:pw@example.com"])(
    "refuses %j",
    (input) => {
      expect(normalizeDomain(input)).toBeNull();
    },
  );

  it("knows a subdomain from a look-alike", () => {
    expect(isOnDomain("www.example.com", "example.com")).toBe(true);
    expect(isOnDomain("docs.example.com", "example.com")).toBe(true);
    expect(isOnDomain("badexample.com", "example.com")).toBe(false);
    expect(checkAddress("not an address")).toBeNull();
  });
});

describe("what every request to a website says", () => {
  it("asks for English, and names the project, on the robots.txt, the pages and each step of a redirect", async () => {
    const { reader, calls } = setUp({
      ...usual,
      [`${BASE}/old`]: () => redirectTo(`${BASE}/pricing`),
    });
    await reader.read(`${BASE}/old`);
    const home = await reader.readHome("notewell.example.com");
    expect(home.ok).toBe(true);
    expect(calls.map((c) => c.url)).toEqual([`${BASE}/robots.txt`, `${BASE}/old`, `${BASE}/pricing`, `${BASE}/`]);
    for (const call of calls) {
      const headers = new Headers(call.init?.headers);
      expect(headers.get("accept-language"), call.url).toBe("en");
      expect(headers.get("user-agent")).toBe(USER_AGENT);
    }
  });

  it("asks for English when it falls back to www", async () => {
    const { reader, calls } = setUp({
      [`${BASE}/robots.txt`]: () => networkError(),
      "https://www.notewell.example.com/robots.txt": () => textResponse(ROBOTS),
      "https://www.notewell.example.com/": () => htmlResponse(HOME),
    });
    expect((await reader.readHome("notewell.example.com")).ok).toBe(true);
    expect(calls.length).toBeGreaterThan(1);
    for (const call of calls) expect(new Headers(call.init?.headers).get("accept-language")).toBe("en");
  });
});

describe("the language a page says it is in", () => {
  it("is read from the html tag, in its main part", () => {
    expect(readHtml(HOME, `${BASE}/`).lang).toBe("en");
    expect(readHtml('<html lang="de-DE"><body>Hallo</body></html>', `${BASE}/`).lang).toBe("de");
    expect(readHtml('<html lang="PT_br"><body>Olá</body></html>', `${BASE}/`).lang).toBe("pt");
    expect(readHtml("<html><body>no language</body></html>", `${BASE}/`).lang).toBe("");
    expect(readHtml('<html lang="und"><body>x</body></html>', `${BASE}/`).lang).toBe("");
    expect(readHtml('<html lang="not a language"><body>x</body></html>', `${BASE}/`).lang).toBe("");
  });

  it("is said in a note for a page that is not in English, and only then", () => {
    expect(servedInNote("home", "de")).toBe("home page served in German");
    expect(servedInNote("pricing", "ja")).toBe("pricing page served in Japanese");
    expect(servedInNote("home", "hi")).toBe("home page served in Hindi");
    expect(servedInNote("home", "en")).toBeNull();
    expect(servedInNote("home", "en-GB")).toBeNull();
    expect(servedInNote("home", "")).toBeNull();
    expect(servedInNote("home", undefined)).toBeNull();
  });
});

describe("robots.txt", () => {
  const rules = rulesFor(ROBOTS);

  it("takes the group for everyone when there is none for us", () => {
    expect(pathAllowed(rules, "/pricing")).toBe(true);
    expect(pathAllowed(rules, "/admin/users")).toBe(false);
  });

  it("lets the longest rule win, and knows * and $", () => {
    expect(pathAllowed(rules, "/admin/help")).toBe(true);
    expect(pathAllowed(rules, "/admin/help/more")).toBe(false);
    expect(pathAllowed(rules, "/pricing?preview=1")).toBe(false);
  });

  it("follows our own group alone when there is one", () => {
    const own = rulesFor("User-agent: *\nDisallow: /\n\nUser-agent: RivalRadar\nDisallow: /private\n");
    expect(pathAllowed(own, "/pricing")).toBe(true);
    expect(pathAllowed(own, "/private")).toBe(false);
  });

  it("reads several names over one set of rules, prefers allow at equal length, and ignores an empty disallow", () => {
    const shared = rulesFor("User-agent: otherbot\nUser-agent: *\nDisallow: /a\nAllow: /a\nDisallow:\n");
    expect(pathAllowed(shared, "/a")).toBe(true);
    expect(pathAllowed(rulesFor(""), "/anything")).toBe(true);
    expect(pathAllowed(rulesFor("User-agent: *\nDisallow: /*.pdf$"), "/files/a.pdf")).toBe(false);
    expect(pathAllowed(rulesFor("User-agent: *\nDisallow: /*.pdf$"), "/files/a.pdf?x")).toBe(true);
    expect(pathAllowed(rulesFor("User-agent: *\nDisallow: /"), "/robots.txt")).toBe(true);
  });
});

describe("turning HTML into text", () => {
  const page = readHtml(HOME, `${BASE}/`);

  it("keeps what a visitor reads and leaves out the rest", () => {
    expect(page.title).toBe("Notewell | AI notes for sales calls");
    expect(page.headline).toBe("Sales notes that write themselves");
    expect(page.text).toContain("Notewell joins your sales calls and writes CRM-ready notes.");
    expect(page.text).toContain("Records every call\nFills your CRM fields");
    expect(page.text).not.toMatch(/tracking|color: red|switch on JavaScript|decorative/);
  });

  it("keeps words apart that only tags separate, and numbers together", () => {
    expect(page.text).toContain("Starts $12/month");
    expect(readHtml(PRICING, `${BASE}/pricing`).text).toContain("$19 per user a month");
  });

  it("keeps web links as full addresses, without the part after #", () => {
    const addresses = page.links.map((link) => link.url);
    expect(addresses).toContain(`${BASE}/pricing`);
    expect(addresses).toContain(`${BASE}/changelog`);
    expect(addresses.some((a) => a.startsWith("mailto:"))).toBe(false);
    expect(page.links.find((l) => l.url === "https://jobs.example.org/notewell")?.text).toBe("Careers");
  });
});

describe("reading a page", () => {
  it("names itself, asks robots.txt first, and waits a second between requests to the site", async () => {
    const { reader, calls } = setUp(usual);
    const home = await reader.read(`${BASE}/`);
    await reader.read(`${BASE}/pricing`);

    expect(home.ok && home.page.headline).toBe("Sales notes that write themselves");
    expect(calls.map((c) => c.url)).toEqual([`${BASE}/robots.txt`, `${BASE}/`, `${BASE}/pricing`]);
    for (const call of calls) expect(new Headers(call.init?.headers).get("user-agent")).toBe(USER_AGENT);
    expect(USER_AGENT).toContain("RivalRadar");
    expect(USER_AGENT).toContain("https://github.com/kashyap1551/rival-radar");
    expect(calls[1].at - calls[0].at).toBeGreaterThanOrEqual(1000);
    expect(calls[2].at - calls[1].at).toBeGreaterThanOrEqual(1000);
    expect(calls.every((c) => c.init?.signal instanceof AbortSignal)).toBe(true);
  });

  it("queues requests to one site made at the same moment, and does not hold up another site", async () => {
    const time = fakeClock();
    const throttle = createThrottle(time.clock);
    const started: [string, number][] = [];
    const task = (name: string) => async () => void started.push([name, time.clock.now()]);
    const t0 = time.clock.now();
    await Promise.all([throttle("a", 1000, task("a1")), throttle("a", 1000, task("a2")), throttle("b", 1000, task("b1"))]);
    const at = Object.fromEntries(started);
    expect(at.a1).toBe(t0);
    expect(at.b1).toBe(t0);
    expect(at.a2).toBeGreaterThanOrEqual(t0 + 1000);
  });

  it("does not read what robots.txt forbids", async () => {
    const { reader, calls } = setUp(usual);
    const result = await reader.read(`${BASE}/admin/users`);
    expect(result).toMatchObject({ ok: false, reason: "robots" });
    expect(calls.map((c) => c.url)).toEqual([`${BASE}/robots.txt`]);
    expect(domainAnswers(result)).toBe(true);
  });

  it("reads everything when there is no robots.txt, and nothing when the server fails on it", async () => {
    const without = setUp({ [`${BASE}/`]: () => htmlResponse(HOME) });
    expect((await without.reader.read(`${BASE}/`)).ok).toBe(true);
    const failing = setUp({ [`${BASE}/robots.txt`]: () => textResponse("oops", 503), [`${BASE}/`]: () => htmlResponse(HOME) });
    expect(await failing.reader.read(`${BASE}/`)).toMatchObject({ ok: false, reason: "http_error" });
    expect(failing.calls).toHaveLength(1);
  });

  it.each([
    [403, "blocked"],
    [429, "blocked"],
    [404, "not_found"],
    [500, "http_error"],
  ])("says what status %i means", async (status, reason) => {
    const { reader } = setUp({ [`${BASE}/x`]: () => htmlResponse("no", status) });
    expect(await reader.read(`${BASE}/x`)).toMatchObject({ ok: false, reason, status });
  });

  it("refuses what is not a web page, and gives up on a slow one", async () => {
    const { reader } = setUp({
      [`${BASE}/file`]: () => new Response("%PDF", { status: 200, headers: { "content-type": "application/pdf" } }),
      [`${BASE}/slow`]: () => timeoutError(),
    });
    expect(await reader.read(`${BASE}/file`)).toMatchObject({ ok: false, reason: "not_html" });
    expect(await reader.read(`${BASE}/slow`)).toMatchObject({ ok: false, reason: "timeout" });
  });

  it("follows a redirect, but never to a private address", async () => {
    const { reader, calls } = setUp({
      [`${BASE}/old`]: () => redirectTo("/pricing"),
      [`${BASE}/pricing`]: () => htmlResponse(PRICING),
      [`${BASE}/trap`]: () => redirectTo("http://127.0.0.1/secrets", 302),
    });
    const moved = await reader.read(`${BASE}/old`);
    expect(moved.ok && moved.page.finalUrl).toBe(`${BASE}/pricing`);
    expect(await reader.read(`${BASE}/trap`)).toMatchObject({ ok: false, reason: "unsafe_address" });
    expect(calls.some((c) => c.url.includes("127.0.0.1"))).toBe(false);
    expect(await reader.read("http://localhost/")).toMatchObject({ ok: false, reason: "unsafe_address" });
  });

  it("tries www when the bare domain cannot be reached", async () => {
    const { reader } = setUp({
      "https://notewell.example.com/robots.txt": () => networkError(),
      "https://www.notewell.example.com/": () => htmlResponse(HOME),
    });
    const home = await reader.readHome("notewell.example.com");
    expect(home.ok && home.page.finalUrl).toBe("https://www.notewell.example.com/");
    const gone = setUp({ "https://gone.example.com/robots.txt": () => networkError(), "https://www.gone.example.com/robots.txt": () => networkError() });
    const none = await gone.reader.readHome("gone.example.com");
    expect(none).toMatchObject({ ok: false, reason: "network" });
    expect(domainAnswers(none)).toBe(false);
  });
});

describe("finding the other pages", () => {
  const home: Page = { ...readHtml(HOME, `${BASE}/`), url: `${BASE}/`, finalUrl: `${BASE}/`, status: 200, fetchedAt: "2026-12-06T12:00:00Z", truncated: false };

  it("takes them from the home page's links", () => {
    expect(pageCandidates("pricing", home)[0]).toBe(`${BASE}/pricing`);
    expect(pageCandidates("features", home)[0]).toBe(`${BASE}/features`);
    expect(pageCandidates("careers", home)).toEqual(["https://jobs.example.org/notewell"]);
    // A changelog is preferred to a blog.
    expect(pageCandidates("updates", home)).toEqual([`${BASE}/changelog`, `${BASE}/blog`]);
  });

  it("reads the best link", async () => {
    const { reader } = setUp(usual);
    const found = await reader.find("pricing", home);
    expect(found.page?.headline).toBe("Simple pricing");
  });

  it("tries the usual paths when no link leads there", async () => {
    const bare = { ...home, links: [] };
    const { reader, calls } = setUp({ [`${BASE}/plans`]: () => htmlResponse(PRICING) });
    const found = await reader.find("pricing", bare);
    expect(found.page?.finalUrl).toBe(`${BASE}/plans`);
    expect(found.tried).toEqual([{ url: `${BASE}/pricing`, reason: "not_found" }]);
    expect(calls.map((c) => c.url)).toEqual([`${BASE}/robots.txt`, `${BASE}/pricing`, `${BASE}/plans`]);
  });

  it("is not fooled by a site that answers every path with its home page or a friendly 'not found'", async () => {
    const bare = { ...home, links: [] };
    const { reader } = setUp({
      [`${BASE}/pricing`]: () => htmlResponse(HOME),
      [`${BASE}/plans`]: () => htmlResponse("<title>Page not found</title><body><h1>Oops</h1></body>"),
      [`${BASE}/price`]: () => redirectTo("/"),
      [`${BASE}/`]: () => htmlResponse(HOME),
    });
    const found = await reader.find("pricing", bare);
    expect(found.page).toBeNull();
    expect(found.tried.map((t) => t.reason)).toEqual(["not_this_page", "not_this_page", "not_this_page"]);
  });
});
