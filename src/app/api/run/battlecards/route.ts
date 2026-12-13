import { handleBattlecards } from "@/lib/battlecards/serve";
import { realServeDeps } from "@/lib/intake/deps";

// One request, one question to the AI: the suggestions for one competitor's battlecard, or the openings across them (RR-39). See BATTLECARDS_ROUTE_SECONDS in
// src/lib/battlecards/serve.ts. Next.js needs a literal here.
export const maxDuration = 120;

export async function POST(request: Request): Promise<Response> {
  return handleBattlecards(request, realServeDeps());
}
