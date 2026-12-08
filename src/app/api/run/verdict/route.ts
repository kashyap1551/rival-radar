import { handleVerdict } from "@/lib/brief/serve";
import { realServeDeps } from "@/lib/intake/deps";

// One request, one report's one-line verdict: one call to the AI, and a second one if the sentence fails the check (RR-15). See VERDICT_ROUTE_SECONDS in src/lib/brief/serve.ts.
// Next.js needs a literal here.
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  return handleVerdict(request, realServeDeps());
}
