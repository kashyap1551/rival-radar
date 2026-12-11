import type { AiProvider, Provider } from "./models";

// The one setting that moves the thinking jobs (RR-15, part B2). Server code and scripts only. It is not a secret.
// THINKING_PROVIDER: "openrouter" moves them to the paid model; unset or anything else is "groq".

export function thinkingProvider(env: Record<string, string | undefined> = process.env): Provider {
  return env.THINKING_PROVIDER?.trim() === "openrouter" ? "openrouter" : "groq";
}

// AI_PROVIDER (RR-39): "anthropic" moves every step of a full report to Claude, which is paid and needs ANTHROPIC_API_KEY; unset or anything else is "groq". It comes before THINKING_PROVIDER.
// A free brief stays on Groq whatever it says.

export function aiProvider(env: Record<string, string | undefined> = process.env): AiProvider {
  return env.AI_PROVIDER?.trim() === "anthropic" ? "anthropic" : "groq";
}
