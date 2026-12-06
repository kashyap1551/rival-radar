import { realServeDeps } from "@/lib/intake/deps";
import { handleTags } from "@/lib/voice/serve";

// One request, one group of reviews or comments, one call to the AI. Next.js needs a literal here: see TAGS_ROUTE_SECONDS in src/lib/voice/serve.ts.
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  return handleTags(request, realServeDeps());
}
