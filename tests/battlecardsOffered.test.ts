import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BattlecardsControl } from "@/app/run/[id]/BattlecardsControl";
import { PLAYCARD_VIEW as WORDS } from "@/app/wording";
import { battlecardsOffered } from "@/lib/ai/setting";
import type { BattlecardsApi } from "@/lib/run/api";
import type { RunRecord } from "@/lib/run/types";
import { REPORT, SOURCES } from "./helpers/battleData";

// RR-40, part 2: "Write battlecards" is on the page only when its step runs on Claude and Claude's key is set.

describe("whether battlecards are offered", () => {
  it("needs Claude's key, and Claude not switched off", () => {
    const key = { ANTHROPIC_API_KEY: "invented" };
    expect(battlecardsOffered(key)).toBe(true);
    expect(battlecardsOffered({ ...key, AI_PROVIDER: "anthropic" })).toBe(true);
    expect(battlecardsOffered({})).toBe(false);
    expect(battlecardsOffered({ ANTHROPIC_API_KEY: "  " })).toBe(false);
    expect(battlecardsOffered({ ...key, AI_PROVIDER: "groq" })).toBe(false);
    expect(battlecardsOffered({ ...key, AI_PROVIDER: "off" })).toBe(false);
  });
});

const run = (extra: Partial<RunRecord> = {}) => ({ id: "run-1", mode: "full", report: REPORT, evidence: { pages: { "acme.example.com": { pages: [...SOURCES].map(([url, [text]]) => ({ url, text })) } } }, ...extra }) as unknown as RunRecord;
const html = (offered: boolean, record: RunRecord) =>
  renderToStaticMarkup(createElement(BattlecardsControl, { offered, run: record, api: {} as BattlecardsApi, code: "", onCode: () => undefined, onWritten: async () => undefined }));

describe("the button on a full report", () => {
  it("is there when offered", () => {
    expect(html(true, run())).toContain(WORDS.write);
    expect(html(true, run())).toContain(WORDS.help);
  });

  it("is not there at all when not offered: no button, no code box, no words about it", () => {
    expect(html(false, run())).toBe("");
    expect(html(false, run({ openedFromFile: true }))).toBe("");
  });

  it("leaves cards that are already written readable, with no button to write them again", () => {
    const written = run({ report: { ...REPORT, battlecards: { id: "b", madeAt: "2026-12-13T00:00:00Z", cards: [], openings: [], dropped: 0, noOpenings: null } } as unknown as RunRecord["report"] });
    const page = html(false, written);
    expect(page).toContain(WORDS.see);
    expect(page).not.toContain(WORDS.again);
    expect(page).not.toContain("<form");
  });
});
