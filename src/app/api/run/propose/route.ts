import { realServeDeps } from "@/lib/intake/deps";
import { handlePropose } from "@/lib/intake/serve";

// One step of a report, one request (docs/PRD.md section 8). See PROPOSE_ROUTE_SECONDS in src/lib/intake/serve.ts. Next.js needs a literal here.
export const maxDuration = 120;

export async function POST(request: Request): Promise<Response> {
  return handlePropose(request, realServeDeps());
}
