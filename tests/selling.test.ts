import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCESS_HEADER } from "@/lib/access/header";
import { GROQ_URL } from "@/lib/ai/groq";
import { createRateLimiter } from "@/lib/intake/rateLimit";
import type { ServeDeps } from "@/lib/intake/serve";
import { TOKEN_CAP } from "@/lib/intake/types";
import { countByTeam, rolesCountText } from "@/lib/selling/count";
import { CAREERS_CUT_NOTE, emptySelling, findRoles, MORE_ROLES_NOTE, NO_CAREERS_NOTE, NO_HOME_NOTE, NO_ROLES_NOTE, readCareers, showCareers } from "@/lib/selling/find";
import { CAREERS_LINE_CHARS, CAREERS_SHOWN_CHARS, MAX_ROLES, ROLES, rolesJob } from "@/lib/selling/prompts";
import { handleSelling, SELLING_AI_LIMITS, SELLING_DEADLINE_MS, SELLING_NOT_IN_BRIEF, SELLING_READ_BUDGET_MS, SELLING_ROUTE_SECONDS, SELLING_TOO_SLOW_NOTE } from "@/lib/selling/serve";
import { createWebsiteReader } from "@/lib/sources/website";
import { fakeGroq } from "./helpers/fakeGroq";
import { fakeClock, fakeFetch, htmlResponse, jsonResponse, textResponse } from "./helpers/fakeNet";

// RR-06, part C2: how they sell. A careers page is read on an invented network, the roles come from an invented AI, and the route is asked as the browser asks it. No real site, no AI.

const HOST = "acme.example.com";
const BASE = `https://${HOST}`;
const CODE = "invented-access-code-for-tests-0000";
const GROQ_KEY = "invented-groq-key";
const AT = "2026-12-06T12:00:00.000Z";

const home = `<html><head><title>Acme</title></head><body><nav><a href="/pricing">Pricing</a> <a href="/careers">Careers</a></nav><h1>Acme records every call</h1><p>Know what your customers say, and act on it before they leave.</p></body></html>`;
const careers = `<html><head><title>Careers at Acme</title></head><body><h1>Careers at Acme</h1><p>Join us and help sales teams listen to their customers.</p><h2>Engineering</h2><ul><li>Senior Backend Engineer</li><li>Frontend Engineer</li></ul><h2>Sales</h2><ul><li>Account Executive</li><li>Sales Development Representative</li></ul><h2>Customer success</h2><ul><li>Customer Success Manager</li></ul></body></html>`;
// What the reader makes of that page: 11 lines. 5 and 6 are engineering, 8 and 9 sales, 11 customer success.
const TEXT = ["Careers at Acme", "Careers at Acme", "Join us and help sales teams listen to their customers.", "Engineering", "Senior Backend Engineer", "Frontend Engineer", "Sales", "Account Executive", "Sales Development Representative", "Customer success", "Customer Success Manager"].join("\n");
const page = { url: `${BASE}/careers`, capturedAt: AT, text: TEXT };

type Routes = Record<string, () => Response | Promise<Response>>;
const usual = (): Routes => ({ [`${BASE}/robots.txt`]: () => textResponse("User-agent: *\nAllow: /"), [`${BASE}/`]: () => htmlResponse(home), [`${BASE}/careers`]: () => htmlResponse(careers) });

function web(routes: Routes) {
  const time = fakeClock();
  const net = fakeFetch((url) => routes[url]?.(), time.clock.now);
  return { reader: createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: null, minIntervalMs: 0 }), calls: net.calls };
}

const roles = (list: [string, string, number][]) => ({ roles: list.map(([title, team, line]) => ({ title, team, line })) });
const all: [string, string, number][] = [["Senior Backend Engineer", "Engineering", 5], ["Frontend Engineer", "engineering", 6], ["Account Executive", "Sales", 8], ["Sales Development Representative", "Sales", 9], ["Customer Success Manager", "Customer success", 11]];

describe("reading the careers page", () => {
  it("finds it from the links of the home page, and keeps its address, its date and its text", async () => {
    const w = web(usual());
    const read = await readCareers({ domain: HOST }, { web: w.reader });
    expect(read.page).toMatchObject({ url: `${BASE}/careers`, text: TEXT });
    expect(read.notes).toEqual([]);
    expect(read.sources).toEqual([{ url: `${BASE}/careers`, what: "careers page" }]);
  });

  it("says so when there is no careers page, and when robots.txt asks us not to read it", async () => {
    const none = await readCareers({ domain: HOST }, { web: web({ ...usual(), [`${BASE}/careers`]: () => htmlResponse("<html><body>Page not found</body></html>", 404) }).reader });
    expect(none.page).toBeNull();
    expect(none.notes).toEqual([NO_CAREERS_NOTE]);
    const forbidden = await readCareers({ domain: HOST }, { web: web({ ...usual(), [`${BASE}/robots.txt`]: () => textResponse("User-agent: *\nDisallow: /careers\nDisallow: /jobs\nDisallow: /about") }).reader });
    expect(forbidden.page).toBeNull();
    expect(forbidden.notes[0]).toMatch(/^The careers page was not read: .*robots\.txt/);
  });

  it("says when the home page could not be read, and when the domain is not usable", async () => {
    const none = await readCareers({ domain: HOST }, { web: web({}).reader });
    expect(none.page).toBeNull();
    expect(none.notes[0]).toMatch(/^The careers page was not looked for, because the home page could not be read \(/);
    expect(NO_HOME_NOTE("it timed out")).toBe("The careers page was not looked for, because the home page could not be read (it timed out).");
    expect((await readCareers({ domain: "127.0.0.1" }, { web: web({}).reader })).notes).toEqual(["The careers page was not looked for: that is not a usable domain."]);
  });

  it("keeps only the first part of a very long page, and says so", async () => {
    const long = `<html><body><h1>Careers</h1>${Array.from({ length: 3000 }, (_, i) => `<p>Open role number ${i} on the Sales team</p>`).join("")}</body></html>`;
    const read = await readCareers({ domain: HOST }, { web: web({ ...usual(), [`${BASE}/careers`]: () => htmlResponse(long) }).reader });
    expect(read.page).not.toBeNull();
    expect(read.notes).toEqual([CAREERS_CUT_NOTE]);
  });
});

describe("what the AI is shown", () => {
  it("is each line with its number in the saved text, cut at 160 characters, up to 7,000 characters, whole lines only", () => {
    expect(showCareers(TEXT).split("\n")).toEqual(TEXT.split("\n").map((line, i) => `[${i + 1}] ${line}`));
    const longLine = `${"word ".repeat(100)}end`;
    const shown = showCareers(`first\n\n${longLine}\nlast`);
    expect(shown.split("\n")[0]).toBe("[1] first");
    expect(shown.split("\n")[1].length).toBeLessThanOrEqual(CAREERS_LINE_CHARS + 5);
    expect(shown).toContain("[4] last");
    expect(showCareers(Array.from({ length: 2000 }, (_, i) => `Role number ${i} in the team`).join("\n")).length).toBeLessThanOrEqual(CAREERS_SHOWN_CHARS);
  });
});

describe("finding the roles", () => {
  it("asks gpt-oss-120b for each role with its team and line, and code keeps the ones whose title stands in the line it names", async () => {
    const { ai, sent } = fakeGroq([roles(all)]);
    const outcome = await findRoles({ competitor: "Acme", domain: HOST, page }, { ai });
    expect(sent.map((s) => s.model)).toEqual(["openai/gpt-oss-120b"]);
    expect(sent[0].user).toContain("[5] Senior Backend Engineer");
    expect(sent[0].system).toContain("Do not guess");
    expect(rolesJob()).toBe("open_roles");
    expect(outcome.roles.map((r) => [r.title, r.team, r.quote])).toEqual([
      ["Senior Backend Engineer", "Engineering", "Senior Backend Engineer"],
      ["Frontend Engineer", "Engineering", "Frontend Engineer"],
      ["Account Executive", "Sales", "Account Executive"],
      ["Sales Development Representative", "Sales", "Sales Development Representative"],
      ["Customer Success Manager", "Customer success", "Customer Success Manager"],
    ]);
    expect(outcome.counts).toEqual({ aiRoles: 5, refusedByCode: 0, kept: 5 });
    expect(outcome.page).toBe(page);
  });

  it("refuses a role whose line is not on the page, whose title is not in its line, that shares a line, or that names no team", async () => {
    const bad: [string, string, number][] = [["Site Reliability Engineer", "Engineering", 50], ["Chief Executive", "Management", 5], ["Frontend Engineer", "Engineering", 6], ["Frontend Engineer (copy)", "Engineering", 6], ["Account Executive", " ", 8]];
    const outcome = await findRoles({ competitor: "Acme", domain: HOST, page }, { ai: fakeGroq([roles(bad)]).ai });
    expect(outcome.roles.map((r) => r.title)).toEqual(["Frontend Engineer"]);
    expect(outcome.dropped.map((d) => [d.title, d.reason])).toEqual([
      ["Site Reliability Engineer", "the line it names is not on the page"],
      ["Chief Executive", "the title is not in the line it names"],
      ["Frontend Engineer (copy)", "another role already stands on that line"],
    ]);
    // A blank team never reaches the code's rules: the AI client leaves the badly shaped entry out.
    expect(outcome.counts.kept).toBe(1);
  });

  it("counts the roles by team, the biggest first, and writes the count as one sentence with the date", async () => {
    const outcome = await findRoles({ competitor: "Acme", domain: HOST, page }, { ai: fakeGroq([roles(all)]).ai });
    expect(countByTeam(outcome.roles)).toEqual([{ team: "Engineering", count: 2 }, { team: "Sales", count: 2 }, { team: "Customer success", count: 1 }]);
    expect(rolesCountText("Acme", outcome)).toBe("Acme lists 5 open roles on its careers page (read on 6 December 2026): Engineering 2, Sales 2, Customer success 1.");
    expect(rolesCountText("Acme", { roles: outcome.roles.slice(0, 1), page: null })).toBe("Acme lists 1 open role on its careers page: Engineering 1.");
    const many = Array.from({ length: MAX_ROLES }, (_, i) => ({ title: `Role ${i}`, team: "Sales", quote: `Role ${i}` }));
    expect(rolesCountText("Acme", { roles: many, page })).toContain(`at least ${MAX_ROLES} open roles on its careers page, of which the first ${MAX_ROLES} were counted`);
  });

  it("checks only the first 60 roles, and says how many the AI gave", async () => {
    const lines = Array.from({ length: 70 }, (_, i) => `Sales role number ${i + 1}`);
    const long = { ...page, text: lines.join("\n") };
    const answer = lines.map((title, i) => ({ title, team: "Sales", line: i + 1 }));
    const outcome = await findRoles({ competitor: "Acme", domain: HOST, page: long }, { ai: fakeGroq([{ roles: answer }]).ai });
    expect(outcome.counts.aiRoles).toBe(MAX_ROLES);
    expect(outcome.roles).toHaveLength(MAX_ROLES);
    expect(outcome.notes).toEqual([MORE_ROLES_NOTE(70)]);
  });

  it("says so when the page was read and the AI found no open role", async () => {
    const outcome = await findRoles({ competitor: "Acme", domain: HOST, page }, { ai: fakeGroq([{ roles: [] }]).ai });
    expect(outcome.roles).toEqual([]);
    expect(outcome.notes).toEqual([NO_ROLES_NOTE]);
  });

  it("has an empty outcome for a competitor with no careers page", () => {
    expect(emptySelling("Acme", HOST, [NO_CAREERS_NOTE])).toEqual({ competitor: "Acme", domain: HOST, page: null, roles: [], dropped: [], counts: { aiRoles: 0, refusedByCode: 0, kept: 0 }, notes: [NO_CAREERS_NOTE] });
    expect(ROLES.maxCompletionTokens).toBeGreaterThan(MAX_ROLES * 25);
  });
});

describe("the selling route", () => {
  const post = (body: object, code: string | null = CODE, headers: Record<string, string> = {}) =>
    new Request("http://localhost/api/run/selling", { method: "POST", headers: { "Content-Type": "application/json", ...(code ? { [ACCESS_HEADER]: code } : {}), ...headers }, body: JSON.stringify(body) });
  const ask = (over: object = {}) => ({ competitor: "Acme", domain: HOST, usedTokens: 0, ...over });

  function world(over: { routes?: Routes; answer?: unknown; groq?: () => Response } = {}) {
    const time = fakeClock();
    const net = fakeFetch((url) => {
      if (url === GROQ_URL) return over.groq?.() ?? jsonResponse({ choices: [{ message: { content: JSON.stringify(over.answer ?? roles(all)) }, finish_reason: "stop" }], usage: { prompt_tokens: 700, completion_tokens: 200 } });
      return (over.routes ?? usual())[url]?.();
    }, time.clock.now);
    const reader = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: null, minIntervalMs: 0 });
    const deps = { accessCode: CODE, groqKey: GROQ_KEY, tavilyKey: undefined, web: reader, clock: time.clock, fetcher: net.fetcher } satisfies ServeDeps;
    return { deps, calls: net.calls, aiCalls: () => net.calls.filter((c) => c.url === GROQ_URL).length };
  }

  it("reads the careers page, asks the AI once, and answers with the roles, the page, the sources and the tokens", async () => {
    const w = world();
    const response = await handleSelling(post(ask()), w.deps);
    expect(response.status).toBe(200);
    const answer = await response.json();
    expect(answer).toMatchObject({ ok: true, mode: "full", tokens: 900, sources: [{ url: `${BASE}/careers`, what: "careers page" }] });
    expect(answer.outcome.roles).toHaveLength(5);
    expect(answer.outcome.page.text).toBe(TEXT);
    expect(Object.keys(answer.usage)).toEqual(["openai/gpt-oss-120b"]);
    expect(w.aiCalls()).toBe(1);
  });

  it("makes no AI call, and uses no tokens, when there is no careers page; the note says why", async () => {
    const w = world({ routes: { ...usual(), [`${BASE}/careers`]: () => htmlResponse("<html><body>Not here</body></html>", 404) } });
    const answer = await (await handleSelling(post(ask()), w.deps)).json();
    expect(answer).toMatchObject({ ok: true, tokens: 0 });
    expect(answer.outcome).toMatchObject({ page: null, roles: [], notes: [NO_CAREERS_NOTE] });
    expect(w.aiCalls()).toBe(0);
  });

  it("is part of the full report only, and wants the right code", async () => {
    const w = world();
    const brief = await handleSelling(post(ask(), null), w.deps);
    expect(brief.status).toBe(400);
    expect(await brief.json()).toMatchObject({ ok: false, kind: "invalid", message: SELLING_NOT_IN_BRIEF });
    expect((await handleSelling(post(ask(), "wrong"), w.deps)).status).toBe(401);
    expect(w.calls).toHaveLength(0);
  });

  it("refuses a request it cannot read, a domain that is not a public address, and a server with no key", async () => {
    const w = world();
    expect((await handleSelling(post({ competitor: "Acme" }), w.deps)).status).toBe(400);
    expect((await handleSelling(post(ask({ domain: "192.168.0.1" })), w.deps)).status).toBe(400);
    expect((await handleSelling(post(ask()), { ...w.deps, groqKey: undefined })).status).toBe(503);
    expect(w.calls).toHaveLength(0);
  });

  it("is turned away when a visitor asks too often", async () => {
    const w = world();
    const deps = { ...w.deps, sellingLimiter: createRateLimiter({ limit: 1, windowMs: 60_000 }) };
    const same = { "x-forwarded-for": "203.0.113.9" };
    expect((await handleSelling(post(ask(), CODE, same), deps)).status).toBe(200);
    const second = await handleSelling(post(ask(), CODE, same), deps);
    expect(second.status).toBe(429);
    expect(second.headers.get("retry-after")).toBeTruthy();
  });

  it("sends nothing to the AI when the report's cap would be passed", async () => {
    const w = world();
    const response = await handleSelling(post(ask({ usedTokens: TOKEN_CAP.full - 100 })), w.deps);
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ ok: false, kind: "cap" });
    expect(w.aiCalls()).toBe(0);
  });

  it("tells the browser to wait when the free allowance is busy for longer than the route may wait", async () => {
    const w = world({ groq: () => jsonResponse({ error: { message: "Rate limit reached" } }, 429, { "retry-after": "45" }) });
    const response = await handleSelling(post(ask()), w.deps);
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ ok: false, kind: "capacity", retryAfterMs: 45_000 });
  });

  it("answers without a page, and says so, when reading the page takes longer than its allowance", async () => {
    const w = world({ routes: { ...usual(), [`${BASE}/careers`]: () => new Promise<Response>(() => undefined) } });
    const answer = await (await handleSelling(post(ask()), { ...w.deps, sellingReadBudgetMs: 30 })).json();
    expect(answer.outcome).toMatchObject({ page: null, roles: [] });
    expect(answer.outcome.notes).toContain(SELLING_TOO_SLOW_NOTE);
    expect(answer.tokens).toBe(0);
    expect(w.aiCalls()).toBe(0);
  });

  it("keeps its time limits inside the route's life, and the route file says the same number", () => {
    expect(SELLING_ROUTE_SECONDS).toBe(120);
    expect(new RegExp(`export const maxDuration = ${SELLING_ROUTE_SECONDS};`).test(readFileSync("src/app/api/run/selling/route.ts", "utf8"))).toBe(true);
    expect(SELLING_READ_BUDGET_MS + SELLING_AI_LIMITS.timeoutMs).toBeLessThanOrEqual(SELLING_ROUTE_SECONDS * 1000 + 5_000);
    expect(SELLING_ROUTE_SECONDS * 1000 - SELLING_DEADLINE_MS).toBeGreaterThanOrEqual(20_000);
    expect(SELLING_READ_BUDGET_MS).toBeLessThan(SELLING_DEADLINE_MS);
  });
});
