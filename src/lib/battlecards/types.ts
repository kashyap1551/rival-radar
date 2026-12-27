import { z } from "zod";
import { TOPICS } from "../report/types";

// Battlecards and open ground (RR-39). Code builds every line of evidence from what the report already holds, finds its quote again in the saved page or review, and counts the
// complaints. The AI only writes suggestions, each pointing at one of those lines; code keeps the ones that check out.

export const LINE_KINDS = ["promise", "audience", "price", "free", "feature", "complaint"] as const;
export type LineKind = (typeof LINE_KINDS)[number];

/** One line of evidence: a quote, the page it is on and the day it was read. A complaint also says how many reviews of 1 or 2 stars mention its topic, out of how many tagged. */
export const lineSchema = z.object({
  id: z.string().min(1).max(60),
  kind: z.enum(LINE_KINDS),
  text: z.string().min(1).max(1_000),
  quote: z.string().min(1).max(2_000),
  sourceUrl: z.url({ protocol: /^https?$/ }).max(2_000),
  capturedAt: z.string().min(1).max(40),
  topic: z.enum(TOPICS).optional(),
  count: z.number().int().positive().optional(),
  of: z.number().int().positive().optional(),
});
export type Line = z.infer<typeof lineSchema>;

/** Where the founder's idea can win, resting on the line it names. */
const winSchema = z.object({ text: z.string().min(1), lineId: z.string().min(1) });
/** Something a buyer is likely to say, and an answer to it, resting on the line it names. */
const objectionSchema = z.object({ objection: z.string().min(1), answer: z.string().min(1), lineId: z.string().min(1) });

export const cardSchema = z.object({
  competitor: z.string().min(1),
  lines: z.array(lineSchema),
  win: z.array(winSchema),
  objections: z.array(objectionSchema),
});
export type Card = z.infer<typeof cardSchema>;
export type Win = Card["win"][number];
export type Objection = Card["objections"][number];

/** A complaint that no competitor's promise answers. `by`: where its count comes from, and for each the line that shows one of those reviews. */
export const openingSchema = z.object({
  topic: z.enum(TOPICS),
  text: z.string().min(1),
  count: z.number().int().positive(),
  by: z.array(z.object({ competitor: z.string().min(1), count: z.number().int().positive(), lineId: z.string().min(1) })).min(1),
});
export type Opening = z.infer<typeof openingSchema>;

export const battlecardsSchema = z.object({
  madeAt: z.string().min(1),
  cards: z.array(cardSchema),
  openings: z.array(openingSchema),
  /** Why there are no openings: too few complaints to look, or each one is answered by somebody. Null when there are some. */
  noOpenings: z.enum(["too_few", "all_answered"]).nullable(),
  /** Lines and suggestions that code took out. */
  dropped: z.number().int().min(0),
});
export type BattlecardSet = z.infer<typeof battlecardsSchema>;
