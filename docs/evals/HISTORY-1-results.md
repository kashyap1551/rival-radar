# History check 1: results

Written by `npm run eval -- history1`. The markets, the bars and the token cap are in `docs/evals/HISTORY-1.md`, written before the run. Quotes are copied by code from the saved copies (at most 300 characters each); no page texts and no keys are kept here.

## Pass bars

| Market | Competitors run | Bar 1: no counted Tally change from the 2025-06-10 copy | AI changes | Refused by code | Rate | Bar 2: at most 10% | Kept changes | Quotes not found | Bar 3: all found | Decided competitors | Bar 4: at least 2 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| US | 5 of 5 | n/a | 5 | 5 | 100.0% | FAIL | 0 | 0 | FAIL | 2 | PASS |
| India | 5 of 5 | PASS | 1 | 0 | 0.0% | PASS | 1 | 0 | PASS | 4 | PASS |

A bar that could not be tested (the AI gave no change, or none was kept) is shown as FAIL: a bar that was not tested is not passed.

## The Tally case (the copy of 2025-06-10)

- The copy was one of the copies compared: yes.
- Counted changes with that copy on either side: 0. Held back by Rule 5: 0. All changes set aside by the code for Tally: 0.

## Tokens and time

| Market | Seconds |
|---|---|
| US | 295.0 |
| India | 192.6 |

openai/gpt-oss-120b: 7 calls, 28154 prompt + 2631 completion = 30785 tokens.

In all: 30785 of 60000 allowed.

## How each competitor ended

| Market | Competitor | How it ended | Archived copies | Pairs compared (changed) | AI changes | Kept | Held back | Set aside | Tokens | Seconds |
|---|---|---|---|---|---|---|---|---|---|---|
| US | Fireflies.ai | not confirmed | 16 | 16 (16) | 2 | 0 | 0 | 2 | 5354 | 65.5 |
| US | Otter.ai | not confirmed | 16 | 16 (16) | 1 | 0 | 0 | 1 | 5069 | 65.1 |
| US | Gong | no change | 16 | 16 (16) | 0 | 0 | 0 | 0 | 4132 | 77.8 |
| US | Chorus.ai | no change | 7 | 7 (0) | 0 | 0 | 0 | 0 | 0 | 23.3 |
| US | Avoma | not confirmed | 16 | 16 (12) | 2 | 0 | 0 | 2 | 4671 | 63.2 |
| India | ClearTax GST | no change | 8 | 8 (8) | 0 | 0 | 0 | 0 | 3395 | 37.9 |
| India | Zoho Invoice | no change | 3 | 3 (0) | 0 | 0 | 0 | 0 | 0 | 15.9 |
| India | Tally.ERP 9 | no change | 14 | 14 (14) | 0 | 0 | 0 | 0 | 4079 | 74.7 |
| India | ProfitBooks | no history | 0 | 0 (0) | 0 | 0 | 0 | 0 | 0 | 0.2 |
| India | Busy Accounting Software | dated changes | 15 | 15 (15) | 1 | 1 | 0 | 0 | 4085 | 63.9 |

## Every call to the AI

Seconds in all; seconds the client held the request back (its own pacing, and a wait that Groq asked for); seconds Groq took to answer; waits Groq asked for; requests sent; and why the call stopped, if it did.

| Market | Competitor | Model | Seconds | Held | Groq's answer | Groq asked to wait | Requests | Stopped |
|---|---|---|---|---|---|---|---|---|
| US | Fireflies.ai | openai/gpt-oss-120b | 2.2 | 0.0 | 2.2 | 0 (0 s) | 1 | no |
| US | Otter.ai | openai/gpt-oss-120b | 1.7 | 0.0 | 1.7 | 0 (0 s) | 1 | no |
| US | Gong | openai/gpt-oss-120b | 0.7 | 0.0 | 0.7 | 0 (0 s) | 1 | no |
| US | Avoma | openai/gpt-oss-120b | 1.5 | 0.0 | 1.5 | 0 (0 s) | 1 | no |
| India | ClearTax GST | openai/gpt-oss-120b | 0.7 | 0.0 | 0.7 | 0 (0 s) | 1 | no |
| India | Tally.ERP 9 | openai/gpt-oss-120b | 0.8 | 0.0 | 0.8 | 0 (0 s) | 1 | no |
| India | Busy Accounting Software | openai/gpt-oss-120b | 1.6 | 0.0 | 1.6 | 0 (0 s) | 1 | no |

7 calls; the slowest took 2.2 s; 0 were stopped.

## Changes set aside, by rule

| Rule | Changes |
|---|---|
| not_consecutive: the two sides are not from two copies of the same page in a row | 3 |
| plan_not_in_quote: the plan's name is not in the quote | 2 |

## US

### Fireflies.ai (fireflies.ai)

Pages: Day 0's saved pages.

Not confirmed: The pages changed between 1 December 2024 and 6 December 2026, but no change could be shown with a quote from both copies.

Copies compared: home page 2024-12-01; home page 2025-03-01; home page 2025-06-02; home page 2025-09-02; home page 2025-12-01; home page 2026-03-02; home page 2026-06-01; home page 2026-09-01; home page 2026-12-06 (the page today); pricing page 2024-12-08; pricing page 2025-03-09; pricing page 2025-05-11; pricing page 2025-09-04; pricing page 2026-01-01; pricing page 2026-03-07; pricing page 2026-06-03; pricing page 2026-09-03; pricing page 2026-12-06 (the page today).

Set aside:

- The Pro plan monthly price increased from $10 to $18. (the plan's name is not in the quote). Before: "$10 Per seat/month billed annually" After: "$18 $10 -40% per seat / month, billed annually"
- The main headline changed from “The #1 AI Notetaker” to “The #1 AI Assistant”. (the two sides are not from two copies of the same page in a row).

### Otter.ai (otter.ai)

Pages: Day 0's saved pages.

Not confirmed: The pages changed between 2 December 2024 and 6 December 2026, but no change could be shown with a quote from both copies.

Copies compared: home page 2024-12-02; home page 2025-03-01; home page 2025-06-01; home page 2025-09-01; home page 2025-12-01; home page 2026-03-01; home page 2026-06-01; home page 2026-09-02; home page 2026-12-06 (the page today); pricing page 2024-12-09; pricing page 2025-03-04; pricing page 2025-06-12; pricing page 2025-09-06; pricing page 2025-12-07; pricing page 2026-03-05; pricing page 2026-06-03; pricing page 2026-09-03; pricing page 2026-12-06 (the page today).

Set aside:

- Business plan price dropped from $30 per user per month to $24 per user per month (the plan's name is not in the quote). Before: "$30 /user/month" After: "$30 $24 /user/month 20% off for 3 months"

### Gong (gong.io)

Pages: Day 0's saved pages.

No change: No change to prices, plans, the free tier, the trial, the promise or the audience was found between 2 December 2024 and 6 December 2026.

Copies compared: home page 2024-12-02; home page 2025-03-01; home page 2025-06-02; home page 2025-09-01; home page 2025-12-01; home page 2026-03-02; home page 2026-06-03; home page 2026-09-08; home page 2026-12-06 (the page today); pricing page 2024-12-08; pricing page 2025-02-13; pricing page 2025-06-16; pricing page 2025-09-08; pricing page 2025-12-20; pricing page 2026-03-17; pricing page 2026-06-03; pricing page 2026-09-08; pricing page 2026-12-06 (the page today).

### Chorus.ai (chorus.ai)

Pages: Day 0's saved pages.

No change: The pages did not change between 16 July 2025 and 6 December 2026.

Copies compared: home page 2025-07-16; home page 2025-09-02; home page 2025-12-05; home page 2026-03-08; home page 2026-06-09; home page 2026-09-27; home page 2026-12-06 (the page today); pricing page 2026-03-12; pricing page 2026-12-06 (the page today).

### Avoma (avoma.com)

Pages: Day 0's saved pages.

Not confirmed: The pages changed between 1 December 2024 and 6 December 2026, but no change could be shown with a quote from both copies.

Copies compared: home page 2024-12-01; home page 2025-03-15; home page 2025-06-24; home page 2025-09-02; home page 2025-12-03; home page 2026-02-06; home page 2026-06-08; home page 2026-09-23; home page 2026-12-06 (the page today); pricing page 2024-12-12; pricing page 2025-03-23; pricing page 2025-05-30; pricing page 2025-09-18; pricing page 2025-11-28; pricing page 2026-01-24; pricing page 2026-06-12; pricing page 2026-09-29; pricing page 2026-12-06 (the page today).

Set aside:

- The Plus plan price changed from $49/user/mo to $24/user/mo. (the two sides are not from two copies of the same page in a row).
- The Business plan price changed from $79/user/mo to $29/user/mo. (the two sides are not from two copies of the same page in a row).

## India

### ClearTax GST (cleartax.in)

Pages: Day 0's saved pages.

No change: No change to prices, plans, the free tier, the trial, the promise or the audience was found between 1 December 2024 and 6 December 2026.

Copies compared: home page 2024-12-01; home page 2025-03-02; home page 2025-06-01; home page 2025-09-01; home page 2025-12-01; home page 2026-03-02; home page 2026-06-08; home page 2026-08-10; home page 2026-12-06 (the page today).

Note: pricing page: no page was read, so there is no history of it.

### Zoho Invoice (zoho.com)

Pages: Day 0's saved pages.

No change: The pages did not change between 9 April 2026 and 6 December 2026.

Copies compared: home page 2026-04-09; home page 2026-07-08; home page 2026-09-16; home page 2026-12-06 (the page today).

Note: pricing page: no page was read, so there is no history of it.

### Tally.ERP 9 (tallysolutions.com)

Pages: Day 0's saved pages.

No change: No change to prices, plans, the free tier, the trial, the promise or the audience was found between 7 December 2024 and 6 December 2026.

Copies compared: home page 2024-12-07; home page 2025-03-10; home page 2025-12-05; home page 2026-03-04; home page 2026-06-06; home page 2026-09-02; home page 2026-12-06 (the page today); pricing page 2024-12-10; pricing page 2025-02-14; pricing page 2025-06-10; pricing page 2025-09-14; pricing page 2025-12-07; pricing page 2026-03-09; pricing page 2026-06-23; pricing page 2026-08-10; pricing page 2026-12-06 (the page today).

### ProfitBooks (profitbooks.com)

Pages: Day 0's saved pages.

No history: No history could be read. pricing page: no page was read, so there is no history of it. home page: its robots.txt asks us not to read it.

Note: pricing page: no page was read, so there is no history of it.

Note: home page: its robots.txt asks us not to read it.

### Busy Accounting Software (busy.in)

Pages: Day 0's saved pages.

Dated changes: Found 1 change between 3 December 2024 and 6 December 2026.

Copies compared: home page 2024-12-11; home page 2025-03-04; home page 2025-06-21; home page 2025-09-01; home page 2025-12-05; home page 2026-03-10; home page 2026-06-14; home page 2026-08-10; home page 2026-12-06 (the page today); pricing page 2024-12-03; pricing page 2025-03-05; pricing page 2025-05-14; pricing page 2025-08-15; pricing page 2025-12-18; pricing page 2026-03-03; pricing page 2026-06-08; pricing page 2026-12-06 (the page today).

Kept:

- Audience, home page: The target audience changed from SMBs to MSMEs Before, 2026-06-14, lines 1588 to 1590: "BUSY - Accounting & GST Billing Software for SMBs in India BUSY is India's trusted accounting & GST billing software for SMBs. Manage accounting, GST, inventory, e-invoices, and e-way bills all in one platform. ACCOUNTING SOFTWARE expand_more" (https://web.archive.org/web/20260614114313/https://busy.in/). After, 2026-08-10, lines 1932 to 1934: "BUSY - Accounting & GST Billing Software for MSMEs in India" (https://web.archive.org/web/20260810200644/https://busy.in/).
