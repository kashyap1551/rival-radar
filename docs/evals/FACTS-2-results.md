# Facts check 2: results

Written by `npm run eval -- facts2`. The markets, the bars and the token caps are in `docs/evals/FACTS-2.md`, written before the run. Quotes are copied by code from the saved pages (at most 300 characters each); no page texts and no keys are kept here.

## Pass bars

| Market | Competitors run | AI claims | Refused by code | Rate | Bar 1: at most 10% | Kept quotes | Not found in the saved page | Bar 2: all found |
|---|---|---|---|---|---|---|---|---|
| US | 5 of 5 | 27 | 3 | 11.1% | FAIL | 23 | 0 | PASS |
| India | 5 of 5 | 24 | 3 | 12.5% | FAIL | 19 | 0 | PASS |

## The support check, by market

| Market | Yes | Partly (kept as a reading) | No (dropped) | Not answered (kept as a reading) | Moved to not found | Kept |
|---|---|---|---|---|---|---|
| US | 20 | 3 | 1 | 0 | 0 | 23 |
| India | 11 | 1 | 2 | 7 | 0 | 19 |
| all | 31 | 4 | 3 | 7 | 0 | 42 |

## Claims set aside, by rule

| Rule | Claims |
|---|---|
| plan_not_in_quote: the plan's name is not in the quote | 6 |
| not_supported: the quote does not state it | 3 |

## Tokens and time

| Market | Seconds |
|---|---|
| US | 66.9 |
| India | 101.0 |
| UK (run apart, not in the bars) | 1.8 |
| all | 169.6 |

qwen/qwen3.8-27b: 11 calls, 25130 prompt + 3863 completion = 28993 tokens of 45000 allowed.

openai/gpt-oss-20b: 8 calls, 4055 prompt + 1969 completion = 6024 tokens of 15000 allowed.

In all: 35017 of 60000 allowed.

## The 7 right claims that FACTS-1 lost

Kept again: 1 of 7. Written by the AI and refused: 2. Not written by the AI this time: 4.

| Claim | Now |
|---|---|
| Avoma: Enterprise, $39 a seat a month | written by the AI and refused |
| Xero (UK, run apart): Standard, $54 a month after 3 months at $5.40 | written by the AI and refused |
| Tally: Silver, ₹750 for 1 month | kept |
| Tally: Silver, ₹2,250 for 3 months | not written by the AI this time |
| Tally: Silver, ₹9,000 for 12 months | not written by the AI this time |
| Tally: Gold, ₹6,750 for 3 months | not written by the AI this time |
| Tally: Gold, ₹27,000 for 12 months | not written by the AI this time |

## The 6 prices on the wrong plan that FACTS-1 rightly refused

Kept: 0 of 6. Written by the AI and refused again: 2. Not written by the AI this time: 4.

| Claim | Now |
|---|---|
| Busy: Smart, ₹16,500 (the page calls the ₹16,500 plan Standard) | written by the AI and refused |
| Busy: Mobile Accounting, ₹5,000 (the page calls it Start) | not written by the AI this time |
| Busy: Mobile Accounting, ₹8,000 (the page calls it Smart) | not written by the AI this time |
| Busy: Mobile Accounting, ₹12,000 (the page calls it Power) | not written by the AI this time |
| Avoma: Organization, $19 (the page shows Team at $19) | written by the AI and refused |
| Avoma: Team, $29 (the page shows Organization at $29) | not written by the AI this time |

## Every call to the AI

Seconds in all; seconds the client held the request back (its own pacing, and a wait that Groq asked for); seconds Groq took to answer; waits Groq asked for (how many, and the seconds); requests sent; and why the call stopped, if it did. A wait of the whole request, which the browser would serve, is counted for the competitor below.

| Market | Competitor | Call | Model | Seconds | Held | Groq's answer | Groq asked to wait | Requests | Stopped |
|---|---|---|---|---|---|---|---|---|---|
| US | Fireflies.ai | facts | qwen/qwen3.8-27b | 2.8 | 0.0 | 2.8 | 0 (0 s) | 1 | no |
| US | Fireflies.ai | support check | openai/gpt-oss-20b | 0.6 | 0.0 | 0.6 | 0 (0 s) | 1 | no |
| US | Otter.ai | facts | qwen/qwen3.8-27b | 1.3 | 0.0 | 1.3 | 0 (0 s) | 1 | no |
| US | Otter.ai | support check | openai/gpt-oss-20b | 0.4 | 0.0 | 0.4 | 0 (0 s) | 1 | no |
| US | Gong | facts | qwen/qwen3.8-27b | 59.1 | 58.3 | 0.9 | 1 (9 s) | 2 | no |
| US | Gong | support check | openai/gpt-oss-20b | 0.4 | 0.0 | 0.4 | 0 (0 s) | 1 | no |
| US | Chorus.ai | facts | qwen/qwen3.8-27b | 0.3 | 0.0 | 0.3 | 0 (0 s) | 1 | no |
| US | Avoma | facts | qwen/qwen3.8-27b | 1.4 | 0.0 | 1.4 | 0 (0 s) | 1 | no |
| US | Avoma | support check | openai/gpt-oss-20b | 0.5 | 0.0 | 0.5 | 0 (0 s) | 1 | no |
| India | ClearTax GST | facts | qwen/qwen3.8-27b | 0.8 | 0.0 | 0.8 | 0 (0 s) | 1 | no |
| India | ClearTax GST | support check | openai/gpt-oss-20b | 0.6 | 0.0 | 0.6 | 0 (0 s) | 1 | no |
| India | Zoho Invoice | facts | qwen/qwen3.8-27b | 58.0 | 57.4 | 0.6 | 1 (7 s) | 2 | no |
| India | Tally.ERP 9 | facts | qwen/qwen3.8-27b | 2.5 | 0.0 | 2.5 | 0 (0 s) | 1 | no |
| India | Tally.ERP 9 | support check | openai/gpt-oss-20b | 0.4 | 0.0 | 0.4 | 0 (0 s) | 1 | no |
| India | ProfitBooks | facts | qwen/qwen3.8-27b | 0.3 | 0.0 | 0.3 | 0 (0 s) | 1 | no |
| India | Busy Accounting Software | facts | qwen/qwen3.8-27b | 37.6 | 35.7 | 1.9 | 1 (1 s) | 2 | no |
| India | Busy Accounting Software | support check | openai/gpt-oss-20b | 0.7 | 0.0 | 0.7 | 0 (0 s) | 1 | no |
| UK | Xero Accounting | facts | qwen/qwen3.8-27b | 1.3 | 0.0 | 1.3 | 0 (0 s) | 1 | no |
| UK | Xero Accounting | support check | openai/gpt-oss-20b | 0.5 | 0.0 | 0.5 | 0 (0 s) | 1 | no |

19 calls; the slowest took 59.1 s; Groq's own slowest answer took 2.8 s; 0 calls were stopped; 0 had a request that Groq did not answer in time; 3 took more than 30 s (of them, 3 mostly held by the client's own pacing).

| Market | Competitor | Waits for Groq's allowance before the request went through | Seconds waited |
|---|---|---|---|
| US | Fireflies.ai | 0 | 0 |
| US | Otter.ai | 0 | 0 |
| US | Gong | 0 | 0 |
| US | Chorus.ai | 0 | 0 |
| US | Avoma | 0 | 0 |
| India | ClearTax GST | 0 | 0 |
| India | Zoho Invoice | 0 | 0 |
| India | Tally.ERP 9 | 0 | 0 |
| India | ProfitBooks | 0 | 0 |
| India | Busy Accounting Software | 0 | 0 |
| UK | Xero Accounting | 0 | 0 |

## The Day 0 accuracy problems

### 2. Busy's free plan (it was said to have become a trial)

Caught: yes.

- Kept (reading, plan): "The Free plan offers 100% free billing and accounting." Quote: "100% Free Billing & Accounting Free" (pricing page, https://busy.in/pricing/).
- Kept (reading, free_tier): "There is a free plan available." Quote: "100% Free Billing & Accounting Free" (pricing page, https://busy.in/pricing/).

### 4. Gong's "no free plan and no free trial"

Caught: yes.

- Claims moved to "not found" by the absence rule: 0.
- Claims refused because they said something was absent: 0.
- Shown as: Not found on the pages read: published plan names and prices (home page and pricing page, read on 6 December 2026).
- Shown as: Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).
- Shown as: Not found on the pages read: a free trial (home page and pricing page, read on 6 December 2026).

### 5. Thin quotes (a price with no plan named)

Caught: yes.

- Kept plan claims: 19. Of them, with a plan name or a number missing from the quote: 0. Kept quotes that are too short: 0.
- Claims refused, by rule, in all markets: it gives a price but names no plan: 0; the plan's name is not in the quote: 8; a number in it is not in the quote: 0; the quote is too short to prove it: 0.

## US

### Fireflies.ai (fireflies.ai)

Pages: home page (9862 characters), pricing page (11248 characters); from Day 0's saved pages.

8 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 7 / partly 0 / no 1 / not answered 0; 7 kept. 4646 tokens, 3.4 s.

Kept:

- audience: The product is designed for teams of all sizes, including individuals, professional individuals, small teams, fast-growing businesses, and large-scale enterprises. Quote, lines 375 to 436 of the pricing page: "Flexible plans for teams of all sizes. Upgrade to get unlimited transcripts, summaries, and video recordings."
- promise: Fireflies uses generative AI to bring ChatGPT to meetings by generating transcripts and smart summaries for various platforms. Quote, lines 2 to 2 of the home page: "Fireflies uses generative AI to bring ChatGPT to meetings. Generate transcripts and smart summaries for Zoom, Google Meet, Microsoft Teams, Webex and several other platforms."
- plan Free: The Free plan costs $0 and is free forever. Quote, lines 379 to 382 of the pricing page: "Free For individuals starting out $0 $0 Free forever"
- plan Pro: The Pro plan costs $10 per seat per month when billed annually. Quote, lines 399 to 402 of the pricing page: "Pro For professional individuals and small teams $18 $10 per seat / month, billed annually"
- plan Business: The Business plan costs $19 per seat per month when billed annually. Quote, lines 419 to 422 of the pricing page: "Business For fast growing businesses $29 $19 per seat / month, billed annually"
- plan Enterprise: The Enterprise plan costs $39 per seat per month and is billed annually. Quote, lines 435 to 439 of the pricing page: "Enterprise For large scale enterprises $39 $39 ANNUAL ONLY per seat / month, billed annually"
- free_tier Free: There is a free plan available for individuals starting out. Quote, lines 379 to 380 of the pricing page: "Free For individuals starting out"

Not found:

- Not found on the pages read: a free trial (home page and pricing page, read on 6 December 2026).

Set aside:

- the quote does not state it: The product offers self-serve sign-up for most plans and requires contacting sales for the Enterprise plan. Quote: "Get Started"

### Otter.ai (otter.ai)

Pages: home page (10907 characters), pricing page (10427 characters); from Day 0's saved pages.

8 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 8 / partly 0 / no 0 / not answered 0; 8 kept. 4465 tokens, 1.7 s.

Kept:

- promise: Otter AI Meeting Agent supports real-time transcription, live chat, automated summaries, insights, and action items. Quote, lines 2 to 2 of the home page: "Otter AI Meeting Agent supports real-time transcription, live chat, automated summaries, insights, and action items."
- audience: Otter has pricing plans for individuals, teams, organizations, and enterprises. Quote, lines 269 to 269 of the pricing page: "Otter has pricing plans for individuals, teams, organizations, and enterprises."
- plan Basic: The Basic plan is free. Quote, lines 314 to 316 of the pricing page: "Basic For those who want to give it a try Free"
- plan Pro: The Pro plan costs $16.99 per user per month. Quote, lines 333 to 336 of the pricing page: "Pro For individuals and small teams $16.99 /user/month"
- plan Business: The Business plan costs $30 per user per month. Quote, lines 354 to 359 of the pricing page: "Business Best Value For medium-sized teams $30 $24 /user/month"
- plan Enterprise: The Enterprise plan has custom pricing. Quote, lines 370 to 372 of the pricing page: "Enterprise For large teams and companies Custom pricing"
- free_tier Basic: There is a free plan called Basic. Quote, lines 314 to 316 of the pricing page: "Basic For those who want to give it a try Free"
- sales_motion: The product offers both self-serve sign-up and the option to schedule a demo. Quote, lines 303 to 305 of the pricing page: "Schedule demo Log in Start for free"

Not found:

- Not found on the pages read: a free trial (home page and pricing page, read on 6 December 2026).

### Gong (gong.io)

Pages: home page (11070 characters), pricing page (879 characters); from Day 0's saved pages.

3 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 2 / partly 1 / no 0 / not answered 0; 3 kept. 2590 tokens, 59.5 s.

Kept:

- audience: The product is built for the entire go-to-market team, including executives, RevOps, and frontline sales reps. Quote, lines 147 to 148 of the home page: "Built for the whole go-to-market team From execs to RevOps to frontline reps, bring your entire GTM team together in Gong to move faster, work smarter, and unlock sustained growth."
- promise: Gong Revenue AI helps the entire GTM organization win by driving growth with multimodal revenue signal processing, specialized AI agents, and purpose-built applications. Quote, lines 2 to 2 of the home page: "Gong Revenue AI helps your entire GTM organization win. Drive growth with multimodal revenue signal processing, specialized AI agents, and purpose-built applications."
- (reading) sales_motion: The platform requires users to book a demo or fill out a form to get a customized proposal, indicating a talk-to-sales motion. Quote, lines 287 to 287 of the pricing page: "We’d love to prepare a customized proposal for you! Simply fill out the form to get started."

Not found:

- Not found on the pages read: published plan names and prices (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: a free trial (home page and pricing page, read on 6 December 2026).

### Chorus.ai (chorus.ai)

Pages: home page (14 characters), pricing page (50 characters); from Day 0's saved pages.

Note on the pages: Chorus.ai: the home page holds little text without JavaScript

0 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 0 / partly 0 / no 0 / not answered 0; 0 kept. 578 tokens, 0.3 s.

Not found:

- Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: a free trial (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: prices (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: audience (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: promise (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: sales motion (home page and pricing page, read on 6 December 2026).

### Avoma (avoma.com)

Pages: home page (14602 characters), pricing page (28111 characters); from Day 0's saved pages.

8 claims from the AI: 3 refused by code, 0 moved to not found, support check yes 3 / partly 2 / no 0 / not answered 0; 5 kept. 4443 tokens, 2.0 s.

Kept:

- (reading) audience: The platform is designed for sales leaders and sales enablement teams. Quote, lines 55 to 57 of the home page: "Sales Leaders Drive revenue with full pipeline visibility Sales Enablement"
- promise: Avoma accelerates growth with an all-in-one AI platform that automates note-taking, scheduling, call coaching, and CRM updates. Quote, lines 2 to 2 of the home page: "Accelerate your growth with Avoma’s all-in-one AI platform: Automate note-taking, scheduling, call coaching, CRM updates, and more. Pay only for what you need."
- free_tier: View-only seats are always free at $0 per user per month. Quote, lines 295 to 297 of the home page: "Always free $0 /user/month"
- (reading) trial Organization: There is a free 14-day trial of the Organization plan with all add-ons enabled and no credit card required. Quote, lines 595 to 596 of the pricing page: "Free 14-day trial of the Organization plan Unrestricted trial with all Add-ons enabled"
- sales_motion: The product offers both self-service sign-up and the option to schedule a demo with sales. Quote, lines 163 to 164 of the home page: "Schedule a demo Start using for free"

Set aside:

- the plan's name is not in the quote: The Organization plan costs $19 per recorder seat per month when billed annually. Quote: "$19 Per "recorder" seat per month. Billed annually. Viewers are free."
- the plan's name is not in the quote: The Organization plan costs $29 per recorder seat per month when billed monthly. Quote: "$29 Per "recorder" seat per month. Billed monthly. Viewers are free."
- the plan's name is not in the quote: The Enterprise plan costs $39 per recorder seat per month and is billed annually only. Quote: "$39 $39 Per "recorder" seat per month. Billed annually only. Viewers are free."

## India

### ClearTax GST (cleartax.in)

Pages: home page (27678 characters); from Day 0's saved pages.

Note on the pages: ClearTax GST: no pricing page found

7 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 5 / partly 0 / no 1 / not answered 1; 6 kept. 2904 tokens, 1.4 s.

Kept:

- audience: The service is for individuals filing income tax returns in India, including those with salary, interest, capital gains, house property, and business income. Quote, lines 2 to 2 of the home page: "Login to File Income Tax Returns (ITR) for FY 2025-26 (AY 2026-27) online. ClearTax is fast, safe and easy for ITR E-Filing. ClearTax handles all cases of Income from Salary, Interest Income, Capital Gains, House Property, Business and Profession. Maximize your tax savings by handling all"
- plan Basic: The Basic plan costs ₹2,499. Quote, lines 182 to 183 of the home page: "Basic ₹5,000 ₹2,499"
- plan Premium: The Premium plan costs ₹3,799. Quote, lines 210 to 211 of the home page: "Premium ₹7,598 ₹3,799"
- plan Business Income > 50 L: The plan for Business Income > 50 L costs ₹5,999. Quote, lines 240 to 251 of the home page: "₹11,998 ₹5,999 Buy now Covers Income From Salary, Rental & Interest CG : MFs, Stocks, Crypto Capital Gains : Mutual Funds Stocks Crypto Property Sale FnO & Intraday Business Income > 50 L"
- plan Year-Round Peace of mind: The Year-Round Peace of mind plan costs ₹14,999. Quote, lines 269 to 271 of the home page: "Year-Round Peace of mind Luxe ₹29,998 ₹14,999"
- (reading) sales_motion: The service offers self-serve options such as Self ITR Filing and the ability to hire an expert. Quote, lines 6 to 7 of the home page: "Self ITR Filing Hire an Expert for Tax Filing"

Not found:

- Not found on the pages read: a free plan (home page, read on 6 December 2026).
- Not found on the pages read: a free trial (home page, read on 6 December 2026).

Set aside:

- the quote does not state it: ClearTax provides fast, safe, and easy income tax e-filing for FY 2025-26. Quote: "Income Tax Login / Income Tax efiling in India for FY 2025-26 (AY 2026-27) / ClearTax ITR Filing"

### Zoho Invoice (zoho.com)

Pages: home page (4631 characters); from Day 0's saved pages.

Note on the pages: Zoho Invoice: no pricing page found

0 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 0 / partly 0 / no 0 / not answered 0; 0 kept. 1226 tokens, 58.0 s.

Not found:

- Not found on the pages read: a free plan (home page, read on 6 December 2026).
- Not found on the pages read: a free trial (home page, read on 6 December 2026).
- Not found on the pages read: prices (home page, read on 6 December 2026).
- Not found on the pages read: audience (home page, read on 6 December 2026).
- Not found on the pages read: promise (home page, read on 6 December 2026).

### Tally.ERP 9 (tallysolutions.com)

Pages: home page (9631 characters), pricing page (11781 characters); from Day 0's saved pages.

6 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 5 / partly 0 / no 1 / not answered 0; 5 kept. 3994 tokens, 2.9 s.

Kept:

- audience: The software is designed for small and medium businesses in India. Quote, lines 1 to 2 of the home page: "Tally Solutions - Best Business Software for SMBs in India Explore TallyPrime, India’s leading business software for SMBs. Streamline operations, manage finances and boost productivity. Trusted by 2.7M businesses."
- promise: TallyPrime streamlines operations, manages finances, and boosts productivity for businesses. Quote, lines 2 to 2 of the home page: "Explore TallyPrime, India’s leading business software for SMBs. Streamline operations, manage finances and boost productivity. Trusted by 2.7M businesses."
- plan TallyPrime Silver: The TallyPrime Silver single-user plan costs ₹750 for one month. Quote, lines 435 to 446 of the pricing page: "Single User Multi User Select Licence Type India Works only in India International All Countries except North America North America Works in all countries TallyPrime Silver - Suitable for businesses that need TallyPrime on a single PC 1 Month ₹ 750"
- plan TallyPrime Gold: The TallyPrime Gold multi-user plan costs ₹2,250 for one month. Quote, lines 479 to 481 of the pricing page: "TallyPrime Gold - Perfect for businesses needing multi-user access on multiple PCs 1 Month ₹ 2,250"
- trial: Users can take a free trial of the software. Quote, lines 38 to 38 of the home page: "Take a Free Trial Buy Now"

Not found:

- Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).

Set aside:

- the quote does not state it: The product offers both self-serve purchase options and the ability to talk to a sales expert. Quote: "Take a Free Trial Buy Now"

### ProfitBooks (profitbooks.com)

Pages: home page (91 characters, archive copy); from Day 0's saved pages.

Note on the pages: ProfitBooks: home page read from the web archive: its robots.txt asks us not to read it

Note on the pages: ProfitBooks: no pricing page found

0 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 0 / partly 0 / no 0 / not answered 0; 0 kept. 554 tokens, 0.3 s.

Not found:

- Not found on the pages read: a free plan (home page (archive copy), read on 12 August 2026).
- Not found on the pages read: a free trial (home page (archive copy), read on 12 August 2026).
- Not found on the pages read: prices (home page (archive copy), read on 12 August 2026).
- Not found on the pages read: audience (home page (archive copy), read on 12 August 2026).
- Not found on the pages read: promise (home page (archive copy), read on 12 August 2026).
- Not found on the pages read: sales motion (home page (archive copy), read on 12 August 2026).

### Busy Accounting Software (busy.in)

Pages: home page (14716 characters), pricing page (16312 characters); from Day 0's saved pages.

11 claims from the AI: 3 refused by code, 0 moved to not found, support check yes 1 / partly 1 / no 0 / not answered 6; 8 kept. 4547 tokens, 38.3 s.

Kept:

- (reading) audience: The software is designed for MSMEs and growing businesses in India. Quote, lines 1 to 2 of the home page: "BUSY - Accounting & GST Billing Software for MSMEs in India BUSY is India's trusted accounting & GST billing software for MSMEs. Manage accounting, GST, inventory, e-invoices, and e-way bills all in one platform."
- promise: BUSY is India's trusted accounting and GST billing software that manages accounting, GST, inventory, e-invoices, and e-way bills in one platform. Quote, lines 2 to 2 of the home page: "BUSY is India's trusted accounting & GST billing software for MSMEs. Manage accounting, GST, inventory, e-invoices, and e-way bills all in one platform."
- (reading) plan Free: The Free plan offers 100% free billing and accounting. Quote, lines 412 to 413 of the pricing page: "100% Free Billing & Accounting Free"
- (reading) plan Basic: The Basic plan costs ₹11,000 for billing and accounting for non-GST businesses. Quote, lines 429 to 431 of the pricing page: "Basic Billing, Accounting for Non-GST Business ₹11,000"
- (reading) plan Enterprise: The Enterprise plan costs ₹22,000. Quote, lines 507 to 509 of the pricing page: "Enterprise Tailored for Multi Branch Operations ₹22,000"
- (reading) free_tier Free: There is a free plan available. Quote, lines 412 to 413 of the pricing page: "100% Free Billing & Accounting Free"
- (reading) trial: Users can try BUSY free for 15 days. Quote, lines 71 to 71 of the home page: "Try BUSY free for 15 days."
- (reading) sales_motion: The software is available for purchase online or via free demo. Quote, lines 337 to 433 of the pricing page: "Check BUSY billing software price and plans for SMEs. Compare features, GST billing options and buy online or download free accounting software."

Set aside:

- the plan's name is not in the quote: The Smart plan costs ₹16,500 for billing, accounting, and complete GST. Quote: "Billing, Accounting & Complete GST ₹16,500"
- the plan's name is not in the quote: The Power plan costs ₹5,000 for 360 days for billing and accounting for non-GST businesses. Quote: "Billing, Accounting for Non-GST Business ₹5,000/360 days"
- the plan's name is not in the quote: The Power+ plan costs ₹8,000 for 360 days for billing, accounting, and complete GST. Quote: "Billing, Accounting & Complete GST ₹8,000/360 days"

## UK (run apart: not in the bars)

### Xero Accounting (xero.com)

Pages: home page (5917 characters), product page (13283 characters), pricing page (12598 characters); from a live read.

8 claims from the AI: 2 refused by code, 0 moved to not found, support check yes 6 / partly 0 / no 0 / not answered 0; 6 kept. 5070 tokens, 1.8 s.

Kept:

- audience: The software is designed for small businesses. Quote, lines 1 to 1 of the home page: "Accounting Software for Small Businesses / Xero"
- promise: Xero connects you to your bank, accountant, bookkeeper, and other business apps. Quote, lines 2 to 2 of the home page: "Xero software for small businesses connects you to your bank, accountant, bookkeeper, and other business apps. Start a free trial today."
- sales_motion: The product is self-serve, allowing users to start a free trial and buy plans directly. Quote, lines 2 to 4 of the home page: "Xero software for small businesses connects you to your bank, accountant, bookkeeper, and other business apps. Start a free trial today. Get 90% off your plan for your first 3 months* Buy now"
- trial: There is a 30-day free trial available. Quote, lines 144 to 144 of the home page: "30-day free trial"
- plan Starter: The Starter plan costs $32 per month. Quote, lines 106 to 109 of the home page: "Starter $3.20 per month for the first 3 months Then $32 per month"
- plan Premium: The Premium plan costs $82 per month. Quote, lines 118 to 121 of the home page: "Premium $8.20 per month for the first 3 months Then $82 per month"

Not found:

- Not found on the pages read: a free plan (home page, product page and pricing page, read on 6 December 2026).

Set aside:

- the plan's name is not in the quote: The Standard plan costs $54 per month. Quote: "$5.40 per month for the first 3 months Then $54 per month"
- the plan's name is not in the quote: The Lite plan costs $7 per month. Quote: "$0.70 per month for the first 3 months Then $7 per month"

