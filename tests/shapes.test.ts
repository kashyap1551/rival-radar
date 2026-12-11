import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { SHAPES } from "@/lib/ai/shapes";
import { cardAnswerSchema, openingsAnswerSchema } from "@/lib/battlecards/ask";
import { factsAnswerSchema, supportAnswerSchema } from "@/lib/facts/answer";
import { changesAnswerSchema } from "@/lib/history/answer";
import { moreNamesAnswerSchema, proposalsAnswerSchema } from "@/lib/intake/propose";
import { offerAnswerSchema } from "@/lib/offer/answer";
import { lessonsAnswerSchema, lessonsStepAnswerSchema, taggingAnswerSchema } from "@/lib/report/types";
import { rolesAnswerSchema } from "@/lib/selling/answer";

// RR-39: the shapes Claude is held to (structured outputs), and that each one describes what its step's own schema takes.

type Shape = { type: string; properties?: Record<string, Shape>; required?: string[]; additionalProperties?: boolean; items?: Shape; enum?: string[] };

const ZOD: Record<keyof typeof SHAPES, z.ZodType> = {
  proposals: proposalsAnswerSchema,
  moreNames: moreNamesAnswerSchema,
  facts: factsAnswerSchema,
  support: supportAnswerSchema,
  changes: changesAnswerSchema,
  tagging: taggingAnswerSchema,
  offer: offerAnswerSchema,
  roles: rolesAnswerSchema,
  lessons: lessonsStepAnswerSchema,
  lessonsAgain: lessonsAnswerSchema,
  verdict: z.object({ verdict: z.string().min(1) }),
  card: cardAnswerSchema,
  openings: openingsAnswerSchema,
};

/** The smallest answer that has every key of a shape. */
function sample(shape: Shape): unknown {
  if (shape.enum) return shape.enum[0];
  if (shape.type === "object") return Object.fromEntries(Object.entries(shape.properties!).map(([key, inner]) => [key, sample(inner)]));
  if (shape.type === "array") return [sample(shape.items!)];
  return shape.type === "integer" ? 1 : shape.type === "boolean" ? true : "words";
}

function walk(shape: Shape, where: string): void {
  expect(Object.keys(shape).filter((key) => !["type", "properties", "required", "additionalProperties", "items", "enum"].includes(key)), where).toEqual([]);
  if (shape.type === "object") {
    expect(shape.additionalProperties, where).toBe(false);
    for (const key of shape.required!) expect(Object.keys(shape.properties!), where).toContain(key);
    for (const [key, inner] of Object.entries(shape.properties!)) walk(inner, `${where}.${key}`);
  }
  if (shape.type === "array") walk(shape.items!, `${where}[]`);
}

const optionals = (shape: Shape): number =>
  shape.type === "object" ? Object.keys(shape.properties!).length - shape.required!.length + Object.values(shape.properties!).reduce((sum, inner) => sum + optionals(inner), 0) : shape.type === "array" ? optionals(shape.items!) : 0;

describe("the answer shapes", () => {
  it.each(Object.entries(SHAPES))("%s uses only what structured outputs takes", (name, shape) => {
    walk(shape as Shape, name);
    // The most optional keys one request may have.
    expect(optionals(shape as Shape)).toBeLessThanOrEqual(24);
  });

  it.each(Object.keys(SHAPES) as (keyof typeof SHAPES)[])("%s describes an answer its step accepts", (name) => {
    expect(ZOD[name].safeParse(sample(SHAPES[name] as Shape)).success).toBe(true);
  });

  it("is passed by every call a report makes", () => {
    const files = ["intake/propose", "facts/find", "history/find", "voice/tag", "offer/find", "selling/find", "report/lessons", "report/lessonCheck", "brief/verdict", "battlecards/ask"];
    for (const file of files) {
      const code = readFileSync(`src/lib/${file}.ts`, "utf8");
      const calls = code.split(/\.chat\(\{/).slice(1);
      expect(calls.length, file).toBeGreaterThan(0);
      for (const call of calls) expect(call.slice(0, 900), file).toContain("shape: SHAPES.");
    }
  });
});
