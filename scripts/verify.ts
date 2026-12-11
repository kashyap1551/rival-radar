import { spawnSync } from "node:child_process";
import { GATES, lastLines } from "./verifySummary";

// npm run verify: the five checks before a commit, in order, ONE line each. On the first failure it prints the end of that check's output
// and exits non-zero. The checks run with every key set to empty, whatever the shell or a local settings file says.

const env = { ...process.env, FORCE_COLOR: "0", GROQ_API_KEY: "", TAVILY_API_KEY: "", ACCESS_CODE: "", OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "", THINKING_PROVIDER: "", AI_PROVIDER: "", NEXT_TELEMETRY_DISABLED: "1" };

for (const gate of GATES) {
  let output = "";
  let status: number | null = 0;
  for (const [command, ...args] of gate.commands) {
    const r = spawnSync(command, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, env });
    output += `${r.stdout ?? ""}${r.stderr ?? ""}`;
    status = r.status;
    if (status !== 0) break;
  }
  const result = gate.read(output, status);
  console.log(result.line);
  if (!result.ok) {
    console.log(lastLines(output));
    process.exit(1);
  }
}
console.log("verify OK");
