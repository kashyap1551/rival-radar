import { realServeDeps } from "@/lib/intake/deps";
import { handleSelling } from "@/lib/selling/serve";

// One step of a report, one request, for one competitor (docs/PRD.md section 8). See SELLING_ROUTE_SECONDS in src/lib/selling/serve.ts. Next.js needs a literal here.
export const maxDuration = 120;

export async function POST(request: Request): Promise<Response> {
  return handleSelling(request, realServeDeps());
}
