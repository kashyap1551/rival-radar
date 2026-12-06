import { withAllSteps } from "./steps";
import type { RunRecord } from "./types";

// Where reports in progress are kept. The browser uses IndexedDB (idb.ts); tests and a browser that cannot save use memory.

export interface RunStore {
  get(id: string): Promise<RunRecord | undefined>;
  put(run: RunRecord): Promise<void>;
  /** Newest first. */
  list(): Promise<RunRecord[]>;
}

export function createMemoryStore(): RunStore {
  const kept = new Map<string, string>();
  return {
    // A copy goes in and a copy comes out, as with a real database.
    get: async (id) => (kept.has(id) ? withAllSteps(JSON.parse(kept.get(id)!) as RunRecord) : undefined),
    put: async (run) => void kept.set(run.id, JSON.stringify(run)),
    list: async () => [...kept.values()].map((text) => withAllSteps(JSON.parse(text) as RunRecord)).sort((a, b) => b.createdAt - a.createdAt),
  };
}
