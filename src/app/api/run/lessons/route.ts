import { realServeDeps } from "@/lib/intake/deps";
import { handleLessons } from "@/lib/report/serve";

// One request, one report's lessons: one call to the AI, and a second one for the lessons that failed the checks (RR-05). See LESSONS_ROUTE_SECONDS in src/lib/report/serve.ts.
// Next.js needs a literal here.
export const maxDuration = 120;

export async function POST(request: Request): Promise<Response> {
  return handleLessons(request, realServeDeps());
}
