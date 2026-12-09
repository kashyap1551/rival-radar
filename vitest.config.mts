import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Lets tests import with the same "@/..." paths the app uses.
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // Every test starts with no keys in the environment and with the network blocked.
    setupFiles: ["./tests/setup/cleanEnv.ts", "./tests/setup/networkGuard.ts"],
    unstubGlobals: true,
    unstubEnvs: true,
    // The line each AI request logs (src/lib/ai/log.ts) is tested in tests/aiLog.test.ts and left out of every other test's output.
    onConsoleLog: (log) => !/^\{"event":"(ai-call|fault)"/.test(log),
  },
});
