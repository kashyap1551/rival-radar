# History check 2: results

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written by `npm run eval -- history2`. The markets, the bars and the token cap are in `docs/evals/HISTORY-2.md`, written before the run. Quotes are copied by code from the saved copies (at most 300 characters each); no page texts and no keys are kept here.

## Pass bars

| Market | Competitors run | Bar 1: no counted Tally change from the 2025-06-10 copy | AI changes | Refused by code | Rate | Bar 2: at most 10% | Kept changes | Quotes not found | Bar 3: all found | Decided competitors | Bar 4: at least 2 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| US | 5 of 5 | n/a | 7 | 1 | 14.3% | FAIL | 6 | 0 | PASS | 5 | PASS |
| India | 5 of 5 | PASS | 8 | 0 | 0.0% | PASS | 6 | 0 | PASS | 4 | PASS |

A bar that could not be tested (the AI gave no change, or none was kept) is shown as FAIL: a bar that was not tested is not passed.

**Note, 2026-12-06 (RR-05, written by hand after this result was seen):** the reviewer changed bar 2 for checks after this one to "at most 1 refusal when the AI gives fewer than 10 changes, otherwise at most 10%" (docs/DECISIONS.md, RR-05, answer 4). This result is not changed: the US stays FAIL on bar 2 (1 of 7 refused, 14.3%, under the bar as it was written before the run). Under the new bar it would have passed; that is not a result of this check.

## The Tally case (the copy of 2025-06-10)

- The copy was one of the copies compared: yes.
- Counted changes with that copy on either side: 0. Held back by Rule 5: 2. All changes set aside by the code for Tally: 0.
  - Held: The 1 Month plan price increased from ₹ 285 to ₹ 750. Before: "1 Month ₹ 285 +18% GST" (2025-06-10). After: "1 Month ₹ 750 41628" (2025-09-14). Why: The old price is seen in one copy only, between copies that do not show it, so it is not counted as a change.
  - Held: The 3 Month plan price increased from ₹ 300 to ₹ 2,250. Before: "3 Month ₹ 300 ₹ 285 +18% GST Effective Price ₹900/Month" (2025-06-10). After: "3 Month ₹ 2,250 ₹ 2,138 41628" (2025-09-14). Why: The old price is seen in one copy only, between copies that do not show it, so it is not counted as a change.

## Tokens and time

| Market | Seconds |
|---|---|
| US | 316.8 |
| India | 229.2 |

openai/gpt-oss-120b: 28 calls, 38245 prompt + 6487 completion = 44732 tokens.

In all: 44732 of 60000 allowed.

## How each competitor ended

| Market | Competitor | How it ended | Archived copies | Pairs compared (changed, asked about) | AI changes | Kept | Held back | Set aside | Tokens | Seconds |
|---|---|---|---|---|---|---|---|---|---|---|
| US | Fireflies.ai | no change | 16 | 16 (16, 4) | 0 | 0 | 0 | 0 | 6610 | 76.2 |
| US | Otter.ai | dated changes | 16 | 16 (16, 4) | 3 | 3 | 0 | 0 | 6503 | 62.7 |
| US | Gong | no change | 16 | 16 (16, 4) | 0 | 0 | 0 | 0 | 5247 | 76.1 |
| US | Chorus.ai | no change | 7 | 7 (0, 0) | 0 | 0 | 0 | 0 | 0 | 31.3 |
| US | Avoma | dated changes | 16 | 16 (12, 4) | 4 | 3 | 0 | 1 | 7079 | 70.5 |
| India | ClearTax GST | dated changes | 8 | 8 (8, 4) | 2 | 2 | 0 | 0 | 6418 | 48.4 |
| India | Zoho Invoice | no change | 3 | 3 (0, 0) | 0 | 0 | 0 | 0 | 0 | 9.6 |
| India | Tally.ERP 9 | dated changes | 14 | 14 (14, 4) | 3 | 1 | 2 | 0 | 6472 | 100.5 |
| India | ProfitBooks | no history | 0 | 0 (0, 0) | 0 | 0 | 0 | 0 | 0 | 0.3 |
| India | Busy Accounting Software | dated changes | 15 | 15 (15, 4) | 3 | 3 | 0 | 0 | 6403 | 70.5 |

## Every call to the AI

Seconds in all; seconds the client held the request back (its own pacing, and a wait that Groq asked for); seconds Groq took to answer; waits Groq asked for; requests sent; and why the call stopped, if it did.

| Market | Competitor | Asked about | Model | Seconds | Held | Groq's answer | Groq asked to wait | Requests | Stopped |
|---|---|---|---|---|---|---|---|---|---|
| US | Fireflies.ai | the home page copies of 2024-12-01 and 2025-03-01 | openai/gpt-oss-120b | 0.7 | 0.0 | 0.7 | 0 (0 s) | 1 | no |
| US | Fireflies.ai | the pricing page copies of 2024-12-08 and 2025-03-09 | openai/gpt-oss-120b | 0.6 | 0.0 | 0.6 | 0 (0 s) | 1 | no |
| US | Fireflies.ai | the pricing page copies of 2025-03-09 and 2025-05-11 | openai/gpt-oss-120b | 0.7 | 0.0 | 0.7 | 0 (0 s) | 1 | no |
| US | Fireflies.ai | the pricing page copies of 2025-05-11 and 2025-09-04 | openai/gpt-oss-120b | 0.8 | 0.0 | 0.8 | 0 (0 s) | 1 | no |
| US | Otter.ai | the home page copies of 2025-03-01 and 2025-06-01 | openai/gpt-oss-120b | 0.7 | 0.0 | 0.7 | 0 (0 s) | 1 | no |
| US | Otter.ai | the home page copies of 2025-06-01 and 2025-09-01 | openai/gpt-oss-120b | 0.9 | 0.0 | 0.9 | 0 (0 s) | 1 | no |
| US | Otter.ai | the pricing page copies of 2025-06-12 and 2025-09-06 | openai/gpt-oss-120b | 0.7 | 0.0 | 0.7 | 0 (0 s) | 1 | no |
| US | Otter.ai | the home page copies of 2025-09-01 and 2025-12-01 | openai/gpt-oss-120b | 1.0 | 0.0 | 1.0 | 0 (0 s) | 1 | no |
| US | Gong | the pricing page copies of 2024-12-08 and 2025-02-13 | openai/gpt-oss-120b | 0.6 | 0.0 | 0.6 | 0 (0 s) | 1 | no |
| US | Gong | the home page copies of 2025-06-02 and 2025-09-01 | openai/gpt-oss-120b | 0.3 | 0.0 | 0.3 | 0 (0 s) | 1 | no |
| US | Gong | the pricing page copies of 2025-09-08 and 2025-12-20 | openai/gpt-oss-120b | 0.6 | 0.0 | 0.6 | 0 (0 s) | 1 | no |
| US | Gong | the home page copies of 2025-12-01 and 2026-03-02 | openai/gpt-oss-120b | 0.6 | 0.0 | 0.6 | 0 (0 s) | 1 | no |
| US | Avoma | the home page copies of 2024-12-01 and 2025-03-15 | openai/gpt-oss-120b | 0.5 | 0.0 | 0.5 | 0 (0 s) | 1 | no |
| US | Avoma | the pricing page copies of 2024-12-12 and 2025-03-23 | openai/gpt-oss-120b | 0.9 | 0.0 | 0.9 | 0 (0 s) | 1 | no |
| US | Avoma | the home page copies of 2025-03-15 and 2025-06-24 | openai/gpt-oss-120b | 1.6 | 0.0 | 1.6 | 0 (0 s) | 1 | no |
| US | Avoma | the pricing page copies of 2025-03-23 and 2025-05-30 | openai/gpt-oss-120b | 1.7 | 0.0 | 1.7 | 0 (0 s) | 1 | no |
| India | ClearTax GST | the home page copies of 2024-12-01 and 2025-03-02 | openai/gpt-oss-120b | 1.0 | 0.0 | 1.0 | 0 (0 s) | 1 | no |
| India | ClearTax GST | the home page copies of 2025-06-01 and 2025-09-01 | openai/gpt-oss-120b | 1.6 | 0.0 | 1.6 | 0 (0 s) | 1 | no |
| India | ClearTax GST | the home page copies of 2026-03-02 and 2026-06-08 | openai/gpt-oss-120b | 1.5 | 0.0 | 1.5 | 0 (0 s) | 1 | no |
| India | ClearTax GST | the home page copies of 2026-06-08 and 2026-08-10 | openai/gpt-oss-120b | 0.6 | 0.0 | 0.6 | 0 (0 s) | 1 | no |
| India | Tally.ERP 9 | the pricing page copies of 2025-02-14 and 2025-06-10 | openai/gpt-oss-120b | 1.0 | 0.0 | 1.0 | 0 (0 s) | 1 | no |
| India | Tally.ERP 9 | the home page copies of 2025-03-10 and 2025-12-05 | openai/gpt-oss-120b | 1.3 | 0.0 | 1.3 | 0 (0 s) | 1 | no |
| India | Tally.ERP 9 | the pricing page copies of 2025-06-10 and 2025-09-14 | openai/gpt-oss-120b | 1.3 | 0.0 | 1.3 | 0 (0 s) | 1 | no |
| India | Tally.ERP 9 | the pricing page copies of 2026-08-10 and 2026-12-06 | openai/gpt-oss-120b | 0.5 | 0.0 | 0.5 | 0 (0 s) | 1 | no |
| India | Busy Accounting Software | the pricing page copies of 2026-03-03 and 2026-06-08 | openai/gpt-oss-120b | 1.8 | 0.0 | 1.8 | 0 (0 s) | 1 | no |
| India | Busy Accounting Software | the home page copies of 2026-03-10 and 2026-06-14 | openai/gpt-oss-120b | 1.3 | 0.0 | 1.3 | 0 (0 s) | 1 | no |
| India | Busy Accounting Software | the pricing page copies of 2026-06-08 and 2026-12-06 | openai/gpt-oss-120b | 0.6 | 0.0 | 0.6 | 0 (0 s) | 1 | no |
| India | Busy Accounting Software | the home page copies of 2026-06-14 and 2026-08-10 | openai/gpt-oss-120b | 1.0 | 0.0 | 1.0 | 0 (0 s) | 1 | no |

28 calls; the slowest took 1.8 s; 0 were stopped.

## Changes set aside, by rule

| Rule | Changes |
|---|---|
| plan_not_in_quote: the plan's name is not in the quote | 1 |

## US

### Fireflies.ai (fireflies.ai)

Pages: Day 0's saved pages.

No change: No change was found in the lines we compared (16 pairs of copies, 1 December 2024 to 6 December 2026).

Copies compared: home page 2024-12-01; home page 2025-03-01; home page 2025-06-02; home page 2025-09-02; home page 2025-12-01; home page 2026-03-02; home page 2026-06-01; home page 2026-09-01; home page 2026-12-06 (the page today); pricing page 2024-12-08; pricing page 2025-03-09; pricing page 2025-05-11; pricing page 2025-09-04; pricing page 2026-01-01; pricing page 2026-03-07; pricing page 2026-06-03; pricing page 2026-09-03; pricing page 2026-12-06 (the page today).

Note: 3 more pairs of copies with changed prices or plans were not asked about.

### Otter.ai (otter.ai)

Pages: Day 0's saved pages.

Dated changes: Found 3 changes between 2 December 2024 and 6 December 2026.

Copies compared: home page 2024-12-02; home page 2025-03-01; home page 2025-06-01; home page 2025-09-01; home page 2025-12-01; home page 2026-03-01; home page 2026-06-01; home page 2026-09-02; home page 2026-12-06 (the page today); pricing page 2024-12-09; pricing page 2025-03-04; pricing page 2025-06-12; pricing page 2025-09-06; pricing page 2025-12-07; pricing page 2026-03-05; pricing page 2026-06-03; pricing page 2026-09-03; pricing page 2026-12-06 (the page today).

Note: 10 more pairs of copies with changed prices or plans were not asked about.

Kept:

- Plan (Sales Agent), home page: The plan "OtterPilot™ for Sales" was renamed to "Sales Agent". Before, 2025-03-01, lines 116 to 116: "OtterPilot™ for Sales The #1 AI Tool for Sales Meetings" (https://web.archive.org/web/20250301104612/https://otter.ai/). After, 2025-06-01, lines 181 to 181: "Sales Agent" (https://web.archive.org/web/20250601053431/https://otter.ai/).
- Promise, home page: The headline was expanded to mention advanced AI templates and AI Chat, adding a smarter‑meeting tagline. Before, 2025-06-01, lines 214 to 216: "The #1 AI Meeting Agent Never take meeting notes again. Get transcripts, automated summaries, action items, and chat with Otter to get answers from your meetings. Start For Free" (https://web.archive.org/web/20250601053431/https://otter.ai/). After, 2025-09-01, lines 402 to 404: "The #1 AI Meeting Agent Get live transcripts, automated summaries, action items, advanced AI templates, and use AI Chat to get answers from your meetings. That’s how you meet smarter, not harder. Start for free" (https://web.archive.org/web/20250901024457/https://otter.ai/).
- Price (Business Plan), home page: The Business Plan price decreased from $20.00/month per user to $19.99/month per user. Before, 2025-09-01, lines 508 to 511: "View Basic plan details Business Plan From $20.00/month per user 7-day free trial included" (https://web.archive.org/web/20250901024457/https://otter.ai/). After, 2025-12-01, lines 701 to 704: "View Basic plan details Business Plan From $19.99/month per user 7-day free trial included" (https://web.archive.org/web/20251201012223/https://otter.ai/).

### Gong (gong.io)

Pages: Day 0's saved pages.

No change: No change was found in the lines we compared (16 pairs of copies, 2 December 2024 to 6 December 2026).

Copies compared: home page 2024-12-02; home page 2025-03-01; home page 2025-06-02; home page 2025-09-01; home page 2025-12-01; home page 2026-03-02; home page 2026-06-03; home page 2026-09-08; home page 2026-12-06 (the page today); pricing page 2024-12-08; pricing page 2025-02-13; pricing page 2025-06-16; pricing page 2025-09-08; pricing page 2025-12-20; pricing page 2026-03-17; pricing page 2026-06-03; pricing page 2026-09-08; pricing page 2026-12-06 (the page today).

Note: 6 more pairs of copies with changed prices or plans were not asked about.

### Chorus.ai (chorus.ai)

Pages: Day 0's saved pages.

No change: The pages did not change between 16 July 2025 and 6 December 2026.

Copies compared: home page 2025-07-16; home page 2025-09-02; home page 2025-12-05; home page 2026-03-08; home page 2026-06-09; home page 2026-09-27; home page 2026-12-06 (the page today); pricing page 2026-03-12; pricing page 2026-12-06 (the page today).

### Avoma (avoma.com)

Pages: Day 0's saved pages.

Dated changes: Found 3 changes between 1 December 2024 and 6 December 2026.

Copies compared: home page 2024-12-01; home page 2025-03-15; home page 2025-06-24; home page 2025-09-02; home page 2025-12-03; home page 2026-02-06; home page 2026-06-08; home page 2026-09-23; home page 2026-12-06 (the page today); pricing page 2024-12-12; pricing page 2025-03-23; pricing page 2025-05-30; pricing page 2025-09-18; pricing page 2025-11-28; pricing page 2026-01-24; pricing page 2026-06-12; pricing page 2026-09-29; pricing page 2026-12-06 (the page today).

Note: 4 more pairs of copies with changed prices or plans were not asked about.

Kept:

- Trial, pricing page: The free trial description changed from requiring no credit card for a 14‑day trial to a free 14‑day trial of the Organization plan. Before, 2025-03-23, lines 3663 to 3663: "No credit card required for 14 days free trial" (https://web.archive.org/web/20250323205908/https://www.avoma.com/pricing). After, 2025-05-30, lines 4209 to 4209: "Free 14-day trial of the Organization plan" (https://web.archive.org/web/20250530060707/https://www.avoma.com/pricing).
- Audience, pricing page: The description of who is always free changed from "Collaborators and listeners" to "Viewers and Collaborators". Before, 2025-03-23, lines 3662 to 3662: "Collaborators and listeners are always free" (https://web.archive.org/web/20250323205908/https://www.avoma.com/pricing). After, 2025-05-30, lines 4212 to 4212: "Viewers and Collaborators are always free" (https://web.archive.org/web/20250530060707/https://www.avoma.com/pricing).
- Trial (Free), home page: The free trial now offers 14 days instead of unlimited free access. Before, 2025-03-15, lines 550 to 550: "Try all features of Avoma for free. Credit card is not required." (https://web.archive.org/web/20250315024738/https://www.avoma.com/). After, 2025-06-24, lines 877 to 877: "Try all features of Avoma for free for 14 days. Credit card is not required." (https://web.archive.org/web/20250624005927/https://www.avoma.com/).

Set aside:

- The price decreased from $59 to $19 per user per month. (the plan's name is not in the quote). Before: "$59 /user/month Schedule a Demo" After: "Annual billing $19 /user/month"

## India

### ClearTax GST (cleartax.in)

Pages: Day 0's saved pages.

Dated changes: Found 2 changes between 1 December 2024 and 6 December 2026.

Copies compared: home page 2024-12-01; home page 2025-03-02; home page 2025-06-01; home page 2025-09-01; home page 2025-12-01; home page 2026-03-02; home page 2026-06-08; home page 2026-08-10; home page 2026-12-06 (the page today).

Note: pricing page: no page was read, so there is no history of it.

Note: 3 more pairs of copies with changed prices or plans were not asked about.

Kept:

- Promise, home page: The promise changed from 'File taxes stress-free.' to 'File tax returns in under 3 minutes.' Before, 2025-06-01, lines 958 to 958: "File taxes stress-free." (https://web.archive.org/web/20250601131858/https://cleartax.in/). After, 2025-09-01, lines 1538 to 1538: "File tax returns in under 3 minutes" (https://web.archive.org/web/20250901072339/https://cleartax.in/).
- Promise, home page: The headline changed from "Income Tax e Filing for FY 2025-26 (AY 2026-27) / Upload Form-16 for eFiling Income Tax Returns / ITR Filing - ClearTax" to "Income Tax Login / Income Tax efiling in India for FY 2025-26 (AY 2026-27) / ClearTax ITR Filing". Before, 2026-03-02, lines 2476 to 2476: "Income Tax e Filing for FY 2025-26 (AY 2026-27) / Upload Form-16 for eFiling Income Tax Returns / ITR Filing - ClearTax" (https://web.archive.org/web/20260302073637/https://cleartax.in/). After, 2026-06-08, lines 3056 to 3056: "Income Tax Login / Income Tax efiling in India for FY 2025-26 (AY 2026-27) / ClearTax ITR Filing" (https://web.archive.org/web/20260608043712/https://cleartax.in/).

### Zoho Invoice (zoho.com)

Pages: Day 0's saved pages.

No change: The pages did not change between 9 April 2026 and 6 December 2026.

Copies compared: home page 2026-04-09; home page 2026-07-08; home page 2026-09-16; home page 2026-12-06 (the page today).

Note: pricing page: no page was read, so there is no history of it.

### Tally.ERP 9 (tallysolutions.com)

Pages: Day 0's saved pages.

Dated changes: Found 1 change between 7 December 2024 and 6 December 2026. 2 price changes were held back: the new price was not seen in two copies in a row.

Copies compared: home page 2024-12-07; home page 2025-03-10; home page 2025-12-05; home page 2026-03-04; home page 2026-06-06; home page 2026-09-02; home page 2026-12-06 (the page today); pricing page 2024-12-10; pricing page 2025-02-14; pricing page 2025-06-10; pricing page 2025-09-14; pricing page 2025-12-07; pricing page 2026-03-09; pricing page 2026-06-23; pricing page 2026-08-10; pricing page 2026-12-06 (the page today).

Note: 5 more pairs of copies with changed prices or plans were not asked about.

Kept:

- Promise, home page: The headline removed the version number, changing from “Explore TallyPrime's 5.1 latest release” to “Explore TallyPrime's latest release”. Before, 2025-03-10, lines 276 to 276: "Explore TallyPrime's 5.1 latest release, India’s leading business software for SMBs. Streamline operations, manage finances, and boost productivity. Try now!" (https://web.archive.org/web/20250310111748/https://tallysolutions.com/). After, 2025-12-05, lines 555 to 555: "Explore TallyPrime's latest release, India’s leading business software for SMBs. Streamline operations, manage finances, and boost productivity. Try now!" (https://web.archive.org/web/20251205121442/https://tallysolutions.com/).

Held back by Rule 5:

- The 1 Month plan price increased from ₹ 285 to ₹ 750. Before, 2025-06-10: "1 Month ₹ 285 +18% GST". After, 2025-09-14: "1 Month ₹ 750 41628". Why: The old price is seen in one copy only, between copies that do not show it, so it is not counted as a change.
- The 3 Month plan price increased from ₹ 300 to ₹ 2,250. Before, 2025-06-10: "3 Month ₹ 300 ₹ 285 +18% GST Effective Price ₹900/Month". After, 2025-09-14: "3 Month ₹ 2,250 ₹ 2,138 41628". Why: The old price is seen in one copy only, between copies that do not show it, so it is not counted as a change.

### ProfitBooks (profitbooks.com)

Pages: Day 0's saved pages.

No history: No history could be read. pricing page: no page was read, so there is no history of it. home page: its robots.txt asks us not to read it.

Note: pricing page: no page was read, so there is no history of it.

Note: home page: its robots.txt asks us not to read it.

### Busy Accounting Software (busy.in)

Pages: Day 0's saved pages.

Dated changes: Found 3 changes between 3 December 2024 and 6 December 2026.

Copies compared: home page 2024-12-11; home page 2025-03-04; home page 2025-06-21; home page 2025-09-01; home page 2025-12-05; home page 2026-03-10; home page 2026-06-14; home page 2026-08-10; home page 2026-12-06 (the page today); pricing page 2024-12-03; pricing page 2025-03-05; pricing page 2025-05-14; pricing page 2025-08-15; pricing page 2025-12-18; pricing page 2026-03-03; pricing page 2026-06-08; pricing page 2026-12-06 (the page today).

Note: 9 more pairs of copies with changed prices or plans were not asked about.

Kept:

- Free tier, pricing page: The free tier description changed from limited but sufficient functionalities for small businesses to essential features for small shops. Before, 2026-03-03, lines 4075 to 4075: "Express 100% free accounting software with limited but sufficient functionalities for small businesses" (https://web.archive.org/web/20260303105441/https://busy.in/pricing/). After, 2026-06-08, lines 4476 to 4476: "100% free accounting software with essential features for small shops." (https://web.archive.org/web/20260608101101/https://busy.in/pricing/).
- Promise, home page: The headline changed from 'BUSY Accounting Software - Best Accounting Software for small and medium businesses' to 'BUSY - Accounting & GST Billing Software for SMBs in India' Before, 2026-03-10, lines 1250 to 1250: "BUSY Accounting Software - Best Accounting Software for small and medium businesses with GST, Accounting, Invoicing, Inventory, E-way Bill and E-invoice" (https://web.archive.org/web/20260310094816/https://busy.in/). After, 2026-06-14, lines 1588 to 1588: "BUSY - Accounting & GST Billing Software for SMBs in India" (https://web.archive.org/web/20260614114313/https://busy.in/).
- Audience, home page: The target audience changed from SMBs to MSMEs. Before, 2026-06-14, lines 1589 to 1589: "BUSY is India's trusted accounting & GST billing software for SMBs. Manage accounting, GST, inventory, e-invoices, and e-way bills all in one platform." (https://web.archive.org/web/20260614114313/https://busy.in/). After, 2026-08-10, lines 1933 to 1933: "BUSY is India's trusted accounting & GST billing software for MSMEs. Manage accounting, GST, inventory, e-invoices, and e-way bills all in one platform." (https://web.archive.org/web/20260810200644/https://busy.in/).
