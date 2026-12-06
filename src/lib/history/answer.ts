import { z } from "zod";
import { listOf, oneOf } from "../report/types";
import { CHANGE_KINDS } from "./types";

// What the AI returns for the history step (RR-03, part D2). A change is a sentence, what each side says, and the lines of each side; it carries
// no quote. The lines are numbers of the numbered copies that were shown, and the two sides must be from two copies of one page in a row.

const words = z.string().trim().min(1);
const line = z.coerce.number().int().positive();

export const changesAnswerSchema = z.object({
  changes: listOf(
    z.object({
      kind: oneOf(CHANGE_KINDS),
      text: words,
      /** The plan the change is about, as the page writes it. Needed on a price change. */
      plan: z.string().trim().optional().catch(undefined),
      before_text: words,
      after_text: words,
      before_first: line,
      before_last: line.optional().catch(undefined),
      after_first: line,
      after_last: line.optional().catch(undefined),
    }),
  ),
});

export type ChangesAnswer = z.infer<typeof changesAnswerSchema>;
