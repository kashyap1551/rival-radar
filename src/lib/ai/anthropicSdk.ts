import Anthropic from "@anthropic-ai/sdk";
import type { Fetcher } from "../sources/http";
import type { ClaudeReply, ClaudeSender } from "./anthropic";

// The one file that talks to Anthropic, through its own SDK (RR-39). Server code and scripts only: nothing the browser loads may import it. The key is handed in; the SDK is told
// to look for no other, to try nothing twice (the client does its own waiting) and to write nothing to the log.

export const ANTHROPIC_API_URL = "https://api.anthropic.com";

/** The seconds Claude asks us to wait, in milliseconds, or null. */
function retryAfter(headers: Headers | undefined): number | null {
  const seconds = Number(headers?.get("retry-after"));
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds * 1000) : null;
}

export function anthropicClient(apiKey: string, fetcher?: Fetcher): Anthropic {
  return new Anthropic({ apiKey, authToken: null, baseURL: ANTHROPIC_API_URL, maxRetries: 0, logLevel: "off", fetch: fetcher ?? ((input, init) => fetch(input, init)) });
}

export function claudeSender(apiKey: string, fetcher?: Fetcher): ClaudeSender {
  const client = anthropicClient(apiKey, fetcher);
  return async (params, timeoutMs): Promise<ClaudeReply> => {
    try {
      const message = await client.messages.create(params, { timeout: timeoutMs });
      const text = message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
      const { usage } = message;
      return {
        ok: true,
        text,
        stopReason: message.stop_reason,
        tokensIn: usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0),
        tokensOut: usage.output_tokens,
      };
    } catch (error) {
      if (!(error instanceof Anthropic.APIError) || typeof error.status !== "number") return { ok: false, status: null, retryAfterMs: null, billing: false };
      const status: number = error.status;
      // A spent balance arrives as 402, or as a 400 whose own words name the credit balance or the spend limit.
      const billing = status === 402 || (status === 400 && /credit balance|spend limit/i.test(error.message));
      return { ok: false, status, retryAfterMs: retryAfter(error.headers), billing };
    }
  };
}
