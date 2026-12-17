import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GROQ_URL } from "@/lib/ai/groq";
import { MODELS } from "@/lib/ai/models";
import { OPENROUTER_URL } from "@/lib/ai/providers";
import { VERDICT_PROMPT } from "@/lib/brief/verdict";
import { buildCases, codeBars, dollarCap, emptyState, liveRefusal, ratingSheet, renderDryRun, renderResults, runThinkingEval, sameEvidence, THINKING_CHECK, worstDollars, type State } from "@/lib/eval/thinking";
import { PROPOSE } from "@/lib/intake/prompts";
import { assembleReport, evidenceOf } from "@/lib/report/assemble";
import { evidenceItems } from "@/lib/report/evidence";
import { parseReportFile } from "@/lib/report/file";
import { dropRepeats, LESSONS_PROMPT, REPEATS_ANOTHER } from "@/lib/report/lessons";
import type { Report } from "@/lib/report/types";
import { SAMPLES, sampleFile } from "@/lib/samples/list";
import { createWebsiteReader } from "@/lib/sources/website";
import { fakeClock, fakeFetch, htmlResponse, jsonResponse, textResponse } from "./helpers/fakeNet";
import { LESSONS, readRun } from "./helpers/reportRun";

// RR-15, part D: the test of the paid model, run on an invented network. No call is made, nothing is spent and no key is real.

const run = { ...readRun(), evidence: { ...readRun().evidence!, lessons: LESSONS } };
const published: Report = assembleReport(run);
const cases = () => buildCases(() => run, () => published);

describe("before a live run", () => {
  it("refuses without RR_OPENROUTER_GO=yes and both keys", () => {
    const keys = { OPENROUTER_API_KEY: "invented", GROQ_API_KEY: "invented" };
    expect(liveRefusal(keys)).toContain("RR_OPENROUTER_GO=yes");
    expect(liveRefusal({ ...keys, RR_OPENROUTER_GO: "true" })).toContain("costs money");
    expect(liveRefusal({ RR_OPENROUTER_GO: "yes" })).toBe("OWNER: add OPENROUTER_API_KEY and GROQ_API_KEY to .env.local.");
    expect(liveRefusal({ RR_OPENROUTER_GO: "yes", GROQ_API_KEY: "invented" })).toBe("OWNER: add OPENROUTER_API_KEY to .env.local.");
    expect(liveRefusal({ ...keys, RR_OPENROUTER_GO: "yes" })).toBeNull();
  });

  it("takes a lesson case only when the rebuilt evidence is the published sample's", () => {
    const items = evidenceItems(evidenceOf(run));
    expect(sameEvidence(items, published)).toBe(true);
    expect(sameEvidence(items.slice(1), published)).toBe(false);
    expect(sameEvidence(items.map((i, n) => (n === 0 ? { ...i, text: "Something else." } : i)), published)).toBe(false);
    expect(sameEvidence(items.map((i) => ({ ...i, support: "" })), published)).toBe(false);
    expect(cases().lessons).toHaveLength(3);
    expect(cases().problems).toEqual([]);
    const missing = buildCases(() => null, () => published);
    expect(missing.lessons).toEqual([]);
    expect(missing.problems).toHaveLength(3);
    expect(missing.verdicts).toHaveLength(3);
  });

  it("prints the plan and the estimates without sending anything", () => {
    const text = renderDryRun(cases(), emptyState());
    expect(text).toContain("dry run: nothing is sent");
    expect(text).toContain("Cases: 3 lessons, 4 proposals, 3 verdicts.");
    expect(text).toMatch(/Dollar estimate: about \$\d+\.\d\d\./);
    expect(text).toMatch(/Token estimate, one ask for each case: about \d+ in and \d+ out/);
    expect(text).toContain("The cap is $1.00");
    expect(text).toContain("Bar 1, dropped lessons: in each market the checks may drop at most 1 more than the saved Qwen lessons lose.");
    expect(text).toContain(`L1: as saved ${published.lessons.length} shown, 1 dropped; today ${published.lessons.length} shown, 1 dropped; Sonnet may drop at most 2.`);
    expect(text).toContain("    dropped as saved: it cites fewer than 2 ids from the list");
  });
});

// RR-15b: the line the reviewer added to bar 1 before any call.
describe("bar 1, the dropped lessons", () => {
  const shown = LESSONS.lessons;
  const answered = (dropped: number, checkNote: string | null = null): State => ({
    ...emptyState(),
    lessons: { L1: { ...LESSONS, checkNote, rejected: Array.from({ length: dropped }, (_, i) => ({ text: `Dropped ${i}.`, reasons: ["it repeats another lesson"] })) } },
  });
  const bar = (state: State, from = cases()) => codeBars(from, state).find((b) => b.id === "L1 dropped")!;

  it("allows one more dropped lesson than the saved run, and not two more", () => {
    expect(published.sources.lessonsDropped).toHaveLength(1);
    expect(bar(answered(2))).toEqual({ id: "L1 dropped", pass: true, why: `Sonnet: ${shown.length} shown, 2 dropped; saved Qwen run under today's code checks: ${published.lessons.length} shown, 1 dropped (at most 2 may be dropped)` });
    expect(bar(answered(3)).pass).toBe(false);
  });

  it("fails when the saved sample records no count, when the lesson check was not made, and when the case was not run", () => {
    const silent: Report = { ...published, lessons: [], sources: { ...published.sources, lessonsDropped: [] } };
    const unknown = buildCases(() => run, () => silent);
    expect(bar(answered(0), unknown)).toMatchObject({ pass: false, why: expect.stringContaining("checks: not known (nothing to compare with)") });
    expect(renderDryRun(unknown, emptyState())).toContain("L1: as saved 0 shown, not known dropped; today not known; so this line FAILS.");
    expect(bar(answered(0, "not made")).pass).toBe(false);
    expect(bar(emptyState())).toEqual({ id: "L1 dropped", pass: false, why: "not run" });
  });

  it("writes the counts and PASS or FAIL in the result", () => {
    const results = renderResults(cases(), answered(3), { searched: false, stopped: null, at: "2026-12-08" });
    expect(results).toContain(`| L1 dropped | FAIL | Sonnet: ${shown.length} shown, 3 dropped; saved Qwen run under today's code checks: ${published.lessons.length} shown, 1 dropped (at most 2 may be dropped) |`);
    expect(results).toContain(`| ${published.lessons.length} shown, 1 dropped | ${published.lessons.length} shown, 1 dropped | | |`);
  });
});

// RR-15c: both writers face the same code checks, so the saved lessons are counted again through today's.
describe("bar 1's baseline, recounted", () => {
  // A sample saved before today's checks: it shows a lesson that makes the same point as another, and one whose number no entry writes.
  const [first] = published.lessons;
  const old: Report = {
    ...published,
    lessons: [...published.lessons, { ...first, id: "l8", text: "Acme's reviews are about bugs, so fix them." }, { id: "l9", kind: "avoid", text: "Do not charge $999 as Acme does.", claimIds: ["c001", "c003"] }],
  };
  const recounted = () => buildCases(() => run, () => old);
  const dropped = (n: number): State => ({ ...emptyState(), lessons: { L1: { ...LESSONS, rejected: Array.from({ length: n }, (_, i) => ({ text: `Dropped ${i}.`, reasons: ["x"] })) } } });

  it("is what today's code checks leave, not what was saved", () => {
    expect(old.sources.lessonsDropped).toHaveLength(1);
    expect(recounted().lessons[0].baseline).toEqual({
      shown: published.lessons.length,
      dropped: [
        { when: "as saved", id: null, reasons: ["it cites fewer than 2 ids from the list"] },
        { when: "today", id: "l9", reasons: ["the number 999 is not written in any entry it cites"] },
        { when: "today", id: "l8", reasons: [REPEATS_ANOTHER] },
      ],
    });
    // As saved, 2 would be the most. Recounted, it is 4.
    const bar = (n: number) => codeBars(recounted(), dropped(n)).find((b) => b.id === "L1 dropped")!;
    expect(bar(4).pass).toBe(true);
    expect(bar(5).pass).toBe(false);
  });

  it("is printed by the dry run, with the check that dropped each lesson", () => {
    const text = renderDryRun(recounted(), emptyState());
    expect(text).toContain(`L1: as saved ${old.lessons.length} shown, 1 dropped; today ${published.lessons.length} shown, 3 dropped; Sonnet may drop at most 4.`);
    expect(text).toContain("    dropped today (l9): the number 999 is not written in any entry it cites");
    expect(text).toContain(`    dropped today (l8): ${REPEATS_ANOTHER}`);
  });

  it("finds no repeated point in the three published samples (THINKING-1.md found one in the US sample as it was before RR-62 made it again)", () => {
    const repeats = SAMPLES.map((sample) => {
      const read = parseReportFile(readFileSync(`public${sampleFile(sample.id)}`, "utf8"));
      if (!read.ok) throw new Error(read.message);
      return dropRepeats(read.report.lessons).dropped.map((l) => l.id);
    });
    expect(repeats).toEqual([[], [], []]);
  });
});

describe("the money", () => {
  it("does not send a request that could take the spend past $1.00", () => {
    let spent = 0;
    const cap = dollarCap(() => spent);
    const parts = { input: 4_000, output: 5_500 };
    expect(worstDollars(parts.input, parts.output)).toBeCloseTo((5_700 * 2 + 5_500 * 10) / 1_000_000, 9);
    cap.reserve(9_500, MODELS.sonnet, parts)();
    spent = 0.95;
    expect(() => cap.reserve(9_500, MODELS.sonnet, parts)).toThrow("The cap of $1.00 could be passed");
    // Groq's free requests are not held.
    expect(() => cap.reserve(1_000_000, MODELS.gptOss20b, { input: 900_000, output: 100_000 })).not.toThrow();
    spent = 0;
    // $0.0664 at worst for each: 15 fit under $1.00, a 16th would not.
    const held = Array.from({ length: 15 }, () => cap.reserve(9_500, MODELS.sonnet, parts));
    expect(() => cap.reserve(9_500, MODELS.sonnet, parts), "requests still out count too").toThrow();
    for (const release of held) release();
  });
});

const GOOD = "Neither Acme nor Bolt hides its price, so a clear one will not stand out alone.";
const PRODUCTS = ["Apollo", "Splitwise", "Vyapar", "Delta", "Echo", "Fern", "Golf", "Hotel"];
const proposals = { competitors: PRODUCTS.map((name) => ({ company: `${name} Inc`, product: name, domain: `${name.toLowerCase()}.example.com`, productPage: `https://${name.toLowerCase()}.example.com/`, reason: `${name} sells something near.` })) };

function world(paid?: () => Response) {
  const time = fakeClock();
  const reply = (content: object, usage = { prompt_tokens: 3_000, completion_tokens: 700 }) => jsonResponse({ choices: [{ message: { content: JSON.stringify(content) }, finish_reason: "stop" }], usage });
  const net = fakeFetch((url, init) => {
    if (url === OPENROUTER_URL) {
      if (paid) return paid();
      const system = (JSON.parse(String(init?.body)) as { messages: { content: string }[] }).messages[0].content;
      if (system === LESSONS_PROMPT.system) return reply({ lessons: LESSONS.lessons.map((l) => ({ kind: l.kind, text: l.text, claim_ids: l.claimIds })) });
      if (system === VERDICT_PROMPT) return reply({ verdict: GOOD });
      expect(system).toBe(PROPOSE.system);
      return reply(proposals);
    }
    if (url === GROQ_URL) return reply({ checks: Array.from({ length: 10 }, (_, i) => ({ n: i + 1, answer: "yes" })) }, { prompt_tokens: 900, completion_tokens: 80 });
    if (url.endsWith("/robots.txt")) return textResponse("User-agent: *\nAllow: /\n");
    return htmlResponse(`<html><head><title>${new URL(url).hostname}</title></head><body><h1>Plans</h1><p>Plans and prices.</p></body></html>`);
  }, time.clock.now);
  const web = createWebsiteReader({ fetcher: net.fetcher, clock: time.clock, resolver: async () => ["93.184.216.34"], minIntervalMs: 0 });
  const saved: State[] = [];
  const deps = { groqKey: "invented-groq", openrouterKey: "invented-openrouter", fetcher: net.fetcher, clock: time.clock, web, appStore: null, tavily: null };
  const asked = (url: string) => net.calls.filter((c) => c.url === url);
  return { deps, saved, asked, save: (state: State) => void saved.push(structuredClone(state)) };
}

describe("the run", () => {
  it("asks every case once, writes down each call, and asks nothing again when it is run a second time", async () => {
    const w = world();
    const first = await runThinkingEval({ cases: cases(), deps: w.deps, state: emptyState(), save: w.save });
    expect(first.stopped).toBeNull();
    const { state } = first;
    expect(Object.keys(state.lessons)).toEqual(["L1", "L2", "L3"]);
    expect(Object.keys(state.proposals)).toEqual(["P1", "P2", "P3", "P4"]);
    expect(Object.keys(state.verdicts)).toEqual(["V1", "V2", "V3"]);
    expect(state.verdicts.V1.verdict).toBe(GOOD);
    const paidCalls = state.calls.filter((c) => c.model === MODELS.sonnet);
    expect(paidCalls.length).toBe(w.asked(OPENROUTER_URL).length);
    expect(state.spentDollars).toBeCloseTo((paidCalls.length * (3_000 * 2 + 700 * 10)) / 1_000_000, 9);
    expect(paidCalls[0]).toMatchObject({ case: "L1", step: "lessons", tokensIn: 3_000, tokensOut: 700 });
    // The lesson check stays on Groq and costs nothing.
    expect(state.calls.filter((c) => c.model === MODELS.gptOss20b).every((c) => c.dollars === 0)).toBe(true);
    expect(w.saved.at(-1)!.spentDollars).toBe(state.spentDollars);

    const again = world();
    const second = await runThinkingEval({ cases: cases(), deps: again.deps, state: structuredClone(state), save: again.save });
    expect(second.stopped).toBeNull();
    expect(again.asked(OPENROUTER_URL)).toHaveLength(0);
    expect(second.state.spentDollars).toBe(state.spentDollars);
  });

  it("sends nothing to the paid model once the cap could be passed", async () => {
    const w = world();
    const result = await runThinkingEval({ cases: cases(), deps: w.deps, state: { ...emptyState(), spentDollars: 0.999 }, save: w.save });
    expect(result.stopped).toContain("The cap of $1.00 could be passed");
    expect(w.asked(OPENROUTER_URL)).toHaveLength(0);
    expect(codeBars(cases(), result.state).every((bar) => !bar.pass && bar.why === "not run")).toBe(true);
  });

  it("stops at a spent credit, after one request", async () => {
    const w = world(() => jsonResponse({ error: { code: 402 } }, 402));
    const result = await runThinkingEval({ cases: cases(), deps: w.deps, state: emptyState(), save: w.save });
    expect(result.stopped).toBe("The AI credits for this site are used up for now. Try again later.");
    expect(w.asked(OPENROUTER_URL)).toHaveLength(1);
  });

  it("goes on to the next case after a lost request, counts it as spent, and may ask that case again", async () => {
    let n = 0;
    const lost = world();
    const inner = lost.deps.fetcher;
    const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input) === OPENROUTER_URL && n++ === 0) throw new TypeError("fetch failed");
      return inner(input, init);
    }) as typeof fetch;
    const result = await runThinkingEval({ cases: cases(), deps: { ...lost.deps, fetcher }, state: emptyState(), save: lost.save });
    expect(result.stopped).toBeNull();
    expect(Object.keys(result.state.lessons)).toEqual(["L2", "L3"]);
    expect(result.state.calls[0]).toMatchObject({ case: "L1", stopped: "unavailable" });
    expect(result.state.calls[0].dollars).toBeGreaterThan(0);
    expect(codeBars(cases(), result.state)[0]).toEqual({ id: "L1", pass: false, why: "not run" });
  });
});

describe("the files", () => {
  it("mixes both writers' lessons under neutral labels, keeps the key apart, and keeps their words out of the committed result", async () => {
    const w = world();
    const { state } = await runThinkingEval({ cases: cases(), deps: w.deps, state: emptyState(), save: w.save });
    // The invented "Sonnet" lessons are told apart from the saved ones by their words.
    state.lessons.L1.lessons = state.lessons.L1.lessons.map((l) => ({ ...l, text: `SONNET ${l.text}` }));
    state.verdicts.V1 = { verdict: "A sentence only the sheet may hold.", refused: [] };
    const { sheet, key } = ratingSheet(cases(), state);
    const first = Object.entries(key).filter(([, v]) => v.case === "L1");
    expect(first.map(([label]) => label)).toEqual(first.map((_, i) => `A${i + 1}`));
    expect(first.filter(([, v]) => v.from === "saved")).toHaveLength(published.lessons.length);
    expect(first.filter(([, v]) => v.from === "sonnet")).toHaveLength(state.lessons.L1.lessons.length);
    for (const lesson of [...published.lessons, ...state.lessons.L1.lessons]) expect(sheet).toContain(lesson.text);
    expect(sheet).not.toMatch(/"from"|\bsaved\b|\bqwen\b/i);
    expect(sheet).toContain("A sentence only the sheet may hold.");

    const results = renderResults(cases(), state, { searched: false, stopped: null, at: "2026-12-08" });
    for (const lesson of [...published.lessons, ...state.lessons.L1.lessons]) expect(results).not.toContain(lesson.text);
    expect(results).not.toContain("A sentence only the sheet may hold.");
    expect(results).not.toContain(GOOD);
    for (const claim of published.claims) expect(results).not.toContain(claim.quote);
    expect(results).toContain("apollo.example.com");
    expect(results).toContain(`of $${THINKING_CHECK.capDollars.toFixed(2)}`);
    expect(THINKING_CHECK.dir.startsWith(".cache/")).toBe(true);
  });
});
