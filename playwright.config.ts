import { defineConfig } from "@playwright/test";

// The pages in a real browser. The PRODUCTION build is served on port 3300 (3000 is for `npm run dev`), with no keys in the server:
// nothing here can call an AI or a data source. Specs are e2e/*.e2e.ts: vitest only looks in tests/.

const PORT = 3300;
/** An invented code for this server only. It opens nothing that costs anything. */
export const E2E_ACCESS_CODE = "invented-e2e-access-code-000000";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  // On GitHub a failed test is also written as a note on the run, which can be read without signing in; the full log cannot.
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }], ...(process.env.CI ? [["github"] as const] : [])],
  outputDir: "test-results",
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { browserName: "chromium", viewport: { width: 1280, height: 800 } } },
    { name: "phone", use: { browserName: "chromium", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 300_000,
    // Set to empty so that a local settings file cannot hand a real key to the test server. Claude's is an invented word, so that the pages offer what a site with a key offers
    // (RR-40); no step can use it, because every AI route stops first when Groq's key is empty.
    env: { GROQ_API_KEY: "", TAVILY_API_KEY: "", ACCESS_CODE: E2E_ACCESS_CODE, OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "invented-e2e-anthropic-key", THINKING_PROVIDER: "", AI_PROVIDER: "", NEXT_TELEMETRY_DISABLED: "1" },
  },
});
