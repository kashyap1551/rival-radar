import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WeeklySection, type WeeklyView } from "@/app/samples/[id]/WeeklyChanges";
import { statusOf } from "@/lib/recheck/status";
import { parseReportFile } from "@/lib/report/file";
import { sampleById, SAMPLES } from "@/lib/samples/list";
import { createWebsiteReader } from "@/lib/sources/website";
import { runWeekly, writeWeekly, type WeeklySample } from "@/lib/weekly/run";
import { CHANGES_FILE, parseChanges, WEEKLY_PROBLEM, type Changes } from "@/lib/weekly/types";
import { MAX_WATCHED_LINES, watchedLines, WATCHED_LINE_CHARS } from "@/lib/weekly/watch";
import { fakeClock, fakeFetch, fakeResolver, htmlResponse, NOW, textResponse } from "./helpers/fakeNet";

// RR-21: the weekly check of the samples' pages, without AI. An invented network: no real site is read.

const HOST = "acme.example.com";
const WEEK = 7 * 24 * 3_600_000;

const html = (title: string, lines: readonly string[]) => `<html lang="en"><head><title>${title}</title></head><body>${lines.map((line) => `<p>${line}</p>`).join("")}</body></html>`;
const HOME = ["Acme records sales calls", "Built for sales leaders at small firms", '<a href="/pricing">Pricing</a>'];
const PRICING = ["Pricing for Acme", "Starter", "$19 per user per month", "Team", "$39 per user per month", "Free for 14 days", "Support by email", "Write to ana.reyes@example.com about the plans"];

type World = { home?: readonly string[] | 500; pricing?: readonly string[] | 500; robots?: string };

const sample: WeeklySample = { id: "us-meeting-notes", countries: ["US"], competitors: [{ name: "Acme", domain: HOST, productPage: "" }] };

async function week(change: World, previous: Changes | null, at: number) {
  const { home = HOME, pricing = PRICING, robots = "User-agent: *\nDisallow: /admin\n" } = change;
  const time = fakeClock(at);
  const net = fakeFetch((url) => {
    if (url === `https://${HOST}/robots.txt`) return textResponse(robots);
    if (url === `https://${HOST}/`) return typeof home === "number" ? htmlResponse("no", home) : htmlResponse(html("Acme", home));
    if (url === `https://${HOST}/pricing`) return typeof pricing === "number" ? htmlResponse("no", pricing) : htmlResponse(html("Acme pricing", pricing));
    return undefined;
  }, time.clock.now);
  const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver({ [HOST]: ["93.184.216.34"] }).resolver, minIntervalMs: 0 });
  const result = await runWeekly({ samples: [sample], previous, web, clock: time.clock });
  return { ...result, calls: net.calls };
}

const first = async () => (await week({}, null, NOW)).changes;
const second = async (change: World) => (await week(change, await first(), NOW + WEEK)).changes;
const pagesOf = (changes: Changes) => changes.samples[0].competitors[0].pages;
const pricingOf = (changes: Changes) => pagesOf(changes).find((p) => p.page === "pricing")!;
const watchedOf = (changes: Changes) => changes.samples[0].competitors[0].watched;

describe("what is kept of a page for next week", () => {
  it("is each line with an amount, a plan word or a trial word as it is written, and a fingerprint of every other line", () => {
    const lines = watchedLines(PRICING.join("\n"));
    expect(lines).toHaveLength(PRICING.length);
    expect(lines).toContain("$19 per user per month");
    expect(lines).toContain("Free for 14 days");
    for (const other of ["Starter", "Team", "Support by email"]) {
      expect(lines).not.toContain(other);
      expect(lines[PRICING.indexOf(other)]).toMatch(/^~[0-9a-f]{10}$/);
    }
    // The same words give the same fingerprint.
    expect(watchedLines("Starter")[0]).toBe(lines[1]);
  });

  it("holds no address of a person, no paragraph and no more than a page's worth of lines", () => {
    expect(watchedLines(PRICING.join("\n")).join("\n")).not.toContain("ana.reyes");
    const paragraph = `Our plan ${"is very good ".repeat(40)}`;
    expect(paragraph.length).toBeGreaterThan(WATCHED_LINE_CHARS);
    expect(watchedLines(paragraph)[0]).toMatch(/^~/);
    const many = watchedLines(Array.from({ length: MAX_WATCHED_LINES + 5 }, (_, i) => `$${i + 1} per month`).join("\n"));
    expect(many.filter((line) => !line.startsWith("~"))).toHaveLength(MAX_WATCHED_LINES);
  });
});

describe("a weekly run (part B1)", () => {
  it("has nothing to compare the first time, says so, and keeps what next week needs", async () => {
    const changes = await first();
    expect(changes).toMatchObject({ version: 1, ranAt: new Date(NOW).toISOString() });
    expect(pagesOf(changes).map((p) => [p.page, p.problem])).toEqual([["home", WEEKLY_PROBLEM.first], ["pricing", WEEKLY_PROBLEM.first]]);
    expect(watchedOf(changes).map((p) => p.page)).toEqual(["home", "pricing"]);
  });

  it("says no change when nothing changed", async () => {
    const changes = await second({});
    expect(pagesOf(changes).map(statusOf)).toEqual(["same", "same"]);
    expect(pricingOf(changes).savedAt).toBe(new Date(NOW).toISOString());
  });

  it("gives a changed price line with both quotes and the address", async () => {
    const changes = await second({ pricing: PRICING.map((line) => line.replace("$19", "$24")) });
    expect(pricingOf(changes)).toMatchObject({ url: `https://${HOST}/pricing`, lines: [{ before: "$19 per user per month", after: "$24 per user per month" }], otherLines: 0, problem: null });
  });

  it("only counts a changed line with no amount, plan word or trial word, and never shows a fingerprint", async () => {
    const counted = await second({ pricing: PRICING.map((line) => line.replace("Support by email", "Support by chat")) });
    expect(pricingOf(counted)).toMatchObject({ lines: [], otherLines: 1 });
    // A price line that gave way to words with none: the old line is shown, the new words are not kept as a line.
    const gone = await second({ pricing: PRICING.map((line) => line.replace("$39 per user per month", "Talk to us")) });
    expect(pricingOf(gone).lines).toEqual([{ before: "$39 per user per month", after: null }]);
    expect(JSON.stringify(pagesOf(gone))).not.toContain("~");
  });

  it("does not call a line new because last week it was past the most lines kept as written", async () => {
    const long = Array.from({ length: MAX_WATCHED_LINES + 5 }, (_, i) => `Plan ${i + 1} costs $${i + 100} per month`);
    const week1 = (await week({ pricing: long }, null, NOW)).changes;
    // The first ten go, so the five that had only a fingerprint are now among the first sixty.
    const week2 = (await week({ pricing: long.slice(10) }, week1, NOW + WEEK)).changes;
    expect(pricingOf(week2).lines).toEqual(long.slice(0, 10).map((before) => ({ before, after: null })));
    expect(pricingOf(week2).otherLines).toBe(0);
  });

  it("goes on when a page cannot be read, says why, and compares it with the last reading that worked", async () => {
    const week1 = await first();
    const week2 = (await week({ pricing: 500 }, week1, NOW + WEEK)).changes;
    expect(pricingOf(week2).problem).toMatch(/^It was not read now: /);
    expect(statusOf(pagesOf(week2)[0])).toBe("same");
    expect(watchedOf(week2).find((p) => p.page === "pricing")).toEqual(watchedOf(week1).find((p) => p.page === "pricing"));
    const week3 = (await week({ pricing: PRICING.map((line) => line.replace("$19", "$24")) }, week2, NOW + 2 * WEEK)).changes;
    expect(pricingOf(week3)).toMatchObject({ savedAt: new Date(NOW).toISOString(), lines: [{ before: "$19 per user per month", after: "$24 per user per month" }] });
  });

  it("does not read what robots.txt refuses", async () => {
    const run = await week({ robots: "User-agent: *\nDisallow: /pricing\n" }, await first(), NOW + WEEK);
    expect(run.calls.map((c) => c.url)).not.toContain(`https://${HOST}/pricing`);
    expect(pricingOf(run.changes).problem).toContain("robots.txt");
  });

  it("says why for a competitor of which nothing could be read, and gives no run at all when no page of any could be", async () => {
    const two: WeeklySample = { ...sample, competitors: [...sample.competitors, { name: "Bolt", domain: "bolt.example.com", productPage: "" }] };
    const time = fakeClock();
    const net = fakeFetch((url) => (url === `https://${HOST}/` ? htmlResponse(html("Acme", HOME)) : url.endsWith("robots.txt") ? textResponse("") : undefined), time.clock.now);
    const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver({ [HOST]: ["93.184.216.34"] }).resolver, minIntervalMs: 0 });
    const { changes, read } = await runWeekly({ samples: [two], previous: null, web, clock: time.clock });
    expect(read).toBe(1);
    const bolt = changes.samples[0].competitors[1];
    expect(bolt.pages).toHaveLength(1);
    expect(bolt.pages[0]).toMatchObject({ page: "home", url: "https://bolt.example.com/" });
    expect(bolt.pages[0].problem).toMatch(/^It was not read now: /);
    await expect(runWeekly({ samples: [{ ...two, competitors: [two.competitors[1]] }], previous: null, web, clock: time.clock })).rejects.toThrow("No page could be read");
  });

  // The zero-tolerance gate (part C3): every quote in the file passes RR-20's check.
  it.each<[string, World]>([
    ["no change", {}],
    ["a changed price line", { pricing: PRICING.map((line) => line.replace("$19", "$24")) }],
    ["a changed line with no amount", { pricing: PRICING.map((line) => line.replace("Support by email", "Support by chat")) }],
    ["lines gone and new", { pricing: [...PRICING.filter((line) => line !== "Free for 14 days"), "Business", "$99 per month"] }],
    ["a page that cannot be read", { pricing: 500 }],
    ["a page robots.txt refuses", { robots: "User-agent: *\nDisallow: /pricing\n" }],
  ])("quotes only lines that were on the page, before and now: %s", async (_, change) => {
    const week1 = await first();
    const week2 = (await week(change, week1, NOW + WEEK)).changes;
    const now = typeof change.pricing === "object" ? change.pricing : PRICING;
    for (const page of pagesOf(week2))
      for (const line of page.lines) {
        const source = page.page === "pricing" ? { before: PRICING, after: now } : { before: HOME, after: HOME };
        if (line.before !== null) expect(source.before).toContain(line.before);
        if (line.after !== null) expect(source.after).toContain(line.after);
        expect(line.before ?? line.after).not.toBeNull();
      }
    expect(parseChanges(JSON.stringify(week2)).ok).toBe(true);
  });
});

describe("the file (part B1)", () => {
  it("has a version and a date, and is checked by a schema when it is read", async () => {
    const changes = await first();
    expect(parseChanges(JSON.stringify(changes))).toEqual({ ok: true, changes });
    for (const broken of ["not json", "{}", JSON.stringify({ ...changes, version: 2 }), JSON.stringify({ ...changes, ranAt: 5 }), JSON.stringify({ ...changes, samples: [{ id: "x" }] })])
      expect(parseChanges(broken), broken.slice(0, 60)).toEqual({ ok: false });
    // A page that was compared must have both of its dates: the section writes them beside its lines.
    const undated = (await second({})).samples[0];
    undated.competitors[0].pages[0].readAt = null;
    expect(parseChanges(JSON.stringify({ ...changes, samples: [undated] }))).toEqual({ ok: false });
  });

  it("is the only file the run writes, and is read again the next week", async () => {
    const folder = mkdtempSync(join(tmpdir(), "weekly-"));
    try {
      const file = join(folder, "changes.json");
      const time = fakeClock();
      const net = fakeFetch((url) => (url.endsWith("robots.txt") ? textResponse("") : url === `https://${HOST}/` ? htmlResponse(html("Acme", HOME)) : undefined), time.clock.now);
      const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: fakeResolver({ [HOST]: ["93.184.216.34"] }).resolver, minIntervalMs: 0 });
      await writeWeekly({ file, samples: [sample], web, clock: time.clock });
      expect(readdirSync(folder)).toEqual(["changes.json"]);
      await writeWeekly({ file, samples: [sample], web, clock: time.clock });
      const read = parseChanges(readFileSync(file, "utf8"));
      expect(read.ok && statusOf(read.changes.samples[0].competitors[0].pages[0])).toBe("same");
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("is in the repository, with no run yet or with a run that the schema reads, for the three samples only", () => {
    expect(CHANGES_FILE).toBe("public/samples/changes.json");
    const kept = parseChanges(readFileSync(CHANGES_FILE, "utf8"));
    expect(kept.ok).toBe(true);
    if (kept.ok) expect(kept.changes.samples.every((s) => sampleById(s.id))).toBe(true);
  });

  it("reads the competitors of the three saved samples, with the product page each report read", async () => {
    const { weeklySamples } = await import("@/lib/weekly/samples");
    const samples = weeklySamples();
    expect(samples.map((s) => s.id)).toEqual(SAMPLES.map((s) => s.id));
    for (const { id, competitors } of samples) {
      const opened = parseReportFile(readFileSync(`public/samples/${id}.json`, "utf8"));
      if (!opened.ok) throw new Error(opened.message);
      expect(competitors.map((c) => c.domain)).toEqual(opened.report.competitors.map((c) => c.domain));
      for (const c of competitors) if (c.productPage) expect(opened.report.sources.used.map((s) => s.url)).toContain(c.productPage);
    }
    expect(samples.some((s) => s.competitors.some((c) => c.productPage))).toBe(true);
  });
});

// ── "What changed this week" on a sample page (part C) ──────────────────────────────────────────────────────────────

const shown = (view: WeeklyView) => renderToStaticMarkup(createElement(WeeklySection, { id: sample.id, view }));
const unescaped = (markup: string) => markup.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
/** The words of every line the section shows as a line of a page. */
const quotesShown = (markup: string) => [...markup.matchAll(/<dd [^>]*data-side="(?:before|after)"[^>]*>(.*?)<\/dd>/g)].map((m) => unescaped(m[1])).filter((words) => !words.startsWith("<span"));

describe("the section on a sample page (part C)", () => {
  it("shows the date of the last run and the changed lines word for word, and only lines that are in the file", async () => {
    const changes = await second({ pricing: PRICING.map((line) => line.replace("$19", "$24").replace("Free for 14 days", "Free for 30 days")) });
    const markup = shown({ kind: "ready", changes });
    expect(markup).toContain("What changed this week");
    expect(markup).toContain("Last run on 13 December 2026.");
    const quotes = quotesShown(markup);
    expect(quotes).toEqual(["$19 per user per month", "$24 per user per month", "Free for 14 days", "Free for 30 days"]);
    const inFile = pagesOf(changes).flatMap((p) => p.lines.flatMap((line) => [line.before, line.after]));
    for (const quote of quotes) expect(inFile).toContain(quote);
    expect(markup).not.toContain("~");
  });

  it("says no change for a competitor of which nothing changed", async () => {
    const markup = shown({ kind: "ready", changes: await second({}) });
    expect(markup).toContain("No change this week");
    expect(quotesShown(markup)).toEqual([]);
  });

  it("says why a page was not compared, and a first reading once for a competitor", async () => {
    expect(shown({ kind: "ready", changes: await second({ pricing: 500 }) })).toContain("It was not read now: ");
    expect(shown({ kind: "ready", changes: await first() }).split(WEEKLY_PROBLEM.first)).toHaveLength(2);
  });

  it("says so plainly when there has been no run, and when the file cannot be read", () => {
    expect(shown({ kind: "ready", changes: { version: 1, ranAt: null, samples: [] } })).toContain("No weekly check has run yet.");
    expect(shown({ kind: "unavailable" })).toContain("The weekly check could not be opened.");
  });
});

// ── The workflow (part B2) ──────────────────────────────────────────────────────────────────────────────────────────

const workflow = readFileSync(".github/workflows/weekly.yml", "utf8");

/** The shell lines of the step with this name. */
function step(name: string): string {
  const lines = workflow.split("\n");
  const at = lines.findIndex((line) => line.trim() === `- name: ${name}`);
  if (at < 0 || lines[at + 1].trim() !== "run: |") throw new Error(`no step with a script is named ${name}`);
  const indent = lines[at + 2].length - lines[at + 2].trimStart().length;
  const body: string[] = [];
  for (const line of lines.slice(at + 2)) {
    if (line.trim() && line.length - line.trimStart().length < indent) break;
    body.push(line.slice(indent));
  }
  return body.join("\n");
}

/** Runs a step's script in a small repository of its own, after changing the files named. */
function afterChanging(script: string, files: string[]) {
  const folder = mkdtempSync(join(tmpdir(), "weekly-git-"));
  const git = (...args: string[]) => execFileSync("git", args, { cwd: folder, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" } });
  try {
    git("init", "-q");
    mkdirSync(join(folder, "public/samples"), { recursive: true });
    writeFileSync(join(folder, "public/samples/changes.json"), "{}\n");
    writeFileSync(join(folder, "public/samples/us-meeting-notes.json"), "{}\n");
    git("add", ".");
    git("-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "start");
    for (const file of files) writeFileSync(join(folder, file), "changed\n");
    const done = spawnSync("bash", ["-e", "-c", script], { cwd: folder, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" } });
    return { status: done.status, committed: git("log", "--name-only", "--format=%ae %s", "-1"), left: git("status", "--porcelain") };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

describe("the weekly workflow", () => {
  it("runs once a week and on a manual button, may only write contents, and is given no secret", () => {
    expect(workflow).toMatch(/schedule:\n\s+- cron: "\d{1,2} \d{1,2} \* \* [0-6]"/);
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow.slice(workflow.indexOf("\npermissions:"), workflow.indexOf("\nconcurrency:")).trim()).toBe("permissions:\n  contents: write");
    expect(workflow.match(/permissions:/g)).toHaveLength(1);
    expect(workflow).not.toMatch(/secrets\.|API_KEY|ACCESS_CODE|GITHUB_TOKEN|\.env/);
    expect(workflow).not.toMatch(/npm run (day0|sample|eval)/);
    expect(workflow).toContain("npm run weekly");
    expect(workflow).not.toMatch(/^\s*(push|pull_request):/m);
  });

  it("fails when anything but the one file has changed", () => {
    const guard = step("Only the one file may have changed");
    expect(afterChanging(guard, []).status).toBe(0);
    expect(afterChanging(guard, ["public/samples/changes.json"]).status).toBe(0);
    for (const other of [["public/samples/us-meeting-notes.json"], ["public/samples/changes.json", "public/samples/us-meeting-notes.json"], ["public/samples/new.json"], ["README.md"]])
      expect(afterChanging(guard, other).status, other.join(" ")).not.toBe(0);
  });

  it("commits that file only, when it changed, with the project's email", () => {
    const commit = step("Commit the file when it changed").replace(/^git push.*$/m, "");
    expect(step("Commit the file when it changed")).toMatch(/^git push$/m);
    const nothing = afterChanging(commit, []);
    expect(nothing.status).toBe(0);
    expect(nothing.committed).toContain("start");
    const done = afterChanging(commit, ["public/samples/changes.json", "README.md"]);
    expect(done.status).toBe(0);
    expect(done.committed.trim().split("\n").filter(Boolean)).toEqual(["257561071+kashyap1551@users.noreply.github.com RR-21: weekly check of the sample pages", "public/samples/changes.json"]);
    expect(done.left).toContain("README.md");
    expect(workflow).not.toMatch(/git add (-A|\.|--all)|commit -a/);
  });

  it("is run by a script that reads no settings file", () => {
    const scripts = JSON.parse(readFileSync("package.json", "utf8")).scripts;
    expect(scripts.weekly).toBe("tsx scripts/weekly.ts");
    expect(readFileSync("scripts/weekly.ts", "utf8")).not.toMatch(/process\.env|API_KEY/);
    expect(readFileSync(".github/workflows/ci.yml", "utf8")).not.toContain("npm run weekly");
  });
});
