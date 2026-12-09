import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AiError, createGroqClient } from "@/lib/ai/groq";
import { faultLine } from "@/lib/ai/log";
import { stopped as stoppedResponse } from "@/lib/intake/serve";
import { SETTING_NAMES } from "@/lib/config";
import { AI_SERVICE_UNAVAILABLE } from "@/lib/intake/types";
import { createTavilyClient } from "@/lib/sources/tavily";
import { fakeClock, fakeFetch, jsonResponse } from "./helpers/fakeNet";
import { siteFiles, visitorStrings } from "./helpers/visitorWords";

// RR-23: a visitor never sees developer text: the name of a setting, the path of a source file, or what to change. That goes to the server's log.

/** The name of a setting (GROQ_API_KEY and its like), an env file, or a source file or folder. */
const DEVELOPER = /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b|\.env\b|\bsrc\/|\b[\w-]+\.(?:ts|tsx|mjs|cjs)\b|\bscripts\//;

/** Where such a sentence may stand: each writes to a log or to a script's screen, never to a page. */
const FOR_THE_OWNER = ["src/lib/access/codeRule.ts", "src/lib/ai/log.ts", "src/lib/config.ts"];

describe("no message a visitor can see names a setting or a source file", () => {
  it("knows developer text when it sees it", () => {
    for (const name of SETTING_NAMES) expect(`Check ${name}.`).toMatch(DEVELOPER);
    expect("Change its name in src/lib/ai/models.ts.").toMatch(DEVELOPER);
    expect("Add it to .env.local").toMatch(DEVELOPER);
    expect(AI_SERVICE_UNAVAILABLE).not.toMatch(DEVELOPER);
  });

  it("holds for every sentence in the code that the site runs", () => {
    const named = visitorStrings().filter(({ file, text }) => !FOR_THE_OWNER.includes(file) && DEVELOPER.test(text));
    expect(named.map(({ file, text }) => `${file}: ${text}`)).toEqual([]);
  });

  it("keeps the files that may hold it away from pages: no file of the site asks for the message about a missing setting", () => {
    const asking = siteFiles().filter((file) => file !== "src/lib/config.ts" && readFileSync(file, "utf8").includes("requireSetting"));
    expect(asking).toEqual([]);
  });
});

const KEY = "invented-key-never-real";
const ask = { job: "page_facts", label: "facts", system: "Reply in JSON.", user: "What colour?", schema: z.object({ colour: z.string() }), maxCompletionTokens: 200 } as const;

async function stopped(answer: () => Response) {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const time = fakeClock();
  const client = createGroqClient({ apiKey: KEY, fetcher: fakeFetch(answer, time.clock.now).fetcher, clock: time.clock });
  const error = (await client.chat(ask).catch((e: unknown) => e)) as AiError;
  const lines = log.mock.calls.map(([line]) => String(line));
  log.mockRestore();
  return { error, lines };
}

describe("the faults the visitor is told nothing about", () => {
  it.each([401, 403])("a key Groq refuses (%i): the approved sentence on the page, the setting's name in the log only", async (status) => {
    const { error, lines } = await stopped(() => jsonResponse({ error: { message: `bad key ${KEY}` } }, status));
    expect(error.kind).toBe("refused");
    expect(error.message).toBe(AI_SERVICE_UNAVAILABLE);
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toEqual({ event: "fault", fault: "key_refused", model: "qwen/qwen3.8-27b", status, todo: "Groq refused the key. Check GROQ_API_KEY." });
    expect(lines[0]).not.toContain(KEY);
  });

  it("a model Groq no longer has: the approved sentence on the page, what to change in the log only", async () => {
    const { error, lines } = await stopped(() => jsonResponse({ error: { message: "does not exist", code: "model_not_found" } }, 404));
    expect(error.kind).toBe("model_gone");
    expect(error.message).toBe(AI_SERVICE_UNAVAILABLE);
    expect(JSON.parse(lines[0])).toMatchObject({ fault: "model_gone", model: "qwen/qwen3.8-27b", status: 404, todo: expect.stringContaining("src/lib/ai/models.ts") });
  });

  it("a search key that is refused: no setting's name in the note, and the name in the log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const found = await createTavilyClient({ apiKey: KEY, fetcher: fakeFetch(() => jsonResponse({}, 401)).fetcher }).search("invented");
    expect(found).toEqual({ ok: false, reason: "The search service refused the key." });
    expect(String(log.mock.calls[0][0])).toContain("TAVILY_API_KEY");
    log.mockRestore();
  });

  it("logs the kind of an unexpected error, never its message, when a step stops on one (SILENT-1, RR-25)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = stoppedResponse(new TypeError("the idea the visitor typed"), "brief", 0);
    expect(await response.json()).toMatchObject({ ok: false, kind: "failed", message: "The step failed. Try again." });
    const line = String(log.mock.calls[0][0]);
    expect(JSON.parse(line)).toMatchObject({ event: "fault", fault: "step_crashed", error: "TypeError" });
    expect(line).not.toContain("the idea");
    log.mockRestore();
  });

  it("writes nothing into the log line that was not listed: an unknown model or status is null", () => {
    expect(JSON.parse(faultLine("model_gone", { model: "anything a request said", status: "x" }))).toMatchObject({ model: null, status: null });
  });
});
