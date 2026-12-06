import { realServeDeps } from "@/lib/intake/deps";
import { handlePropose } from "@/lib/intake/serve";

// One step of a report, one request, at most 60 seconds (docs/PRD.md section 8).
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  return handlePropose(request, realServeDeps());
}
