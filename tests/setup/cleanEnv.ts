import { beforeEach } from "vitest";

// The tests must not depend on the shell they run in: a key set there (or by a local settings file) is removed before every test.
// A test that wants one sets an invented value itself with vi.stubEnv.
export const CLEARED_VARIABLES = ["GROQ_API_KEY", "TAVILY_API_KEY", "ACCESS_CODE", "OPENROUTER_API_KEY", "ANTHROPIC_API_KEY", "THINKING_PROVIDER", "AI_PROVIDER", "BATTLECARDS_DAILY_CAP"] as const;

function clear() {
  for (const name of CLEARED_VARIABLES) delete process.env[name];
}

clear(); // for code that reads the environment while a test file is being loaded
beforeEach(clear);
