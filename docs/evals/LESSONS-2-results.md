# Lessons check 2: why the India lessons fail (RR-09, part B; run 2 in RR-10, part B): results

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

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

**2 of the 2 requests came back with no token count from Groq, so the 15,783 tokens of this run are guessed (Groq gave no count)** (the whole ask is counted for an answer that Groq refuses without a count, so that the caps stay on the safe side), not what Groq counted.

**The rule reads this as R3.** The first ask ended with "json_validate_failed" and its answer could not be used. The answer was not cut off and could not be used. The shape is shown, nothing is built, and the reviewer decides (see the report).

The step stopped: The AI step "lessons" failed: the answer was not valid JSON, also on the second try.

## Run 2: on the fix (thinking off for the lessons step)

Run on 2026-12-07. Tokens: 7,896 of 20,000 (`qwen/qwen3.8-27b` 5,434, `openai/gpt-oss-20b` 2,462). Time: 1 min 11 s.

| # | Step | Model | Try | Finish reason | Usable | Input tokens | Thinking tokens | Answer tokens | Generated in all | Characters of answer |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | lessons | `qwen/qwen3.8-27b` | 1 | stop | yes | 4,046 | 32 (estimated) | 1,356 | 1,388 | 4,741 |
| 2 | lessons check | `openai/gpt-oss-20b` | 1 | stop | yes | 1,888 | 485 | 89 | 574 | 227 |

Thinking: what Groq reports apart; failing that, what its total holds beyond the prompt and the completion; failing that, an estimate (marked). Answer: what was generated, less the thinking.

**The rule reads this as R4.** The first ask ended with "stop" and its answer was used.

Groq reported no thinking apart for the first ask (thinking is off for it), so the thinking shown for it, 32, is the client's estimate (what was generated, 1,388, less its own count of the visible words), which is within the error of that count; it is not a number from Groq. The finish reason and the tokens generated are Groq's.

The step finished: 8 lessons kept, 2 dropped by the checks, 10 written by the AI.

A second ask for the lessons that failed the checks was not made: the free AI allowance was used up for the moment.

| Bar | Result | What was found |
|---|---|---|
| The first ask gave a whole, usable answer | PASS | finish reason "stop", usable |
| At least 5 lessons passed the code's checks | PASS | 8 kept, 10 written, 2 dropped |
| The lessons check (the second check) ran | PASS | yes 5, partly 3, no 1, unanswered 0 |
| Within the cap of 20,000 tokens | PASS | 7,896 tokens |

**The bar of LESSONS-2: PASS.**

Why run 2 was made: Run 1 reads as R3; the first lessons ask in the run "Making Tax Digital bookkeeping (United Kingdom)" reads as R1. The first ask was cut off at its limit, and thinking used 3,188 of its 3,500 tokens, more than half.

## The same step in the sample runs (not part of the run above)

The first ask of the lessons step, as a sample run made it through the step's own code, with its answers kept by RR-09 part B1. It is the same step with an answer limit of 3,500 tokens (thinking "low" in an ask made before RR-10, thinking off in an ask made after it, which is the fix), read by the same rule, but it is **not run 1 of LESSONS-2** (its input is a different report's evidence, and it was not asked for by this check), so it does not change the reading of run 1 above. The numbers are Groq's.

| Sample run | Finish reason | Usable | Input tokens | Thinking tokens | Answer tokens | Generated in all | Characters of answer | The rule reads it as |
|---|---|---|---|---|---|---|---|---|
| GST billing for small shops (India) | stop | yes | 4,046 | 72 (estimated) | 1,249 | 1,321 | 4,367 | R4 |
| Making Tax Digital bookkeeping (United Kingdom) | length | yes | 3,798 | 3,188 | 312 | 3,500 | 842 | R1 |
| Making Tax Digital bookkeeping (United Kingdom) | stop | yes | 3,774 | 69 (estimated) | 1,375 | 1,444 | 4,801 | R4 |

In Making Tax Digital bookkeeping (United Kingdom), thinking used 3,188 of the 3,500 tokens of the limit and the visible answer got 312, so the answer was cut off; Groq reports the thinking apart (`completion_tokens_details.reasoning_tokens`).

## Every ask that failed, from the answers kept

Each row is one request that Groq answered and that gave no usable answer, or that was cut off at its limit. The raw answers are kept in the run's local folder (git-ignored) and are not shown. The thinking is what Groq reports apart, or else what its total holds beyond the prompt and the completion, or else an estimate (marked); the answer is what was generated, less the thinking.

| Step | Model | Try | Finish reason | Usable | Input tokens | Thinking tokens | Answer tokens | Characters of answer |
|---|---|---|---|---|---|---|---|---|
| lessons | `qwen/qwen3.8-27b` | 1 | json_validate_failed | no | not given | not given | not given | 0 |
| lessons | `qwen/qwen3.8-27b` | 2 | json_validate_failed | no | not given | not given | not given | 0 |

