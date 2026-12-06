import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

// Answers we do not want to ask for twice. The file cache lives under .cache/ (gitignored).

export type Cache = { get: (key: string) => Promise<string | null>; set: (key: string, value: string) => Promise<void> };

export function createFileCache(directory: string): Cache {
  const fileOf = (key: string) => path.join(directory, `${createHash("sha256").update(key, "utf8").digest("hex")}.txt`);
  return {
    async get(key) {
      try {
        return await readFile(fileOf(key), "utf8");
      } catch {
        return null;
      }
    },
    async set(key, value) {
      await mkdir(directory, { recursive: true });
      const file = fileOf(key);
      // Written aside and moved into place, so that a stopped run never leaves half an answer.
      await writeFile(`${file}.part`, value, "utf8");
      await rename(`${file}.part`, file);
    },
  };
}

/** `maxEntries`: the oldest answers are let go beyond it, so that a cache that lives as long as a server cannot grow without end. Left out: no limit. */
export function createMemoryCache(maxEntries = Infinity): Cache {
  const kept = new Map<string, string>();
  return {
    get: async (key) => kept.get(key) ?? null,
    set: async (key, value) => {
      kept.delete(key);
      kept.set(key, value);
      while (kept.size > maxEntries) kept.delete(kept.keys().next().value as string);
    },
  };
}
