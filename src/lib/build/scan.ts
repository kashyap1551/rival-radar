import { SETTING_NAMES } from "../config";

// What a visitor can download must hold no key (RR-11, part C2). The names of the settings and the shape of a Groq or Tavily key are looked for in every file the site serves: the
// client bundle, the pages built ahead of time, and public/. A hit names the file, what was found and how many times, and never the value. Pure: the callers read the files.

/** The names of the settings the server reads: none of them may appear in a file that is served. The daily caps, `THINKING_PROVIDER` and `AI_PROVIDER` are not secrets, but they are server settings and have no place in a page. */
export const SERVER_SETTINGS: readonly string[] = [...SETTING_NAMES, "REPORTS_DAILY_CAP", "BRIEFS_DAILY_CAP", "RECHECKS_DAILY_CAP", "BATTLECARDS_DAILY_CAP", "THINKING_PROVIDER", "AI_PROVIDER"];

/** The shape of a key: Groq's start with `gsk_`, Tavily's with `tvly-`, OpenRouter's with `sk-or-`, Anthropic's with `sk-ant-`. The lengths are a floor, so that a word that merely starts like one is not a hit. */
export const KEY_SHAPES: readonly { what: string; pattern: RegExp }[] = [
  { what: "the shape of a Groq key", pattern: /gsk_[A-Za-z0-9]{20,}/g },
  { what: "the shape of a Tavily key", pattern: /tvly-[A-Za-z0-9_-]{16,}/g },
  { what: "the shape of an OpenRouter key", pattern: /sk-or-[A-Za-z0-9_-]{20,}/g },
  { what: "the shape of an Anthropic key", pattern: /sk-ant-[A-Za-z0-9_-]{20,}/g },
];

export type Hit = { file: string; what: string; count: number };

const count = (text: string, needle: string): number => text.split(needle).length - 1;

/** What is found in one file. */
export function scanText(file: string, text: string): Hit[] {
  const hits: Hit[] = [];
  for (const name of SERVER_SETTINGS) {
    const n = count(text, name);
    if (n > 0) hits.push({ file, what: `the setting name ${name}`, count: n });
  }
  for (const { what, pattern } of KEY_SHAPES) {
    const n = text.match(pattern)?.length ?? 0;
    if (n > 0) hits.push({ file, what, count: n });
  }
  return hits;
}

/** What is found in all the files given. */
export const scanFiles = (files: readonly { path: string; text: string }[]): Hit[] => files.flatMap((file) => scanText(file.path, file.text));

/** One line for a hit, in words; it holds no value. */
export const hitText = (hit: Hit): string => `${hit.file}: ${hit.what}${hit.count > 1 ? ` (${hit.count} times)` : ""}`;
