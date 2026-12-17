import { describe, expect, it, vi } from "vitest";
import type { ClaudeParams, ClaudeSender } from "@/lib/ai/anthropic";
import { MODELS } from "@/lib/ai/models";
import { isThin, RERUN61, rerunEstimate, runRerun, thinCompetitors } from "@/lib/eval/rerun61";
import { createGuard } from "@/lib/eval/smoke40";
import type { ServeDeps } from "@/lib/intake/serve";
import { createMemoryCache } from "@/lib/sources/cache";
import { createWaybackClient } from "@/lib/sources/wayback";
import { createWebsiteReader } from "@/lib/sources/website";
import type { RunRecord } from "@/lib/run/types";
import { fakeClock, fakeFetch, fakeResolver, htmlResponse, jsonResponse, textResponse } from "./helpers/fakeNet";
import { page, readRunWithOfferAndSelling } from "./helpers/reportRun";

// RR-61, part 5: the re-run of the US sample, on stand-ins. No network, no AI, no key: the guard, the plan and the steps it takes.

const THIN = "Acme - calls\nAcme records calls.";
const run0 = readRunWithOfferAndSelling();
const [acme, bolt] = run0.confirmed!;
const LONG = "Plans\nBolt $9 per month\n" + "A line of Bolt's page.\n".repeat(30);
/** The helper's invented Bolt has two short lines; here its pages are as long as a real page. */
const base = { ...run0, evidence: { ...run0.evidence!, pages: { ...run0.evidence!.pages, [bolt.domain]: { ...run0.evidence!.pages[bolt.domain], pages: run0.evidence!.pages[bolt.domain].pages.map((p) => ({ ...p, text: LONG })) } } } } as unknown as RunRecord;

/** A saved run in which Acme's three pages are a title and a description, and Bolt's pages are as they were. */
const saved = {
  ...base,
  evidence: {
    ...base.evidence!,
    pages: { ...base.evidence!.pages, [acme.domain]: { ...base.evidence!.pages[acme.domain], pages: (["home", "product", "pricing"] as const).map((kind) => page(acme.domain, { kind, url: `https://${acme.domain}/${kind}`, text: THIN })) } },
  },
} as unknown as RunRecord;

describe("which competitors are read again", () => {
  it("takes the page that is a title and a description, and no other", () => {
    expect(isThin(page(acme.domain, { text: THIN }))).toBe(true);
    expect(isThin(page(acme.domain, { text: "Plans\nPro $19 per user per month\nStart a free trial" }))).toBe(false);
    expect(isThin(page(acme.domain, { text: "Pricing\n" + "A line of a long page.\n".repeat(40) }))).toBe(false);
  });

  it("names Acme, whose saved pages are thin, and not Bolt", () => {
    expect(thinCompetitors(saved).map((c) => c.domain)).toEqual([acme.domain]);
    expect(thinCompetitors(base).map((c) => c.domain)).toEqual([]);
  });

  it("costs less than the cap, and a run with nothing thin still has its lessons to write", () => {
    const some = rerunEstimate({ us: saved });
    expect(some.per[0].competitors).toEqual([acme.product]);
    expect(some.dollars).toBeGreaterThan(0);
    expect(some.dollars).toBeLessThan(RERUN61.capDollars);
    const none = rerunEstimate({ us: base });
    expect(none.requests).toBe(2);
    expect(none.dollars).toBeLessThan(some.dollars);
  });
});

describe("the limits of the re-run", () => {
  const params = (): ClaudeParams => ({ model: MODELS.claudeSonnet as ClaudeParams["model"], max_tokens: 30_000, system: "s", messages: [{ role: "user", content: "u" }], thinking: { type: "disabled" } } as unknown as ClaudeParams);
  const answered: ClaudeSender = async () => ({ ok: true, text: "{}", stopReason: "end_turn", tokensIn: 100, tokensOut: 10 });

  it("is $0.60 and 30 requests", () => {
    expect(RERUN61.capDollars).toBe(0.6);
    expect(RERUN61.maxCalls).toBe(30);
  });

  it("sends no request that could pass its own cap, and not the cap of SMOKE-40", async () => {
    const guard = createGuard(answered, async () => jsonResponse({}), { maxCalls: 30, capDollars: 0.05 });
    let sent = 0;
    for (let i = 0; i < 20; i++) if ((await guard.claude(params(), 1)).ok) sent++;
    expect(sent).toBeLessThan(20);
    expect(guard.spent()).toBeLessThanOrEqual(0.05);
    expect(guard.stopped()).toMatch(/could pass \$0\.05/);
  });
});

describe("the re-run, on stand-ins", () => {
  const good = `<html lang="en"><head><title>Acme pricing</title></head><body><h1>Pricing</h1><h2>Pro</h2><p>Pro $19 per user per month</p><p>${"A line of the page. ".repeat(30)}</p></body></html>`;
  const homePage = `<html lang="en"><head><title>Acme</title></head><body><h1>Acme records calls</h1><p>Built for teams.</p><a href="/pricing">Pricing</a></body></html>`;
  const ask = (domain: string) => {
    const time = fakeClock();
    const net = fakeFetch((url) => {
      if (url.startsWith("https://web.archive.org/cdx/search/cdx")) return jsonResponse([]);
      if (url === `https://${domain}/robots.txt`) return textResponse("User-agent: *\nAllow: /\n");
      if (url === `https://${domain}/`) return htmlResponse(homePage);
      if (url === `https://${domain}/pricing`) return htmlResponse(good);
      return undefined;
    }, time.clock.now);
    const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver({ [domain]: ["93.184.216.34"], [`www.${domain}`]: ["93.184.216.34"] }).resolver, minIntervalMs: 0 });
    const wayback = createWaybackClient({ fetcher: net.fetcher, clock: time.clock, cache: createMemoryCache(), minIntervalMs: 0, retryDelaysMs: [] });
    return { web, wayback, calls: net.calls, clock: time.clock };
  };

  it("reads Acme's pages again, asks for its facts and the lessons through the table's models, and reads nothing of Bolt", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const world = ask(acme.domain);
    const claude: ClaudeSender = async (p) => {
      const keys = Object.keys((p.output_config.format!.schema as { properties: object }).properties);
      const text = keys.includes("claims") ? { claims: [], notFound: [] } : keys.includes("lessons") ? { lessons: [], players: [], summary: [] } : keys.includes("checks") ? { checks: [] } : { topics: [] };
      return { ok: true, text: JSON.stringify(text), stopReason: "end_turn", tokensIn: 100, tokensOut: 10 };
    };
    const deps = { accessCode: undefined, groqKey: "invented-groq-key", tavilyKey: undefined, web: world.web, wayback: world.wayback, clock: world.clock, aiProvider: "anthropic" as const, claude } satisfies ServeDeps;
    const result = await runRerun(deps, { "us-meeting-notes": saved }, { fetcher: async () => jsonResponse({}) });
    const sample = result.samples[0];
    expect(sample.reread.map((r) => r.competitor)).toEqual([acme.product]);
    expect(sample.reread[0].pages.some((u) => u.endsWith("/pricing"))).toBe(true);
    expect(world.calls.some((c) => c.url.includes(bolt.domain))).toBe(false);
    expect(result.calls.filter((c) => c.phase === "facts").map((c) => c.model)).toEqual([MODELS.claudeSonnet]);
    expect(result.calls.filter((c) => c.phase === "lessons").every((c) => c.company === "Claude")).toBe(true);
    expect(result.calls.length).toBeLessThanOrEqual(RERUN61.maxCalls);
    expect(result.dollars).toBeLessThan(RERUN61.capDollars);
    expect(result.stopped).toBeNull();
  });

  it("does not ask for the facts of a page that is no better the second time", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const world = ask(acme.domain);
    const thin = `<html><head><title>Acme - calls</title><meta name="description" content="Acme records calls."></head><body><script>${"x".repeat(2000)}</script></body></html>`;
    const time = fakeClock();
    const net = fakeFetch((url) => (url === `https://${acme.domain}/robots.txt` ? textResponse("User-agent: *\nAllow: /\n") : url.startsWith(`https://${acme.domain}`) ? htmlResponse(thin) : url.startsWith("https://web.archive.org/cdx") ? jsonResponse([]) : undefined), time.clock.now);
    const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver({ [acme.domain]: ["93.184.216.34"], [`www.${acme.domain}`]: ["93.184.216.34"] }).resolver, minIntervalMs: 0 });
    const claude: ClaudeSender = async () => ({ ok: true, text: JSON.stringify({ lessons: [], players: [], summary: [] }), stopReason: "end_turn", tokensIn: 100, tokensOut: 10 });
    const deps = { accessCode: undefined, groqKey: "invented-groq-key", tavilyKey: undefined, web, wayback: world.wayback, clock: time.clock, aiProvider: "anthropic" as const, claude } satisfies ServeDeps;
    const result = await runRerun(deps, { "us-meeting-notes": saved }, { fetcher: async () => jsonResponse({}) });
    expect(result.calls.filter((c) => c.phase === "facts")).toEqual([]);
    expect(result.samples[0].problems.join(" ")).toMatch(/no better than the saved ones/);
  });
});
