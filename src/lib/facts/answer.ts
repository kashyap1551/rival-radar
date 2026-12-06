import { z } from "zod";
import { FACT_FIELDS, listOf, oneOf } from "../report/types";

// What the AI returns for the facts step (RR-02, part C2 and C4). A claim is a sentence and the lines it rests on; it carries no quote.

const words = z.string().trim().min(1);

export const factsAnswerSchema = z.object({
  claims: listOf(
    z.object({
      field: oneOf(FACT_FIELDS),
      text: words,
      first: z.coerce.number().int().positive(),
      last: z.coerce.number().int().positive().optional().catch(undefined),
      plan: z.string().trim().optional().catch(undefined),
    }),
  ),
  /** Things looked for and not shown on the pages. A list that cannot be read counts as empty. */
  notFound: listOf(z.object({ what: words })).catch([]),
});

export type FactsAnswer = z.infer<typeof factsAnswerSchema>;

export const SUPPORT_ANSWERS = ["yes", "partly", "no"] as const;
export type SupportAnswer = (typeof SUPPORT_ANSWERS)[number];

export const supportAnswerSchema = z.object({
  checks: listOf(z.object({ n: z.coerce.number().int().positive(), answer: oneOf(SUPPORT_ANSWERS) })),
});
