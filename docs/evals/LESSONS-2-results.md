# Lessons check 2: why the India lessons fail (RR-09, part B): results

Written by `npm run sample -- lessons2-results` on 2026-12-07. The evidence, the cap, the rule and the bar are in `docs/evals/LESSONS-2.md`, written before any call. This file holds counts, finish reasons and tokens, never the words of an answer. The raw answers of a failed ask are kept in `.cache/samples/` on the builder's computer (git-ignored, never published). No keys.

Counted before any call (no AI): the lessons ask for the saved India evidence is made of 96 entries, of which 92 fit in the evidence given (11,933 characters). The instructions are about 842 tokens and the request's words 3,528; with the answer limit of 3,500 the ask is about 7,870 tokens, against the 8,000 a minute of the free plan.

## Run 1: the step as RR-08 left it

Run on 2026-12-07. Tokens: 15,783 of 20,000 (`qwen/qwen3.8-27b` 15,783). Time: 1 min 8 s.

| # | Step | Model | Try | Finish reason | Usable | Input tokens | Thinking tokens | Answer tokens | Generated in all | Characters of answer |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | lessons | `qwen/qwen3.8-27b` | 1 | json_validate_failed | no | not given | not given | not given | not given | 0 |
| 2 | lessons | `qwen/qwen3.8-27b` | 2 | json_validate_failed | no | not given | not given | not given | not given | 0 |

Thinking: what Groq reports apart; failing that, what its total holds beyond the prompt and the completion; failing that, an estimate (marked). Answer: what was generated, less the thinking.

What Groq said when it refused an answer as not valid JSON:

- Ask 1: Groq's error code was `json_validate_failed` and no token count came with it. Its sentence was not kept in this run (the record held only the code); it is kept from the next run on. The model's own text, which Groq may send back with such a refusal (`failed_generation`), held 0 characters: none came, or it came empty.
- Ask 2: Groq's error code was `json_validate_failed` and no token count came with it. Its sentence was not kept in this run (the record held only the code); it is kept from the next run on. The model's own text, which Groq may send back with such a refusal (`failed_generation`), held 0 characters: none came, or it came empty.

The shape of each failed answer (counts, read from the raw answer kept on this computer; no word of it is shown):

| # | Try | Characters | Starts with `{` | Ends with `}` | Open braces at the end | Ends inside a string | Lessons begun | Different lesson texts | Reads as |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 0 | no | no | 0 | no | 0 | 0 | not valid JSON |
| 2 | 2 | 0 | no | no | 0 | no | 0 | 0 | not valid JSON |

**2 of the 2 requests came back with no token count from Groq, so the 15,783 tokens of this run are the client's guess** (the whole ask is counted for an answer that Groq refuses without a count, so that the caps stay on the safe side), not what Groq counted.

**The rule reads this as R3.** The first ask ended with "json_validate_failed" and its answer could not be used. The answer was not cut off and could not be used. The shape is shown, nothing is built, and the reviewer decides (see the report).

The step stopped: The AI step "lessons" failed: the answer was not valid JSON, also on the second try.

## Run 2: on the fix

Not run: the rule names no fix for run 1's reading.

## The same step in the sample runs (not part of the run above)

The first ask of the lessons step, as a sample run made it through the step's own code, with its answers kept by RR-09 part B1. It is the same step with the same settings (thinking "low", an answer limit of 3,500 tokens), read by the same rule, but it is **not run 1 of LESSONS-2** (its input is a different report's evidence, and it was not asked for by this check), so it does not change the reading of run 1 above. The numbers are Groq's.

| Sample run | Finish reason | Usable | Input tokens | Thinking tokens | Answer tokens | Generated in all | Characters of answer | The rule reads it as |
|---|---|---|---|---|---|---|---|---|
| Making Tax Digital bookkeeping (United Kingdom) | length | yes | 3,798 | 3,188 | 312 | 3,500 | 842 | R1 |

In Making Tax Digital bookkeeping (United Kingdom), thinking used 3,188 of the 3,500 tokens of the limit and the visible answer got 312, so the answer was cut off; Groq reports the thinking apart (`completion_tokens_details.reasoning_tokens`).

## Every ask that failed, from the answers kept

Each row is one request that Groq answered and that gave no usable answer, or that was cut off at its limit. The raw answers are kept in the run's local folder (git-ignored) and are not shown. The thinking is what Groq reports apart, or else what its total holds beyond the prompt and the completion, or else an estimate (marked); the answer is what was generated, less the thinking.

| Step | Model | Try | Finish reason | Usable | Input tokens | Thinking tokens | Answer tokens | Characters of answer |
|---|---|---|---|---|---|---|---|---|
| lessons | `qwen/qwen3.8-27b` | 1 | json_validate_failed | no | not given | not given | not given | 0 |
| lessons | `qwen/qwen3.8-27b` | 2 | json_validate_failed | no | not given | not given | not given | 0 |

