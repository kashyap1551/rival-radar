import { z } from "zod";
import { listOf } from "../report/types";

// What the AI returns for the roles (RR-06, part C2): each open role with the team it belongs to and the line of the page that lists it. It carries no quote: code copies it.

const words = z.string().trim().min(1);

export const rolesAnswerSchema = z.object({
  roles: listOf(z.object({ title: words, team: words, line: z.coerce.number().int().positive() })),
});

export type RolesAnswer = z.infer<typeof rolesAnswerSchema>;
