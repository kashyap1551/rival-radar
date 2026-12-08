import { describe, expect, it } from "vitest";
import { TokenCapError } from "@/lib/ai/budget";
import { AiError } from "@/lib/ai/groq";
import { TAGGING } from "@/lib/day0/prompts";
import type { SavedText, Tag } from "@/lib/day0/types";
import { countVoice } from "@/lib/day0/voice";
import type { Api } from "@/lib/run/api";
import { createExecutors } from "@/lib/run/executors";
import { createRunner, newRun, type Executors } from "@/lib/run/runner";
import { createMemoryStore } from "@/lib/run/store";
import type { RunRecord } from "@/lib/run/types";
import { chooseToTag, tagBatch, TAGGING_FAILED, TAGGING_SHORT, TAG_AT_MOST, voiceBatches } from "@/lib/voice/tag";
import type { VoiceText } from "@/lib/voice/types";
import { VOICE_VIEW } from "../src/app/wording";

// RR-05, answers 2, 3 and 9: the tagging instructions, the newest texts that are tagged, and the one more ask for texts the AI left out.

const day = (n: number) => `2026-${String(Math.floor((n - 1) / 28) + 1).padStart(2, "0")}-${String(((n - 1) % 28) + 1).padStart(2, "0")}T10:00:00Z`;
const text = (id: string, source: "appstore" | "hn", n: number, body = `Body ${id}`): VoiceText => ({
  id,
  url: source === "appstore" ? `https://apps.apple.com/us/app/id1?see-all=reviews#${id}` : `https://news.ycombinator.com/item?id=${id}`,
  text: body,
  body,
  rating: source === "appstore" ? 2 : null,
  date: day(n),
  source,
  country: source === "appstore" ? "US" : null,
  signature: "sig",
});

describe("the tagging instructions (answer 2)", () => {
  it("say that a text that names no topic is other", () => {
    expect(TAGGING.system).toContain('A text that names no topic is "other"');
    // RR-06, part B8: the common fault of VOICE-2 was an extra topic that the text does not name.
    expect(TAGGING.system).toContain("Give only the topics the text itself names; most texts have one.");
  });

  it("carry the four sentences of RR-07, part B3, as written", () => {
    // The faults of SAMPLES-1's 30 tagged texts: general praise tagged "ease of use", "missing features" for praise, a text about something else, and a mixed tone.
    for (const sentence of [
      "Praise or complaint that names no topic, such as 'amazing', 'best app' or 'game changer', is 'other'.",
      "Use 'missing features' only when the text says something is missing or wanted.",
      "If the text is about something else and names the product only in passing, say it is not about the product.",
      "When a text praises and also asks for something, its tone is mixed.",
    ]) expect(TAGGING.system.split("\n")).toContain(`${sentence.replace(/^/, "")}`);
  });

  it("carry the sentence of RR-08, part B1, as written, right after the one about praise that names no topic", () => {
    // The fault of VOICE-3: the small model applied "other" too widely and dropped topics that the text does name.
    const lines = TAGGING.system.split("\n");
    const at = lines.indexOf("If the text names a topic, give that topic, even when the text is mostly praise.");
    expect(at).toBeGreaterThan(0);
    expect(lines[at - 1]).toBe("Praise or complaint that names no topic, such as 'amazing', 'best app' or 'game changer', is 'other'.");
  });
});

describe("which texts are tagged (answer 3)", () => {
  it("tags at most the newest 50 reviews and the newest 25 comments, and leaves the rest", () => {
    expect(TAG_AT_MOST).toEqual({ appstore: 50, hn: 25 });
    // Reviews 1 to 60 and comments 1 to 30, the newest having the highest number; given oldest first on purpose.
    const texts = [...Array.from({ length: 60 }, (_, i) => text(`r${i + 1}`, "appstore", i + 1)), ...Array.from({ length: 30 }, (_, i) => text(`c${i + 1}`, "hn", i + 1))];
    const { chosen, left } = chooseToTag(texts);
    expect(chosen.filter((t) => t.source === "appstore")).toHaveLength(50);
    expect(chosen.filter((t) => t.source === "hn")).toHaveLength(25);
    expect(left.map((t) => t.id)).toEqual([...Array.from({ length: 10 }, (_, i) => `r${i + 1}`), ...Array.from({ length: 5 }, (_, i) => `c${i + 1}`)]);
    // The chosen keep the order they were given in.
    expect(chosen[0].id).toBe("r11");
    expect(chosen.at(-1)!.id).toBe("c30");
  });

  it("chooses by date and not by position, across time zones", () => {
    // By the text of the date "a" looks newer; by the moment it is older (14:30 UTC against 20:00 UTC).
    const a = { ...text("a", "appstore", 1), date: "2020-11-02T00:30:00+10:00" };
    const b = { ...text("b", "appstore", 1), date: "2020-11-01T20:00:00Z" };
    const many = Array.from({ length: 49 }, (_, i) => text(`n${i}`, "appstore", 100 + i));
    const { chosen, left } = chooseToTag([a, b, ...many]);
    expect(chosen.map((t) => t.id)).toContain("b");
    expect(left.map((t) => t.id)).toEqual(["a"]);
  });

  it("tags everything when a competitor has fewer texts than the caps", () => {
    const texts = [text("r1", "appstore", 1), text("c1", "hn", 1)];
    expect(chooseToTag(texts)).toEqual({ chosen: texts, left: [], offTopic: [] });
  });

  it("counts the texts left out apart: read stays all, untagged is not inflated", () => {
    const read: SavedText[] = Array.from({ length: 6 }, (_, i) => text(`r${i}`, "appstore", i + 1));
    const tags: Tag[] = read.slice(2, 5).map((t) => ({ textId: t.id, topics: ["price"], sentiment: "negative", about: true }));
    // r0 and r1 were never sent; r5 was sent and got no tag.
    const counts = countVoice("appstore", "Alpha", read, tags, "2026-12-06T00:00:00Z", new Set(["r0", "r1"]));
    expect(counts).toMatchObject({ read: 6, tagged: 3, notAbout: 0, untagged: 1, notTagged: 2 });
    expect(counts.read).toBe(counts.tagged + counts.notAbout + counts.untagged + (counts.notTagged ?? 0));
    // Without any text left out the counts are as before: no new field.
    expect(countVoice("appstore", "Alpha", read, tags, "2026-12-06T00:00:00Z")).not.toHaveProperty("notTagged");
  });

  it("says how many were tagged", () => {
    expect(VOICE_VIEW.newestOnly(50, 100, "appstore")).toBe("The newest 50 of 100 reviews were tagged.");
    expect(VOICE_VIEW.newestOnly(25, 40, "hn")).toBe("The newest 25 of 40 comments were tagged.");
  });

  it("sends only the newest texts to the AI in the tags step, and counts the others as not tagged", async () => {
    const reviews = Array.from({ length: 60 }, (_, i) => text(`rv${i + 1}`, "appstore", i + 1, `The price is too high, number ${i + 1}.`));
    const comments = Array.from({ length: 30 }, (_, i) => text(`cm${i + 1}`, "hn", i + 1, `The price is a problem, comment ${i + 1}.`));
    // The reader gives reviews newest first, then comments newest first.
    const texts = [...reviews.toReversed(), ...comments.toReversed()];
    const sent: string[][] = [];
    const unused = async (): Promise<never> => {
      throw new Error("unused");
    };
    const api: Api = {
      propose: unused,
      check: unused,
      pages: unused,
      facts: unused,
      history: unused,
    historyPair: unused,
      confirm: unused,
      verdict: unused,
      lessons: unused,
      offer: unused,
      selling: unused,
      reviews: unused,
      tags: async (body) => {
        sent.push(body.texts.map((t) => t.id));
        return { ok: true, mode: "full", tags: body.texts.map((t): Tag => ({ textId: t.id, topics: ["price"], sentiment: "negative", about: true })), failed: null, tokens: 1_000 };
      },
    };
    const store = createMemoryStore();
    const executors: Executors = createExecutors(api, { now: () => Date.parse("2026-12-06T12:00:00Z") });
    const runner = createRunner({ store, executors: { tags: executors.tags } });
    const base = newRun({ id: "r", idea: "x".repeat(30), countries: ["US"], mode: "full", now: 0 });
    const done = (id: keyof RunRecord["steps"]) => [id, { ...base.steps[id], status: "done" as const }] as const;
    const run: RunRecord = {
      ...base,
      steps: { ...base.steps, ...Object.fromEntries((["propose", "confirm", "pages", "history", "facts", "reviews"] as const).map(done)) },
      confirmed: [{ company: "C", product: "Alpha", domain: "alpha.example.com", productPage: "https://alpha.example.com/p", reason: "r" }],
      evidence: { pages: {}, facts: {}, reviews: { "alpha.example.com": { competitor: "Alpha", domain: "alpha.example.com", apps: [], noApp: [], texts, notes: [] } } },
    };
    const end = await runner.advance(run);
    expect(end.steps.tags.status).toBe("done");
    // 50 reviews in two groups of 25, then 25 comments in groups of 15 and 10: only the newest.
    expect(sent.map((ids) => ids.length)).toEqual([25, 25, 15, 10]);
    const all = sent.flat();
    expect(all).toContain("rv60");
    expect(all).toContain("rv11");
    expect(all).not.toContain("rv10");
    expect(all).toContain("cm30");
    expect(all).not.toContain("cm5");
    const [appstore, hn] = end.evidence!.voice!["alpha.example.com"].counts;
    expect(appstore).toMatchObject({ source: "appstore", read: 60, tagged: 50, untagged: 0, notTagged: 10 });
    expect(hn).toMatchObject({ source: "hn", read: 30, tagged: 25, untagged: 0, notTagged: 5 });
    // Tokens: one for each group.
    expect(end.steps.tags.tokens).toBe(4_000);
  });
});

/** A fake AI that answers each call from a list of answers (an item list, or an error to throw). */
function fakeAi(answers: (Array<{ n: number }> | Error)[]) {
  const asked: string[] = [];
  const ai = {
    chat: async (request: { user: string; requireComplete?: boolean; schema: { parse: (v: unknown) => unknown } }) => {
      asked.push(request.user);
      const next = answers[asked.length - 1];
      if (next instanceof Error) throw next;
      const items = (next ?? []).map((i) => ({ ...i, topics: ["price"], sentiment: "negative", about: true }));
      return { data: request.schema.parse({ items }), model: "openai/gpt-oss-20b" as const, attempts: 1 };
    },
  };
  return { ai: ai as never, asked };
}

const BATCH: SavedText[] = [1, 2, 3].map((n) => text(`r${n}`, "appstore", n, `Review text number ${n} about the price.`));

describe("a group that came back short or unusable is asked once more (answer 9)", () => {
  it("asks again for the missing texts only, and puts all the tags together in the texts' order", async () => {
    const { ai, asked } = fakeAi([[{ n: 1 }, { n: 3 }], [{ n: 1 }]]);
    const result = await tagBatch(ai, { competitor: "Alpha", source: "appstore", texts: BATCH });
    expect(asked).toHaveLength(2);
    // The first ask holds all three; the second holds only the text left out, numbered from 1.
    expect(asked[0]).toContain("Review text number 1");
    expect(asked[0]).toContain("Review text number 3");
    expect(asked[1]).toContain("Review text number 2");
    expect(asked[1]).not.toContain("Review text number 1");
    expect(asked[1]).not.toContain("Review text number 3");
    expect(result.failed).toBeNull();
    expect(result.tags.map((t) => t.textId)).toEqual(["r1", "r2", "r3"]);
  });

  it("asks only once when the answer holds every text", async () => {
    const { ai, asked } = fakeAi([[{ n: 1 }, { n: 2 }, { n: 3 }]]);
    const result = await tagBatch(ai, { competitor: "Alpha", source: "appstore", texts: BATCH });
    expect(asked).toHaveLength(1);
    expect(result.failed).toBeNull();
  });

  it("asks at most once more: texts still left out stay untagged, and it says so", async () => {
    const { ai, asked } = fakeAi([[{ n: 1 }], [{ n: 9 }], [{ n: 1 }]]);
    const result = await tagBatch(ai, { competitor: "Alpha", source: "appstore", texts: BATCH });
    expect(asked).toHaveLength(2);
    expect(result.tags.map((t) => t.textId)).toEqual(["r1"]);
    expect(result.failed).toBe(TAGGING_SHORT);
  });

  it("asks again, for all the texts, when the first answer cannot be used at all", async () => {
    const { ai, asked } = fakeAi([new AiError("invalid_answer", "not json"), [{ n: 1 }, { n: 2 }, { n: 3 }]]);
    const result = await tagBatch(ai, { competitor: "Alpha", source: "appstore", texts: BATCH });
    expect(asked).toHaveLength(2);
    expect(asked[1]).toContain("Review text number 1");
    expect(asked[1]).toContain("Review text number 3");
    expect(result.failed).toBeNull();
    expect(result.tags).toHaveLength(3);
  });

  it("leaves the texts untagged, and says so, when neither answer can be used", async () => {
    const { ai, asked } = fakeAi([new AiError("invalid_answer", "not json"), new AiError("invalid_answer", "not json")]);
    const result = await tagBatch(ai, { competitor: "Alpha", source: "appstore", texts: BATCH });
    expect(asked).toHaveLength(2);
    expect(result).toEqual({ tags: [], failed: TAGGING_FAILED });
  });

  it("keeps the tags it has when the second ask meets a busy allowance or the cap, and passes on a stop in the first ask", async () => {
    const busy = new AiError("capacity", "busy", 45_000);
    const afterOne = fakeAi([[{ n: 1 }], busy]);
    const kept = await tagBatch(afterOne.ai, { competitor: "Alpha", source: "appstore", texts: BATCH });
    expect(kept.tags.map((t) => t.textId)).toEqual(["r1"]);
    expect(kept.failed).toBe(TAGGING_SHORT);
    const capped = fakeAi([[{ n: 1 }], new TokenCapError("this report", 100, 100)]);
    expect((await tagBatch(capped.ai, { competitor: "Alpha", source: "appstore", texts: BATCH })).tags).toHaveLength(1);

    await expect(tagBatch(fakeAi([busy]).ai, { competitor: "Alpha", source: "appstore", texts: BATCH })).rejects.toBe(busy);
  });

  it("makes every call ask for a complete answer (answer 7)", async () => {
    const seen: (boolean | undefined)[] = [];
    const ai = {
      chat: async (request: { requireComplete?: boolean; schema: { parse: (v: unknown) => unknown } }) => {
        seen.push(request.requireComplete);
        return { data: request.schema.parse({ items: [{ n: 1, topics: ["price"], sentiment: "negative", about: true }] }), model: "openai/gpt-oss-20b" as const, attempts: 1 };
      },
    };
    await tagBatch(ai as never, { competitor: "Alpha", source: "appstore", texts: [BATCH[0]] });
    expect(seen).toEqual([true]);
    expect(voiceBatches([text("a", "appstore", 1)])).toHaveLength(1);
  });
});
