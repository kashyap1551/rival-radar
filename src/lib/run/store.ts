import { withAllSteps } from "./steps";
import type { RunRecord } from "./types";

// Where reports in progress are kept. The browser uses IndexedDB (idb.ts); tests and a browser that cannot save use memory.

export interface RunStore {
  get(id: string): Promise<RunRecord | undefined>;
  put(run: RunRecord): Promise<void>;
  /** Newest first. A damaged record is left out. */
  list(): Promise<RunRecord[]>;
  /** How many records the last `list` left out. */
  unreadable?(): number;
}

/**
 * A saved record that this version can show, given the steps of today; null for one that is damaged or half-written by an earlier version (RR-71). One such record must not hide the
 * others, nor keep a page on "Opening your report" for ever.
 */
export function readRecord(record: unknown): RunRecord | null {
  if (typeof record !== "object" || record === null) return null;
  const run = record as RunRecord;
  if (typeof run.id !== "string" || typeof run.idea !== "string" || typeof run.createdAt !== "number" || typeof run.steps !== "object" || run.steps === null || !Array.isArray(run.proposals)) return null;
  if (run.report !== undefined) {
    const report = run.report as unknown as Record<string, unknown>;
    const lists = ["competitors", "claims", "counted", "positioning", "pricing", "offer", "selling", "voice", "lessons"];
    if (typeof report !== "object" || report === null || lists.some((list) => !Array.isArray(report[list])) || typeof report.sources !== "object" || report.sources === null) return null;
  }
  return withAllSteps(run);
}

/** Which reports a memory store holds because the browser could not take them; kept with the memory, so that a page opened again in the same tab still finds them. */
const unsavedIn = new WeakMap<RunStore, Set<string>>();

/**
 * The browser's store, with memory behind it: a report that the browser has held, and can no longer save (the storage is full), is kept while the tab is open and the person is told, and
 * nothing stops (RR-71). A report that was never saved is not started: the failure is passed on, and the page says so, as before.
 */
export function keepingStore(browser: RunStore, memory: RunStore, onUnsaved: () => void): RunStore {
  const unsaved = unsavedIn.get(memory) ?? new Set<string>();
  unsavedIn.set(memory, unsaved);
  const held = new Set<string>();
  return {
    get: async (id) => {
      if (unsaved.has(id)) return memory.get(id);
      const run = await browser.get(id);
      if (run) held.add(id);
      return run;
    },
    put: async (run) => {
      try {
        await browser.put(run);
        held.add(run.id);
        unsaved.delete(run.id);
      } catch (error) {
        if (!held.has(run.id) && !unsaved.has(run.id)) throw error;
        await memory.put(run);
        unsaved.add(run.id);
        onUnsaved();
      }
    },
    list: async () => {
      const kept = await browser.list();
      const only = (await memory.list()).filter((run) => unsaved.has(run.id));
      return [...only, ...kept.filter((run) => !unsaved.has(run.id))].sort((a, b) => b.createdAt - a.createdAt);
    },
    unreadable: browser.unreadable,
  };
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
