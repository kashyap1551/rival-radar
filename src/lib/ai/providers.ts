import { MODELS, PROVIDER_OF_MODEL, reasoningSettings, type GroqModelId, type ModelId, type Provider, type ReasoningEffort } from "./models";

// The providers of the one client, and what each model costs. Groq and OpenRouter (RR-15, part B) take the same kind of chat request, written here. Claude (RR-39) is asked
// in its own way (anthropic.ts). Pure: no network, no key.
//
// OpenRouter's parameters were checked against its own pages on 2026-12-08 (docs/DECISIONS.md, RR-15): https://openrouter.ai/docs/guides/routing/provider-selection,
// /docs/guides/features/zdr, /docs/api-reference/errors, /docs/guides/best-practices/reasoning-tokens, and its public lists of the model's endpoints. The two endpoints of
// anthropic/claude-sonnet-5.5 with Zero Data Retention (Google and Amazon Bedrock) list `max_tokens`, `response_format` and `reasoning`, and neither lists `temperature` or
// `max_completion_tokens`: with "only providers that support every parameter", one of those would route nowhere.

export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export const PROVIDER_NAME: Record<Provider, string> = { groq: "Groq", openrouter: "OpenRouter", anthropic: "Claude" };
/** Where a chat request goes. Claude is not here: its SDK knows its own address. */
export const PROVIDER_URL: Record<Exclude<Provider, "anthropic">, string> = { groq: GROQ_URL, openrouter: OPENROUTER_URL };

/** Every request to OpenRouter carries these three (RR-15, part B4): only Zero Data Retention endpoints, no provider that collects data, only providers that support every parameter sent. */
export const OPENROUTER_PRIVACY = { data_collection: "deny", zdr: true, require_parameters: true } as const;

/** The keys the body of an OpenRouter request may have. Nothing else is sent. */
export const OPENROUTER_BODY_KEYS = ["model", "messages", "max_tokens", "response_format", "reasoning", "provider"] as const;

/**
 * Room for the model's thinking, added to the answer's own limit. Sonnet 5.5 cannot be asked not to think ("mandatory" in OpenRouter's list of models), its thinking is counted in
 * `max_tokens` and billed as output, and an answer that is cut off is asked for again and billed again. It is a ceiling: what is not used is not billed.
 */
export const OPENROUTER_THINKING_ROOM = 2_000;

/**
 * US dollars per million tokens. OpenRouter's was read on 2026-12-08 at https://openrouter.ai/anthropic/claude-sonnet-5.5 (RR-15, part A4); Claude's on 2026-12-11 at
 * https://platform.claude.com/docs/en/about-claude/pricing. Haiku's price is the one for a prompt of up to 100,000 tokens, and the client sends no longer one. Groq's free plan
 * costs nothing.
 */
export const PRICES: Partial<Record<ModelId, { input: number; output: number }>> = {
  [MODELS.sonnet]: { input: 2, output: 10 },
  [MODELS.claudeHaiku]: { input: 0.1, output: 0.5 },
  [MODELS.claudeSonnet]: { input: 2, output: 10 },
};

/** What the tokens cost, in dollars: an estimate from the prices above, not a bill. 0 for a model with no price. */
export function dollarsOf(model: ModelId, promptTokens: number, completionTokens: number): number {
  const price = PRICES[model];
  return price ? (promptTokens * price.input + completionTokens * price.output) / 1_000_000 : 0;
}

/** The most tokens the answer of a request may take: the step's own limit, and on OpenRouter the room for thinking too. */
export const outputLimit = (model: ModelId, maxCompletionTokens: number): number => maxCompletionTokens + (PROVIDER_OF_MODEL[model] === "openrouter" ? OPENROUTER_THINKING_ROOM : 0);

export type Message = { role: "system" | "user"; content: string };

/** The body of one request, with the provider's own settings. Both ask for a JSON object; the answer is checked against the step's schema. */
export function requestBody(model: ModelId, messages: Message[], maxCompletionTokens: number, effort?: ReasoningEffort): object {
  const json = { type: "json_object" };
  if (PROVIDER_OF_MODEL[model] === "openrouter") {
    return {
      model,
      messages,
      max_tokens: outputLimit(model, maxCompletionTokens),
      response_format: json,
      // As little thinking as the model allows, and none of it sent back.
      reasoning: { effort: effort === "medium" ? "medium" : "low", exclude: true },
      provider: OPENROUTER_PRIVACY,
    };
  }
  return { model, messages, temperature: 0.2, max_completion_tokens: maxCompletionTokens, response_format: json, ...reasoningSettings(model as GroqModelId, effort) };
}
