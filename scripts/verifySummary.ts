// How `npm run verify` (scripts/verify.ts) reads what the tools print. Pure text in, a verdict and one line out.
// Pattern copied from Career Co-pilot.

export const TAIL_LINES = 40; // how much of a failed gate's output is shown

export type GateResult = { ok: boolean; line: string };

const stripColour = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, "");

export function lastLines(output: string, count = TAIL_LINES): string {
  return output.replace(/\s+$/, "").split("\n").slice(-count).join("\n");
}

// tsc and the build say nothing we need beyond their exit code.
export function plainGate(name: "tsc" | "build", exitCode: number | null): GateResult {
  return exitCode === 0 ? { ok: true, line: `${name} OK` } : { ok: false, line: `${name} FAILED` };
}

// eslint prints nothing when all is well, else "✖ 3 problems (0 errors, 3 warnings)". Errors fail; warnings are counted aloud.
export function lintGate(output: string, exitCode: number | null): GateResult {
  const text = stripColour(output);
  const m = /✖ \d+ problems? \((\d+) errors?, (\d+) warnings?\)/.exec(text);
  if (!m && (exitCode !== 0 || text.includes("✖"))) return { ok: false, line: "lint FAILED (no summary line)" };
  const errors = m ? Number(m[1]) : 0;
  const warnings = m ? Number(m[2]) : 0;
  const ok = exitCode === 0 && errors === 0;
  return { ok, line: `lint ${ok ? "OK" : "FAILED"} ${errors} errors ${warnings} warnings` };
}

// vitest ends with " Test Files  12 passed (12)" and "      Tests  120 passed | 2 skipped (122)". The LAST such lines are the summary.
export function testGate(output: string, exitCode: number | null): GateResult {
  const text = stripColour(output);
  const last = (label: string) => [...text.matchAll(new RegExp(`^\\s*${label}\\s{2,}(.*)\\((\\d+)\\)\\s*$`, "gm"))].pop();
  const files = last("Test Files");
  const tests = last("Tests");
  if (!files || !tests) return { ok: false, line: "test FAILED (no summary)" };
  const count = (part: string, word: string) => Number(new RegExp(`(\\d+) ${word}`).exec(part)?.[1] ?? 0);
  const failedFiles = count(files[1], "failed");
  const failed = count(tests[1], "failed");
  const passed = count(tests[1], "passed");
  const ok = exitCode === 0 && failedFiles === 0 && failed === 0 && passed > 0;
  return {
    ok,
    line: ok ? `test OK ${files[2]} files ${passed} passed ${count(tests[1], "skipped")} skipped` : `test FAILED ${failedFiles} failed files, ${failed} failed tests, ${passed} passed`,
  };
}

// The scan of the built site (scripts/scanBundle.ts, RR-11 part C2) prints "bundle OK 164 files", or "bundle FAILED: 2 hits in 164 files" and names the files (never a value).
export function bundleGate(output: string, exitCode: number | null): GateResult {
  const text = stripColour(output);
  const ok = exitCode === 0 && /^bundle OK \d+ files$/m.test(text);
  return { ok, line: ok ? /^bundle OK \d+ files$/m.exec(text)![0] : (/^bundle FAILED.*$/m.exec(text)?.[0] ?? "bundle FAILED") };
}

export type Gate = { name: "tsc" | "lint" | "test" | "build" | "bundle"; commands: string[][]; read: (output: string, exitCode: number | null) => GateResult };

// The five gates, in order: the last one looks in what the build made for a key. `next typegen` writes the route types that `next build` would write, so tsc also passes on a fresh checkout.
export const GATES: Gate[] = [
  { name: "tsc", commands: [["npx", "next", "typegen"], ["npx", "tsc", "--noEmit"]], read: (_, code) => plainGate("tsc", code) },
  { name: "lint", commands: [["npm", "run", "lint"]], read: lintGate },
  { name: "test", commands: [["npm", "test"]], read: testGate },
  { name: "build", commands: [["npm", "run", "build"]], read: (_, code) => plainGate("build", code) },
  { name: "bundle", commands: [["npx", "tsx", "scripts/scanBundle.ts"]], read: bundleGate },
];
