# The India and UK samples, finished: results (RR-09, part D; carried on in RR-10, part C)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written by `npm run sample -- results4` on 2026-12-07. The checks, the bars and the caps are in `docs/evals/SAMPLES-4.md`, written before any live call. The bars are those of [SAMPLES-1](SAMPLES-1.md); the results of the check before this one are in [SAMPLES-3-results.md](SAMPLES-3-results.md). This file holds counts, names and the report's own words (each claim's quote is at most 300 characters and is in the report file). No page text, no keys, no raw run data.

## Summary

| Run | Mode | Tokens | Time | Bar 1 | Bar 2 | Bar 3 | Bar 4 | Bar 5 | State |
|---|---|---|---|---|---|---|---|---|---|
| GST billing for small shops (India) | full | 139,806 | 14 min 44 s | pass | FAIL | pass | pass | pass | report made |
| Making Tax Digital bookkeeping (United Kingdom) | full | 87,540 | 11 min 48 s | pass | FAIL | pass | pass | pass | report made |

## GST billing for small shops (India)

Idea: A GST billing and invoicing app for small shops and traders in India, with e-invoices, e-way bills and payment reminders on WhatsApp.

Mode: full report. Countries: IN. Competitors confirmed: ClearTax GST, Zoho Books, TallyPrime, Busy GST, myBillBook GST.

Earlier attempts, kept when the run was started again: 1 (82,158 tokens in all, which are not in the table below).

- Attempt 1: 82,158 tokens, 614 s, 14 proposals passed the checks. The earlier run, which made its report (its results are in the file of the check before this one).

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
| Write the lessons | done | 54,841 | 323 |
| Put the report together | done | 0 | 0 |
| **All** | | **139,806** | **884** (14 min 44 s) |

Tokens by model:

- `openai/gpt-oss-120b`: 46,924 tokens in 30 calls.
- `qwen/qwen3.8-27b`: 34,945 tokens in 11 calls.
- `openai/gpt-oss-20b`: 10,899 tokens in 10 calls.
- Not in the lines above: 47,038 tokens of steps that failed or were refused. They record their tokens, not the model; the job of the step names it. If Groq gave no count for an answer it refused, the client counted the whole ask for it, and that part is guessed (Groq gave no count); a step that stopped does not record how much of its total that is (the failed asks table below shows which asks came back with a count).

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 72 of 72 claims found again in the page the run kept; 4 more rest on a web archive copy that the run does not keep (shown claims: 76) | pass |
| 2. At most 10% of claims dropped | 10 of 98 written by the AI (10.2%); refused by code alone: 6.1% | FAIL |
| 3. At most 150,000 tokens | 139,806 | pass |
| 4. At most 25 minutes | 14 min 44 s | pass |
| 5. The lessons check ran | yes 5, partly 3, no 1, not answered 0 | pass |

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
| Write the lessons | done | 15,417 | 65 |
| Put the report together | done | 0 | 0 |
| **All** | | **87,540** | **708** (11 min 48 s) |

Tokens by model:

- `openai/gpt-oss-120b`: 37,349 tokens in 24 calls.
- `qwen/qwen3.8-27b`: 34,247 tokens in 11 calls.
- `openai/gpt-oss-20b`: 8,646 tokens in 9 calls.
- Not in the lines above: 7,298 tokens of steps that failed or were refused. They record their tokens, not the model; the job of the step names it. If Groq gave no count for an answer it refused, the client counted the whole ask for it, and that part is guessed (Groq gave no count); a step that stopped does not record how much of its total that is (the failed asks table below shows which asks came back with a count).

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 53 of 53 claims found again in the page the run kept; 6 more rest on a web archive copy that the run does not keep (shown claims: 59) | pass |
| 2. At most 10% of claims dropped | 11 of 70 written by the AI (15.7%); refused by code alone: 11.4% | FAIL |
| 3. At most 150,000 tokens | 87,540 | pass |
| 4. At most 25 minutes | 11 min 48 s | pass |
| 5. The lessons check ran | yes 6, partly 2, no 2, not answered 0 | pass |

What the checks took out of what the AI wrote:

| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |
|---|---|---|---|---|
| Facts | 28 | 7 | 2 | 0 |
| Changes over time | 8 | 1 | 0 | 0 |
| Features | 34 | 0 | 1 | 0 |
| Open roles | 0 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | |

## The lessons, for the reviewer to rate

The bar is **7 of 10 lessons specific** (a lesson is specific when it names a competitor or a number and says what to do about it), as in [LESSONS-1](LESSONS-1.md). The builder has not rated them: the last column is for the reviewer. Each lesson is listed with its id, its kind and the ids it cites (claims and counted numbers); the report file holds the words they rest on.

| Report | Id | Kind | Lesson | Cites | Reviewer (specific or not) |
|---|---|---|---|---|---|
| GST billing for small shops (India) | l1 | gap (reading) | Address the specific complaint in Zoho Books reviews that e-way bills can be generated on mobile but cannot be printed, by ensuring print-ready e-way bill outputs are a core feature. | n013, c012 | yes (flag: l8 makes the same point; both rest on n013, mobile printing of e-way bills) |
| GST billing for small shops (India) | l2 | gap (reading) | Resolve the lack of journal entry functionality cited in Busy GST reviews by including robust double-entry accounting capabilities that support journal vouchers. | n017, c034 | yes |
| GST billing for small shops (India) | l3 | gap (reading) | Differentiate from Zoho Books by ensuring second-language translation is available, as users have rated the lack of this feature poorly in recent reviews. | n014, c011 | yes |
| GST billing for small shops (India) | l4 | gap | Focus on ease of use as a primary selling point, since Zoho Books reviews frequently praise its simple operation, suggesting this is a key driver for small business adoption. | n011, n012 | no ("focus on ease of use" is generic, even with a name) |
| GST billing for small shops (India) | l5 | copy | Copy TallyPrime's approach to sharing invoices and orders instantly via WhatsApp, as this aligns with the founder's idea and is a listed feature in the evidence. | c032, c033 | yes |
| GST billing for small shops (India) | l6 | copy | Adopt myBillBook's strategy of offering a free plan to lower the barrier to entry, as three of the five competitors listed in the evidence provide free tiers. | n009, c061 | yes |
| GST billing for small shops (India) | l7 | avoid | Avoid aggressive sales tactics such as spam calling on Sundays, which users explicitly complain about in Busy GST reviews, by implementing opt-in communication channels only. | n015, c036 | yes |
| GST billing for small shops (India) | l8 | avoid | Do not rely solely on desktop-first workflows, as Zoho Books users complain about missing mobile printing options, indicating a need for full mobile parity. | n013, c019 | yes (flag: same point as l1; both rest on n013) |
| Making Tax Digital bookkeeping (United Kingdom) | l1 | gap (reading) | Position the product explicitly for Making Tax Digital (MTD) compliance, as Xero users praise its MTD support in reviews, while competitors like QuickBooks and FreeAgent focus on general Self Assessment or end-of-year filing without highlighting quarterly HMRC updates. | n017, c002, c029 | yes (flag: says what competitors lack, "without highlighting", from what their pages do not show: an inference from absence, not a fact) |
| Making Tax Digital bookkeeping (United Kingdom) | l2 | gap (reading) | Target sole traders and small landlords specifically, as QuickBooks Self-Employed is designed for sole traders but lacks landlord-specific features, and Xero's broad small business focus leads to complaints about missing basic features for specific user needs. | c001, n013 | yes (flag: "lacks landlord-specific features" is the same kind of inference from absence) |
| Making Tax Digital bookkeeping (United Kingdom) | l3 | gap | Offer a free plan for users with specific bank accounts, as FreeAgent is the only competitor among the four listed to offer a £0.00 plan, creating a distinct acquisition channel that others lack. | c020, c021, n009 | yes |
| Making Tax Digital bookkeeping (United Kingdom) | l4 | copy | Include a 30-day free trial, as this is a standard expectation among major competitors like QuickBooks Self-Employed, FreeAgent, and Xero, ensuring low-friction onboarding for new users. | c003, c019, c032 | yes |
| Making Tax Digital bookkeeping (United Kingdom) | l5 | copy | Implement smart document capture for receipts and invoices, as this feature is listed by QuickBooks, FreeAgent, and Xero, making it a table-stake expectation for digital record-keeping. | c005, c024, c039 | yes |
| Making Tax Digital bookkeeping (United Kingdom) | l6 | avoid | Avoid frequent, disruptive UI changes that remove familiar features, as Xero users complain in reviews that new home screens and removed search functions make the software less intuitive and harder to use. | n011, n012 | yes |
| Making Tax Digital bookkeeping (United Kingdom) | l7 | avoid | Ensure bank reconciliation and balance visibility are stable and prominent, as Xero users report bugs where total bank balances are removed or reconciliation fails to refresh, leading to frustration and negative reviews. | n014, n006 | yes |
| Making Tax Digital bookkeeping (United Kingdom) | l8 | avoid | Do not neglect basic formatting and setup capabilities, as Xero users criticize the inability to format addresses properly during setup, which undermines professional trust in the software. | n016, n013 | yes |

**Rated by the reviewer, 2026-12-07 (RR-12, part A):** India 7 of 8 specific, **PASS** (l4 is generic). UK 8 of 8 specific, **PASS**. Two flags, not failures: India's l8 repeats l1 (both rest on n013); the UK's l1 and l2 state what competitors lack from what their pages do not show, which is an inference from absence, not a fact.

## Compared with SAMPLES-1

The same ideas, made again. Pages, prices, the web archive and the network change from day to day, so the proposals and the competitors can differ: the bars are compared, not the reports. The seconds are the time each step ran for, as the script measured it.

### GST billing for small shops (India)

Competitors confirmed in SAMPLES-1: Zoho Books, ClearTax GST, Tally.ERP 9, Busy Accounting, QuickBooks Online. Now: ClearTax GST, Zoho Books, TallyPrime, Busy GST, myBillBook GST.

| Step | Tokens, SAMPLES-1 | Tokens, now | Seconds, SAMPLES-1 | Seconds, now |
|---|---|---|---|---|
| Propose competitors | 876 | 801 | 29 | 49 |
| Confirm competitors | 0 | 0 | 0 | 0 |
| Read their pages | 0 | 0 | 22 | 23 |
| Read their history | 19,129 | 23,936 | 190 | 182 |
| Find the facts | 15,971 | 19,659 | 90 | 83 |
| Read reviews and comments | 0 | 0 | 25 | 31 |
| Tag reviews and comments | 9,802 | 13,513 | 63 | 72 |
| Find their offer | 12,645 | 18,382 | 59 | 94 |
| Find how they sell | 10,939 | 8,674 | 72 | 26 |
| Check the evidence | 0 | 0 | 0 | 0 |
| Write the lessons | 12,796 | 54,841 | 63 | 323 |
| Put the report together | 0 | 0 | 0 | 0 |
| **All** | **82,158** | **139,806** | **614** (10 min 14 s) | **884** (14 min 44 s) |

| Bar | SAMPLES-1 | Now |
|---|---|---|
| 1. Every shown claim has a found quote | 44 of 44 found again; 6 on archive copies (pass) | 72 of 72 found again; 4 on archive copies (pass) |
| 2. At most 10% of claims dropped | 3 of 77 (3.9%); refused by code alone 2.6% (pass) | 10 of 98 (10.2%); refused by code alone 6.1% (FAIL) |
| 3. At most 150,000 tokens | 82,158 (pass) | 139,806 (pass) |
| 4. At most 25 minutes | 10 min 14 s (pass) | 14 min 44 s (pass) |
| 5. The lessons check ran | yes 6, partly 0, no 4 (pass) | yes 5, partly 3, no 1 (pass) |

| Dropped, by source | Written, SAMPLES-1 | Dropped, SAMPLES-1 | Written, now | Dropped, now |
|---|---|---|---|---|
| Facts | 27 | 2 | 37 | 8 |
| Changes over time | 9 | 0 | 6 | 1 |
| Features | 20 | 1 | 43 | 1 |
| Open roles | 21 | 0 | 12 | 0 |
| Set aside when the evidence was checked again | | 0 | | 0 |

### Making Tax Digital bookkeeping (United Kingdom)

Competitors confirmed in SAMPLES-1: QuickBooks Self-Employed, Xero Accounting, FreeAgent, Sage Business Cloud Accounting, KashFlow Accounting. Now: QuickBooks Self-Employed, FreeAgent Accounting, Xero Accounting, Sage Business Cloud Accounting, KashFlow Accounting.

| Step | Tokens, SAMPLES-1 | Tokens, now | Seconds, SAMPLES-1 | Seconds, now |
|---|---|---|---|---|
| Propose competitors | 871 | 855 | 17 | 18 |
| Confirm competitors | 0 | 0 | 0 | 0 |
| Read their pages | 0 | 0 | 23 | 21 |
| Read their history | 32,720 | 21,848 | 332 | 303 |
| Find the facts | 20,711 | 18,465 | 107 | 97 |
| Read reviews and comments | 0 | 0 | 30 | 44 |
| Tag reviews and comments | 10,411 | 7,642 | 64 | 11 |
| Find their offer | 17,883 | 16,309 | 71 | 85 |
| Find how they sell | 9,708 | 7,004 | 36 | 65 |
| Check the evidence | 0 | 0 | 0 | 0 |
| Write the lessons | 16,607 | 15,417 | 122 | 65 |
| Put the report together | 0 | 0 | 0 | 0 |
| **All** | **108,911** | **87,540** | **802** (13 min 22 s) | **708** (11 min 48 s) |

| Bar | SAMPLES-1 | Now |
|---|---|---|
| 1. Every shown claim has a found quote | 54 of 54 found again; 6 on archive copies (pass) | 53 of 53 found again; 6 on archive copies (pass) |
| 2. At most 10% of claims dropped | 17 of 86 (19.8%); refused by code alone 17.4% (FAIL) | 11 of 70 (15.7%); refused by code alone 11.4% (FAIL) |
| 3. At most 150,000 tokens | 108,911 (pass) | 87,540 (pass) |
| 4. At most 25 minutes | 13 min 22 s (pass) | 11 min 48 s (pass) |
| 5. The lessons check ran | yes 7, partly 0, no 2 (pass) | yes 6, partly 2, no 2 (pass) |

| Dropped, by source | Written, SAMPLES-1 | Dropped, SAMPLES-1 | Written, now | Dropped, now |
|---|---|---|---|---|
| Facts | 25 | 6 | 28 | 9 |
| Changes over time | 17 | 11 | 8 | 1 |
| Features | 35 | 0 | 34 | 1 |
| Open roles | 9 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | 0 |

## Lessons dropped for making the same point (RR-08, part B3)

A lesson is dropped when every id it cites is also cited by another lesson of the same kind; of two lessons that cite the same ids the later one goes. The drop is counted with the lessons that the checks dropped.

| Report | Written by the AI | Kept | Dropped by the checks | Of them, for making the same point |
|---|---|---|---|---|
| GST billing for small shops (India) | 10 | 8 | 2 | 0 |
| Making Tax Digital bookkeeping (United Kingdom) | 10 | 8 | 2 | 0 |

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

## India: carried on in RR-10

The India run of RR-08 stopped at the lessons step, which failed again on the saved evidence in [LESSONS-2](LESSONS-2.md) (run 1: both tries refused by Groq as not valid JSON, with no count). RR-10 turned thinking off for that step; [LESSONS-2 run 2](LESSONS-2-results.md) finished on the same evidence. By [SAMPLES-4](SAMPLES-4.md) (the section added in RR-10) the stopped run is carried on once by the same command, and a fresh run is made only if that fails.

The run was carried on and made its report. The lessons step: done, 8 lessons kept. 2 lessons dropped by the checks. A second ask for the lessons that failed the checks was not made: the free AI allowance was used up for the moment.
