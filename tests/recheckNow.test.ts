import { describe, expect, it } from "vitest";
import { ACCESS_HEADER } from "@/lib/access/header";
import { handlePages } from "@/lib/facts/serve";
import type { PageRecord } from "@/lib/facts/types";
import { createDailyCap, createRecheckCap, DEFAULT_RECHECKS_DAILY_CAP, RECHECK_COMPETITORS, RECHECKS_USED_UP, rechecksDailyCap } from "@/lib/intake/dailyCap";
import { realServeDeps } from "@/lib/intake/deps";
import type { ServeDeps } from "@/lib/intake/serve";
import { CONFIRM_RANGE } from "@/lib/intake/types";
import { comparePages } from "@/lib/recheck/compare";
import { canRecheck, recheckReport } from "@/lib/recheck/run";
import { statusOf } from "@/lib/recheck/status";
import { RECHECK_NEEDS_CODE, RECHECK_PROBLEM } from "@/lib/recheck/words";
import { exportReportJson, parseReportFile, runFromReport } from "@/lib/report/file";
import { reportToMarkdown } from "@/lib/report/markdown";
import { REPORT_VERSION, type Recheck, type Report } from "@/lib/report/types";
import { createApi } from "@/lib/run/api";
import { StepError } from "@/lib/run/runner";
import type { RunRecord } from "@/lib/run/types";
import { createWebsiteReader } from "@/lib/sources/website";
import { fakeClock, fakeFetch, fakeResolver, fixture, htmlResponse, NOW, textResponse } from "./helpers/fakeNet";

// RR-20: "Re-check now", without AI. The same pages are read again through the pages route, and code says which lines changed. An invented network: no real site, no AI.

const CODE = "invented-access-code-for-tests-0000";
const HOST = "acme.example.com";
const REPORT = "report-0001";
const THEN = "2026-11-01T09:00:00.000Z";

const html = (title: string, lines: readonly string[]) => `<html lang="en"><head><title>${title}</title></head><body>${lines.map((line) => `<p>${line}</p>`).join("")}</body></html>`;

const HOME = ["Acme records sales calls", "Built for sales leaders at small firms", '<a href="/pricing">Pricing</a>'];
const PRICING = ["Pricing for Acme", "Starter", "$19 per user per month", "Team", "$39 per user per month", "Free for 14 days", "Support by email"];

type World = { home?: readonly string[]; pricing?: readonly string[] | 404 | 500; robots?: string };

function world({ home = HOME, pricing = PRICING, robots = "User-agent: *\nDisallow: /admin\n" }: World = {}) {
  const time = fakeClock();
  const net = fakeFetch((url) => {
    if (url === `https://${HOST}/robots.txt`) return textResponse(robots);
    if (url === `https://${HOST}/`) return htmlResponse(html("Acme", home));
    if (url === `https://${HOST}/pricing`) return typeof pricing === "number" ? htmlResponse("no", pricing) : htmlResponse(html("Acme pricing", pricing));
    return undefined;
  }, time.clock.now);
  const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver({ [HOST]: ["93.184.216.34"] }).resolver, minIntervalMs: 0 });
  return { web, calls: net.calls, clock: time.clock };
}

const deps = (w: ReturnType<typeof world>, more: Partial<ServeDeps> = {}): ServeDeps => ({ accessCode: CODE, groqKey: "invented-groq-key", tavilyKey: undefined, web: w.web, wayback: null, clock: w.clock, ...more });

const ask = (body: object, code?: string) => new Request("http://test/api/run/pages", { method: "POST", headers: { "content-type": "application/json", ...(code ? { [ACCESS_HEADER]: code } : {}) }, body: JSON.stringify(body) });
const body = (more: object = {}) => ({ reportId: REPORT, domain: HOST, productPage: `https://${HOST}/`, ...more });

type Answer = { ok: boolean; kind?: string; message?: string; pages: PageRecord[]; notes: string[] };

/** The pages as the pages route reads them from a world, with its notes. */
async function readIn(w: ReturnType<typeof world>): Promise<{ pages: PageRecord[]; notes: string[] }> {
  const answer = (await (await handlePages(ask(body()), deps(w))).json()) as Answer;
  return { pages: answer.pages, notes: answer.notes };
}

/** What was saved with the report: the world as it was, read on an earlier day. */
const saved = async () => (await readIn(world())).pages.map((page) => ({ ...page, capturedAt: THEN }));

const FAKES: [string, World][] = [
  ["a page with no change", {}],
  ["a changed price line", { pricing: PRICING.map((line) => line.replace("$19", "$24")) }],
  ["a changed line with no amount", { pricing: PRICING.map((line) => line.replace("Support by email", "Support by chat")) }],
  ["a page that cannot be read", { pricing: 500 }],
  ["a page whose robots.txt now says no", { robots: "User-agent: *\nDisallow: /pricing\n" }],
];

async function compared(change: World) {
  const before = await saved();
  const read = await readIn(world(change));
  const pages = comparePages({ saved: before, savedNotes: [], read: read.pages, notes: read.notes });
  return { before, read: read.pages, pages, of: (page: string) => pages.find((p) => p.page === page)! };
}

describe("comparing a page with the saved text (part B4)", () => {
  it("says a page with no change has none, since the day it was read for the report", async () => {
    const { pages, of } = await compared({});
    expect(pages.map((p) => [p.page, statusOf(p)])).toEqual([["home", "same"], ["pricing", "same"]]);
    expect(of("pricing")).toMatchObject({ url: `https://${HOST}/pricing`, savedAt: THEN, lines: [], otherLines: 0, problem: null });
    expect(of("pricing").readAt).toBe(new Date(NOW).toISOString());
  });

  it("shows a changed price line with its old words, its new words, the address and both dates", async () => {
    const { of } = await compared({ pricing: PRICING.map((line) => line.replace("$19", "$24")) });
    expect(statusOf(of("pricing"))).toBe("changed");
    expect(of("pricing")).toMatchObject({ url: `https://${HOST}/pricing`, savedUrl: `https://${HOST}/pricing`, savedAt: THEN, otherLines: 0 });
    expect(of("pricing").lines).toEqual([{ before: "$19 per user per month", after: "$24 per user per month" }]);
  });

  it("only counts a changed line with no amount, plan word or trial word", async () => {
    const { of } = await compared({ pricing: PRICING.map((line) => line.replace("Support by email", "Support by chat")) });
    expect(of("pricing")).toMatchObject({ lines: [], otherLines: 1 });
    expect(statusOf(of("pricing"))).toBe("changed");
  });

  it("shows a line that went, or that is new, with the other side empty", async () => {
    const { of } = await compared({ pricing: [...PRICING.filter((line) => line !== "Free for 14 days"), "Business", "$99 per month"] });
    expect(of("pricing").lines).toEqual([{ before: "Free for 14 days", after: null }, { before: null, after: "$99 per month" }]);
    // "Business" holds no amount, plan word or trial word.
    expect(of("pricing").otherLines).toBe(1);
  });

  it("takes a plan that only moved, or a line that differs in spacing or quote marks, as no change", async () => {
    const { of } = await compared({ pricing: ["Pricing for Acme", "Team", "$39  per user per month", "Starter", "$19 per user per month", "Free for 14 days", "Support by email"] });
    expect(statusOf(of("pricing"))).toBe("same");
  });

  it("shows prices that swapped places, or moved along the plans: a price at another plan is a change", () => {
    const page = (lines: string) => ({ saved: [{ kind: "pricing" as const, url: `https://${HOST}/pricing`, capturedAt: THEN, text: lines, fromArchive: false, lang: "en" }], savedNotes: [], notes: [] });
    const compare = (before: string, after: string) => comparePages({ ...page(before), read: page(after).saved })[0].lines;
    expect(compare("Starter\n$19\nTeam\n$39", "Starter\n$39\nTeam\n$19")).toEqual([{ before: "$19", after: "$39" }, { before: "$39", after: "$19" }]);
    // Each plan's price went up to the next one's: both are said, and $39 standing on the page still is not "no change" for either.
    const raised = compare("Starter\n$19\nTeam\n$39", "Starter\n$39\nTeam\n$49");
    expect(raised.flatMap((l) => l.before ?? [])).toEqual(["$19", "$39"]);
    expect(raised.flatMap((l) => l.after ?? [])).toEqual(["$39", "$49"]);
    // Price and billing swapped together: a run of lines that starts with an amount is not a moved plan.
    expect(compare("Starter\n$19\nbilled monthly\nTeam\n$39\nbilled yearly", "Starter\n$39\nbilled yearly\nTeam\n$19\nbilled monthly").length).toBeGreaterThan(0);
    // A plan that moved with its name, its price and its terms is no change.
    expect(compare("Starter\n$19\nFor one shop\nTeam\n$39\nFor many shops", "Team\n$39\nFor many shops\nStarter\n$19\nFor one shop")).toEqual([]);
  });

  it("says why a page could not be read now", async () => {
    const { of } = await compared({ pricing: 500 });
    expect(statusOf(of("pricing"))).toBe("unread");
    expect(of("pricing").problem).toMatch(/^It was not read now: .+\.$/);
    expect(of("pricing")).toMatchObject({ readAt: null, lines: [], otherLines: 0 });
    expect(statusOf(of("home"))).toBe("same");
  });

  it("does not read a page that robots.txt now says no to, and says so", async () => {
    const w = world({ robots: "User-agent: *\nDisallow: /pricing\n" });
    const read = await readIn(w);
    expect(w.calls.map((c) => c.url)).not.toContain(`https://${HOST}/pricing`);
    const pricing = comparePages({ saved: await saved(), savedNotes: [], read: read.pages, notes: read.notes }).find((p) => p.page === "pricing")!;
    expect(statusOf(pricing)).toBe("unread");
    expect(pricing.problem).toContain("robots.txt");
    expect(pricing.lines).toEqual([]);
  });

  it("does not compare an archived copy, or a page that is now at another address", () => {
    const record = (url: string, fromArchive = false, text = "Pro\n$10"): PageRecord => ({ kind: "pricing", url, capturedAt: THEN, text, fromArchive, lang: "en" });
    const old = [record(`https://${HOST}/pricing`)];
    const copy = comparePages({ saved: old, savedNotes: [], read: [record(`https://web.archive.org/web/20261001000000/https://${HOST}/pricing`, true, "Pro\n$12")], notes: ["pricing page: read from the web archive (the site did not answer)."] })[0];
    expect(copy).toMatchObject({ problem: RECHECK_PROBLEM.archived("the site did not answer"), lines: [], readAt: null });
    const moved = comparePages({ saved: old, savedNotes: [], read: [record(`https://${HOST}/plans`, false, "Pro\n$12")], notes: [] })[0];
    expect(moved).toMatchObject({ problem: RECHECK_PROBLEM.moved(`https://${HOST}/plans`), lines: [] });
    // The same address written another way is the same page.
    const same = comparePages({ saved: old, savedNotes: [], read: [record(`https://www.${HOST}/pricing/`)], notes: [] })[0];
    expect(statusOf(same)).toBe("same");
  });

  it("compares with the saved copy's own address when the report read an archived one, and keeps that copy's date", () => {
    const old: PageRecord = { kind: "pricing", url: `https://web.archive.org/web/20260901000000/https://${HOST}/pricing`, capturedAt: "2026-09-01T00:00:00Z", text: "Pro\n$10 a month", fromArchive: true, lang: "en" };
    const now: PageRecord = { kind: "pricing", url: `https://${HOST}/pricing`, capturedAt: THEN, text: "Pro\n$12 a month", fromArchive: false, lang: "en" };
    expect(comparePages({ saved: [old], savedNotes: [], read: [now], notes: [] })[0]).toMatchObject({ url: now.url, savedUrl: old.url, savedAt: old.capturedAt, lines: [{ before: "$10 a month", after: "$12 a month" }] });
  });

  it("says when a page was not read for the report, so that there is nothing to compare, and when only part of a long page was compared", async () => {
    const before = await saved();
    const read = await readIn(world());
    const fresh = comparePages({ saved: before.filter((p) => p.kind === "home"), savedNotes: [], read: read.pages, notes: read.notes });
    expect(fresh.find((p) => p.page === "pricing")).toMatchObject({ problem: RECHECK_PROBLEM.notThen, savedAt: null, savedUrl: null, lines: [] });
    const cut = comparePages({ saved: before, savedNotes: ["Acme: pricing page: long, so only its first part is kept."], read: read.pages, notes: read.notes });
    expect(cut.find((p) => p.page === "pricing")?.cut).toBe(true);
    expect(cut.find((p) => p.page === "home")?.cut).toBeUndefined();
  });

  // The zero-tolerance gate (part C): over every fake.
  it.each(FAKES)("shows only lines that are word for word in the saved text and in the text just read: %s", async (_, change) => {
    const { before, read, pages } = await compared(change);
    for (const page of pages) {
      const old = before.find((p) => p.kind === page.page)?.text.split("\n").map((line) => line.trim()) ?? [];
      const now = read.find((p) => p.kind === page.page)?.text.split("\n").map((line) => line.trim()) ?? [];
      for (const line of page.lines) {
        if (line.before !== null) expect(old).toContain(line.before);
        if (line.after !== null) expect(now).toContain(line.after);
        expect(line.before ?? line.after).not.toBeNull();
      }
    }
  });
});

// ── The route: access and the day's number (part B2) ────────────────────────────────────────────────────────────────

describe("the pages route, asked again", () => {
  const again = (mode: "full" | "brief", id = "recheck-1", more: object = {}) => body({ recheck: { id, mode }, ...more });

  it("needs the access code for a full report's re-check, and none for a free brief's", async () => {
    const w = world();
    const refused = await handlePages(ask(again("full")), deps(w));
    expect(refused.status).toBe(401);
    expect(await refused.json()).toMatchObject({ ok: false, kind: "access", message: RECHECK_NEEDS_CODE });
    expect(w.calls).toEqual([]);
    expect((await handlePages(ask(again("full"), CODE), deps(w))).status).toBe(200);
    expect((await handlePages(ask(again("brief")), deps(world()))).status).toBe(200);
  });

  it("counts a re-check once, however many competitors it asks about, and stops at the day's number", async () => {
    const recheckCap = createRecheckCap(() => NOW);
    const more = { recheckCap, rechecksDailyCap: 2 };
    const run = (id: string, domain = HOST) => handlePages(ask(again("brief", id, { domain })), deps(world(), more));
    expect((await run("a")).status).toBe(200);
    expect((await run("a", "bolt.example.com")).status).toBe(200);
    expect((await run("b")).status).toBe(200);
    const w = world();
    const over = await handlePages(ask(again("brief", "c")), deps(w, more));
    expect(over.status).toBe(429);
    expect(await over.json()).toMatchObject({ ok: false, kind: "daily_cap", message: RECHECKS_USED_UP });
    expect(w.calls).toEqual([]);
    // A re-check that was admitted goes on; the same competitor asked again is another re-check.
    expect((await run("a", "cato.example.com")).status).toBe(200);
    expect((await run("a")).status).toBe(429);
    // Reading the pages of a report is not a re-check and is not counted here.
    expect((await handlePages(ask(body()), deps(world(), more))).status).toBe(200);
  });

  it("lets one re-check ask about no more competitors than a report has, and starts again the next day", () => {
    expect(RECHECK_COMPETITORS).toBe(CONFIRM_RANGE.full.max);
    let now = NOW;
    const cap = createRecheckCap(() => now);
    for (let i = 0; i < RECHECK_COMPETITORS; i++) expect(cap.take("a", `d${i}.example.com`, 1)).toBe(true);
    expect(cap.take("a", "one-more.example.com", 1)).toBe(false);
    now += 24 * 3_600_000;
    expect(cap.take("a", "one-more.example.com", 1)).toBe(true);
    expect(cap.take("z", HOST, 0)).toBe(false);
  });

  it("reads RECHECKS_DAILY_CAP as the other caps are read, 20 when left out, and counts it apart from the others", () => {
    expect(DEFAULT_RECHECKS_DAILY_CAP).toBe(20);
    expect(rechecksDailyCap({})).toBe(20);
    expect(rechecksDailyCap({ RECHECKS_DAILY_CAP: "3" })).toBe(3);
    expect(rechecksDailyCap({ RECHECKS_DAILY_CAP: "0" })).toBe(0);
    for (const bad of ["", "abc", "-1", "2.5"]) expect(rechecksDailyCap({ RECHECKS_DAILY_CAP: bad }), bad).toBe(20);
    const real = realServeDeps({ RECHECKS_DAILY_CAP: "7" });
    expect(real.rechecksDailyCap).toBe(7);
    expect(real.recheckCap).toBeDefined();
    expect(realServeDeps({}).recheckCap).toBe(real.recheckCap);
    expect(createDailyCap(() => NOW).started()).toBe(0);
  });
});

// ── The whole re-check, as the page runs it ─────────────────────────────────────────────────────────────────────────

const report = (): Report => {
  const opened = parseReportFile(fixture("report-v1.json"));
  if (!opened.ok) throw new Error(opened.message);
  return opened.report;
};

async function madeRun(mode: "full" | "brief" = "brief"): Promise<RunRecord> {
  const run = runFromReport({ ...report(), mode }, REPORT, Date.parse(THEN));
  return {
    ...run,
    openedFromFile: false,
    confirmed: [
      { company: "Acme", product: "Acme", domain: HOST, productPage: `https://${HOST}/`, reason: "" },
      { company: "Bolt", product: "Bolt", domain: "bolt.example.com", productPage: "https://bolt.example.com/", reason: "" },
    ],
    evidence: { pages: { [HOST]: { domain: HOST, pages: await saved(), notes: [] }, "bolt.example.com": { domain: "bolt.example.com", pages: [], notes: [] } }, facts: {} },
  };
}

/** The page's own requests, answered by the real route on an invented network. */
const apiFor = (change: World, code = "", more: Partial<ServeDeps> = {}) => {
  const asked: string[] = [];
  const api = createApi({
    code: () => code,
    fetcher: async (input, init) => {
      asked.push(JSON.parse(String(init!.body)).domain);
      return handlePages(new Request(`http://test${String(input)}`, init), deps(world(change), more));
    },
  });
  return { api, asked };
};

const options = { id: "recheck-1", now: () => NOW };

describe("a re-check of a report", () => {
  it("is offered for a finished report made in this browser, and not for one opened from a file or with no saved page", async () => {
    const run = await madeRun();
    expect(canRecheck(run)).toBe(true);
    expect(canRecheck({ ...run, openedFromFile: true })).toBe(false);
    expect(canRecheck({ ...run, report: undefined })).toBe(false);
    expect(canRecheck({ ...run, evidence: { pages: {}, facts: {} } })).toBe(false);
  });

  it("asks about each competitor that has saved pages, and says it of one that has none", async () => {
    const { api, asked } = apiFor({ pricing: PRICING.map((line) => line.replace("$19", "$24")) });
    const progress: string[] = [];
    const result = await recheckReport(await madeRun(), api, { ...options, onProgress: (done, total) => progress.push(`${done} of ${total}`) });
    expect(asked).toEqual([HOST]);
    expect(progress).toEqual(["0 of 1", "1 of 1"]);
    expect(result.checkedAt).toBe(new Date(NOW).toISOString());
    expect(result.competitors.map((c) => [c.competitor, c.pages.map(statusOf)])).toEqual([["Acme", ["same", "changed"]], ["Bolt", []]]);
  });

  it("stops with the server's sentence when it is refused, and keeps nothing", async () => {
    await expect(recheckReport(await madeRun("full"), apiFor({}).api, options)).rejects.toThrow(RECHECK_NEEDS_CODE);
    const over = apiFor({}, "", { recheckCap: createRecheckCap(() => NOW), rechecksDailyCap: 0 });
    await expect(recheckReport(await madeRun(), over.api, options)).rejects.toThrow(RECHECKS_USED_UP);
    await expect(recheckReport(await madeRun(), over.api, options)).rejects.toBeInstanceOf(StepError);
    const down = createApi({ code: () => "", fetcher: async () => Promise.reject(new TypeError("no network")) });
    await expect(recheckReport(await madeRun(), down, options)).rejects.toThrow("could not be reached");
    expect((await recheckReport(await madeRun("full"), apiFor({}, CODE).api, options)).competitors).toHaveLength(2);
  });
});

// ── Saving it with the report (part B6) ─────────────────────────────────────────────────────────────────────────────

const found: Recheck = {
  checkedAt: new Date(NOW).toISOString(),
  competitors: [
    { competitor: "Acme", pages: [{ page: "pricing", url: `https://${HOST}/pricing`, savedUrl: `https://${HOST}/pricing`, savedAt: THEN, readAt: new Date(NOW).toISOString(), lines: [{ before: "$19 per user per month", after: "$24 per user per month" }], otherLines: 2, problem: null }] },
    { competitor: "Bolt", pages: [] },
  ],
};

describe("the report file and the Markdown copy", () => {
  it("is version 2, and a file saved as version 1 still opens", () => {
    expect(REPORT_VERSION).toBe(2);
    expect(JSON.parse(fixture("report-v1.json")).version).toBe(1);
    expect(report().recheck).toBeUndefined();
    const file = exportReportJson({ ...report(), recheck: found }, new Date(NOW));
    expect(JSON.parse(file).version).toBe(2);
    const opened = parseReportFile(file);
    expect(opened).toMatchObject({ ok: true, report: { recheck: found } });
    expect(parseReportFile(JSON.stringify({ ...JSON.parse(file), version: 3 }))).toMatchObject({ ok: false });
  });

  it("puts the re-check into the Markdown copy, with both lines, both dates and the address", () => {
    const markdown = reportToMarkdown({ ...report(), recheck: found });
    expect(markdown).toContain("## Re-check of their pages");
    expect(markdown).toContain("> $19 per user per month");
    expect(markdown).toContain("> $24 per user per month");
    expect(markdown).toContain(`https://${HOST}/pricing`);
    expect(markdown).toContain("1 November 2026");
    expect(markdown).toContain("6 December 2026");
    expect(markdown).toContain("2 other changed lines hold no amount, plan word or trial word.");
    expect(reportToMarkdown(report())).not.toContain("Re-check");
  });
});
