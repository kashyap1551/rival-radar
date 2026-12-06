# Facts check 1: results

Written by `npm run eval -- facts`. The markets, the bars and the token caps are in `docs/evals/FACTS-1.md`, written before the run. Quotes are copied by code from the saved pages (at most 300 characters each); no page texts and no keys are kept here.

## Pass bars

| Market | Competitors run | AI claims | Refused by code | Rate | Bar 1: at most 10% | Kept quotes | Not found in the saved page | Bar 2: all found |
|---|---|---|---|---|---|---|---|---|
| US | 5 of 5 | 27 | 6 | 22.2% | FAIL | 21 | 0 | PASS |
| India | 5 of 5 | 28 | 10 | 35.7% | FAIL | 18 | 0 | PASS |
| UK | 5 of 5 | 33 | 2 | 6.1% | PASS | 30 | 0 | PASS |

## The support check, by market

| Market | Yes | Partly (kept as a reading) | No (dropped) | Not answered (kept as a reading) | Moved to not found | Kept |
|---|---|---|---|---|---|---|
| US | 19 | 2 | 0 | 0 | 0 | 21 |
| India | 17 | 1 | 0 | 0 | 0 | 18 |
| UK | 29 | 1 | 1 | 0 | 0 | 30 |
| all | 65 | 4 | 1 | 0 | 0 | 69 |

## Claims set aside, by rule

| Rule | Claims |
|---|---|
| plan_not_in_quote: the plan's name is not in the quote | 16 |
| lines_not_found: the lines it named are not on the pages | 2 |
| not_supported: the quote does not state it | 1 |

## Tokens and time

| Market | Seconds |
|---|---|
| US | 65.8 |
| India | 123.9 |
| UK | 193.1 |
| all | 382.9 |

qwen/qwen3.8-27b: 14 calls, 33913 prompt + 5803 completion = 39716 tokens of 60000 allowed.

openai/gpt-oss-20b: 11 calls, 5717 prompt + 2654 completion = 8371 tokens of 30000 allowed.

In all: 48087 of 90000 allowed.

## The Day 0 accuracy problems

### 2. Busy's free plan (it was said to have become a trial)

Caught: yes.

- Kept (fact, free_tier): "There is a free plan available for billing and accounting." Quote: "100% Free Billing & Accounting Free" (pricing page, https://busy.in/pricing/).

### 4. Gong's "no free plan and no free trial"

Caught: yes.

- Claims moved to "not found" by the absence rule: 0.
- Claims refused because they said something was absent: 0.
- Shown as: Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).
- Shown as: Not found on the pages read: a free trial (home page and pricing page, read on 6 December 2026).
- Shown as: Not found on the pages read: published plan prices (home page and pricing page, read on 6 December 2026).

### 5. Thin quotes (a price with no plan named)

Caught: yes.

- Kept plan claims: 29. Of them, with a plan name or a number missing from the quote: 0. Kept quotes that are too short: 0.
- Claims refused, by rule, in all markets: it gives a price but names no plan: 0; the plan's name is not in the quote: 16; a number in it is not in the quote: 0; the quote is too short to prove it: 0.

## US

### Fireflies.ai (fireflies.ai)

Pages: home page (9862 characters), pricing page (11248 characters); from Day 0's saved pages.

8 claims from the AI: 3 refused by code, 0 moved to not found, support check yes 5 / partly 0 / no 0 / not answered 0; 5 kept. 4345 tokens, 3.7 s.

Kept:

- plan Free: The Free plan costs $0 and is free forever. Quote, lines 379 to 382 of the pricing page: "Free For individuals starting out $0 $0 Free forever"
- plan Pro: The Pro plan costs $10 per seat per month when billed annually. Quote, lines 399 to 402 of the pricing page: "Pro For professional individuals and small teams $18 $10 per seat / month, billed annually"
- plan Business: The Business plan costs $19 per seat per month when billed annually. Quote, lines 419 to 422 of the pricing page: "Business For fast growing businesses $29 $19 per seat / month, billed annually"
- plan Enterprise: The Enterprise plan costs $39 per seat per month and is billed annually only. Quote, lines 435 to 439 of the pricing page: "Enterprise For large scale enterprises $39 $39 ANNUAL ONLY per seat / month, billed annually"
- free_tier Free: There is a free plan available that is free forever. Quote, lines 379 to 382 of the pricing page: "Free For individuals starting out $0 $0 Free forever"

Not found:

- Not found on the pages read: a free trial (home page and pricing page, read on 6 December 2026).

Set aside:

- the plan's name is not in the quote: The product is designed for individuals, professional individuals, small teams, fast-growing businesses, and large-scale enterprises. Quote: "For individuals starting out"
- the plan's name is not in the quote: Fireflies uses generative AI to bring ChatGPT to meetings by generating transcripts and smart summaries for various platforms. Quote: "Fireflies uses generative AI to bring ChatGPT to meetings. Generate transcripts and smart summaries for Zoom, Google Meet, Microsoft Teams, Webex and several other platforms."
- the plan's name is not in the quote: Users can sign up and pay for plans directly or request a demo and contact sales for the Enterprise plan. Quote: "Get Started"

### Otter.ai (otter.ai)

Pages: home page (10907 characters), pricing page (10427 characters); from Day 0's saved pages.

8 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 7 / partly 1 / no 0 / not answered 0; 8 kept. 4660 tokens, 2.0 s.

Kept:

- audience: The product is designed for individuals, teams, organizations, and enterprises. Quote, lines 269 to 269 of the pricing page: "Otter has pricing plans for individuals, teams, organizations, and enterprises."
- promise: Otter AI Meeting Agent supports real-time transcription, live chat, automated summaries, insights, and action items. Quote, lines 2 to 2 of the home page: "Otter AI Meeting Agent supports real-time transcription, live chat, automated summaries, insights, and action items."
- plan Basic: The Basic plan is free. Quote, lines 314 to 316 of the pricing page: "Basic For those who want to give it a try Free"
- plan Pro: The Pro plan costs $16.99 per user per month. Quote, lines 333 to 336 of the pricing page: "Pro For individuals and small teams $16.99 /user/month"
- plan Business: The Business plan costs $30 per user per month. Quote, lines 354 to 359 of the pricing page: "Business Best Value For medium-sized teams $30 $24 /user/month"
- plan Enterprise: The Enterprise plan has custom pricing. Quote, lines 370 to 372 of the pricing page: "Enterprise For large teams and companies Custom pricing"
- free_tier: There is a free plan called Basic. Quote, lines 314 to 316 of the pricing page: "Basic For those who want to give it a try Free"
- (reading) sales_motion: Users can start for free or schedule a demo. Quote, lines 39 to 39 of the home page: "Start for free"

Not found:

- Not found on the pages read: a free trial (home page and pricing page, read on 6 December 2026).

### Gong (gong.io)

Pages: home page (11070 characters), pricing page (879 characters); from Day 0's saved pages.

3 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 2 / partly 1 / no 0 / not answered 0; 3 kept. 2355 tokens, 55.4 s.

Kept:

- audience: Gong is built for the entire go-to-market team, including executives, RevOps, and frontline reps. Quote, lines 147 to 148 of the home page: "Built for the whole go-to-market team From execs to RevOps to frontline reps, bring your entire GTM team together in Gong to move faster, work smarter, and unlock sustained growth."
- promise: Gong Revenue AI helps your entire GTM organization win by driving growth with multimodal revenue signal processing, specialized AI agents, and purpose-built applications. Quote, lines 2 to 2 of the home page: "Gong Revenue AI helps your entire GTM organization win. Drive growth with multimodal revenue signal processing, specialized AI agents, and purpose-built applications."
- (reading) sales_motion: The platform requires booking a demo and filling out a form to receive a customized proposal, indicating a talk-to-sales motion. Quote, lines 287 to 287 of the pricing page: "We’d love to prepare a customized proposal for you! Simply fill out the form to get started."

Not found:

- Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: a free trial (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: published plan prices (home page and pricing page, read on 6 December 2026).

### Chorus.ai (chorus.ai)

Pages: home page (14 characters), pricing page (50 characters); from Day 0's saved pages.

Note on the pages: Chorus.ai: the home page holds little text without JavaScript

0 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 0 / partly 0 / no 0 / not answered 0; 0 kept. 515 tokens, 0.2 s.

Not found:

- Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: a free trial (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: prices (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: audience (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: promise (home page and pricing page, read on 6 December 2026).
- Not found on the pages read: sales motion (home page and pricing page, read on 6 December 2026).

### Avoma (avoma.com)

Pages: home page (14602 characters), pricing page (28111 characters); from Day 0's saved pages.

8 claims from the AI: 3 refused by code, 0 moved to not found, support check yes 5 / partly 0 / no 0 / not answered 0; 5 kept. 4441 tokens, 4.6 s.

Kept:

- audience: The platform is designed for sales leaders and sales enablement teams. Quote, lines 55 to 57 of the home page: "Sales Leaders Drive revenue with full pipeline visibility Sales Enablement"
- promise: Avoma accelerates growth with an all-in-one AI platform that automates note-taking, scheduling, call coaching, and CRM updates. Quote, lines 2 to 2 of the home page: "Accelerate your growth with Avoma’s all-in-one AI platform: Automate note-taking, scheduling, call coaching, CRM updates, and more. Pay only for what you need."
- free_tier: View-only seats are always free at $0 per user per month. Quote, lines 295 to 297 of the home page: "Always free $0 /user/month"
- trial: There is a 14-day free trial that does not require a credit card. Quote, lines 300 to 300 of the home page: "Try all features of Avoma for free for 14 days. Credit card is not required."
- sales_motion: The product offers both self-service sign-up and the option to talk to sales. Quote, lines 315 to 315 of the home page: "Per your preference - Self-service or Sales-assisted"

Set aside:

- the plan's name is not in the quote: The Organization plan costs $19 per recorder seat per month when billed annually. Quote: "$19 Per "recorder" seat per month. Billed annually. Viewers are free."
- the plan's name is not in the quote: The Team plan costs $29 per recorder seat per month when billed annually. Quote: "$29 Per "recorder" seat per month. Billed annually. Viewers are free."
- the plan's name is not in the quote: The Enterprise plan costs $39 per recorder seat per month and is billed annually only. Quote: "$39 $39 Per "recorder" seat per month. Billed annually only. Viewers are free."

## India

### ClearTax GST (cleartax.in)

Pages: home page (27678 characters); from Day 0's saved pages.

Note on the pages: ClearTax GST: no pricing page found

7 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 7 / partly 0 / no 0 / not answered 0; 7 kept. 2930 tokens, 59.1 s.

Kept:

- audience: The service is for individuals filing income tax returns in India, including those with salary, interest, capital gains, house property, and business income. Quote, lines 2 to 2 of the home page: "Login to File Income Tax Returns (ITR) for FY 2025-26 (AY 2026-27) online. ClearTax is fast, safe and easy for ITR E-Filing. ClearTax handles all cases of Income from Salary, Interest Income, Capital Gains, House Property, Business and Profession. Maximize your tax savings by handling all"
- promise: ClearTax provides fast, safe, and easy income tax e-filing for FY 2025-26. Quote, lines 2 to 2 of the home page: "Login to File Income Tax Returns (ITR) for FY 2025-26 (AY 2026-27) online. ClearTax is fast, safe and easy for ITR E-Filing. ClearTax handles all cases of Income from Salary, Interest Income, Capital Gains, House Property, Business and Profession. Maximize your tax savings by handling all"
- plan Basic: The Basic plan is priced at ₹2,499. Quote, lines 182 to 183 of the home page: "Basic ₹5,000 ₹2,499"
- plan Premium: The Premium plan is priced at ₹3,799. Quote, lines 210 to 211 of the home page: "Premium ₹7,598 ₹3,799"
- plan Business Income > 50 L: The plan for Business Income > 50 L is priced at ₹5,999. Quote, lines 240 to 251 of the home page: "₹11,998 ₹5,999 Buy now Covers Income From Salary, Rental & Interest CG : MFs, Stocks, Crypto Capital Gains : Mutual Funds Stocks Crypto Property Sale FnO & Intraday Business Income > 50 L"
- plan Year-Round Peace of mind: The Year-Round Peace of mind plan is priced at ₹14,999. Quote, lines 269 to 271 of the home page: "Year-Round Peace of mind Luxe ₹29,998 ₹14,999"
- sales_motion: Users can log in to file income tax returns online, indicating a self-serve option. Quote, lines 2 to 2 of the home page: "Login to File Income Tax Returns (ITR) for FY 2025-26 (AY 2026-27) online. ClearTax is fast, safe and easy for ITR E-Filing. ClearTax handles all cases of Income from Salary, Interest Income, Capital Gains, House Property, Business and Profession. Maximize your tax savings by handling all"

Not found:

- Not found on the pages read: a free plan (home page, read on 6 December 2026).
- Not found on the pages read: a free trial (home page, read on 6 December 2026).

### Zoho Invoice (zoho.com)

Pages: home page (4631 characters); from Day 0's saved pages.

Note on the pages: Zoho Invoice: no pricing page found

0 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 0 / partly 0 / no 0 / not answered 0; 0 kept. 1168 tokens, 0.2 s.

Not found:

- Not found on the pages read: a free plan (home page, read on 6 December 2026).
- Not found on the pages read: a free trial (home page, read on 6 December 2026).
- Not found on the pages read: prices (home page, read on 6 December 2026).
- Not found on the pages read: audience (home page, read on 6 December 2026).
- Not found on the pages read: promise (home page, read on 6 December 2026).
- Not found on the pages read: sales motion (home page, read on 6 December 2026).

### Tally.ERP 9 (tallysolutions.com)

Pages: home page (9631 characters), pricing page (11781 characters); from Day 0's saved pages.

10 claims from the AI: 6 refused by code, 0 moved to not found, support check yes 4 / partly 0 / no 0 / not answered 0; 4 kept. 4131 tokens, 2.3 s.

Kept:

- audience: The software is designed for small and medium-sized businesses in India. Quote, lines 1 to 2 of the home page: "Tally Solutions - Best Business Software for SMBs in India Explore TallyPrime, India’s leading business software for SMBs. Streamline operations, manage finances and boost productivity. Trusted by 2.7M businesses."
- promise: TallyPrime streamlines operations, manages finances, and boosts productivity for businesses. Quote, lines 2 to 2 of the home page: "Explore TallyPrime, India’s leading business software for SMBs. Streamline operations, manage finances and boost productivity. Trusted by 2.7M businesses."
- trial: Users can take a free trial of the software. Quote, lines 38 to 38 of the home page: "Take a Free Trial Buy Now"
- plan TallyPrime Gold: The TallyPrime Gold plan costs ₹2,250 for a 1-month subscription. Quote, lines 479 to 481 of the pricing page: "TallyPrime Gold - Perfect for businesses needing multi-user access on multiple PCs 1 Month ₹ 2,250"

Not found:

- Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).

Set aside:

- the lines it named are not on the pages: The product offers both self-serve purchase options and the ability to talk to a sales expert.
- the plan's name is not in the quote: The TallyPrime Silver Single User plan costs ₹750 for a 1-month subscription. Quote: "Single User Multi User Select Licence Type India Works only in India International All Countries except North America North America Works in all countries TallyPrime Silver - Suitable for businesses that need TallyPrime on a single PC 1 Month ₹ 750"
- the plan's name is not in the quote: The TallyPrime Silver Single User plan costs ₹2,250 for a 3-month subscription. Quote: "Affordable Plan 3 Month ₹ 2,250 ₹ 2,138"
- the plan's name is not in the quote: The TallyPrime Silver Single User plan costs ₹9,000 for a 12-month subscription. Quote: "Affordable Plan - Flat 5% off 12 Month ₹ 9,000 ₹ 8,100"
- the plan's name is not in the quote: The TallyPrime Gold plan costs ₹6,750 for a 3-month subscription. Quote: "Affordable Plan 3 Month ₹ 6,750 ₹ 6,413"
- the plan's name is not in the quote: The TallyPrime Gold plan costs ₹27,000 for a 12-month subscription. Quote: "Affordable Plan - Flat 5% off 12 Month ₹ 27,000 ₹ 24,300"

### ProfitBooks (profitbooks.com)

Pages: home page (91 characters, archive copy); from Day 0's saved pages.

Note on the pages: ProfitBooks: home page read from the web archive: its robots.txt asks us not to read it

Note on the pages: ProfitBooks: no pricing page found

0 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 0 / partly 0 / no 0 / not answered 0; 0 kept. 486 tokens, 52.9 s.

Not found:

- Not found on the pages read: a free plan (home page (archive copy), read on 12 August 2026).
- Not found on the pages read: a free trial (home page (archive copy), read on 12 August 2026).
- Not found on the pages read: prices (home page (archive copy), read on 12 August 2026).
- Not found on the pages read: audience (home page (archive copy), read on 12 August 2026).
- Not found on the pages read: promise (home page (archive copy), read on 12 August 2026).

### Busy Accounting Software (busy.in)

Pages: home page (14716 characters), pricing page (16312 characters); from Day 0's saved pages.

11 claims from the AI: 4 refused by code, 0 moved to not found, support check yes 6 / partly 1 / no 0 / not answered 0; 7 kept. 4334 tokens, 9.5 s.

Kept:

- audience: The software is designed for MSMEs and growing businesses in India. Quote, lines 1 to 2 of the home page: "BUSY - Accounting & GST Billing Software for MSMEs in India BUSY is India's trusted accounting & GST billing software for MSMEs. Manage accounting, GST, inventory, e-invoices, and e-way bills all in one platform."
- promise: BUSY is a trusted accounting and GST billing software that manages accounting, GST, inventory, e-invoices, and e-way bills in one platform. Quote, lines 1 to 2 of the home page: "BUSY - Accounting & GST Billing Software for MSMEs in India BUSY is India's trusted accounting & GST billing software for MSMEs. Manage accounting, GST, inventory, e-invoices, and e-way bills all in one platform."
- free_tier: There is a free plan available for billing and accounting. Quote, lines 412 to 413 of the pricing page: "100% Free Billing & Accounting Free"
- trial: Users can try BUSY free for 15 days. Quote, lines 71 to 71 of the home page: "Try BUSY free for 15 days."
- (reading) sales_motion: The software offers a self-serve option to buy online or download, as well as an option to get a free demo. Quote, lines 337 to 433 of the pricing page: "Check BUSY billing software price and plans for SMEs. Compare features, GST billing options and buy online or download free accounting software."
- plan Basic: The Basic plan costs ₹11,000. Quote, lines 429 to 431 of the pricing page: "Basic Billing, Accounting for Non-GST Business ₹11,000"
- plan Enterprise: The Enterprise plan costs ₹22,000. Quote, lines 507 to 509 of the pricing page: "Enterprise Tailored for Multi Branch Operations ₹22,000"

Set aside:

- the plan's name is not in the quote: The Smart plan costs ₹16,500. Quote: "Billing, Accounting & Complete GST ₹16,500"
- the plan's name is not in the quote: The Mobile Accounting plan for non-GST business costs ₹5,000 per 360 days. Quote: "Billing, Accounting for Non-GST Business ₹5,000/360 days"
- the plan's name is not in the quote: The Mobile Accounting plan for complete GST costs ₹8,000 per 360 days. Quote: "Billing, Accounting & Complete GST ₹8,000/360 days"
- the plan's name is not in the quote: The Mobile Accounting plan for advanced features costs ₹12,000 per 360 days. Quote: "₹12,000/360 days"

## UK

### QuickBooks Online (quickbooks.intuit.com)

Pages: home page (25325 characters), product page (27034 characters), pricing page (13619 characters); from a live read.

10 claims from the AI: 1 refused by code, 0 moved to not found, support check yes 9 / partly 0 / no 0 / not answered 0; 9 kept. 5166 tokens, 57.8 s.

Kept:

- audience: The product is designed for small and mid-size businesses. Quote, lines 896 to 897 of the pricing page: "Small business Mid-size business"
- promise: QuickBooks helps users organize and manage their business with a highly rated solution. Quote, lines 2 to 2 of the home page: "Organize & manage your business with the #1 rated solution. Fast & easy setup. Sign up for a free trial to join 7 million businesses already using QuickBooks."
- free_tier: There is a free plan available to organize finances for $0 per month. Quote, lines 906 to 908 of the pricing page: "Free Organize your finances for free $0/mo"
- trial: A free trial for 30 days is offered. Quote, lines 905 to 905 of the pricing page: "Free trial for 30 days"
- plan Free: The Free plan costs $0 per month. Quote, lines 906 to 908 of the pricing page: "Free Organize your finances for free $0/mo"
- plan 1 user: The plan with 1 user is priced at $11.40 per month. Quote, lines 928 to 932 of the pricing page: "$38 $11.40/mo 70% off for 3 months* Choose plan 1 user"
- plan 3 users: The plan with 3 users is priced at $25.50 per month. Quote, lines 962 to 966 of the pricing page: "$85 $25.50/mo 70% off for 3 months* Choose plan 3 users"
- plan 5 users: The plan with 5 users is priced at $42 per month. Quote, lines 991 to 995 of the pricing page: "$140 $42/mo 70% off for 3 months* Choose plan 5 users"
- plan 25 users: The plan with 25 users is priced at $102 per month. Quote, lines 1019 to 1023 of the pricing page: "$340 $102/mo 70% off for 3 months* Choose plan 25 users"

Set aside:

- the lines it named are not on the pages: Users can sign up for a free trial or talk to the sales team.

### Xero Accounting (xero.com)

Pages: home page (5917 characters), product page (13283 characters), pricing page (12598 characters); from a live read.

7 claims from the AI: 1 refused by code, 0 moved to not found, support check yes 6 / partly 0 / no 0 / not answered 0; 6 kept. 4938 tokens, 63.8 s.

Kept:

- audience: The software is designed for small businesses. Quote, lines 1 to 1 of the home page: "Accounting Software for Small Businesses / Xero"
- promise: Xero connects you to your bank, accountant, bookkeeper, and other business apps. Quote, lines 2 to 2 of the home page: "Xero software for small businesses connects you to your bank, accountant, bookkeeper, and other business apps. Start a free trial today."
- trial: There is a 30-day free trial available. Quote, lines 144 to 144 of the home page: "30-day free trial"
- sales_motion: The product is self-serve, allowing users to start a free trial and buy plans directly. Quote, lines 2 to 4 of the home page: "Xero software for small businesses connects you to your bank, accountant, bookkeeper, and other business apps. Start a free trial today. Get 90% off your plan for your first 3 months* Buy now"
- plan Starter: The Starter plan costs $32 per month after an introductory period of $3.20 per month for the first 3 months. Quote, lines 106 to 109 of the home page: "Starter $3.20 per month for the first 3 months Then $32 per month"
- plan Premium: The Premium plan costs $82 per month after an introductory period of $8.20 per month for the first 3 months. Quote, lines 118 to 121 of the home page: "Premium $8.20 per month for the first 3 months Then $82 per month"

Not found:

- Not found on the pages read: a free plan (home page, product page and pricing page, read on 6 December 2026).

Set aside:

- the plan's name is not in the quote: The Standard plan costs $54 per month after an introductory period of $5.40 per month for the first 3 months. Quote: "$5.40 per month for the first 3 months Then $54 per month"

### FreeAgent (freeagent.com)

Pages: home page (39969 characters), pricing page (32387 characters); from a live read.

Note on the pages: home page: long, so only its first part is kept.

8 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 7 / partly 1 / no 0 / not answered 0; 8 kept. 4243 tokens, 55.6 s.

Kept:

- audience: The software is designed for every small business. Quote, lines 1 to 1 of the home page: "Accounting software for every small business - FreeAgent"
- promise: FreeAgent gives you confidence in your numbers and streamlines admin so you can make it count. Quote, lines 2 to 2 of the home page: "If you’re starting out, rapidly growing or running a well-oiled machine, FreeAgent gives you confidence in your numbers and streamlines admin so you can make it count."
- trial: There is a 30-day free trial available. Quote, lines 847 to 847 of the pricing page: "FreeAgent helps you manage your business finances with confidence. Take a 30-day free trial. Cancel at any time. Making Tax Digital-compatible."
- free_tier: A free account is available for businesses with specific bank accounts. Quote, lines 1046 to 1049 of the pricing page: "Free Introductory price £0.00 If you have a business current account with NatWest, Royal Bank of Scotland, Ulster Bank, for as long as you retain the account - or have a Mettle bank account and make at least one transaction a month. Optional add-ons may be chargeable. Get your free account"
- plan Billed monthly: The monthly plan for UK limited companies is £33 per month. Quote, lines 1012 to 1020 of the pricing page: "Pricing for UK limited companies Billed monthly Save £99 Savings calculation Regular monthly price: £33 50% discount applied: -£16.50 Price for the first six months: £99 Total savings: £99 Regular price: £33/month"
- plan Billed annually: The annual plan for UK limited companies is £330 per year. Quote, lines 1029 to 1036 of the pricing page: "Billed annually Save £165 Savings calculation Regular annual price: £330 50% discount applied: -£165 Price for the first year: £165 Total savings: £165 Regular price: £330/year"
- plan Free: The free plan is £0.00 for eligible bank account holders. Quote, lines 1046 to 1048 of the pricing page: "Free Introductory price £0.00 If you have a business current account with NatWest, Royal Bank of Scotland, Ulster Bank, for as long as you retain the account - or have a Mettle bank account and make at least one transaction a month. Optional add-ons may be chargeable."
- (reading) sales_motion: Users can start a free trial and subscribe directly. Quote, lines 1024 to 1024 of the pricing page: "Start your 30-day free trial"

### Sage Business Cloud Accounting (sage.com)

Pages: none; from a live read.

Note on the pages: home page: the site turned our reader away, and the web archive had no copy.

Note on the pages: product page: the site turned our reader away, and the web archive had no copy.

0 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 0 / partly 0 / no 0 / not answered 0; 0 kept. 0 tokens, 0.0 s.

Note: No page could be read, so no facts were looked for.

### KashFlow Accounting (kashflow.com)

Pages: home page (9662 characters), pricing page (6461 characters); from a live read.

8 claims from the AI: 0 refused by code, 0 moved to not found, support check yes 7 / partly 0 / no 1 / not answered 0; 7 kept. 4375 tokens, 16.0 s.

Kept:

- audience: The software is designed for small businesses, sole traders, and contractors. Quote, lines 111 to 111 of the home page: "Running a small business is tough enough without the distraction of complicated accounting. IRIS KashFlow small business accounting software has been designed to save you time and effort by letting you manage your accounts on your terms anytime, anywhere."
- promise: It is easy to use accounting software that takes the hassle out of small business accounts. Quote, lines 2 to 2 of the home page: "Easy to use accounting software to take the hassle out of your small business accounts. Try our cloud software for accounting, bookkeeping, and payroll."
- plan Starter: The Starter plan costs £13.50 per month. Quote, lines 176 to 177 of the home page: "Starter £13.50"
- plan Business: The Business plan costs £27.50 per month. Quote, lines 465 to 467 of the pricing page: "Business Recommended £27.50"
- plan Starter: The annual Starter plan costs £97 per year plus VAT. Quote, lines 493 to 495 of the pricing page: "Starter RRP: £162 £97/year + VAT"
- plan Business: The annual Business plan costs £178 per year plus VAT. Quote, lines 517 to 520 of the pricing page: "Business Recommended RRP: £291.50 £178/year + VAT"
- sales_motion: The product is self-serve, allowing users to take a trial and buy plans directly. Quote, lines 104 to 105 of the home page: "Start Trial - No credit card required Buy an Annual Plan Now and save"

Not found:

- Not found on the pages read: a free plan (home page and pricing page, read on 6 December 2026).

Set aside:

- the quote does not state it: There is a free 14-day trial that does not require a credit card. Quote: "Try IRIS KashFlow FREE for 14 days!"

