import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCESS_HEADER } from "@/lib/access/header";
import { AiError, GROQ_URL, type GroqClient } from "@/lib/ai/groq";
import { MODELS } from "@/lib/ai/models";
import { OPENROUTER_URL } from "@/lib/ai/providers";
import { buildBrief } from "@/lib/brief/brief";
import { handleVerdict, VERDICT_DEADLINE_MS, VERDICT_ROUTE_SECONDS } from "@/lib/brief/serve";
import { briefLines, checkVerdict, isOneSentence, shownVerdict, VERDICT_MAX_WORDS, wordCount, writeVerdict } from "@/lib/brief/verdict";
import type { ServeDeps } from "@/lib/intake/serve";
import { assembleReport } from "@/lib/report/assemble";
import { exportReportJson, parseReportFile } from "@/lib/report/file";
import type { Report } from "@/lib/report/types";
import { fakeClock, fakeFetch, jsonResponse } from "./helpers/fakeNet";
import { readRunWithOfferAndSelling } from "./helpers/reportRun";

// RR-15, part C: the brief's one-line verdict. Every company here is invented; no call is made.

const report: Report = assembleReport(readRunWithOfferAndSelling());
const lines = briefLines(report);

/** Two companies, both in the lines; the numbers 1, 2 and $108 are theirs. */
const GOOD = "Bolt starts at $108 a year and Acme at $228, and only 1 of 2 offers a free trial.";

describe("the brief's own lines", () => {
  it("are what the brief shows: the headline, the cards, the table and the map, with the idea and the countries", () => {
    const brief = buildBrief(report);
    expect(lines.slice(0, 3)).toEqual([`The idea: ${report.idea}`, "Countries: United States", brief.headline]);
    for (const card of brief.cards) expect(lines.some((line) => line.startsWith(`${card.title}: ${card.value}`))).toBe(true);
    for (const row of brief.rows) expect(lines.some((line) => line.startsWith(`${row.name}.`))).toBe(true);
    // Nothing of the report that the brief does not show: no quote, no address.
    const text = lines.join("\n");
    expect(text).not.toContain("https://");
    for (const claim of report.claims) if (claim.quote !== claim.text) expect(text).not.toContain(claim.quote);
    expect(text).not.toContain("..");
  });
});

describe("the check", () => {
  it("lets a sentence made of the lines through", () => {
    expect(checkVerdict(GOOD, lines)).toEqual([]);
    expect(checkVerdict("Neither Acme nor Bolt publishes a price below $108 a year.", lines)).toEqual([]);
    expect(checkVerdict("One clear price could stand out: Acme's entry price is $228 a year.", lines)).toEqual([]);
    expect(checkVerdict("Two competitors publish a price, from $108 to $228 a year.", lines)).toEqual([]);
  });

  it("refuses a name the brief does not have", () => {
    for (const sentence of ["Zephyr starts at $108 a year.", "Bolt is cheaper than FreshBooks at $108 a year.", "Undercut Acme, as quickbooks.com does, at $108 a year."]) {
      expect(checkVerdict(sentence, lines), sentence).toEqual([expect.stringContaining("which the lines do not have")]);
    }
  });

  it("refuses a number the lines do not have, however it is written", () => {
    for (const [sentence, number] of [
      ["Bolt starts at $99 a year.", "99"],
      ["Acme and Bolt leave a gap under $5k a year.", "5000"],
      ["Seven competitors publish a price.", "7"],
      ["Half of them charge 40% more than Bolt.", "40"],
    ]) {
      expect(checkVerdict(sentence, lines), sentence).toEqual([`the lines do not have the number ${number}`]);
    }
  });

  it("refuses a phrase that fits any company", () => {
    expect(checkVerdict("Focus on user experience to beat Acme and Bolt.", lines)).toEqual([expect.stringContaining('"focus on user experience"')]);
  });

  it(`refuses more than ${VERDICT_MAX_WORDS} words, and more than one sentence`, () => {
    const thirty = `${Array.from({ length: 29 }, () => "price").join(" ")} Acme.`;
    expect(wordCount(thirty)).toBe(30);
    expect(checkVerdict(thirty, lines)).toEqual([]);
    expect(checkVerdict(`Then ${thirty}`, lines)).toEqual(["it has 31 words, and at most 30 are allowed"]);
    expect(checkVerdict("Bolt starts at $108 a year. Acme starts at $228.", lines)).toEqual(["it is not one sentence"]);
    expect(checkVerdict("Bolt starts at $108 a year\nAcme starts at $228", lines)).toEqual(["it is not one sentence"]);
    expect(isOneSentence("Price below Acme, e.g. at $108 a year, vs. $228.")).toBe(true);
    expect(isOneSentence("Bolt charges $108.50 a year.")).toBe(true);
    expect(checkVerdict("  ", lines)).toEqual(["it is empty"]);
  });
});

/** A stand-in for the client: one answer for each ask. */
function fakeAi(answers: (string | Error)[]) {
  const asked: { job: string; user: string; system: string }[] = [];
  let next = 0;
  const ai = {
    chat: async (request: { job: string; user: string; system: string }) => {
      asked.push(request);
      const answer = answers[next++];
      if (answer instanceof Error) throw answer;
      return { data: { verdict: answer }, model: MODELS.qwen, attempts: 1 };
    },
  } as unknown as Pick<GroqClient, "chat">;
  return { ai, asked };
}

describe("writing it", () => {
  it("keeps a sentence that passes, after one ask, with the lines and nothing else", async () => {
    const w = fakeAi([GOOD]);
    expect(await writeVerdict({ ai: w.ai, mode: "full", lines })).toEqual({ verdict: GOOD, refused: [] });
    expect(w.asked).toHaveLength(1);
    expect(w.asked[0].job).toBe("brief_verdict");
    expect(w.asked[0].user).toBe(`Lines:\n${lines.map((line) => `- ${line}`).join("\n")}`);
  });

  it("asks once more naming what failed", async () => {
    const w = fakeAi(["Bolt starts at $99 a year.", GOOD]);
    const result = await writeVerdict({ ai: w.ai, mode: "brief", lines });
    expect(result).toEqual({ verdict: GOOD, refused: [["the lines do not have the number 99"]] });
    expect(w.asked.map((a) => a.job)).toEqual(["free_brief", "free_brief"]);
    expect(w.asked[1].user).toContain("Your last sentence was refused: the lines do not have the number 99.");
  });

  it("shows no line after two refusals, and the brief stays whole", async () => {
    const w = fakeAi(["Bolt starts at $99 a year.", "Zephyr is cheaper.", GOOD]);
    const result = await writeVerdict({ ai: w.ai, mode: "full", lines });
    expect(result.verdict).toBeNull();
    expect(result.refused).toHaveLength(2);
    expect(w.asked).toHaveLength(2);
    const without = { ...report, verdict: result.verdict };
    expect(shownVerdict(without)).toBeNull();
    expect(buildBrief(without)).toEqual(buildBrief(report));
  });

  it("passes on a first ask that cannot be made, and gives up quietly on a second one", async () => {
    await expect(writeVerdict({ ai: fakeAi([new AiError("capacity", "busy", 9_000)]).ai, mode: "full", lines })).rejects.toMatchObject({ kind: "capacity" });
    expect(await writeVerdict({ ai: fakeAi(["Zephyr is cheaper.", new AiError("capacity", "busy", 9_000)]).ai, mode: "full", lines })).toMatchObject({ verdict: null });
    expect(await writeVerdict({ ai: fakeAi([new AiError("invalid_answer", "no")]).ai, mode: "full", lines })).toEqual({ verdict: null, refused: [] });
  });

  it("is never shown unchecked: a saved line that fails the check is hidden, from a file too", () => {
    expect(shownVerdict({ ...report, verdict: GOOD })).toBe(GOOD);
    expect(shownVerdict({ ...report, verdict: "Zephyr is cheaper." })).toBeNull();
    expect(shownVerdict(report)).toBeNull();
    const read = parseReportFile(exportReportJson({ ...report, verdict: "Acme charges $999 a year." }, new Date(0)));
    expect(read).toMatchObject({ ok: true, report: { verdict: "Acme charges $999 a year." } });
    expect(read.ok && shownVerdict(read.report)).toBeNull();
  });
});

describe("the route", () => {
  const CODE = "invented-access-code-for-tests-0000";
  const post = (code: string | null, body: unknown = { lines, usedTokens: 0 }) => new Request("http://localhost/api/run/verdict", { method: "POST", headers: { "Content-Type": "application/json", ...(code ? { [ACCESS_HEADER]: code } : {}) }, body: JSON.stringify(body) });
  function world(over: Partial<ServeDeps> = {}) {
    const time = fakeClock();
    const net = fakeFetch(() => jsonResponse({ choices: [{ message: { content: JSON.stringify({ verdict: GOOD }) }, finish_reason: "stop" }], usage: { prompt_tokens: 600, completion_tokens: 40 } }), time.clock.now);
    const deps = { accessCode: CODE, groqKey: "invented-groq-key", openrouterKey: "invented-openrouter-key", thinking: "openrouter", tavilyKey: undefined, web: {}, clock: time.clock, fetcher: net.fetcher, ...over } as unknown as ServeDeps;
    return { deps, calls: net.calls };
  }

  it("asks the paid model for a full report, Groq for a free brief, and Groq for both while the setting is groq", async () => {
    for (const [code, thinking, url, model] of [
      [CODE, "openrouter", OPENROUTER_URL, MODELS.sonnet],
      [null, "openrouter", GROQ_URL, MODELS.gptOss120b],
      [CODE, "groq", GROQ_URL, MODELS.qwen],
      [null, "groq", GROQ_URL, MODELS.gptOss120b],
    ] as const) {
      const w = world({ thinking });
      const response = await handleVerdict(post(code), w.deps);
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ ok: true, mode: code ? "full" : "brief", result: { verdict: GOOD }, tokens: 640 });
      expect(w.calls.map((c) => [c.url, JSON.parse(String(c.init?.body)).model]), `${code} ${thinking}`).toEqual([[url, model]]);
    }
  });

  it("refuses a body it cannot use, keeps the report's cap, and lives as long as its route file says", async () => {
    expect((await handleVerdict(post(CODE, { lines: [] }), world().deps)).status).toBe(400);
    expect((await handleVerdict(post(CODE, { lines: Array.from({ length: 61 }, () => "x") }), world().deps)).status).toBe(400);
    const capped = world();
    const response = await handleVerdict(post(null, { lines, usedTokens: 29_900 }), capped.deps);
    expect(await response.json()).toMatchObject({ ok: false, kind: "cap" });
    expect(capped.calls).toHaveLength(0);
    expect(VERDICT_DEADLINE_MS).toBeLessThan(VERDICT_ROUTE_SECONDS * 1000);
    expect(readFileSync("src/app/api/run/verdict/route.ts", "utf8")).toContain(`export const maxDuration = ${VERDICT_ROUTE_SECONDS};`);
  });
});
