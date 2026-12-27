import { createMemoryStore, keepingStore, readRecord, type RunStore } from "./store";

// The reports in progress, kept in the browser's IndexedDB so that a reload or a closed tab loses nothing. Browser only.

const DATABASE = "rival-radar";
const STORE = "runs";

const asPromise = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB failed."));
  });

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB could not be opened."));
    request.onblocked = () => reject(new Error("IndexedDB is blocked."));
  });
}

// One memory store for the whole tab, used when IndexedDB cannot be: moving from the start page to the report keeps the report.
const fallback = createMemoryStore();

export type OpenedStore = { store: RunStore; /** False when this browser cannot keep reports: they then last only while the tab is open. */ saved: boolean };

/** `onUnsaved`: a save failed (the storage is full), so the report is kept only while the tab is open. */
/** Whether a report is kept in this browser. Asked without creating anything: a visit that only reads a sample leaves the browser as it was (RR-75). */
export async function hasSavedReports(): Promise<boolean> {
  const names = await indexedDB.databases?.();
  if (!names?.some((database) => database.name === DATABASE)) return false;
  const { store, saved } = await openRunStore();
  return saved && (await store.list()).length > 0;
}

export async function openRunStore(onUnsaved: () => void = () => {}): Promise<OpenedStore> {
  try {
    const database = await open();
    const inStore = <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) => asPromise(work(database.transaction(STORE, mode).objectStore(STORE)));
    let skipped = 0;
    const browser: RunStore = {
      // A report saved before a step existed is given that step (steps.ts), so that opening it neither crashes nor starts the step on a finished report.
      get: async (id) => readRecord(await inStore("readonly", (s) => s.get(id))) ?? undefined,
      // A write is finished when its transaction is, not when the request is: only then is it safe to close the tab.
      put: (run) =>
        new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(STORE, "readwrite");
          transaction.objectStore(STORE).put(run);
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB could not save the report."));
          transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB could not save the report."));
        }),
      list: async () => {
        const all = (await inStore("readonly", (s) => s.getAll())) as unknown[];
        const runs = all.flatMap((record) => readRecord(record) ?? []);
        skipped = all.length - runs.length;
        return runs.sort((a, b) => b.createdAt - a.createdAt);
      },
      unreadable: () => skipped,
    };
    return { store: keepingStore(browser, fallback, onUnsaved), saved: true };
  } catch {
    return { store: fallback, saved: false };
  }
}
