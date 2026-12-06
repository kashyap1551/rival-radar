import { realServeDeps } from "@/lib/intake/deps";
import { handleOffer } from "@/lib/offer/serve";

// One step of a report, one request, for one competitor (docs/PRD.md section 8). See OFFER_ROUTE_SECONDS in src/lib/offer/serve.ts. Next.js needs a literal here.
export const maxDuration = 180;

export async function POST(request: Request): Promise<Response> {
  return handleOffer(request, realServeDeps());
}
