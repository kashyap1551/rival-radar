import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { claudeParams } from "@/lib/ai/anthropic";
import { claudeChoice, MODELS } from "@/lib/ai/models";
import { realServeDeps } from "@/lib/intake/deps";
import { jsonResponse } from "./helpers/fakeNet";

// RR-40, part 3: what a visitor asks for never goes through Anthropic's Batch API, which keeps what it is sent for longer. Batches are for the comparison script only.

const all = (dir: string): string[] => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? all(join(dir, name)) : [join(dir, name)]));

/** The file an import names, or null for a package's. */
function fileOf(from: string, name: string): string | null {
  const base = name.startsWith("@/") ? resolve("src", name.slice(2)) : name.startsWith(".") ? resolve(dirname(from), name) : null;
  if (!base) return null;
  return [`${base}.ts`, `${base}.tsx`, join(base, "index.ts"), base].find((file) => existsSync(file) && statSync(file).isFile()) ?? null;
}

/** Every file the site is built from: everything under src/app, and all that it imports. */
function liveFiles(): string[] {
  const seen = new Set<string>();
  const waiting = all("src/app").filter((file) => /\.tsx?$/.test(file)).map((file) => resolve(file));
  while (waiting.length > 0) {
    const file = waiting.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const [, name] of readFileSync(file, "utf8").matchAll(/(?:from\s+|import\s*\(\s*|^import\s+)["']([^"']+)["']/gm)) {
      const next = fileOf(file, name);
      if (next) waiting.push(next);
    }
  }
  return [...seen].map((file) => file.slice(resolve(".").length + 1));
}

describe("live traffic and the Batch API", () => {
  const live = liveFiles();

  it("follows the imports as far as the file that talks to Anthropic", () => {
    expect(live).toContain("src/lib/ai/anthropicSdk.ts");
    expect(live).toContain("src/lib/battlecards/serve.ts");
  });

  it("reaches no code that sends a batch", () => {
    expect(live).not.toContain("src/lib/eval/claudeBatch.ts");
    const users = live.filter((file) => /\b(claudeBatches\s*\(|createBatchSender\b|messages\.batches\b)/.test(readFileSync(file, "utf8")));
    // The one place that knows how: it is defined there and, as the check above and this list show, called from nowhere on the site.
    expect(users).toEqual(["src/lib/ai/anthropicSdk.ts"]);
    const inSdk = readFileSync("src/lib/ai/anthropicSdk.ts", "utf8").split("export function claudeSender")[1];
    expect(inSdk).not.toContain("batches");
  });

  it("sends the site's own requests to the Messages address", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (input: string | URL | Request) => {
      asked.push(String(input instanceof Request ? input.url : input));
      return jsonResponse({ id: "msg_1", type: "message", role: "assistant", model: MODELS.claudeHaiku, content: [{ type: "text", text: "{}" }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } });
    });
    const send = realServeDeps({ ANTHROPIC_API_KEY: "invented" }).claude!;
    await send(claudeParams({ choice: claudeChoice("lessons", MODELS.claudeHaiku), system: "s", user: "u", maxCompletionTokens: 100 }), 1_000);
    expect(asked).toEqual(["https://api.anthropic.com/v1/messages"]);
  });
});
