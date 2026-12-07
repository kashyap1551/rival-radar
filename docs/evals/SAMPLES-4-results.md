# The India and UK samples, finished: results (RR-09, part D)

Written by `npm run sample -- results4` on 2026-12-07. The checks, the bars and the caps are in `docs/evals/SAMPLES-4.md`, written before any live call. The bars are those of [SAMPLES-1](SAMPLES-1.md); the results of the check before this one are in [SAMPLES-3-results.md](SAMPLES-3-results.md). This file holds counts, names and the report's own words (each claim's quote is at most 300 characters and is in the report file). No page text, no keys, no raw run data.

## Summary

| Run | Mode | Tokens | Time | Bar 1 | Bar 2 | Bar 3 | Bar 4 | Bar 5 | State |
|---|---|---|---|---|---|---|---|---|---|
| GST billing for small shops (India) | full | 132,003 | 13 min 22 s | not tested | FAIL | pass | pass | not tested | not finished |
| Making Tax Digital bookkeeping (United Kingdom) | full | 79,421 | 11 min 43 s | not tested | FAIL | pass | pass | not tested | not finished |

## GST billing for small shops (India)

Idea: A GST billing and invoicing app for small shops and traders in India, with e-invoices, e-way bills and payment reminders on WhatsApp.

Mode: full report. Countries: IN. Competitors confirmed: ClearTax GST, Zoho Books, TallyPrime, Busy GST, myBillBook GST.

Earlier attempts, kept when the run was started again: 1 (82,158 tokens in all, which are not in the table below).

- Attempt 1: 82,158 tokens, 614 s, 14 proposals passed the checks. The earlier run, which made its report (its results are in the file of the check before this one).

**Not finished.** "Write the lessons" is failed: The AI step "lessons" failed: the answer was cut off before its end, also on the second try. The report is saved; the bars below are for what exists so far.

| Step | Status | Tokens | Seconds |
|---|---|---|---|
| Propose competitors | done | 801 | 49 |
| Confirm competitors | done | 0 | 0 |
| Read their pages | done | 0 | 23 |
| Read their history | done | 23,936 | 182 |
| Find the facts | done | 19,659 | 83 |
| Read reviews and comments | done | 0 | 31 |
| Tag reviews and comments | done | 13,513 | 72 |
| Find their offer | done | 18,382 | 94 |
| Find how they sell | done | 8,674 | 26 |
| Check the evidence | done | 0 | 0 |
| Write the lessons | failed | 47,038 | 241 |
| Put the report together | waiting | 0 | 0 |
| **All** | | **132,003** | **802** (13 min 22 s) |

Tokens by model:

- `openai/gpt-oss-120b`: 46,924 tokens in 30 calls.
- `qwen/qwen3.8-27b`: 29,578 tokens in 10 calls.
- `openai/gpt-oss-20b`: 8,463 tokens in 9 calls.
- Not in the lines above: 47,038 tokens of steps that failed or were refused. They record their tokens, not the model; the job of the step names it.

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 0 of 0 claims found again in the page the run kept; 0 more rest on a web archive copy that the run does not keep (shown claims: 0) | not tested |
| 2. At most 10% of claims dropped | 10 of 98 written by the AI (10.2%); refused by code alone: 6.1% | FAIL |
| 3. At most 150,000 tokens | 132,003 | pass |
| 4. At most 25 minutes | 13 min 22 s | pass |
| 5. The lessons check ran | the lessons step has not run | not tested |

What the checks took out of what the AI wrote:

| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |
|---|---|---|---|---|
| Facts | 37 | 5 | 3 | 0 |
| Changes over time | 6 | 1 | 0 | 0 |
| Features | 43 | 0 | 1 | 0 |
| Open roles | 12 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | |

## Making Tax Digital bookkeeping (United Kingdom)

Idea: Bookkeeping software for UK sole traders and small landlords that keeps digital records and sends quarterly updates to HMRC for Making Tax Digital for Income Tax.

Mode: full report. Countries: GB. Competitors confirmed: QuickBooks Self-Employed, FreeAgent Accounting, Xero Accounting, Sage Business Cloud Accounting, KashFlow Accounting.

Earlier attempts, kept when the run was started again: 1 (108,911 tokens in all, which are not in the table below).

- Attempt 1: 108,911 tokens, 802 s, 16 proposals passed the checks. The earlier run, which made its report (its results are in the file of the check before this one).

**Not finished.** "Write the lessons" is refused: Groq's limit for qwen/qwen3.8-27b is used up for now (it asks to wait about 28 minutes). Stopped at "lessons". Try again later. The report is saved; the bars below are for what exists so far.

| Step | Status | Tokens | Seconds |
|---|---|---|---|
| Propose competitors | done | 855 | 18 |
| Confirm competitors | done | 0 | 0 |
| Read their pages | done | 0 | 21 |
| Read their history | done | 21,848 | 303 |
| Find the facts | done | 18,465 | 97 |
| Read reviews and comments | done | 0 | 44 |
| Tag reviews and comments | done | 7,642 | 11 |
| Find their offer | done | 16,309 | 85 |
| Find how they sell | done | 7,004 | 65 |
| Check the evidence | done | 0 | 0 |
| Write the lessons | refused | 7,298 | 60 |
| Put the report together | waiting | 0 | 0 |
| **All** | | **79,421** | **703** (11 min 43 s) |

Tokens by model:

- `openai/gpt-oss-120b`: 37,349 tokens in 24 calls.
- `qwen/qwen3.8-27b`: 29,029 tokens in 10 calls.
- `openai/gpt-oss-20b`: 5,745 tokens in 8 calls.
- Not in the lines above: 7,298 tokens of steps that failed or were refused. They record their tokens, not the model; the job of the step names it.

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 0 of 0 claims found again in the page the run kept; 0 more rest on a web archive copy that the run does not keep (shown claims: 0) | not tested |
| 2. At most 10% of claims dropped | 11 of 70 written by the AI (15.7%); refused by code alone: 11.4% | FAIL |
| 3. At most 150,000 tokens | 79,421 | pass |
| 4. At most 25 minutes | 11 min 43 s | pass |
| 5. The lessons check ran | the lessons step has not run | not tested |

What the checks took out of what the AI wrote:

| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |
|---|---|---|---|---|
| Facts | 28 | 7 | 2 | 0 |
| Changes over time | 8 | 1 | 0 | 0 |
| Features | 34 | 0 | 1 | 0 |
| Open roles | 0 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | |

## The lessons, for the reviewer to rate

The bar is **7 of 10 lessons specific** (a lesson is specific when it names a competitor or a number and says what to do about it), as in [LESSONS-1](LESSONS-1.md). The builder has not rated them. Each lesson cites claims or counted numbers by id; the report file holds the words they rest on.

| Report | # | Kind | Lesson | Cites | Specific? (reviewer: yes or no) |
|---|---|---|---|---|---|

## Lessons dropped for making the same point (RR-08, part B3)

A lesson is dropped when every id it cites is also cited by another lesson of the same kind; of two lessons that cite the same ids the later one goes. The drop is counted with the lessons that the checks dropped.

| Report | Written by the AI | Kept | Dropped by the checks | Of them, for making the same point |
|---|---|---|---|---|
| GST billing for small shops (India) | 0 | 0 | 0 | 0 |
| Making Tax Digital bookkeeping (United Kingdom) | 0 | 0 | 0 | 0 |

## Which model tagged each report

From the tokens that the tags step recorded for each model.

| Report | Model of the tags | Tokens of the tags step |
|---|---|---|
| GST billing for small shops (India) | `openai/gpt-oss-120b` (13,513) | 13,513 |
| Making Tax Digital bookkeeping (United Kingdom) | `openai/gpt-oss-120b` (7,642) | 7,642 |

## Asks that failed in the runs of this check (RR-09, part B1)

Each row is one request that Groq answered and that gave no usable answer, or that was cut off at its limit. The raw answers are kept in the run's local folder (git-ignored) and are not shown. The thinking is what Groq reports apart, or else what its total holds beyond the prompt and the completion, or else an estimate (marked); the answer is what was generated, less the thinking.

| Step | Model | Try | Finish reason | Usable | Input tokens | Thinking tokens | Answer tokens | Characters of answer |
|---|---|---|---|---|---|---|---|---|
| lessons | `qwen/qwen3.8-27b` | 1 | length | yes (refused: cut off) | 3,798 | 3,188 | 312 | 842 |

## India: why it was not run again

The India run of RR-08 stands at the lessons step, which failed again on the saved evidence in [LESSONS-2](LESSONS-2.md) (results: [LESSONS-2-results.md](LESSONS-2-results.md)). By the rule of [SAMPLES-4](SAMPLES-4.md) a step whose answer cannot be used is reported at once and its command is not run again, so the India sample was not continued and its public file is not replaced.
