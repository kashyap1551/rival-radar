import { accessCodeProblem } from "@/lib/access/codeRule";

// Next.js calls this once when a server starts (node_modules/next/dist/docs/app/api-reference/file-conventions/instrumentation.md).
export function register() {
  const problem = accessCodeProblem(process.env.ACCESS_CODE);
  if (problem) throw new Error(problem);
}
