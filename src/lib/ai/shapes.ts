import { SUPPORT_ANSWERS } from "../facts/answer";
import { CHANGE_KINDS } from "../history/types";
import { FACT_FIELDS, LESSON_KINDS, SENTIMENTS, TOPICS } from "../report/types";
import type { JsonShape } from "./anthropic";

// The shape of each step's answer as a JSON Schema, for Claude's structured outputs (RR-39). The instructions describe the same shape in words for the other providers, and
// whoever answers, the step's own schema checks the answer. Only what structured outputs takes: every object closes its list of keys, and there are no limits on length or size.

const text = { type: "string" };
const whole = { type: "integer" };
const flag = { type: "boolean" };
const word = (values: readonly string[]) => ({ type: "string", enum: [...values] });
const list = (items: JsonShape) => ({ type: "array", items });
export const object = (properties: Record<string, JsonShape>, optional: readonly string[] = []): JsonShape => ({
  type: "object",
  properties,
  required: Object.keys(properties).filter((key) => !optional.includes(key)),
  additionalProperties: false,
});

const competitor = object({ company: text, product: text, domain: text, productPage: text, reason: text });
const lesson = object({ kind: word(LESSON_KINDS), text, claim_ids: list(text) });
const cited = object({ text, claim_ids: list(text) });

export const SHAPES = {
  proposals: object({ competitors: list(competitor), searchTerms: list(text) }),
  moreNames: object({ competitors: list(competitor) }),
  facts: object({
    claims: list(object({ field: word(FACT_FIELDS), text, first: whole, last: whole, plan: text }, ["last", "plan"])),
    notFound: list(object({ what: text })),
  }),
  support: object({ checks: list(object({ n: whole, answer: word(SUPPORT_ANSWERS) })) }),
  changes: object({
    changes: list(object({ kind: word(CHANGE_KINDS), text, plan: text, before_text: text, after_text: text, before_first: whole, before_last: whole, after_first: whole, after_last: whole }, ["plan", "before_last", "after_last"])),
  }),
  tagging: object({ items: list(object({ n: whole, topics: list(word(TOPICS)), sentiment: word(SENTIMENTS), about: flag })) }),
  offer: object({ features: list(object({ name: text, text, first: whole, last: whole }, ["last"])) }),
  roles: object({ roles: list(object({ title: text, team: text, line: whole })) }),
  lessons: object({ lessons: list(lesson), players: list(object({ competitor: text, role: text, claim_ids: list(text) })), summary: list(cited) }),
  lessonsAgain: object({ lessons: list(lesson) }),
  verdict: object({ verdict: text }),
  card: object({ win: list(object({ text, evidence: text })), objections: list(object({ objection: text, answer: text, evidence: text })) }),
  openings: object({ topics: list(object({ topic: word(TOPICS), answeredBy: list(text), opportunity: text })) }),
} as const;
