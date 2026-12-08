import type { Provider } from "./models";

// The one setting that moves the thinking jobs (RR-15, part B2). Server code and scripts only. It is not a secret.
// THINKING_PROVIDER: "openrouter" moves them to the paid model; unset or anything else is "groq".

export function thinkingProvider(env: Record<string, string | undefined> = process.env): Provider {
  return env.THINKING_PROVIDER?.trim() === "openrouter" ? "openrouter" : "groq";
}
