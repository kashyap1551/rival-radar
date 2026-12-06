import { realServeDeps } from "@/lib/intake/deps";
import { handleReviews } from "@/lib/voice/serve";

// One step of a report, one request, for one competitor (docs/PRD.md section 8). Next.js needs a literal here: see REVIEWS_ROUTE_SECONDS in src/lib/voice/serve.ts.
export const maxDuration = 120;

export async function POST(request: Request): Promise<Response> {
  return handleReviews(request, realServeDeps());
}
