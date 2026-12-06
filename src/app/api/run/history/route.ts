import { handleHistory } from "@/lib/history/serve";
import { realServeDeps } from "@/lib/intake/deps";

// One step of a report, one request, for one competitor (docs/PRD.md section 8).
// Vercel Hobby: 300 seconds is the default and the most (see FACTS_ROUTE_SECONDS in src/lib/facts/serve.ts). Next.js needs a literal here.
export const maxDuration = 300;

export async function POST(request: Request): Promise<Response> {
  return handleHistory(request, realServeDeps());
}
