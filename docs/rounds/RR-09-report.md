# RR-09 report: why the India lessons fail, Busy's prices, the India and UK samples, and VOICE-4 recorded

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: STOPPED, in part B (a decision that is the reviewer's) and in part D (the free allowance).** Parts A, C and E are done; everything is pushed on `rr-09-lessons`; nothing is merged.

- **Part B found what it could and built nothing.** The rule of LESSONS-2, written before any call, read run 1 as **R3**: both tries of the lessons step's first ask on India's saved evidence were **refused by Groq itself** (HTTP 400, `json_validate_failed`), with no token count and no text of the answer. R3 says: show why, build nothing, ask the reviewer. **Then the UK sample run measured the same step's first ask as cut off at its 3,500-token limit with thinking at 3,188 tokens and 312 tokens of answer** (Groq's own count), which the same rule reads as R1 ("build (a): thinking off"). Run 1 and the UK run give two readings of one rule; I did not choose between them. See question 1.
- **Part D: UK went as far as the lessons and stopped there:** the day's allowance of `qwen/qwen3.8-27b` was used up (Groq asked for about 28 minutes), as D3 says: stopped cleanly, command below. **India was not run again:** same input, same failure (your rule, A4/Q2). Neither public sample is replaced.

The command for the owner, when Qwen's allowance is back **and the reviewer has answered question 1** (without a change to the lessons step the UK ask is likely to be cut off again, as its first try was):

```
npm run sample -- uk-mtd-bookkeeping
npm run sample -- in-gst-billing
```

## Parts

| Part | Done | Commits | Files |
|---|---|---|---|
| A. Records | Yes. The merge hash of #9 (`0f6f435e1fd23eb192b6fcc071286a871068216b`); VOICE-4 rated by the AI reviewer (22 right, 7 weak, 1 wrong, FAIL) written into the reviewer column of the results file, with the seven weak and the one wrong; the decision that tags stay and there are no more tag rounds; the answers to RR-08's questions 1 to 7; "about 4 full reports a day on the free plan" written into DEPLOY.md and PRD section 7. The case study does not exist yet, so the tags limit is in the PRD, HANDOFF and DECISIONS only | d3f73d1 | `docs/DECISIONS.md`, `docs/DEPLOY.md`, `docs/PRD.md`, `docs/evals/SAMPLES-3-results.md` |
| B1. Keep what failed | Yes. Every raw answer of a sample run's asks, with its finish reason and Groq's numbers (thinking apart when Groq gives it: it does, as `completion_tokens_details.reasoning_tokens`), goes to `.cache/samples/<id>.answers.jsonl` (git-ignored, never published). The whole text is kept only for an ask that failed (not usable, or cut off). A refused answer also keeps Groq's own sentence (added after run 1 showed the gap). The results show the finish reason, the tokens and the shape in counts, never the text. Tests with fixtures (this round adds 38 tests in all) | 1cdc21e, 87d5e23 | `src/lib/ai/answers.ts`, `src/lib/ai/groq.ts`, `src/lib/intake/serve.ts` and the six other `serve.ts` (one line each: `onAnswer: deps.onAnswer`), `tests/answers.test.ts`, `tests/groq.test.ts`, `tests/lessons.test.ts`, `tests/evalSupport.test.ts` |
| B2. Groq's docs | Yes, quoted with links and the date read (2026-12-07) in `docs/evals/LESSONS-2.md` | 1cdc21e | `docs/evals/LESSONS-2.md` |
| B3, B4. The diagnosis, rule and bar, written before any call | Yes. **Named LESSONS-2, not LESSONS-1**: `docs/evals/LESSONS-1.md` is RR-05's check with its ratings and results, and writing over it would have erased them | 1cdc21e | `docs/evals/LESSONS-2.md`, `src/lib/samples/lessons2.ts` (the rule in code), `scripts/sample.ts`, `tests/lessons2.test.ts` |
| B5. Run 1, then the fix and run 2 | **Run 1 made: R3. No fix built, so no run 2.** | 87d5e23, b4ef3b0 | `docs/evals/LESSONS-2-results.md` |
| C. Busy's prices | Yes, from the saved evidence only (0 tokens). **Known limit; the plan rule is not changed.** `npm run sample -- plan-layout` reproduces the counts | 9977409 | `docs/evals/BUSY-1.md`, `src/lib/samples/layout.ts`, `tests/layout.test.ts`, `scripts/sample.ts` |
| D. The samples | **Partly.** `docs/evals/SAMPLES-4.md` written before any call; UK continued once and stopped at the lessons; India not run again; `docs/evals/SAMPLES-4-results.md` written by `npm run sample -- results4` | 9e97ee4, b4ef3b0 | `docs/evals/SAMPLES-4.md`, `docs/evals/SAMPLES-4-results.md`, `scripts/sample.ts` |
| E. Finish | Yes: verify and e2e green; PRD, HANDOFF and DECISIONS brought up to date; branch pushed; not merged | b4ef3b0 and the commit with this report | `docs/PRD.md`, `docs/HANDOFF.md`, `docs/DECISIONS.md`, this report |

Cut order: nothing was cut. B was never cut.

## LESSONS-2: the numbers

Before the fix is all there is; **no fix was built.**

**Counted without a call** (before writing the file): the lessons ask for India's saved evidence is 96 entries, 92 shown, about **7,870 tokens** with its 3,500-token answer limit; the US ask that finished in RR-07 is about **7,866**; the UK ask (now, with 59 claims and 18 numbers) came to **7,298** measured by Groq (3,798 in, 3,500 out). So the size of the ask alone does not tell the India failure from the US success. Neither India's nor the US evidence has anything unusual in its characters (19 and 12 characters of 14,800 are not plain text, mostly ₹ and curly quotes).

**Run 1** (India's saved evidence, through `writeLessons`, cap 20,000, `qwen/qwen3.8-27b` only, 1 min 8 s):

| # | Try | Finish reason | Usable | Input | Thinking | Answer | Characters of answer |
|---|---|---|---|---|---|---|---|
| 1 | 1 | `json_validate_failed` (Groq's HTTP 400) | no | not given | not given | not given | 0 |
| 2 | 2 | `json_validate_failed` (Groq's HTTP 400) | no | not given | not given | not given | 0 |

Tokens: **15,783 of 20,000, which are the client's guess**: Groq sent no count with either refusal, so the client counts the whole ask for each (this is why RR-08's "47,038 tokens for the failed lessons step" is also mostly a guess; the real use is not known). The rule reads it as **R3** (not cut off, not usable). **What it does not show:** why Groq refused. The record held Groq's error code but not its sentence (a gap of mine; it is kept now), and I did not run it again, because the run is once by the file I wrote before the call, and by your rule (A4/Q2) the same input gives the same failure.

**Seen afterwards, not run 1 and shown apart in the results:** the UK sample run's first lessons ask (same step, same settings: thinking `"low"`, limit 3,500) was **cut off at the limit; Groq reports 3,500 generated, of which 3,188 thinking and 312 answer** (842 characters), input 3,798. By the rule: thinking 3,188 > 1,750, so R1. Its repair never got an answer: Qwen's daily allowance was used up (429, about 28 minutes).

What fits both, and **is a hypothesis, not proven**: with thinking `"low"` Qwen sometimes spends the whole 3,500 tokens thinking. When it has written part of the answer, the ask is cut off (UK: 312 tokens of answer). When it has written none, the content is empty, and Groq's JSON mode refuses it as not valid JSON (India run 1: 0 characters). Against it, or at least unexplained: in RR-08's third India run the repair, which asks with thinking `"none"`, was still cut off. Either Qwen did not honour `"none"` there, or the answer is long without thinking. Nothing recorded then can tell.

## What was built

- **The record of a failed ask** (B1, above). It changes nothing a report holds and nothing on the deployed site (no route sets `onAnswer` there).
- **The diagnosis tools:** the rule of LESSONS-2 in code (`diagnose`, with the thresholds and edge cases tested), the shape of a failed answer in counts (`shapeOf`), the bar (`barsOf`), and the results file. `npm run sample -- lessons2`, `lessons2-fix` (refuses to run unless the rule read run 1 as R1), `lessons2-results`, `plan-layout`, `results4`.
- **Not built:** (a), thinking off for the lessons step. It is `reasoningEffort: "none"` on the two asks in `src/lib/report/lessons.ts` (Groq's docs allow it for this model, quoted in LESSONS-2.md), with a fixture test. I did not build it because run 1, the run the rule is written for, read R3, which names no fix (see question 1). Splitting the step into smaller asks (b) is not needed if (a) works; the docs allow (a).
- **If (a) is built, what it costs for every report:** the words sent are the same. It removes the thinking tokens (3,188 in the one measured ask) and nothing else is counted without a call. A free brief does not use Qwen, and `"none"` maps to the smallest setting for `openai/gpt-oss-120b`, which it already uses.

## Busy's layout (part C)

From the saved India run, no call; counts only; details in `docs/evals/BUSY-1.md`. The four drops are right refusals, not a rule that is too strict:

| Price | Where the plan's name stands |
|---|---|
| Busy, "Smart", ₹16,500 | on 12 lines of the 456-line pricing page; nearest above is **73 lines up** with 1 other amount between; nearest below 102 lines down |
| Busy, "Mobile Accounting", ₹5,000 | on **1 line**, **153 lines above** the quote, 3 other amounts between |
| Busy, "Mobile Accounting", ₹8,000 | the same 1 line, **177 lines above**, 4 other amounts between |
| myBillBook, a price change | the new price stands alone on its own 11-character line; the word "plan" is on none of the three lines above it |

In each Busy price the line directly above the quote is a short label (5 to 8 characters) that is neither the AI's name nor the name of either plan kept for Busy. A rule that took names that far away would bring back the wrong-plan prices of FACTS-1; a rule that took the short label would rewrite the claim. So **a known limit** (HANDOFF), and India's 10.2% stands as measured.

## The samples: bars and tokens (part D)

| Run | Tokens | Time | Bar 1 | Bar 2 | Bar 3 | Bar 4 | Bar 5 | State |
|---|---|---|---|---|---|---|---|---|
| UK, continued (RR-08 stopped it at the history) | **79,421** of 150,000 (this command added 56,718) | 11 min 43 s (the whole run) | not tested | **FAIL, 11 of 70 (15.7%)** for the steps that ran (refused by code alone 11.4%; SAMPLES-1 was 19.8%, SAMPLES-2's US 11.9%) | pass | pass | not tested | stopped at the lessons: Qwen's allowance |
| India, not run again | 132,003 (as in RR-08, of which 47,038 are the lessons step's guess) | 13 min 22 s | not tested | FAIL, 10 of 98 (10.2%), unchanged | pass | pass | not tested | not finished |

The 11 UK drops are 7 facts and 1 change refused by code, 2 facts and 1 feature that the support check said no to (I did not read the reasons one by one). It is the steps that ran, not a verdict on a finished report.

**Tokens by model, for what this round's commands used** (the UK saved run's lines minus the part RR-08 already had, 22,703 on `openai/gpt-oss-120b`; the lessons ask is Groq's own count):

| Run | `qwen/qwen3.8-27b` | `openai/gpt-oss-120b` | `openai/gpt-oss-20b` | Total |
|---|---|---|---|---|
| LESSONS-2 run 1 (the client's guess, Groq gave no count) | 15,783 | 0 | 0 | **15,783** of 20,000 |
| UK, continued: facts, offer, lessons first ask | 29,029 + 7,298 = 36,327 | 14,646 (tags 7,642, open roles 7,004; the history made no new calls) | 5,745 | **56,718** of 150,000 (79,421 with RR-08's part) |
| **All of RR-09** | 52,110 | 14,646 | 5,745 | **72,501** |

Time: LESSONS-2 run 1, 1 min 8 s; the UK command, about 6 min 20 s of its own (11 min 43 s for the whole run). All on the free Groq account; nothing paid; no search key used.

**Qwen's allowance and "4 full reports a day":** Qwen ran out in the UK run's lessons step. Each failed lessons try costs about 7,300 to 7,900 Qwen tokens, so a report whose lessons fail twice spends about 15,000 on nothing; that makes the 4 a day optimistic until the lessons step works.

## Checks

- `npm run verify`: tsc OK; lint OK, 0 errors, 0 warnings; **1,023 tests in 56 files passed** (RR-08: 985 in 53); build OK. **Exit status 0**, read directly.
- `npm run e2e`: **92 browser tests passed** (desktop 1280 and phone 390, light and dark; the same 92 as RR-08, because no page changed). **Exit status 0**, read directly. The two public samples were not replaced, so the check of repeated lessons still does not run on a new file.
- Tests never call the network or the AI. Live calls were made only by `npm run sample -- lessons2` and `npm run sample -- uk-mtd-bookkeeping`, and each printed its tokens.

## Screenshots

None: no page changed.

## New wording

No new sentence that a user will see. The new sentences are in docs and in results files for you (the results' headings and notes), not in the product.

## Questions

1. **The lessons step (the main one).** The rule gave R3 on India's saved evidence (build nothing, ask) and R1 on the UK run's first ask (build (a)). Do you want (a) now, built on the UK measurement, with LESSONS-2 run 2 on India's evidence as the test? **I recommend yes.** Written plainly: `reasoningEffort: "none"` on the two asks of `writeLessons`, a fixture test, and then `lessons2-fix` (whose guard I would change to accept an R1 reading from the sample runs' kept answers; the file would say so). If run 2 misses its bar, (b) splitting the step is the fallback. Two cautions: (i) RR-08 once saw a repair with thinking `"none"` cut off again, so `"none"` may not be enough; run 2 is what tells. (ii) If you would rather have the cause of Groq's refusal first, **one more run of the same ask with Groq's sentence now kept** (cap 20,000, about 16,000 guessed tokens of Qwen) would show it; I did not make it, because the run is once.
2. **A guess for a refusal.** The client counts the whole ask for an answer that Groq refuses as not valid JSON without a count, so a refused ask shows as about 7,900 tokens. That keeps the caps safe but inflates the totals (India's 132,003). Do you want it kept, or counted at the words sent only? The real use is on Groq's usage page, which only the owner can see.
3. **UK and India commands.** Both are above. I recommend not running either before question 1 is answered: the UK lessons ask would very likely be cut off again, and the India ask has failed twice.
4. **The name.** I used `LESSONS-2` for the diagnosis because `LESSONS-1` is RR-05's check (its ratings are in it). Say if you want them merged or renamed.
5. **The case study** is not in the repository yet, so "tags are a known limit" is in the PRD, HANDOFF and DECISIONS. It goes into the case study when that is written (as a DRAFT in `private/` for the owner, by the rule in CLAUDE.md).
6. **A fresh India run?** If (a) works, continuing the stopped India run adds one lessons try (about 7,900 guessed tokens, 15,800 if both tries are used) to its 132,003, so it can finish only just under the 150,000 cap and has no room for a second chance; a fresh run would cost about 80,000 to 130,000 tokens. I would continue it once and make a fresh run only if that fails. Your word.
