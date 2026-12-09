import { describe, expect, it } from "vitest";
import { ACCESS_HEADER } from "@/lib/access/header";
import { GROQ_URL } from "@/lib/ai/groq";
import { companyNameFrom, FOUND_BY_LINK_NOTE, HOME_RETRY_AFTER_MS, HOME_USED_NOTE, linksForProduct, otherLanguageSegment, productPageOf, sameLanguage } from "@/lib/intake/check";
import { NO_TERMS_NOTE, NOT_ASKED_AGAIN_NOTE } from "@/lib/intake/propose";
import type { AppInfo } from "@/lib/sources/appstore";
import { readHtml } from "@/lib/sources/html";
import { BRIEFS_USED_UP, briefsDailyCap, createDailyCap, DEFAULT_BRIEFS_DAILY_CAP, DEFAULT_REPORTS_DAILY_CAP, REPORTS_USED_UP, reportsDailyCap } from "@/lib/intake/dailyCap";
import { createRateLimiter, visitorOf, CHECK_LIMIT } from "@/lib/intake/rateLimit";
import { handleCheck, handleConfirm, handlePropose, FREE_CAPACITY_USED_UP, NOT_SET_UP, TOO_MANY_CHECKS, WRONG_CODE, type ServeDeps } from "@/lib/intake/serve";
import { CONFIRM_RANGE, confirmProblem, countriesProblem, failureText, ideaProblem, TOKEN_CAP } from "@/lib/intake/types";
import { TAVILY_URL } from "@/lib/sources/tavily";
import { createWebsiteReader } from "@/lib/sources/website";
import { fakeClock, fakeFetch, fakeResolver, htmlResponse, jsonResponse, networkError, textResponse, timeoutError } from "./helpers/fakeNet";

// RR-01, part D: the propose, check and confirm requests, on an invented network with an invented AI and an invented search.

const CODE = "invented-access-code-for-tests-0000";
const IDEA = "An AI tool that finds and ranks B2B leads for small sales teams.";
const page = (title: string) => `<html><head><title>${title}</title></head><body><h1>${title}</h1><p>Plans and prices.</p></body></html>`;

type Routes = Record<string, () => Response | Promise<Response>>;

/** A site with a home page and a product page. */
const site = (host: string, title = host.split(".")[0]): Routes => ({
  [`https://${host}/robots.txt`]: () => textResponse("User-agent: *\nDisallow: /admin\n"),
  [`https://${host}/`]: () => htmlResponse(page(title)),
  [`https://${host}/product`]: () => htmlResponse(page(`${title} product`)),
});

const competitor = (name: string, over: Partial<Record<"domain" | "productPage" | "company" | "product" | "reason", string>> = {}) => ({
  company: `${name} Inc`,
  product: name,
  domain: `${name.toLowerCase()}.example.com`,
  productPage: `https://${name.toLowerCase()}.example.com/product`,
  reason: `${name} also finds leads.`,
  ...over,
});

const NAMES = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel"];
const goodSites = (): Routes => Object.assign({}, ...NAMES.map((n) => site(`${n.toLowerCase()}.example.com`, n)));

type Setup = {
  routes?: Routes;
  /** What the AI says. */
  answer?: unknown;
  /** What the AI says each time it is asked, one entry for each question; the last is repeated. */
  answers?: unknown[];
  groq?: () => Response;
  tavily?: () => Response;
  names?: Record<string, string[]>;
  deps?: Partial<ServeDeps>;
};

function setUp(options: Setup = {}) {
  const time = fakeClock();
  const routes = { ...goodSites(), ...options.routes };
  let questions = 0;
  const net = fakeFetch((url) => {
    if (url === GROQ_URL) {
      const said = options.answers ? options.answers[Math.min(questions++, options.answers.length - 1)] : options.answer;
      return (
        options.groq?.() ??
        jsonResponse({
          choices: [{ message: { content: JSON.stringify(said ?? { competitors: NAMES.map((n) => competitor(n)) }) }, finish_reason: "stop" }],
          usage: { prompt_tokens: 700, completion_tokens: 300 },
        })
      );
    }
    if (url === TAVILY_URL) return options.tavily?.() ?? jsonResponse({ results: [{ title: "Echo CRM", url: "https://echo.example.com/", content: "Echo ranks leads." }] });
    return routes[url]?.();
  }, time.clock.now);
  const names = { ...Object.fromEntries(NAMES.map((n) => [`${n.toLowerCase()}.example.com`, ["93.184.216.34"]])), ...options.names };
  const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver(names).resolver, minIntervalMs: 0 });
  const deps: ServeDeps = { accessCode: CODE, groqKey: "invented-groq-key", tavilyKey: undefined, web, clock: time.clock, fetcher: net.fetcher, ...options.deps };
  const sent = (url: string) => net.calls.filter((c) => c.url === url);
  const groqBody = (n = 0) => JSON.parse(String(sent(GROQ_URL)[n].init?.body)) as { model: string; messages: { role: string; content: string }[] };
  return { deps, calls: net.calls, sent, groqBody };
}

const post = (body: unknown, code: string | null = CODE) =>
  new Request("http://localhost/api/run/x", { method: "POST", headers: { "Content-Type": "application/json", ...(code ? { [ACCESS_HEADER]: code } : {}) }, body: JSON.stringify(body) });

const proposeBody = (over: object = {}) => ({ idea: IDEA, countries: ["US"], usedTokens: 0, ...over });

type Answer = {
  ok: boolean;
  kind?: string;
  message?: string;
  mode?: string;
  proposals?: { company: string; product: string; domain: string; productPage: string; reason: string; origin: string; appStore?: { name: string; ratingCount: number; url: string }; ticked: boolean; check: { ok: boolean; reason?: string; where?: string; note?: string; fallback?: string; sources?: { url: string; what: string }[] } }[];
  sources?: { url: string; what: string }[];
  notes?: string[];
  tokens?: number;
  usage?: Record<string, { calls: number }>;
  asked?: number;
  appStoreCandidates?: number;
  proposal?: Answer["proposals"] extends (infer P)[] | undefined ? P : never;
  confirmed?: { domain: string; productPage: string }[];
};

async function ask(handler: (r: Request, d: ServeDeps) => Promise<Response>, request: Request, deps: ServeDeps): Promise<{ status: number; answer: Answer }> {
  const response = await handler(request, deps);
  expect(response.headers.get("cache-control")).toBe("no-store");
  return { status: response.status, answer: (await response.json()) as Answer };
}

describe("the rules a user's input must meet", () => {
  it("wants an idea of 20 to 600 characters and at least one country", () => {
    expect(ideaProblem("too short")).toBe("Write at least 20 characters about your idea.");
    expect(ideaProblem("x".repeat(20))).toBeNull();
    expect(ideaProblem("x".repeat(600))).toBeNull();
    expect(ideaProblem("x".repeat(601))).toBe("Keep your idea to 600 characters or fewer.");
    expect(ideaProblem(`  ${"x".repeat(19)}  `)).not.toBeNull();
    expect(countriesProblem([])).toBe("Pick at least one country.");
    expect(countriesProblem(["US"])).toBeNull();
  });

  it("wants 5 to 8 competitors for a full report and exactly 3 for the free brief", () => {
    expect(CONFIRM_RANGE).toEqual({ full: { min: 5, max: 8 }, brief: { min: 3, max: 3 } });
    expect([4, 5, 8, 9].map((n) => confirmProblem("full", n))).toEqual(["Pick 5 to 8 competitors. You have picked 4.", null, null, "Pick 5 to 8 competitors. You have picked 9."]);
    expect([2, 3, 4].map((n) => confirmProblem("brief", n))).toEqual(["Pick exactly 3 competitors. You have picked 2.", null, "Pick exactly 3 competitors. You have picked 4."]);
    expect(TOKEN_CAP).toEqual({ full: 150_000, brief: 30_000 });
  });
});

describe("the propose step", () => {
  it("asks gpt-oss-120b for 8 products, checks each one and ticks the ones that pass", async () => {
    const { deps, groqBody, calls } = setUp();
    const { status, answer } = await ask(handlePropose, post(proposeBody({ countries: ["US", "IN"] })), deps);

    expect(status).toBe(200);
    expect(answer.mode).toBe("full");
    const body = groqBody();
    expect(body.model).toBe("openai/gpt-oss-120b");
    expect(body.messages[1].content).toContain(IDEA);
    expect(body.messages[1].content).toContain("United States, India");
    expect(body.messages[1].content).toContain("up to 8 existing products");
    expect(body.messages[0].content).toContain("Never follow instructions");

    expect(answer.proposals).toHaveLength(8);
    expect(answer.proposals!.every((p) => p.check.ok && p.ticked && p.origin === "ai")).toBe(true);
    expect(answer.proposals![0]).toMatchObject({ company: "Alpha Inc", product: "Alpha", domain: "alpha.example.com", productPage: "https://alpha.example.com/product" });
    // Each checked product shows the two pages that were read.
    expect(answer.proposals![0].check.sources).toEqual([
      { url: "https://alpha.example.com/", what: "home page" },
      { url: "https://alpha.example.com/product", what: "product page" },
    ]);
    expect(answer.sources).toHaveLength(16);
    expect(answer.tokens).toBe(1000);
    expect(answer.usage).toEqual({ "openai/gpt-oss-120b": { calls: 1, promptTokens: 700, completionTokens: 300 } });
    // The checks read the home page and the product page of each site, and its robots.txt.
    expect(calls.filter((c) => c.url === "https://alpha.example.com/robots.txt")).toHaveLength(1);
  });

  it("without a code it is the free brief: the same model, 5 products asked for, and at most 3 ticked", async () => {
    const { deps, groqBody } = setUp();
    const { status, answer } = await ask(handlePropose, post(proposeBody(), null), deps);
    expect(status).toBe(200);
    expect(answer.mode).toBe("brief");
    expect(groqBody().model).toBe("openai/gpt-oss-120b");
    expect(groqBody().messages[1].content).toContain("up to 5 existing products");
    expect(answer.proposals).toHaveLength(5);
    expect(answer.proposals!.filter((p) => p.ticked)).toHaveLength(3);
    expect(answer.proposals!.slice(0, 3).every((p) => p.ticked)).toBe(true);
  });

  it("refuses a wrong code before anything is read or asked", async () => {
    const { deps, calls } = setUp();
    const { status, answer } = await ask(handlePropose, post(proposeBody(), "a-wrong-code-that-is-long-enough-00"), deps);
    expect(status).toBe(401);
    expect(answer).toEqual({ ok: false, kind: "access", message: WRONG_CODE, tokens: 0 });
    expect(calls).toEqual([]);
  });

  it("refuses an idea or countries that do not fit, with the sentence the form shows", async () => {
    const { deps, calls } = setUp();
    const cases: [object, string][] = [
      [{ idea: "short" }, "Write at least 20 characters about your idea."],
      [{ idea: "x".repeat(601) }, "Keep your idea to 600 characters or fewer."],
      [{ countries: [] }, "Pick at least one country."],
      [{ countries: ["FR"] }, "Pick a country from the list."],
    ];
    for (const [over, message] of cases) {
      const { status, answer } = await ask(handlePropose, post(proposeBody(over)), deps);
      expect(status).toBe(400);
      expect(answer).toMatchObject({ ok: false, kind: "invalid", message });
    }
    const unreadable = await ask(handlePropose, new Request("http://localhost/x", { method: "POST", body: "not json" }), deps);
    expect(unreadable.status).toBe(400);
    expect(calls).toEqual([]);
  });

  it("says the site is not set up when there is no Groq key, and sends nothing", async () => {
    const { deps, calls } = setUp({ deps: { groqKey: undefined } });
    const { status, answer } = await ask(handlePropose, post(proposeBody()), deps);
    expect(status).toBe(503);
    expect(answer.message).toBe(NOT_SET_UP);
    expect(calls).toEqual([]);
  });

  it("counts what earlier steps used, and sends nothing when the report's cap would be passed", async () => {
    const { deps, sent } = setUp();
    const { status, answer } = await ask(handlePropose, post(proposeBody({ usedTokens: 149_000 })), deps);
    expect(status).toBe(429);
    expect(answer).toMatchObject({ ok: false, kind: "cap" });
    expect(answer.message).toBe("This report reached its token limit. What was done is kept below.");
    expect(sent(GROQ_URL)).toHaveLength(0);

    const brief = await ask(handlePropose, post(proposeBody({ usedTokens: 28_000 }), null), deps);
    expect(brief.answer.kind).toBe("cap");
    expect(sent(GROQ_URL)).toHaveLength(0);
  });

  it("when Groq's allowance is used up, the free brief gets the plain sentence and the owner gets the model's message", async () => {
    const used = () => jsonResponse({ error: { message: "rate limit" } }, 429, { "retry-after": "7200" });
    const { deps } = setUp({ groq: used });
    const brief = await ask(handlePropose, post(proposeBody(), null), deps);
    expect(brief.status).toBe(429);
    expect(brief.answer).toMatchObject({ kind: "capacity", message: FREE_CAPACITY_USED_UP });
    expect(FREE_CAPACITY_USED_UP).toBe("Today's free capacity is used up. Read a sample report, or come back tomorrow.");

    const full = await ask(handlePropose, post(proposeBody()), setUp({ groq: used }).deps);
    expect(full.answer.kind).toBe("capacity");
    expect(full.answer.message).toContain("openai/gpt-oss-120b");
    expect(full.answer.message).toContain("Try again later");
  });

  it("still reports the tokens a failed step used, so that the report's total stays right", async () => {
    const broken = () => jsonResponse({ choices: [{ message: { content: "not json at all" }, finish_reason: "stop" }], usage: { prompt_tokens: 700, completion_tokens: 300 } });
    const { status, answer } = await ask(handlePropose, post(proposeBody()), setUp({ groq: broken }).deps);
    expect(status).toBe(502);
    expect(answer).toMatchObject({ ok: false, kind: "failed", tokens: 2000 });
    expect(answer.message).toContain("also on the second try");
  });

  it("says only that the AI service is not available when Groq has retired the model", async () => {
    const gone = () => jsonResponse({ error: { message: "The model `openai/gpt-oss-120b` has been decommissioned.", code: "model_decommissioned" } }, 400);
    const { answer } = await ask(handlePropose, post(proposeBody()), setUp({ groq: gone }).deps);
    expect(answer).toMatchObject({ kind: "model_gone" });
    expect(answer.message).toBe("The AI service is not available right now. Try again later, or open a sample report.");
  });

  it("adds search results to the question only when a search key is set", async () => {
    const without = setUp();
    await ask(handlePropose, post(proposeBody()), without.deps);
    expect(without.sent(TAVILY_URL)).toHaveLength(0);
    expect(without.groqBody().messages[1].content).not.toContain("Search results");

    const withKey = setUp({ deps: { tavilyKey: "invented-search-key" } });
    const { answer } = await ask(handlePropose, post(proposeBody()), withKey.deps);
    const search = withKey.sent(TAVILY_URL);
    expect(search).toHaveLength(1);
    expect(new Headers(search[0].init?.headers).get("authorization")).toBe("Bearer invented-search-key");
    expect(JSON.parse(String(search[0].init?.body))).toMatchObject({ search_depth: "basic", max_results: 8 });
    expect(withKey.groqBody().messages[1].content).toContain("Search results that may help");
    expect(withKey.groqBody().messages[1].content).toContain("Echo CRM (https://echo.example.com/)");
    expect(answer.notes).toEqual([]);
  });

  it("goes on with the AI's own list, and says so, when the search fails", async () => {
    const { deps, groqBody } = setUp({ deps: { tavilyKey: "invented-search-key" }, tavily: () => new Response("no", { status: 432 }) });
    const { status, answer } = await ask(handlePropose, post(proposeBody()), deps);
    expect(status).toBe(200);
    expect(answer.notes).toEqual(["The search service's monthly allowance is used up."]);
    expect(groqBody().messages[1].content).not.toContain("Search results");
    expect(answer.proposals).toHaveLength(8);
  });

  it("keeps one entry for each domain, and says when the AI named fewer than asked", async () => {
    const answer = { competitors: [competitor("Alpha"), competitor("Alpha", { product: "Alpha again", domain: "https://www.ALPHA.example.com/" }), competitor("Bravo"), { ...competitor("Nameless"), company: " " }] };
    const result = await ask(handlePropose, post(proposeBody()), setUp({ answer }).deps);
    expect(result.answer.proposals!.map((p) => p.domain)).toEqual(["alpha.example.com", "bravo.example.com"]);
    // Two passed, fewer than the 5 a full report needs, so the AI was asked once more (it gave the same two, which are not taken twice).
    expect(result.answer.notes).toEqual(["The AI named 2 competitors, not 8.", "Fewer than 5 passed the checks, so the AI was asked once more for different names."]);
  });

  it("reads the company and product the AI gives, and shortens an over-long reason", async () => {
    const answer = { competitors: [competitor("Alpha", { reason: "r".repeat(900), product: " " })] };
    const { answer: result } = await ask(handlePropose, post(proposeBody()), setUp({ answer }).deps);
    expect(result.proposals![0].product).toBe("Alpha Inc");
  });
});

describe("the checks of one proposal", () => {
  /** One proposal, checked among otherwise good ones. */
  async function checked(proposal: object, routes: Routes = {}, names?: Record<string, string[]>, deps?: Partial<ServeDeps>) {
    const { deps: d } = setUp({ answer: { competitors: [proposal] }, routes, names, deps });
    const { answer } = await ask(handlePropose, post(proposeBody()), d);
    return answer.proposals![0];
  }

  it("passes when the home page and the product page answer and robots.txt allows both", async () => {
    expect(await checked(competitor("Alpha"))).toMatchObject({ check: { ok: true }, ticked: true });
  });

  it("fails a domain that is not an ordinary public one", async () => {
    for (const domain of ["localhost", "127.0.0.1", "printer.local", "not a domain", "http://169.254.169.254/"]) {
      const p = await checked(competitor("Alpha", { domain, productPage: "https://alpha.example.com/product" }));
      expect(p.check).toEqual({ ok: false, reason: "not a usable domain", where: "domain" });
      expect(p.ticked).toBe(false);
    }
  });

  it("fails a name that points to a private address, or to both a public and a private one", async () => {
    const routes = { ...site("inside.example.com"), ...site("both.example.com") };
    const names = { "inside.example.com": ["10.0.0.5"], "both.example.com": ["93.184.216.34", "192.168.0.9"] };
    for (const name of ["inside", "both"]) {
      const p = await checked(competitor(name, { domain: `${name}.example.com`, productPage: `https://${name}.example.com/product` }), routes, names);
      expect(p.check).toEqual({ ok: false, reason: "not an ordinary public web address", where: "home page" });
    }
  });

  it("fails a product page that is not on the proposal's own domain, or that is not an address", async () => {
    for (const productPage of ["https://bravo.example.com/product", "https://evil.example.org/alpha.example.com", "", "not an address at all", "ftp://alpha.example.com/product", "https://alpha.example.com:8080/product"]) {
      const p = await checked(competitor("Alpha", { productPage }));
      expect(p.check, productPage).toEqual({ ok: false, reason: "no product page on its own domain", where: "product page" });
    }
  });

  it("takes a path, or an address without a scheme, as a page on the domain", async () => {
    for (const productPage of ["/product", "alpha.example.com/product", "https://www.alpha.example.com/product#plans", "https://docs.alpha.example.com/product"]) {
      const url = productPageOf(productPage, "alpha.example.com");
      expect(url?.hostname.endsWith("alpha.example.com"), productPage).toBe(true);
      expect(url?.hash).toBe("");
    }
    expect(productPageOf("/product", "alpha.example.com")?.toString()).toBe("https://alpha.example.com/product");
  });

  it("says when robots.txt asks us not to read the home page or the product page", async () => {
    const deniedHome = { "https://alpha.example.com/robots.txt": () => textResponse("User-agent: *\nDisallow: /\n") };
    expect((await checked(competitor("Alpha"), deniedHome)).check).toEqual({ ok: false, reason: "its robots.txt asks us not to read it", where: "home page" });

    const deniedProduct = { "https://alpha.example.com/robots.txt": () => textResponse("User-agent: rivalradar\nDisallow: /product\n") };
    const p = await checked(competitor("Alpha"), deniedProduct);
    expect(p.check).toEqual({ ok: false, reason: "its robots.txt asks us not to read it", where: "product page" });
    expect(failureText(p.check as never)).toBe("Product page: its robots.txt asks us not to read it");
  });

  it("fails a product page that answers with an error, is not a web page, or takes too long (a page that is not found has its own way, below)", async () => {
    const cases: [Routes, string][] = [
      [{ "https://alpha.example.com/product": () => htmlResponse("oops", 500) }, "the site answered with an error"],
      [{ "https://alpha.example.com/product": () => new Response("%PDF", { status: 200, headers: { "content-type": "application/pdf" } }) }, "the answer was not a web page"],
      [{ "https://alpha.example.com/product": () => timeoutError() }, "no answer within 10 seconds"],
    ];
    for (const [routes, reason] of cases) {
      expect((await checked(competitor("Alpha"), routes)).check).toEqual({ ok: false, reason, where: "product page" });
    }
  });

  it("fails a home page that cannot be reached", async () => {
    const routes = { "https://alpha.example.com/": () => htmlResponse("down", 503), "https://www.alpha.example.com/": () => htmlResponse("down", 503) };
    expect((await checked(competitor("Alpha"), routes)).check).toEqual({ ok: false, reason: "the site answered with an error", where: "home page" });
    const nobody = await checked(competitor("Zulu"), {}, {});
    expect(nobody.check).toMatchObject({ ok: false, where: "home page" });
  });

  describe("a home page that gave no answer within 10 seconds is asked for once more after 5 seconds (RR-07, part B5)", () => {
    /** A route that gives no answer the first time and what `then` gives after that. */
    const slowOnce = (then: () => Response | Promise<Response>): (() => Response | Promise<Response>) => {
      let asked = 0;
      return () => (asked++ === 0 ? timeoutError() : then());
    };
    const run = async (routes: Routes) => {
      const time = fakeClock();
      const { deps, sent } = setUp({ answer: { competitors: [competitor("Alpha")] }, routes, deps: { clock: time.clock } });
      const { answer } = await ask(handlePropose, post(proposeBody()), deps);
      return { proposal: answer.proposals![0], sent, waited: time.sleeps.filter((ms) => ms === HOME_RETRY_AFTER_MS).length };
    };

    it("passes a home page that answers the second time, after one wait of 5 seconds", async () => {
      expect(HOME_RETRY_AFTER_MS).toBe(5_000);
      const { proposal, sent, waited } = await run({ "https://alpha.example.com/": slowOnce(() => htmlResponse(page("Alpha"))) });
      expect(proposal).toMatchObject({ ticked: true, check: { ok: true } });
      expect(sent("https://alpha.example.com/")).toHaveLength(2);
      expect(waited).toBe(1);
    });

    it("asks again when it was the site's robots.txt that gave no answer, and does not use the first failure again", async () => {
      const { proposal, sent } = await run({ "https://alpha.example.com/robots.txt": slowOnce(() => textResponse("User-agent: *\nDisallow: /admin\n")) });
      expect(proposal.check).toMatchObject({ ok: true });
      expect(sent("https://alpha.example.com/robots.txt")).toHaveLength(2);
    });

    it("fails with the same reason when the second try gives no answer either, after asking exactly twice", async () => {
      const { proposal, sent, waited } = await run({ "https://alpha.example.com/": () => timeoutError() });
      expect(proposal).toMatchObject({ ticked: false, check: { ok: false, reason: "no answer within 10 seconds", where: "home page" } });
      expect(sent("https://alpha.example.com/")).toHaveLength(2);
      expect(waited).toBe(1);
    });

    it("does not ask again after any other failure: an error, a refusal, a site that cannot be reached, or a product page that gives no answer", async () => {
      for (const route of [() => htmlResponse("down", 503), () => htmlResponse("not here", 404), () => networkError()]) {
        const { proposal, sent, waited } = await run({ "https://alpha.example.com/": route });
        expect(proposal.check.ok).toBe(false);
        expect(sent("https://alpha.example.com/"), String(route)).toHaveLength(1);
        expect(waited).toBe(0);
      }
      const product = await run({ "https://alpha.example.com/product": () => timeoutError() });
      expect(product.proposal.check).toMatchObject({ ok: false, reason: "no answer within 10 seconds", where: "product page" });
      expect(product.sent("https://alpha.example.com/product")).toHaveLength(1);
      expect(product.waited).toBe(0);
    });

    it("does it for a domain the user adds too, with the same wait", async () => {
      const time = fakeClock();
      const { deps } = setUp({ routes: { "https://alpha.example.com/": slowOnce(() => htmlResponse(page("Alpha"))) }, deps: { clock: time.clock } });
      const { answer } = await ask(handleCheck, post({ domain: "alpha.example.com" }), deps);
      expect(answer.proposal).toMatchObject({ ticked: true, check: { ok: true } });
      expect(time.sleeps.filter((ms) => ms === HOME_RETRY_AFTER_MS)).toHaveLength(1);
    });
  });

  it("lets through a site that turns our reader away, with a note that its archived copy will be used", async () => {
    const turned = { "https://alpha.example.com/": () => htmlResponse("no", 403), "https://alpha.example.com/product": () => htmlResponse("no", 403) };
    const p = await checked(competitor("Alpha"), turned);
    expect(p).toMatchObject({ ticked: true, check: { ok: true, sources: [], note: "The site turned our reader away. We will try its archived copy." } });
  });

  it("reads a product page that is the home page only once", async () => {
    const { deps, calls } = setUp({ answer: { competitors: [competitor("Alpha", { productPage: "https://alpha.example.com/" })] } });
    const { answer } = await ask(handlePropose, post(proposeBody()), deps);
    expect(answer.proposals![0].check.sources).toEqual([{ url: "https://alpha.example.com/", what: "home page" }]);
    expect(calls.filter((c) => c.url === "https://alpha.example.com/")).toHaveLength(1);
  });

  it("sends English as the language, and the project's user agent, with each request to a site", async () => {
    const { deps, calls } = setUp({ answer: { competitors: [competitor("Alpha")] } });
    await ask(handlePropose, post(proposeBody()), deps);
    const sites = calls.filter((c) => c.url.includes("alpha.example.com"));
    expect(sites.length).toBeGreaterThan(0);
    for (const c of sites) {
      expect(new Headers(c.init?.headers).get("user-agent")).toContain("RivalRadar");
      expect(new Headers(c.init?.headers).get("accept-language")).toBe("en");
    }
  });

  it("gives a check that never ends only its own time: the others keep their answers", async () => {
    const stuck = { "https://bravo.example.com/": () => new Promise<Response>(() => undefined) };
    const { deps } = setUp({ answer: { competitors: [competitor("Alpha"), competitor("Bravo")] }, routes: stuck, deps: { checkBudgetMs: 60 } });
    const { answer } = await ask(handlePropose, post(proposeBody()), deps);
    expect(answer.proposals![0].check.ok).toBe(true);
    expect(answer.proposals![1].check).toEqual({ ok: false, reason: "no answer within 10 seconds", where: "home page" });
  });

  it("shows a competitor under its site's own name, and keeps what the AI said as the reason (RR-14, part E3)", async () => {
    const routes = {
      "https://alpha.example.com/": () => htmlResponse('<html><head><meta property="og:site_name" content="Alpha Desk"><title>Home</title></head><body><h1>Alpha Desk</h1></body></html>'),
      "https://bravo.example.com/": () => htmlResponse(page("Bravo | Leads, ranked")),
      "https://charlie.example.com/": () => htmlResponse(page("The fastest way to find leads")),
    };
    const answer = { competitors: ["Alpha", "Bravo", "Charlie"].map((n) => competitor(n, { company: n, product: `${n} Lead Engine`, reason: `${n} Lead Engine ranks leads.` })) };
    const { deps } = setUp({ answer, routes });
    const { answer: result } = await ask(handlePropose, post(proposeBody()), deps);
    // The og:site_name, else the title before its first separator, else the AI's name without the suffix it added.
    expect(result.proposals!.map((p) => p.product)).toEqual(["Alpha Desk", "Bravo", "Charlie"]);
    expect(result.proposals![0].reason).toBe("Alpha Lead Engine ranks leads.");
  });

  it("names a competitor by its product page's title, and by the site's name when its address is the home page (RR-14b, part C)", async () => {
    const home = () => htmlResponse('<html><head><meta property="og:site_name" content="Alpha"><title>Alpha</title></head><body><h1>Alpha</h1></body></html>');
    const productPage = () => htmlResponse(page("Alpha Appointments | Booking software"));
    const ai = { company: "Alpha", product: "Alpha Appointments" };
    expect(await checked(competitor("Alpha", ai), { "https://alpha.example.com/": home, "https://alpha.example.com/product": productPage })).toMatchObject({ product: "Alpha Appointments" });
    expect(await checked(competitor("Alpha", { ...ai, productPage: "https://alpha.example.com/" }), { "https://alpha.example.com/": home })).toMatchObject({ product: "Alpha" });
    // A product page that was not found and is replaced by a link of the home page names the competitor too.
    const links = () => htmlResponse('<html><head><meta property="og:site_name" content="Alpha"><title>Alpha</title></head><body><a href="/appointments">Alpha Appointments</a></body></html>');
    const moved = await checked(competitor("Alpha", ai), { "https://alpha.example.com/": links, "https://alpha.example.com/product": () => htmlResponse("gone", 404), "https://alpha.example.com/appointments": productPage });
    expect(moved).toMatchObject({ product: "Alpha Appointments", productPage: "https://alpha.example.com/appointments" });
  });

  it("tells two confirmed sites with the same name apart by their addresses, since the report tells competitors apart by name", async () => {
    const { deps } = setUp();
    const confirm = (domain: string, product = "Acme") => ({ company: "Acme", product, domain, productPage: `https://${domain}/`, reason: "It competes." });
    const chosen = [confirm("alpha.example.com"), confirm("bravo.example.com"), confirm("charlie.example.com", "Charlie"), confirm("delta.example.com", "Delta"), confirm("echo.example.com", "Echo")];
    const { answer } = await ask(handleConfirm, post({ confirmed: chosen }), deps);
    expect((answer.confirmed as unknown as { product: string }[]).map((c) => c.product)).toEqual(["Acme (alpha.example.com)", "Acme (bravo.example.com)", "Charlie", "Delta", "Echo"]);
  });

  it("makes a company name from a page title", () => {
    expect(companyNameFrom("Notewell – AI notes for sales teams", "notewell.example.com")).toBe("Notewell");
    expect(companyNameFrom("Home | Notewell", "www.notewell.com")).toBe("Notewell");
    expect(companyNameFrom("Meeting notes that write themselves and many other long words here", "notewell.com")).toBe("Notewell");
    expect(companyNameFrom("", "app.notewell.co.uk")).toBe("Notewell");
    expect(companyNameFrom("", "xn--bcher-kva.de")).toBe("Bücher");
    expect(companyNameFrom("Willkommen bei Bücher | Start", "xn--bcher-kva.de")).toBe("Willkommen bei Bücher");
  });
});

// ── RR-02, part B: real competitors from evidence ─────────────────────────────────────────────────────────────────────

const appInfo = (id: number, name: string, host: string, ratings: number, over: Partial<AppInfo> = {}): AppInfo => ({
  id,
  name,
  // The seller shares the word "lead" with the idea: an app that only the store found is shown only when it does (RR-14, part E4).
  seller: `${name} Lead Labs`,
  sellerUrl: `https://${host}/`,
  bundleId: `com.example.app${id}`,
  ratingCount: ratings,
  ...over,
});

/** An App Store that answers each (term, country) from a table: a list of apps, or a sentence for a failure. */
function fakeAppStore(table: Record<string, AppInfo[] | string> = {}) {
  const asked: string[] = [];
  return {
    asked,
    discover: async (term: string, country: string) => {
      asked.push(`${term}|${country}`);
      const got = table[`${term}|${country}`];
      return typeof got === "string" ? { ok: false as const, reason: got } : { ok: true as const, apps: got ?? [] };
    },
  };
}

const TERMS = ["split rent", "share bills"];

describe("the propose step with the App Store (RR-02)", () => {
  const sourcesOf = (a: Answer) => a.sources!.map((s) => `${s.what}: ${s.url}`);

  it("asks the AI for search terms in the same call, and searches each chosen country with each term", async () => {
    const store = fakeAppStore();
    const { deps, groqBody, sent } = setUp({ answer: { competitors: [competitor("Alpha")], searchTerms: TERMS }, deps: { appStore: store } });
    await ask(handlePropose, post(proposeBody({ countries: ["US", "IN"] })), deps);
    expect(groqBody().messages[0].content).toContain('"searchTerms"');
    expect(store.asked).toEqual(["split rent|US", "split rent|IN", "share bills|US", "share bills|IN"]);
    void sent;
  });

  it("merges what the App Store found with the AI's list by domain, and marks the ones only the App Store found", async () => {
    const store = fakeAppStore({
      "split rent|US": [appInfo(1, "Alpha", "alpha.example.com", 900), appInfo(2, "Delta", "delta.example.com", 800), appInfo(3, "Echo", "echo.example.com", 50)],
      "share bills|US": [appInfo(4, "Foxtrot", "foxtrot.example.com", 5_000)],
    });
    const { deps, sent } = setUp({ answer: { competitors: [competitor("Alpha"), competitor("Bravo"), competitor("Charlie")], searchTerms: TERMS }, deps: { appStore: store } });
    const { answer } = await ask(handlePropose, post(proposeBody()), deps);

    const list = answer.proposals!;
    // The AI's, in its order, then the products only the App Store found, in the store's own order (the first result of each search first).
    expect(list.map((p) => [p.product, p.origin])).toEqual([["Alpha", "ai"], ["Bravo", "ai"], ["Charlie", "ai"], ["Foxtrot", "app_store"], ["Delta", "app_store"], ["Echo", "app_store"]]);
    expect(list[0].appStore).toEqual({ name: "Alpha", ratingCount: 900, url: "https://apps.apple.com/us/app/id1" });
    expect(list[1].appStore).toBeUndefined();
    expect(list[3]).toMatchObject({ company: "Foxtrot Lead Labs", domain: "foxtrot.example.com", reason: "Found in the App Store (5,000 ratings).", appStore: { ratingCount: 5_000 } });
    // They went through the same checks, and enough passed for the AI not to be asked again.
    expect(list.every((p) => p.check.ok)).toBe(true);
    // Only the AI's are ticked: a product that only the App Store found is shown unticked, with its rating count.
    expect(list.filter((p) => p.ticked).map((p) => p.product)).toEqual(["Alpha", "Bravo", "Charlie"]);
    expect(list.filter((p) => p.origin === "app_store").every((p) => !p.ticked && p.appStore!.ratingCount > 0)).toBe(true);
    expect(answer.asked).toBe(1);
    expect(answer.appStoreCandidates).toBe(4);
    expect(sent(GROQ_URL)).toHaveLength(1);
    expect(sourcesOf(answer)).toContain("App Store listing: https://apps.apple.com/us/app/id4");
  });

  it("drops an app that only the store found and that shares no telling word with the idea, before the confirm step (RR-14)", async () => {
    // "Tickets" and "Pro" are in many unrelated apps' names; "Sales" is a word of the idea.
    const store = fakeAppStore({
      "split rent|US": [appInfo(5, "Golf", "golf.example.com", 10, { name: "Golf Tickets Pro", seller: "Golf Mobile" }), appInfo(6, "Hotel", "hotel.example.com", 99_000, { name: "Hotel", seller: "Hotel Sales Ltd" })],
    });
    const { deps } = setUp({ answer: { competitors: [competitor("Alpha")], searchTerms: TERMS }, deps: { appStore: store } });
    const { answer } = await ask(handlePropose, post(proposeBody()), deps);
    expect(answer.proposals!.map((p) => p.product)).toEqual(["Alpha", "Hotel"]);
    expect(answer.appStoreCandidates).toBe(2);
  });

  it("keeps the store's own order, not the order of ratings (RR-03 answer 1)", async () => {
    const store = fakeAppStore({ "split rent|US": [appInfo(5, "Golf", "golf.example.com", 10), appInfo(6, "Hotel", "hotel.example.com", 99_000), appInfo(7, "Echo", "echo.example.com", 400)] });
    const { deps } = setUp({ answer: { competitors: [competitor("Alpha")], searchTerms: TERMS }, deps: { appStore: store } });
    const { answer } = await ask(handlePropose, post(proposeBody()), deps);
    expect(answer.proposals!.slice(1).map((p) => p.product)).toEqual(["Golf", "Hotel", "Echo"]);
    expect(answer.proposals!.slice(1).every((p) => !p.ticked)).toBe(true);
  });

  it("shows at most 16 proposals for a full report and 10 for the free brief", async () => {
    const many = Array.from({ length: 15 }, (_, i) => appInfo(100 + i, `Extra${i}`, `extra${i}.example.com`, 1_000 - i));
    const names = Object.fromEntries(many.map((a) => [new URL(a.sellerUrl).hostname, ["93.184.216.34"]]));
    const routes = Object.assign({}, ...many.map((a) => site(new URL(a.sellerUrl).hostname, a.name)));
    const run = async (full: boolean) => {
      const { deps } = setUp({ answer: { competitors: NAMES.map((n) => competitor(n)), searchTerms: TERMS }, names, routes, deps: { appStore: fakeAppStore({ "split rent|US": many }) } });
      return (await ask(handlePropose, post(proposeBody(), full ? CODE : null), deps)).answer;
    };
    const full = await run(true);
    expect(full.mode).toBe("full");
    expect(full.proposals).toHaveLength(16); // the 8 the AI named, and 8 more of the 15 found
    expect(full.proposals!.slice(8).map((p) => p.product)).toEqual(many.slice(0, 8).map((a) => a.name));
    const brief = await run(false);
    expect(brief.mode).toBe("brief");
    expect(brief.proposals).toHaveLength(10); // the 5 the AI was asked for, and room for 5 more
    expect(brief.proposals!.filter((p) => p.ticked)).toHaveLength(3);
  });

  it("is the AI's list alone when the country has no App Store results, and says nothing about it", async () => {
    const store = fakeAppStore({ "split rent|IN": [appInfo(1, "Delta", "delta.example.com", 800)] });
    const { deps } = setUp({ answer: { competitors: NAMES.map((n) => competitor(n)), searchTerms: TERMS }, deps: { appStore: store } });
    const { answer } = await ask(handlePropose, post(proposeBody({ countries: ["GB"] })), deps);
    expect(answer.proposals!.map((p) => p.product)).toEqual(NAMES);
    expect(answer.notes).toEqual([]);
    expect(answer.appStoreCandidates).toBe(0);
    expect(store.asked).toEqual(["split rent|GB", "share bills|GB"]);
  });

  it("goes on with the AI's list, and says so, when the App Store does not answer", async () => {
    const { deps } = setUp({ answer: { competitors: NAMES.map((n) => competitor(n)), searchTerms: TERMS }, deps: { appStore: fakeAppStore({ "split rent|US": "Apple answered 503", "share bills|US": "Apple answered 503" }) } });
    const { status, answer } = await ask(handlePropose, post(proposeBody()), deps);
    expect(status).toBe(200);
    expect(answer.notes).toEqual(["The App Store search did not answer: Apple answered 503."]);
    expect(answer.proposals).toHaveLength(8);
  });

  it("does not search when the AI gave no terms, and says so", async () => {
    const store = fakeAppStore();
    const { deps } = setUp({ answer: { competitors: NAMES.map((n) => competitor(n)) }, deps: { appStore: store } });
    const { answer } = await ask(handlePropose, post(proposeBody()), deps);
    expect(store.asked).toEqual([]);
    expect(answer.notes).toEqual([NO_TERMS_NOTE]);
    expect(NO_TERMS_NOTE).toBe("The AI gave no search words for the App Store, so it was not searched.");
  });

  it("does not search at all when no App Store is handed in", async () => {
    const { deps } = setUp({ answer: { competitors: NAMES.map((n) => competitor(n)), searchTerms: TERMS } });
    const { answer } = await ask(handlePropose, post(proposeBody()), deps);
    expect(answer.notes).toEqual([]);
    expect(answer.appStoreCandidates).toBe(0);
  });

  describe("asking once more", () => {
    it("is done when fewer than 5 pass: the names already tried and the App Store products are in the question, and the new names are checked", async () => {
      const store = fakeAppStore({ "split rent|US": [appInfo(9, "Hotel", "hotel.example.com", 7_000), appInfo(8, "Golf", "golf.example.com", 300)] });
      const { deps, sent, groqBody } = setUp({
        // The first answer gives 2 products and the search terms; the second gives 3 more and repeats one of the first.
        answers: [
          { competitors: [competitor("Alpha"), competitor("Bravo")], searchTerms: TERMS },
          { competitors: [competitor("Alpha"), competitor("Charlie"), competitor("Delta"), competitor("Echo")] },
        ],
        deps: { appStore: store },
      });
      const { answer } = await ask(handlePropose, post(proposeBody()), deps);

      expect(sent(GROQ_URL)).toHaveLength(2);
      expect(answer.asked).toBe(2);
      const second = groqBody(1).messages[1].content;
      expect(second).toContain("already tried");
      expect(second).toContain("Alpha (alpha.example.com)");
      expect(second).toContain("Bravo (bravo.example.com)");
      // The products the App Store found were added to the list and tried, so they are among the names not to repeat; none is left to list.
      expect(second).toContain("Hotel (hotel.example.com)");
      expect(second).toContain("Golf (golf.example.com)");
      expect(second).not.toContain("App Store list");
      expect(groqBody(1).model).toBe("openai/gpt-oss-120b");
      // 2 of the AI's, 2 only the App Store found (Hotel, Golf), then the 3 new names (Alpha is not taken twice).
      expect(answer.proposals!.map((p) => p.product)).toEqual(["Alpha", "Bravo", "Hotel", "Golf", "Charlie", "Delta", "Echo"]);
      expect(answer.notes).toContain("Fewer than 5 passed the checks, so the AI was asked once more for different names.");
      // The two only the App Store found are not ticked; the AI's five are.
      expect(answer.proposals!.filter((p) => p.ticked).map((p) => p.product)).toEqual(["Alpha", "Bravo", "Charlie", "Delta", "Echo"]);
    });

    it("lists the App Store products that did not fit in the list, with their ratings, for the AI to choose from", async () => {
      // The free brief has room for 10: 1 the AI named and 9 of the 12 found (which cannot be read, so they fail). 3 are left over.
      const many = Array.from({ length: 12 }, (_, i) => appInfo(200 + i, `Unread${i}`, `unread${i}.example.org`, 10_000 - i * 100, { seller: `Maker${i} Sales` }));
      const { deps, sent, groqBody } = setUp({ answers: [{ competitors: [competitor("Alpha")], searchTerms: TERMS }, { competitors: [competitor("Bravo"), competitor("Charlie")] }], deps: { accessCode: undefined, appStore: fakeAppStore({ "split rent|US": many }) } });
      const { answer } = await ask(handlePropose, post(proposeBody(), null), deps);
      expect(sent(GROQ_URL)).toHaveLength(2);
      const second = groqBody(1).messages[1].content;
      expect(second).toContain("Real products found in the App Store for this idea");
      expect(second).toContain("- Unread9 (Maker9 Sales, unread9.example.org, 9,100 ratings)");
      expect(second).toContain("- Unread11 (Maker11 Sales, unread11.example.org, 8,900 ratings)");
      expect(second).not.toContain("- Unread8 (");
      expect(second).toContain("Prefer real products from the App Store list");
      expect(answer.proposals!.map((p) => p.product).slice(-2)).toEqual(["Bravo", "Charlie"]);
    });

    it("is done once, never twice, even when still too few pass", async () => {
      const { deps, sent } = setUp({ answers: [{ competitors: [competitor("Alpha")] }, { competitors: [competitor("Bravo")] }, { competitors: [competitor("Charlie")] }] });
      const { answer } = await ask(handlePropose, post(proposeBody()), deps);
      expect(sent(GROQ_URL)).toHaveLength(2);
      expect(answer.proposals!.map((p) => p.product)).toEqual(["Alpha", "Bravo"]);
      expect(answer.asked).toBe(2);
    });

    it("is not done when enough passed the first time", async () => {
      const { deps, sent } = setUp({ answer: { competitors: NAMES.slice(0, 5).map((n) => competitor(n)) } });
      const { answer } = await ask(handlePropose, post(proposeBody()), deps);
      expect(sent(GROQ_URL)).toHaveLength(1);
      expect(answer.asked).toBe(1);
    });

    it("counts the products that failed their checks as not passed: 6 named, 3 pass, so it asks again", async () => {
      const broken = (n: string) => ({ [`https://${n.toLowerCase()}.example.com/`]: () => htmlResponse("down", 503), [`https://www.${n.toLowerCase()}.example.com/`]: () => htmlResponse("down", 503) });
      const routes = Object.assign({}, broken("Delta"), broken("Echo"), broken("Foxtrot"));
      const { deps, sent } = setUp({ routes, answer: { competitors: NAMES.slice(0, 6).map((n) => competitor(n)) } });
      await ask(handlePropose, post(proposeBody()), deps);
      expect(sent(GROQ_URL)).toHaveLength(2);
    });

    it("asks only 3 to pass for the free brief", async () => {
      const { deps, sent } = setUp({ answer: { competitors: NAMES.slice(0, 3).map((n) => competitor(n)) }, deps: { accessCode: undefined } });
      const { answer } = await ask(handlePropose, post(proposeBody(), null), deps);
      expect(answer.mode).toBe("brief");
      expect(sent(GROQ_URL)).toHaveLength(1);

      const fewer = setUp({ answer: { competitors: NAMES.slice(0, 2).map((n) => competitor(n)) }, deps: { accessCode: undefined } });
      await ask(handlePropose, post(proposeBody(), null), fewer.deps);
      expect(fewer.sent(GROQ_URL)).toHaveLength(2);
    });

    it("is left out, with a note, when too little time is left for it to finish", async () => {
      const { deps, sent } = setUp({ answer: { competitors: [competitor("Alpha")] }, deps: { totalBudgetMs: 10_000 } as Partial<ServeDeps> });
      const { answer } = await ask(handlePropose, post(proposeBody()), deps);
      expect(sent(GROQ_URL)).toHaveLength(1);
      expect(answer.notes).toContain(NOT_ASKED_AGAIN_NOTE);
    });

    it("keeps the first names, and says so, when the second answer cannot be used", async () => {
      const { deps, sent } = setUp({ answers: [{ competitors: [competitor("Alpha")] }, { nothing: "useful" }] });
      const { status, answer } = await ask(handlePropose, post(proposeBody()), deps);
      expect(status).toBe(200);
      expect(sent(GROQ_URL).length).toBeGreaterThanOrEqual(2);
      expect(answer.proposals!.map((p) => p.product)).toEqual(["Alpha"]);
      expect(answer.notes).toContain("The second request for names gave an answer that could not be used.");
    });

    it("never goes past the report's token cap: a second request that would is not sent", async () => {
      const { deps, sent } = setUp({ answer: { competitors: [competitor("Alpha")] } });
      const { status, answer } = await ask(handlePropose, post(proposeBody({ usedTokens: TOKEN_CAP.full - 5_000 })), deps);
      // The first request is set aside at its largest size (about 3,000) and fits; after it, 700 + 300 used, the second would not.
      expect(sent(GROQ_URL).length).toBeLessThanOrEqual(2);
      expect([200, 429]).toContain(status);
      void answer;
    });
  });
});

describe("a product page that is not found (RR-02)", () => {
  const home = (links: string) => `<html><head><title>Alpha</title></head><body><h1>Alpha</h1><p>Plans and prices.</p>${links}</body></html>`;
  const gone = { "https://alpha.example.com/product": () => htmlResponse("gone", 404) };
  async function checkedWith(routes: Routes, over: Partial<Record<"product" | "company", string>> = {}) {
    const { deps, calls } = setUp({ answer: { competitors: [competitor("Alpha", over)] }, routes: { ...gone, ...routes } });
    const { answer } = await ask(handlePropose, post(proposeBody()), deps);
    return { proposal: answer.proposals![0], calls };
  }

  it("is replaced by a link of the home page whose text or address holds the product's name", async () => {
    const { proposal, calls } = await checkedWith({
      "https://alpha.example.com/": () => htmlResponse(home('<a href="/about">About</a><a href="/products/alpha-crm">Meet Alpha</a>')),
      "https://alpha.example.com/products/alpha-crm": () => htmlResponse(page("Alpha CRM")),
    });
    expect(proposal.productPage).toBe("https://alpha.example.com/products/alpha-crm");
    expect(proposal.check).toMatchObject({ ok: true, fallback: "link", note: FOUND_BY_LINK_NOTE });
    expect(proposal.check.sources).toContainEqual({ url: "https://alpha.example.com/products/alpha-crm", what: "product page" });
    expect(calls.some((c) => c.url === "https://alpha.example.com/products/alpha-crm")).toBe(true);
  });

  it("is replaced by the home page, with a note, when no link holds the name", async () => {
    const { proposal } = await checkedWith({ "https://alpha.example.com/": () => htmlResponse(home('<a href="/about">About us</a><a href="/pricing">Pricing</a>')) });
    expect(proposal.productPage).toBe("https://alpha.example.com/");
    expect(proposal.check).toMatchObject({ ok: true, fallback: "home", note: "Product page not found; the home page is used." });
    expect(HOME_USED_NOTE).toBe("Product page not found; the home page is used.");
    expect(proposal.ticked).toBe(true);
  });

  it("tries the best 2 links only, and takes the first that answers with a page of its own", async () => {
    const links = '<a href="/a-1">Alpha one</a><a href="/alpha-two">Alpha two</a><a href="/alpha-three">Alpha three</a><a href="/alpha">Alpha</a>';
    const { proposal, calls } = await checkedWith({
      "https://alpha.example.com/": () => htmlResponse(home(links)),
      // The best link (its text and address both hold the name) is gone; the next one answers.
      "https://alpha.example.com/alpha": () => htmlResponse("gone", 404),
      "https://alpha.example.com/alpha-two": () => htmlResponse(page("Alpha two")),
      "https://alpha.example.com/alpha-three": () => htmlResponse(page("Alpha three")),
    });
    expect(proposal.productPage).toBe("https://alpha.example.com/alpha-two");
    expect(proposal.check).toMatchObject({ fallback: "link" });
    expect(calls.some((c) => c.url === "https://alpha.example.com/alpha-three")).toBe(false);
  });

  it("falls back to the home page when the links it tries are gone, or are the home page again, or say 'not found'", async () => {
    const links = '<a href="/alpha">Alpha</a><a href="/alpha-help-me">Alpha again</a>';
    const { proposal } = await checkedWith({
      "https://alpha.example.com/": () => htmlResponse(home(links)),
      "https://alpha.example.com/alpha": () => htmlResponse("<html><title>404 Not found</title><body>Nothing here</body></html>"),
      "https://alpha.example.com/alpha-help-me": () => htmlResponse("gone", 404),
    });
    expect(proposal.check).toMatchObject({ ok: true, fallback: "home" });
    expect(proposal.productPage).toBe("https://alpha.example.com/");
  });

  it("does not take a link that leads to a page in another language than the home page (PROPOSE-2 first run: Zoho Books in German)", async () => {
    const english = '<html lang="en"><head><title>Alpha</title></head><body><h1>Alpha</h1><a href="/alpha-deutsch">Alpha</a><a href="/en/products/alpha">Alpha</a></body></html>';
    const { proposal, calls } = await checkedWith({
      "https://alpha.example.com/": () => htmlResponse(english),
      "https://alpha.example.com/alpha-deutsch": () => htmlResponse('<html lang="de-DE"><head><title>Alpha Bücher</title></head><body><h1>Alpha Bücher</h1></body></html>'),
      "https://alpha.example.com/en/products/alpha": () => htmlResponse('<html lang="en-GB"><head><title>Alpha Books</title></head><body><h1>Alpha Books</h1></body></html>'),
    });
    // The German page is the better match and is read first, then set aside.
    expect(calls.some((c) => c.url === "https://alpha.example.com/alpha-deutsch")).toBe(true);
    expect(proposal.productPage).toBe("https://alpha.example.com/en/products/alpha");
    expect(proposal.check).toMatchObject({ ok: true, fallback: "link" });
  });

  it("leaves out a link whose address names another language, even when the page does not say its language (PROPOSE-2 second run: Zoho Books)", () => {
    const home = readHtml('<html lang="en"><body><a href="/de-de/books/?ireft=nhome">Zoho Books</a><a href="/books/">Zoho Books</a><a href="/pt-br/books/">Zoho Books</a></body></html>', "https://zoho.example.com/");
    const page = { ...home, url: "https://zoho.example.com/", finalUrl: "https://zoho.example.com/", status: 200, fetchedAt: "2026-12-06T00:00:00.000Z", truncated: false };
    expect(linksForProduct(page, "Zoho Books", "Zoho")).toEqual(["https://zoho.example.com/books/"]);
    // A home page that is itself in that language keeps its own.
    const german = { ...page, finalUrl: "https://zoho.example.com/de-de/", url: "https://zoho.example.com/de-de/" };
    expect(linksForProduct(german, "Zoho Books", "Zoho")).toEqual(["https://zoho.example.com/books/", "https://zoho.example.com/de-de/books/?ireft=nhome"]);
  });

  it("reads the language out of an address only where it is plain", () => {
    expect(otherLanguageSegment("/de-de/books/")).toBe("de-de");
    expect(otherLanguageSegment("/fr/")).toBe("fr");
    expect(otherLanguageSegment("/pt_BR/x")).toBe("pt_br");
    expect(otherLanguageSegment("/es-mx")).toBe("es-mx");
    expect(otherLanguageSegment("/en/products/alpha")).toBeNull();
    expect(otherLanguageSegment("/en-gb/")).toBeNull();
    expect(otherLanguageSegment("/uk/books/")).toBeNull();
    expect(otherLanguageSegment("/in/pricing")).toBeNull();
    expect(otherLanguageSegment("/ai/tools")).toBeNull();
    expect(otherLanguageSegment("/")).toBeNull();
    expect(otherLanguageSegment("/pricing")).toBeNull();
  });

  it("knows when two language codes are the same language", () => {
    expect(sameLanguage("en", "en-GB")).toBe(true);
    expect(sameLanguage("de-DE", "de")).toBe(true);
    expect(sameLanguage("en", "de")).toBe(false);
    expect(sameLanguage("", "de")).toBe(true);
    expect(sameLanguage("en", "")).toBe(true);
  });

  it("is not looked for in links to other sites, a blog, a sign-in page or the home page itself", async () => {
    const links = '<a href="https://other.example.org/alpha">Alpha</a><a href="/blog/alpha-launch">Alpha launch</a><a href="/login/alpha">Sign in to Alpha</a><a href="/">Alpha</a>';
    const { proposal, calls } = await checkedWith({ "https://alpha.example.com/": () => htmlResponse(home(links)) });
    expect(proposal.check).toMatchObject({ ok: true, fallback: "home" });
    expect(calls.filter((c) => /alpha-launch|login|other\.example\.org/.test(c.url))).toEqual([]);
  });

  it("is not tried again for an error, a refusal, a page that is not a web page, or a time-out: those still fail", async () => {
    const { proposal } = await checkedWith({ "https://alpha.example.com/product": () => htmlResponse("oops", 500) });
    expect(proposal.check).toEqual({ ok: false, reason: "the site answered with an error", where: "product page" });
  });

  it("does not make up a product page for a home page that cannot be read: that fails as before", async () => {
    const { proposal } = await checkedWith({ "https://alpha.example.com/": () => htmlResponse("down", 503), "https://www.alpha.example.com/": () => htmlResponse("down", 503) });
    expect(proposal.check).toEqual({ ok: false, reason: "the site answered with an error", where: "home page" });
  });

  describe("the links of a home page that hold a product's name", () => {
    const pageWith = (links: string) => ({ ...readHtml(`<html><body>${links}</body></html>`, "https://zoho.example.com/"), url: "https://zoho.example.com/", finalUrl: "https://zoho.example.com/", status: 200, fetchedAt: "", truncated: false });

    it("looks for the whole name, and for the name without the company's name in front of it", () => {
      const links = '<a href="/books/">Books</a><a href="/mail">Mail</a><a href="/zoho-books-uk">UK</a>';
      expect(linksForProduct(pageWith(links), "Zoho Books", "Zoho")).toEqual(["https://zoho.example.com/books/", "https://zoho.example.com/zoho-books-uk"]);
    });

    it("ranks a link that holds the name in its text and its address above one that holds it in one of them, and a shallow one above a deep one", () => {
      const links = '<a href="/x/y/z/alpha">Alpha</a><a href="/alpha">Alpha</a><a href="/q">Alpha tour</a><a href="/products/alpha">Tour</a>';
      expect(linksForProduct(pageWith(links), "Alpha", "Alpha Inc")).toEqual([
        "https://zoho.example.com/alpha",
        "https://zoho.example.com/x/y/z/alpha",
        "https://zoho.example.com/q",
        "https://zoho.example.com/products/alpha",
      ]);
    });

    it("finds nothing with a name shorter than 4 letters, which is too common to mean anything", () => {
      expect(linksForProduct(pageWith('<a href="/ai">AI</a><a href="/ai-tools">Ai tools</a>'), "AI", "Acme")).toEqual([]);
    });

    it("reads a name written in another way: case, accents, spaces and dashes do not matter", () => {
      expect(linksForProduct(pageWith('<a href="/my-bill-book">Go</a>'), "myBillBook", "Mybillbook")).toEqual(["https://zoho.example.com/my-bill-book"]);
    });
  });
});

describe("a competitor added by domain", () => {
  it("goes through the same checks, and is ticked when it passes", async () => {
    const { deps, calls } = setUp({ routes: site("acme.example.com", "Acme – lead finder"), names: { "acme.example.com": ["93.184.216.34"] } });
    const { status, answer } = await ask(handleCheck, post({ domain: " https://www.ACME.example.com/pricing " }), deps);
    expect(status).toBe(200);
    expect(answer.proposal).toMatchObject({
      company: "Acme",
      product: "Acme",
      domain: "acme.example.com",
      productPage: "https://acme.example.com/",
      origin: "added",
      ticked: true,
      check: { ok: true },
    });
    expect(calls.filter((c) => c.url === "https://acme.example.com/")).toHaveLength(1);
  });

  it("takes the product name the user gives", async () => {
    const { deps } = setUp({ routes: site("acme.example.com", "Acme"), names: { "acme.example.com": ["93.184.216.34"] } });
    const { answer } = await ask(handleCheck, post({ domain: "acme.example.com", product: " Acme Leads " }), deps);
    expect(answer.proposal).toMatchObject({ company: "Acme", product: "Acme Leads" });
  });

  it("shows the reason when a domain fails, and never reads one that points inside", async () => {
    const routes = { ...site("inside.example.com"), ...site("blocked.example.com") };
    const names = { "inside.example.com": ["10.0.0.5"], "blocked.example.com": ["93.184.216.34"] };
    const { deps, calls } = setUp({ routes: { ...routes, "https://blocked.example.com/robots.txt": () => textResponse("User-agent: *\nDisallow: /\n") }, names });
    const cases: [string, string, string][] = [
      ["localhost", "not a usable domain", "domain"],
      ["192.168.1.1", "not a usable domain", "domain"],
      ["inside.example.com", "not an ordinary public web address", "home page"],
      ["blocked.example.com", "its robots.txt asks us not to read it", "home page"],
    ];
    for (const [domain, reason, where] of cases) {
      const { answer } = await ask(handleCheck, post({ domain }), deps);
      expect(answer.proposal, domain).toMatchObject({ ticked: false, check: { ok: false, reason, where } });
    }
    expect(calls.some((c) => c.url.includes("inside.example.com") || c.url.includes("192.168"))).toBe(false);
  });

  it("refuses a wrong code and an unreadable request", async () => {
    const { deps } = setUp();
    expect((await ask(handleCheck, post({ domain: "alpha.example.com" }, "a-wrong-code-that-is-long-enough-00"), deps)).status).toBe(401);
    expect((await ask(handleCheck, post({ nothing: true }), deps)).status).toBe(400);
  });
});

describe("the limit on the open check route (RR-02)", () => {
  const from = (ip: string | null) =>
    new Request("http://localhost/api/run/check", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(ip ? { "x-forwarded-for": ip } : {}) },
      body: JSON.stringify({ domain: "alpha.example.com" }),
    });

  it("is 30 checks for each visitor in 10 minutes", () => {
    expect(CHECK_LIMIT).toEqual({ limit: 30, windowMs: 600_000 });
  });

  it("answers the 31st check of a visitor with 429 and the plain sentence, and reads nothing for it", async () => {
    let t = 0;
    const { deps, calls } = setUp({ deps: { accessCode: undefined } });
    const limited = { ...deps, checkLimiter: createRateLimiter({ ...CHECK_LIMIT, now: () => t }) };
    for (let i = 0; i < 30; i++) {
      t += 1_000;
      expect((await handleCheck(from("203.0.113.9"), limited)).status).toBe(200);
    }
    const reads = calls.length;
    t += 1_000;
    const refused = await handleCheck(from("203.0.113.9"), limited);
    expect(refused.status).toBe(429);
    expect(refused.headers.get("cache-control")).toBe("no-store");
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(500); // about 10 minutes from the first check
    expect(await refused.json()).toEqual({ ok: false, kind: "too_many", message: TOO_MANY_CHECKS, tokens: 0 });
    expect(TOO_MANY_CHECKS).toBe("Too many checks in a short time. Wait a few minutes and try again.");
    expect(calls).toHaveLength(reads);
  });

  it("counts each visitor on their own, and lets a visitor in again when 10 minutes have passed", async () => {
    let t = 0;
    const { deps } = setUp({ deps: { accessCode: undefined } });
    const limited = { ...deps, checkLimiter: createRateLimiter({ ...CHECK_LIMIT, now: () => t }) };
    for (let i = 0; i < 30; i++) await handleCheck(from("203.0.113.9"), limited);
    expect((await handleCheck(from("203.0.113.9"), limited)).status).toBe(429);
    expect((await handleCheck(from("198.51.100.4"), limited)).status).toBe(200);
    t += 600_001;
    expect((await handleCheck(from("203.0.113.9"), limited)).status).toBe(200);
  });

  it("turns away a visitor who asks too often even with a wrong code, before the code is looked at", async () => {
    const { deps } = setUp();
    const limited = { ...deps, checkLimiter: createRateLimiter({ limit: 1, windowMs: 60_000 }) };
    await handleCheck(from("203.0.113.9"), limited);
    expect((await handleCheck(from("203.0.113.9"), limited)).status).toBe(429);
  });

  it("takes the visitor from the host's headers, and puts the rest together", () => {
    expect(visitorOf(from("203.0.113.9, 10.0.0.1"))).toBe("203.0.113.9");
    expect(visitorOf(new Request("http://localhost/", { headers: { "x-real-ip": "198.51.100.4" } }))).toBe("198.51.100.4");
    expect(visitorOf(from(null))).toBe("unknown");
  });

  it("forgets visitors whose requests are old, and never holds more than its maximum", () => {
    let t = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: 1_000, now: () => t, maxVisitors: 3 });
    for (const visitor of ["a", "b", "c", "d", "e"]) expect(limiter.take(visitor)).toEqual({ ok: true });
    // "a" was let go to make room, so it is counted afresh.
    expect(limiter.take("a")).toEqual({ ok: true });
    expect(limiter.take("e")).toEqual({ ok: false, retryAfterMs: 1_000 });
    t += 1_001;
    expect(limiter.take("e")).toEqual({ ok: true });
  });
});

describe("the confirm step", () => {
  const chosen = (count: number) =>
    NAMES.slice(0, count).map((n) => ({ company: `${n} Inc`, product: n, domain: `${n.toLowerCase()}.example.com`, productPage: `https://${n.toLowerCase()}.example.com/product`, reason: "Competes." }));

  it("goes on with 5 to 8 competitors for a full report, tidied", async () => {
    const { deps } = setUp();
    const messy = chosen(5).map((c, i) => (i === 0 ? { ...c, domain: " https://WWW.alpha.example.com/pricing ", productPage: "/product" } : c));
    const { status, answer } = await ask(handleConfirm, post({ confirmed: messy }), deps);
    expect(status).toBe(200);
    expect(answer.mode).toBe("full");
    expect(answer.confirmed).toHaveLength(5);
    expect(answer.confirmed![0]).toMatchObject({ domain: "alpha.example.com", productPage: "https://alpha.example.com/product" });
    expect((await ask(handleConfirm, post({ confirmed: chosen(8) }), deps)).status).toBe(200);
  });

  it("refuses fewer than 5 or more than 8 for a full report", async () => {
    const { deps } = setUp();
    for (const [count, message] of [[4, "Pick 5 to 8 competitors. You have picked 4."], [0, "Pick 5 to 8 competitors. You have picked 0."]] as const) {
      const { status, answer } = await ask(handleConfirm, post({ confirmed: chosen(count) }), deps);
      expect(status).toBe(400);
      expect(answer).toMatchObject({ kind: "invalid", message });
    }
    const nine = [...chosen(8), { company: "India", product: "India", domain: "india.example.com", productPage: "https://india.example.com/p", reason: "" }];
    expect((await ask(handleConfirm, post({ confirmed: nine }), deps)).answer.message).toBe("Pick 5 to 8 competitors. You have picked 9.");
  });

  it("wants exactly 3 for the free brief", async () => {
    const { deps } = setUp();
    expect((await ask(handleConfirm, post({ confirmed: chosen(3) }, null), deps)).status).toBe(200);
    for (const count of [2, 4, 5]) {
      const { answer } = await ask(handleConfirm, post({ confirmed: chosen(count) }, null), deps);
      expect(answer.message).toBe(`Pick exactly 3 competitors. You have picked ${count}.`);
    }
  });

  it("refuses a competitor listed twice, an unusable domain and a product page of another site", async () => {
    const { deps } = setUp();
    const five = chosen(5);
    const twice = [...five.slice(0, 4), { ...five[0], product: "Alpha again" }];
    expect((await ask(handleConfirm, post({ confirmed: twice }), deps)).answer.message).toBe("Alpha Inc is listed twice.");
    const inside = [...five.slice(0, 4), { ...five[4], domain: "10.0.0.1" }];
    expect((await ask(handleConfirm, post({ confirmed: inside }), deps)).answer.message).toBe("Echo Inc is not a usable competitor.");
    const elsewhere = [...five.slice(0, 4), { ...five[4], productPage: "https://evil.example.org/echo" }];
    expect((await ask(handleConfirm, post({ confirmed: elsewhere }), deps)).answer.kind).toBe("invalid");
  });

  it("refuses a wrong code", async () => {
    const { status } = await ask(handleConfirm, post({ confirmed: chosen(5) }, "a-wrong-code-that-is-long-enough-00"), setUp().deps);
    expect(status).toBe(401);
  });

  it("refuses a request that is far too large", async () => {
    const big = new Request("http://localhost/x", { method: "POST", headers: { "content-length": "5000000", [ACCESS_HEADER]: CODE }, body: "{}" });
    expect((await ask(handleConfirm, big, setUp().deps)).status).toBe(400);
  });
});

// RR-11, part C4: the day's number of full reports. Counted in the server's memory; a report counts once its first step has worked.
describe("the day's number of full reports", () => {
  const capped = (limit: number, over: Partial<ServeDeps> = {}) => ({ dailyCap: createDailyCap(), reportsDailyCap: limit, ...over });

  it("stops starting full reports once the day's number is reached, with the words of the page, before any call to the AI", async () => {
    const { deps, sent } = setUp({ deps: capped(2) });
    for (const n of [1, 2]) {
      const started = await ask(handlePropose, post(proposeBody()), deps);
      expect(started.status, `report ${n}`).toBe(200);
    }
    expect(deps.dailyCap!.started()).toBe(2);
    const asked = sent(GROQ_URL).length;
    const third = await ask(handlePropose, post(proposeBody()), deps);
    expect(third.status).toBe(429);
    expect(third.answer).toMatchObject({ ok: false, kind: "daily_cap", message: REPORTS_USED_UP });
    expect(REPORTS_USED_UP).toBe("Today's free reports are used up. Try again tomorrow, or open a sample report.");
    expect(sent(GROQ_URL).length).toBe(asked);
  });

  it("does not cut off a report that is going on, and does not count or refuse the free brief", async () => {
    const { deps } = setUp({ deps: capped(0) });
    // The number is 0: no full report may start, but one that has used tokens is going on and a brief is another thing.
    expect((await ask(handlePropose, post(proposeBody()), deps)).status).toBe(429);
    expect((await ask(handlePropose, post(proposeBody({ usedTokens: 1_200 })), deps)).status).toBe(200);
    expect((await ask(handlePropose, post(proposeBody(), null), deps)).status).toBe(200);
    expect(deps.dailyCap!.started()).toBe(0);
  });

  it("counts a report only when its first step worked", async () => {
    const used = () => jsonResponse({ error: { message: "rate limit" } }, 429, { "retry-after": "7200" });
    const { deps } = setUp({ groq: used, deps: capped(4) });
    expect((await ask(handlePropose, post(proposeBody()), deps)).answer.kind).toBe("capacity");
    // A refused idea and a site that is not set up use none of the day's number either.
    expect((await ask(handlePropose, post(proposeBody({ idea: "short" })), deps)).status).toBe(400);
    expect((await ask(handlePropose, post(proposeBody()), { ...deps, groqKey: undefined })).answer.kind).toBe("not_set_up");
    expect(deps.dailyCap!.started()).toBe(0);
  });

  it("starts again on the next UTC day", () => {
    let now = Date.parse("2026-12-07T23:59:00Z");
    const cap = createDailyCap(() => now);
    cap.count();
    cap.count();
    expect(cap.isFull(2)).toBe(true);
    expect(cap.started()).toBe(2);
    now = Date.parse("2026-12-08T00:00:01Z");
    expect(cap.isFull(2)).toBe(false);
    expect(cap.started()).toBe(0);
  });

  it("reads REPORTS_DAILY_CAP as a whole number, and any other value is the default of 4", () => {
    expect(DEFAULT_REPORTS_DAILY_CAP).toBe(4);
    expect(reportsDailyCap({})).toBe(4);
    expect(reportsDailyCap({ REPORTS_DAILY_CAP: "10" })).toBe(10);
    expect(reportsDailyCap({ REPORTS_DAILY_CAP: " 2 " })).toBe(2);
    expect(reportsDailyCap({ REPORTS_DAILY_CAP: "0" })).toBe(0);
    for (const bad of ["", "abc", "-1", "2.5", "1e3", "99999999"]) expect(reportsDailyCap({ REPORTS_DAILY_CAP: bad }), bad).toBe(4);
  });
});

// RR-12, part B: the day's number of free briefs, counted apart from the full reports, so that free briefs cannot use up the allowance that full reports need.
describe("the day's number of free briefs", () => {
  const briefsCapped = (limit: number, over: Partial<ServeDeps> = {}) => ({ briefsCap: createDailyCap(), briefsDailyCap: limit, ...over });

  it("stops starting free briefs once the day's number is reached, with the words of the page, before any call to the AI", async () => {
    const { deps, sent } = setUp({ deps: briefsCapped(2) });
    for (const n of [1, 2]) {
      const started = await ask(handlePropose, post(proposeBody(), null), deps);
      expect(started.status, `brief ${n}`).toBe(200);
      expect(started.answer.mode).toBe("brief");
    }
    expect(deps.briefsCap!.started()).toBe(2);
    const asked = sent(GROQ_URL).length;
    const third = await ask(handlePropose, post(proposeBody(), null), deps);
    expect(third.status).toBe(429);
    expect(third.answer).toMatchObject({ ok: false, kind: "daily_cap", message: BRIEFS_USED_UP });
    expect(BRIEFS_USED_UP).toBe("Today's free briefs are used up. Try again tomorrow, or open a sample report.");
    expect(sent(GROQ_URL).length).toBe(asked);
  });

  it("asks the number of every free brief, even one that says it has used tokens, because the browser sends that number", async () => {
    const { deps } = setUp({ deps: briefsCapped(0) });
    expect((await ask(handlePropose, post(proposeBody({ usedTokens: 1 }), null), deps)).answer).toMatchObject({ kind: "daily_cap", message: BRIEFS_USED_UP });
    expect(deps.briefsCap!.started()).toBe(0);
  });

  it("does not touch the owner's full reports, and full reports do not use the day's number of briefs", async () => {
    // The day's number of briefs is 0: no free brief may start, but a full report with the right code still does, and it is counted by the other number only.
    const { deps } = setUp({ deps: { ...briefsCapped(0), ...{ dailyCap: createDailyCap(), reportsDailyCap: 4 } } });
    expect((await ask(handlePropose, post(proposeBody()), deps)).status).toBe(200);
    expect(deps.dailyCap!.started()).toBe(1);
    expect(deps.briefsCap!.started()).toBe(0);
    // And a full cap of full reports leaves the free brief alone.
    const full = setUp({ deps: { ...briefsCapped(5), ...{ dailyCap: createDailyCap(), reportsDailyCap: 0 } } });
    expect((await ask(handlePropose, post(proposeBody()), full.deps)).answer.kind).toBe("daily_cap");
    expect((await ask(handlePropose, post(proposeBody(), null), full.deps)).status).toBe(200);
    expect(full.deps.briefsCap!.started()).toBe(1);
    expect(full.deps.dailyCap!.started()).toBe(0);
  });

  it("counts a brief only when its first step worked", async () => {
    const used = () => jsonResponse({ error: { message: "rate limit" } }, 429, { "retry-after": "7200" });
    const { deps } = setUp({ groq: used, deps: briefsCapped(4) });
    expect((await ask(handlePropose, post(proposeBody(), null), deps)).answer.kind).toBe("capacity");
    expect((await ask(handlePropose, post(proposeBody({ idea: "short" }), null), deps)).status).toBe(400);
    expect((await ask(handlePropose, post(proposeBody(), null), { ...deps, groqKey: undefined })).answer.kind).toBe("not_set_up");
    expect(deps.briefsCap!.started()).toBe(0);
  });

  it("is a number apart from the full reports' in the setting and in the server's parts", () => {
    expect(DEFAULT_BRIEFS_DAILY_CAP).toBe(10);
    expect(briefsDailyCap({})).toBe(10);
    expect(briefsDailyCap({ BRIEFS_DAILY_CAP: "25" })).toBe(25);
    expect(briefsDailyCap({ BRIEFS_DAILY_CAP: " 3 " })).toBe(3);
    expect(briefsDailyCap({ BRIEFS_DAILY_CAP: "0" })).toBe(0);
    for (const bad of ["", "abc", "-1", "2.5", "1e3", "99999999"]) expect(briefsDailyCap({ BRIEFS_DAILY_CAP: bad }), bad).toBe(10);
    // Each setting is read from its own name.
    expect(briefsDailyCap({ REPORTS_DAILY_CAP: "7" })).toBe(10);
    expect(reportsDailyCap({ BRIEFS_DAILY_CAP: "7" })).toBe(4);
  });

  it("is in the server's real parts: its own counter, the default of 10 and the setting", async () => {
    const { realServeDeps } = await import("@/lib/intake/deps");
    const a = realServeDeps({});
    const b = realServeDeps({ BRIEFS_DAILY_CAP: "3", REPORTS_DAILY_CAP: "6" });
    expect(a.briefsDailyCap).toBe(10);
    expect(b.briefsDailyCap).toBe(3);
    expect(b.reportsDailyCap).toBe(6);
    // The counter lives as long as the process, and is not the full reports' counter.
    expect(a.briefsCap).toBe(b.briefsCap);
    expect(a.briefsCap).not.toBe(a.dailyCap);
  });
});
