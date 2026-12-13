import { optionalSetting } from "../config";
import { providerFor, type AiProvider, type Provider } from "./models";

// The one setting that moves the thinking jobs (RR-15, part B2). Server code and scripts only. It is not a secret.
// THINKING_PROVIDER: "openrouter" moves them to the paid model; unset or anything else is "groq". AI_PROVIDER's switch (below) comes first.

export function thinkingProvider(env: Record<string, string | undefined> = process.env): Provider {
  return env.THINKING_PROVIDER?.trim() === "openrouter" && aiProvider(env) !== "groq" ? "openrouter" : "groq";
}

// AI_PROVIDER (RR-40): the switch that takes Claude out. Left out, empty or "anthropic", each step of a full report runs where src/lib/ai/models.ts says. Anything else (write
// "groq") puts every step on Groq, the thinking jobs too: a mistyped word switches the paid models off, not on. A free brief stays on Groq whatever it says.

export function aiProvider(env: Record<string, string | undefined> = process.env): AiProvider {
  const value = env.AI_PROVIDER?.trim();
  return !value || value === "anthropic" ? "anthropic" : "groq";
}

/** May a visitor be offered "Write battlecards" (RR-40)? Only when that step runs on Claude and Claude's key is set: Groq's cards did not do well enough (CLAUDE-1). */
export function battlecardsOffered(env: Record<string, string | undefined> = process.env): boolean {
  return providerFor("battlecards", "groq", aiProvider(env)) === "anthropic" && optionalSetting("ANTHROPIC_API_KEY", env) !== undefined;
}
