import { z } from "zod";
import { listOf } from "../report/types";

// What the AI returns for the offer step (RR-06, part C1): the features answer, by line numbers like the facts answer (RR-02): a feature is a name, a sentence and the lines it
// rests on. It carries no quote: code copies the quote from those lines.

const words = z.string().trim().min(1);

export const offerAnswerSchema = z.object({
  features: listOf(
    z.object({
      name: words,
      text: words,
      first: z.coerce.number().int().positive(),
      last: z.coerce.number().int().positive().optional().catch(undefined),
    }),
  ),
});

export type OfferAnswer = z.infer<typeof offerAnswerSchema>;
