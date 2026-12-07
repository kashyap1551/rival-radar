import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MODEL_FOR_JOB, MODELS } from "@/lib/ai/models";
import { runDay0, type RunOptions } from "@/lib/day0/run";
import type { MarketResult } from "@/lib/day0/results";
import { fakeClock, fakeFetch, jsonResponse } from "./helpers/fakeNet";
import { worldAnswer, type World } from "./helpers/fakeWorld";

// The whole Day 0 test, with the real adapters and the real Groq client, on an invented network.

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "rr-day0-"));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function run(world: World = {}, over: Partial<RunOptions> = {}) {
  const time = fakeClock();
  const net = fakeFetch(worldAnswer(world), time.clock.now);
  const lines: string[] = [];
  const outcome = await runDay0({
    apiKey: "invented-key-never-real",
    resume: false,
    only: "us",
    directory,
    cacheDirectory: path.join(directory, "cache"),
    fetcher: net.fetcher,
    clock: time.clock,
    random: () => 0.9,
    log: (line) => lines.push(line),
    ...over,
  });
  const asked = net.calls.filter((c) => c.url.includes("api.groq.com")).map((c) => JSON.parse(String(c.init!.body)) as { model: string; messages: { content: string }[] });
  return { outcome, lines, calls: net.calls, asked, result: outcome.results[0] as MarketResult };
}

const file = (name: string) => readFile(path.join(directory, name), "utf8");
const kindOf = (system: string) => ["market researcher", "pull facts", "compare", "tag short", "advise"].find((k) => system.includes(k))!;

describe("the Day 0 test from end to end", () => {
  it("reads the market, verifies every claim, counts the voices and meets the bars", async () => {
    const { outcome, result, asked } = await run();

    expect(outcome).toMatchObject({ stopped: null, incomplete: false });
    expect(result.complete).toBe(true);
    expect(result.competitors).toHaveLength(8);
    expect(result.competitors.filter((c) => c.answered)).toHaveLength(7);
    expect(result.competitors.filter((c) => c.read).map((c) => c.name)).toEqual(["Notewell", "Callbird", "Dealscribe", "Pitchpad", "Recapper"]);
    expect(result.competitors[0].domain).toBe("notewell.example.com");

    // Every kept claim has its quote; the invented fact was dropped.
    expect(result.claims.length).toBeGreaterThan(20);
    expect(result.dropped.every((d) => d.reason === "quote_not_found")).toBe(true);
    expect(result.dropped.some((d) => d.text === "An invented fact that no page holds.")).toBe(true);
    // A quote the AI put under the pricing page but that stands on the home page was moved there.
    expect(result.claims.find((c) => c.category === "audience")?.sourceUrl).toBe("https://notewell.example.com/");

    const change = result.claims.find((c) => c.category === "change")!;
    expect(change).toMatchObject({ field: "price", quote: "$19 per user a month", before: { quote: "$15 per user a month" } });
    expect(change.before!.sourceUrl).toContain("https://web.archive.org/web/2025");
    expect(result.history.find((h) => h.competitor === "Notewell")?.status).toBe("changed");
    expect(result.history.find((h) => h.competitor === "Callbird")?.status).toBe("pages did not change");

    const notewell = result.voice.find((v) => v.competitor === "Notewell")!;
    const reviews = notewell.counts.find((c) => c.source === "appstore")!;
    expect(reviews).toMatchObject({ read: 30, tagged: 30, sentiments: { positive: 15, mixed: 0, negative: 15 } });
    expect(reviews.topics.find((t) => t.topic === "price")).toMatchObject({ count: 15, lowStar: 15 });
    expect(reviews.topics.find((t) => t.topic === "price")!.examples).toHaveLength(2);
    expect(result.claims.find((c) => c.category === "voice")?.text).toMatch(/^15 of 30 tagged App Store reviews of Notewell mention (price|ease of use); \d+ of those gave 1 or 2 stars\.$/);
    expect(notewell.counts.find((c) => c.source === "hn")).toMatchObject({ read: 3, tagged: 3 });

    expect(result.passBars.map((b) => b.result)).toEqual(["PASS", "FAIL", "PASS", "PASS", "PASS", "PASS", "OWNER"]);
    // One invented fact in each of five is more than a tenth.
    expect(result.passBars[1].detail).toContain("5 of");

    // Each job went to the model of docs/PRD.md section 7.
    const used = new Set(asked.map((a) => `${kindOf(a.messages[0].content)}: ${a.model}`));
    expect([...used].sort()).toEqual([
      `advise: ${MODELS.gptOss120b}`,
      `advise: ${MODELS.qwen}`,
      `compare: ${MODELS.gptOss120b}`,
      `market researcher: ${MODELS.gptOss120b}`,
      `pull facts: ${MODELS.qwen}`,
      `tag short: ${MODEL_FOR_JOB.tagging}`,
    ]);
  });

  it("writes two sets of ten lessons that all pass, each refused one rewritten once", async () => {
    const { result, asked } = await run();
    const ids = new Set(result.claims.map((c) => c.id));
    for (const set of [result.lessonSets!.A, result.lessonSets!.B]) {
      expect(set).toHaveLength(10);
      for (const lesson of set) {
        expect(lesson.claimIds.filter((id) => ids.has(id)).length).toBeGreaterThanOrEqual(2);
        expect(lesson.text).not.toMatch(/us-c\d|strong brand/i);
      }
    }
    const lessonCalls = asked.filter((a) => a.messages[0].content.includes("advise"));
    expect(lessonCalls).toHaveLength(4);
    // Both writers are given the same evidence.
    expect(lessonCalls.filter((a) => !a.messages[1].content.includes("new lessons")).map((a) => a.messages[1].content)).toEqual(expect.arrayContaining([lessonCalls[0].messages[1].content]));
    expect(new Set(lessonCalls.filter((a) => !a.messages[1].content.includes("new lessons")).map((a) => a.messages[1].content)).size).toBe(1);
  });

  it("keeps which model wrote which set in day0/raw only", async () => {
    const { lines } = await run();
    const state = JSON.parse(await file("raw/us/state.json"));
    // random() gave 0.9, so Set A is the second model's.
    expect(state.steps.blind).toEqual({ A: MODELS.gptOss120b, B: MODELS.qwen });
    const saved = JSON.parse(await file("us.json")) as MarketResult;
    expect(saved.lessonSets!.A[0].text).toContain("second idea");
    expect(saved).not.toHaveProperty("blind");
    expect(JSON.stringify(saved.lessonSets)).not.toMatch(/gpt-oss|qwen/);
    const report = await file("DAY0-REPORT.md");
    const lessons = report.slice(report.indexOf("### Lessons, Set A"), report.indexOf("### The claims"));
    expect(lessons).not.toMatch(/gpt-oss|qwen/);
    expect(lines.join("\n")).not.toMatch(/set [AB].*(gpt-oss|qwen)/i);
  });

  it("writes a report the owner can rate", async () => {
    await run();
    const report = await file("DAY0-REPORT.md");
    expect(report).toContain("| # | Pass bar | Result | Detail |");
    expect(report).toContain("**Are at least 4 of the top 5 you would name here?** [ ] yes  [ ] no");
    expect(report.match(/\[ \] specific {2}\[ \] generic/g)).toHaveLength(20);
    expect(report).toContain("### Lessons, Set B");
    expect(report).toContain("before, ");
    expect(report).toContain("minutes of running");
  });

  it("commits no personal data, no whole page and no key", async () => {
    const { lines } = await run();
    const saved = await file("us.json");
    const everything = saved + (await file("DAY0-REPORT.md")) + (await file("raw/us/state.json")) + (await file("raw/ledger.json")) + lines.join("\n");
    expect(everything).not.toContain("me@mail.example.org");
    expect(everything).not.toContain("invented-key-never-real");
    const result = JSON.parse(saved) as MarketResult;
    for (const claim of result.claims) expect(claim.quote.length).toBeLessThanOrEqual(200);
    expect(saved).not.toContain("Fills your CRM fields");
  });

  it("says in the limits when a page is served in another language", async () => {
    const { result } = await run();
    expect(result.limits).toContainEqual({ what: "Pitchpad", reason: "home page served in German" });
    expect(result.limits.filter((l) => l.reason.includes("served in"))).toHaveLength(1);
    expect(await file("DAY0-REPORT.md")).toContain("home page served in German");
  });

  it("reads a site that turns it away from the web archive, and says so", async () => {
    const { result } = await run({
      override: (url) => (url.hostname.endsWith("notewell.example.com") && url.pathname !== "/robots.txt" ? new Response("no", { status: 403 }) : undefined),
    });
    expect(result.competitors[0]).toMatchObject({ answered: true, read: true });
    expect(result.claims.find((c) => c.competitor === "Notewell" && c.category === "plan")?.sourceUrl).toContain("https://web.archive.org/web/");
    expect(result.limits.some((l) => l.what === "Notewell" && l.reason.includes("web archive"))).toBe(true);
  });

  it("takes up where it stopped: a limit, then --resume", async () => {
    let tagCalls = 0;
    const first = await run({
      override: (_, body) => (body?.messages[0].content.startsWith("You tag") && ++tagCalls > 2 ? jsonResponse({}, 429, { "retry-after": "40000" }) : undefined),
    });
    expect(first.outcome.stopped).toContain("is used up for now");
    expect(first.result.complete).toBe(false);
    expect(first.result.lessonSets).toBeNull();
    expect(await file("DAY0-REPORT.md")).toContain("INCOMPLETE");
    const spent = JSON.parse(await file("raw/ledger.json")).us;

    const second = await run({}, { resume: true });
    expect(second.outcome).toMatchObject({ stopped: null, incomplete: false });
    const kinds = second.asked.map((a) => kindOf(a.messages[0].content));
    // Nothing that was already answered is asked again: every tag request after the second was turned away, all others got through.
    const isTag = (a: (typeof first.asked)[number]) => kindOf(a.messages[0].content) === "tag short";
    const answered = [...first.asked.filter((a) => !isTag(a)), ...first.asked.filter(isTag).slice(0, 2)].map((a) => a.messages[1].content);
    expect(second.asked.map((a) => a.messages[1].content).filter((u) => answered.includes(u))).toEqual([]);
    expect(kinds.filter((k) => k === "market researcher" || k === "pull facts")).toEqual([]);
    expect(kinds.filter((k) => k === "tag short").length).toBeGreaterThan(0);
    // The ledger goes on counting.
    const total = JSON.parse(await file("raw/ledger.json")).us;
    expect(total[MODELS.qwen].calls).toBeGreaterThan(spent[MODELS.qwen].calls);

    const third = await run({}, { resume: true });
    expect(third.asked).toEqual([]);
  });

  it("tries a failed step again on the next run, and keeps going meanwhile", async () => {
    const broken = await run({
      override: (_, body) =>
        body?.messages[0].content.startsWith("You pull facts") && body.messages[1].content.includes("Company: Callbird")
          ? jsonResponse({ choices: [{ message: { content: "not json" } }], usage: { prompt_tokens: 10, completion_tokens: 5 } })
          : undefined,
    });
    expect(broken.outcome).toMatchObject({ stopped: null, incomplete: true });
    expect(broken.result.problems).toEqual([{ what: "facts:callbird.example.com", reason: 'The AI step "page facts for Callbird" failed: the answer was not valid JSON, also on the second try.' }]);
    expect(broken.result.lessonSets!.A).toHaveLength(10);

    const fixed = await run({}, { resume: true });
    expect(fixed.outcome.incomplete).toBe(false);
    expect(fixed.asked.filter((a) => a.messages[0].content.startsWith("You pull facts"))).toHaveLength(1);
    // The evidence grew, so the lessons were written again.
    expect(fixed.asked.some((a) => a.messages[0].content.startsWith("You advise"))).toBe(true);
  });

  it("sends nothing beyond the token cap, and counts every run towards it", async () => {
    const first = await run({ promptTokens: 79_000 });
    expect(first.outcome.stopped).toContain('The token cap for the market "us" would be passed');
    expect(first.asked).toHaveLength(2);
    // A fresh start does not start the count again.
    const second = await run();
    expect(second.outcome.stopped).toContain("token cap");
    expect(second.asked).toEqual([]);
    expect((await readdir(path.join(directory, "raw", "us"))).some((f) => f.startsWith("state-before-"))).toBe(true);
  });

  it("tags only what fits under the market's bar, and says what was left", async () => {
    const { result } = await run({
      override: (_, body) =>
        body?.messages[0].content.startsWith("You tag")
          ? jsonResponse({ choices: [{ message: { content: JSON.stringify({ items: [{ n: 1, topics: ["price"], sentiment: "negative", about: true }] }) } }], usage: { prompt_tokens: 60_000, completion_tokens: 0 } })
          : undefined,
    });
    expect(result.limits.some((l) => l.reason.endsWith("read texts were not tagged"))).toBe(true);
    // Room for the lessons was kept.
    expect(result.lessonSets!.A).toHaveLength(10);
    expect(result.passBars[4].result).toBe("PASS");
  });
});
