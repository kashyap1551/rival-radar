# Customer voice check 1: results

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written by `npm run eval -- voice1`. The markets, the bars and the token cap are in `docs/evals/VOICE-1.md`, written before the run. This file holds counts, app names and addresses only: no review or comment text is kept in it, and no keys.

## The bars

| Market | Bar 1: no wrongly matched app (judged by hand from the apps below) | Competitors with topic counts | Bar 2: at least 3 | Example quotes | Not found in their text | Bar 3: all found | Texts read | Left untagged | Rate | Bar 4: at most 5% |
|---|---|---|---|---|---|---|---|---|---|---|
| US | judged below (5 apps used) | 5 of 5 | PASS | 105 | 0 | PASS | 347 | 13 | 3.7% | PASS |
| India | judged below (2 apps used) | 3 of 5 | PASS | 25 | 0 | PASS | 128 | 0 | 0.0% | PASS |
| UK | judged below (2 apps used) | 3 of 5 | PASS | 35 | 0 | PASS | 230 | 164 | 71.3% | FAIL |

A bar that could not be tested (no example quote, or no text read) is shown as FAIL: a bar that was not tested is not passed.

## Tokens and time

- US: 361.1 s, 20 calls to the AI, 32426 tokens.
- India: 93.2 s, 9 calls to the AI, 9750 tokens.
- UK: 60.3 s, 4 calls to the AI, 5816 tokens.

openai/gpt-oss-20b: 33 calls, 29417 prompt + 18575 completion = 47992 tokens.

In all: 47992 of 50000 allowed.

Stopped: The token cap for the voice check would be passed: 47992 of 50000 tokens are used or set aside. Nothing more was sent. The groups of texts that were not tagged are counted as untagged.

## The apps used, for bar 1

Each row is an app whose reviews were read. Bar 1 is judged by comparing the product's name with the app's name and seller.

| Market | Product | Country | App used | Seller | Seller matched by | Reviews read |
|---|---|---|---|---|---|---|
| US | Fireflies.ai | US | Fireflies: AI Note Taker | FIREFLIES.AI CORP. | its web address | 92 |
| US | Otter.ai | US | Otter Transcribe Voice Notes | Otter.ai, Inc. | its web address | 100 |
| US | Gong | US | Gong.io | Gong.io Ltd. | its web address | 57 |
| US | Chorus.ai | US | Chorus by ZoomInfo | Zoom Information, Inc. | its web address | 19 |
| US | Avoma | US | Avoma | Avoma Inc | its web address | 5 |
| India | Zoho Invoice | IN | Zoho Invoice Maker App | Zoho Corporation | its web address | 100 |
| India | ProfitBooks | IN | ProfitBooks Accounting App | PROFITBOOKS SOLUTIONS PRIVATE LIMITED | its web address | 3 |
| UK | Xero Accounting | GB | Xero Accounting for business | Xero Ltd | its web address | 100 |
| UK | FreeAgent | GB | FreeAgent Mobile Accounting | FreeAgent Central Ltd | its web address | 100 |

## Where no app was used, and what the search passed over

- India, ClearTax GST, IN: no app that is clearly theirs was found. The search found: Calculator₊ (Impala Studios B.V.); ClearPro (Defmacro Software Private Limited); Calculator Air: AI Math Solver (AIR APPS SYSTEMS, UNIPESSOAL, LDA); Panecal Scientific Calculator (Noriyasu Kutsuzawa).
- India, Tally.ERP 9, IN: no app that is clearly theirs was found. The search found: Tally Mobile Pro (Oyelabs Technologies Private Limited); Biz Analyst App for Tally User (Silicon Veins); TallyConnector-Tally On Mobile (RAD Techno Solutions Private Limited); SmartenApps for Tally (Elegant MicroWeb Technologies Pvt Ltd.); TallyIra (Tally Solutions Private Limited); Tally: Budget Expense Tracker (Nibal Khattar); Kokoro Bharat (Kokoro Bharat Health And Wellness Private Limited); Budget App & Expense Tracker (Bookipi Pty Ltd); eTally - Tallykhata (CARBONCODES LIMITED); Taly / Split your payments (Taly Large E-Money Service Provider).
- India, Busy Accounting Software, IN: no app that is clearly theirs was found. The search found: Busy: GST Billing & Accounting (BUSY INFOTECH PRIVATE LIMITED); myBillBook Billing Software (Valorem Stack Private Limited); Vyapar Billing & Invoice App (Simply Vyapar Apps private limited); myBooksAi Billing & Accounting (ZETRAN CORPORATION); Microsoft Excel (Microsoft Corporation); hisabkitab: Billing Accounting (Accuhisabkitab Consultancy Private Limited); Accounting App - Zoho Books (Zoho Corporation); GAINS - Accounting Software (Dipesh Dholakia); Account Book - Money Manager (BIZCE TEKNOLOJI VE BILISIM A S); Miracle Report (RKIT SOFTWARE PRIVATE LIMITED).
- UK, QuickBooks Online, GB: no app that is clearly theirs was found. The search found: QuickBooks Small Business (Intuit Inc.); QuickBooks Workforce (Intuit Inc.); Self Employed－Tax & Expenses (Protection & Security App LLC); HMRC (HMRC); LA Clippers + Intuit Dome (LA Clippers LLC); Square Invoices: Invoice Maker (Block, Inc.); Microsoft Excel (Microsoft Corporation); YouTube (Google LLC).
- UK, Sage Business Cloud Accounting, GB: no app that is clearly theirs was found. The search found: Sage Accounting (SAGE (UK) LTD); Xero Accounting for business (Xero Ltd); Dext: Expense Tracker (Dext Software Limited); EasyBooks Invoices, Accounting (Marla International Limited); FreeAgent Mobile Accounting (FreeAgent Central Ltd); Sage Sole Trader - MTD Ready (Sage Global Services Ltd); Kashoo Cloud Accounting (Kashoo Cloud Accounting USA Inc.); QuickFile Accounting Software (Quick File Ltd).
- UK, KashFlow Accounting, GB: no app that is clearly theirs was found. The search found: KashFlow Go (IRIS PAYROLL SOLUTIONS LTD); Xero Accounting for business (Xero Ltd); FreeAgent Mobile Accounting (FreeAgent Central Ltd); EasyBooks Invoices, Accounting (Marla International Limited); Sage Accounting (SAGE (UK) LTD); Dext: Expense Tracker (Dext Software Limited); Digi Business Accounting (Digi Khata Private Limited); Addictive Accounting (One Thumb Learning LLC).

## Each competitor

| Market | Competitor | Reviews read | Comments read | Groups tried (not usable) of | Tokens | Seconds reading | Note |
|---|---|---|---|---|---|---|---|
| US | Fireflies.ai | 92 | 11 | 5 (0) of 5 | 9386 | 9.1 |  |
| US | Otter.ai | 100 | 21 | 6 (0) of 6 | 10214 | 14.9 |  |
| US | Gong | 57 | 41 | 6 (0) of 6 | 9837 | 13.7 |  |
| US | Chorus.ai | 19 | 1 | 2 (0) of 2 | 1955 | 11.3 |  |
| US | Avoma | 5 | 0 | 1 (0) of 1 | 1034 | 10.2 |  |
| India | ClearTax GST | 0 | 3 | 1 (0) of 1 | 577 | 3.7 |  |
| India | Zoho Invoice | 100 | 20 | 6 (0) of 6 | 8216 | 9.3 |  |
| India | Tally.ERP 9 | 0 | 2 | 1 (0) of 1 | 461 | 4.0 |  |
| India | ProfitBooks | 3 | 0 | 1 (0) of 1 | 496 | 7.6 |  |
| India | Busy Accounting Software | 0 | 0 | 0 (0) of 0 | 0 | 5.5 |  |
| UK | QuickBooks Online | 0 | 19 | 1 (0) of 2 | 1360 | 4.0 |  |
| UK | Xero Accounting | 100 | 5 | 1 (0) of 5 | 1889 | 10.2 |  |
| UK | FreeAgent | 100 | 5 | 1 (0) of 5 | 2114 | 10.1 |  |
| UK | Sage Business Cloud Accounting | 0 | 1 | 1 (0) of 1 | 453 | 4.9 |  |
| UK | KashFlow Accounting | 0 | 0 | 0 (0) of 0 | 0 | 4.0 |  |

## The counts

Counted by code from the AI's tags. Read = about the product + about something else + untagged.

### US

- Fireflies.ai, App Store reviews: read 92, about the product 91, about something else 1, untagged 0. ease of use 40 (3 at 1 or 2 stars), 2 examples; bugs 29 (22 at 1 or 2 stars), 2 examples; accuracy 24 (4 at 1 or 2 stars), 2 examples; speed 14 (2 at 1 or 2 stars), 2 examples; support 13 (6 at 1 or 2 stars), 2 examples; missing features 8 (5 at 1 or 2 stars), 2 examples; other 8 (3 at 1 or 2 stars), 2 examples; price 7 (6 at 1 or 2 stars), 2 examples; integrations 7 (2 at 1 or 2 stars), 2 examples
- Fireflies.ai, Hacker News comments: read 11, about the product 5, about something else 6, untagged 0. ease of use 2, 2 examples; price 2, 2 examples; speed 2, 2 examples; support 2, 2 examples; missing features 2, 2 examples
- Otter.ai, App Store reviews: read 100, about the product 99, about something else 1, untagged 0. ease of use 55 (1 at 1 or 2 stars), 2 examples; accuracy 34 (3 at 1 or 2 stars), 2 examples; speed 24 (1 at 1 or 2 stars), 2 examples; support 22 (8 at 1 or 2 stars), 2 examples; price 18 (12 at 1 or 2 stars), 2 examples; missing features 8 (3 at 1 or 2 stars), 2 examples; bugs 7 (6 at 1 or 2 stars), 2 examples; other 6 (1 at 1 or 2 stars), 2 examples; integrations 4 (0 at 1 or 2 stars), 2 examples
- Otter.ai, Hacker News comments: read 21, about the product 15, about something else 6, untagged 0. support 9, 2 examples; bugs 5, 2 examples; accuracy 4, 2 examples; ease of use 3, 2 examples; price 2, 2 examples; speed 2, 2 examples; integrations 2, 2 examples; missing features 1, 1 example; other 1, 1 example
- Gong, App Store reviews: read 57, about the product 57, about something else 0, untagged 0. ease of use 41 (4 at 1 or 2 stars), 2 examples; support 34 (9 at 1 or 2 stars), 2 examples; speed 20 (2 at 1 or 2 stars), 2 examples; missing features 14 (8 at 1 or 2 stars), 2 examples; bugs 4 (2 at 1 or 2 stars), 2 examples; other 1 (1 at 1 or 2 stars), 1 example
- Gong, Hacker News comments: read 41, about the product 6, about something else 22, untagged 13. support 3, 2 examples; integrations 3, 2 examples; ease of use 2, 2 examples; speed 2, 2 examples; accuracy 1, 1 example
- Chorus.ai, App Store reviews: read 19, about the product 19, about something else 0, untagged 0. bugs 12 (11 at 1 or 2 stars), 2 examples; speed 9 (7 at 1 or 2 stars), 2 examples; support 8 (7 at 1 or 2 stars), 2 examples; missing features 6 (4 at 1 or 2 stars), 2 examples; ease of use 3 (0 at 1 or 2 stars), 2 examples; price 1 (1 at 1 or 2 stars), 1 example
- Chorus.ai, Hacker News comments: read 1, about the product 1, about something else 0, untagged 0. integrations 1, 1 example
- Avoma, App Store reviews: read 5, about the product 5, about something else 0, untagged 0. bugs 3 (3 at 1 or 2 stars), 2 examples; ease of use 2 (0 at 1 or 2 stars), 2 examples; speed 2 (0 at 1 or 2 stars), 2 examples; missing features 2 (2 at 1 or 2 stars), 2 examples; accuracy 2 (0 at 1 or 2 stars), 2 examples; support 1 (1 at 1 or 2 stars), 1 example

### India

- ClearTax GST, Hacker News comments: read 3, about the product 0, about something else 3, untagged 0. No topic counted.
- Zoho Invoice, App Store reviews: read 100, about the product 99, about something else 1, untagged 0. ease of use 76 (0 at 1 or 2 stars), 2 examples; missing features 12 (3 at 1 or 2 stars), 2 examples; price 7 (0 at 1 or 2 stars), 2 examples; bugs 7 (3 at 1 or 2 stars), 2 examples; speed 6 (1 at 1 or 2 stars), 2 examples; support 2 (1 at 1 or 2 stars), 2 examples; accuracy 1 (0 at 1 or 2 stars), 1 example; other 1 (0 at 1 or 2 stars), 1 example
- Zoho Invoice, Hacker News comments: read 20, about the product 3, about something else 17, untagged 0. ease of use 2, 2 examples; price 2, 2 examples; integrations 1, 1 example
- Tally.ERP 9, Hacker News comments: read 2, about the product 2, about something else 0, untagged 0. other 2, 2 examples
- ProfitBooks, App Store reviews: read 3, about the product 3, about something else 0, untagged 0. bugs 3 (3 at 1 or 2 stars), 2 examples; missing features 3 (3 at 1 or 2 stars), 2 examples
- Busy Accounting Software: nothing to count.

### UK

- QuickBooks Online, Hacker News comments: read 19, about the product 10, about something else 5, untagged 4. support 10, 2 examples; price 3, 2 examples; speed 3, 2 examples; integrations 3, 2 examples; bugs 1, 1 example; missing features 1, 1 example
- Xero Accounting, App Store reviews: read 100, about the product 25, about something else 0, untagged 75. ease of use 12 (2 at 1 or 2 stars), 2 examples; speed 10 (8 at 1 or 2 stars), 2 examples; bugs 9 (9 at 1 or 2 stars), 2 examples; support 8 (2 at 1 or 2 stars), 2 examples; missing features 4 (4 at 1 or 2 stars), 2 examples; price 1 (1 at 1 or 2 stars), 1 example
- Xero Accounting, Hacker News comments: read 5, about the product 0, about something else 0, untagged 5. No topic counted.
- FreeAgent, App Store reviews: read 100, about the product 25, about something else 0, untagged 75. bugs 10 (8 at 1 or 2 stars), 2 examples; ease of use 9 (0 at 1 or 2 stars), 2 examples; missing features 4 (1 at 1 or 2 stars), 2 examples; price 2 (0 at 1 or 2 stars), 2 examples; speed 2 (2 at 1 or 2 stars), 2 examples; support 2 (0 at 1 or 2 stars), 2 examples; integrations 2 (0 at 1 or 2 stars), 2 examples
- FreeAgent, Hacker News comments: read 5, about the product 0, about something else 0, untagged 5. No topic counted.
- Sage Business Cloud Accounting, Hacker News comments: read 1, about the product 0, about something else 1, untagged 0. No topic counted.
- KashFlow Accounting: nothing to count.

## Every call to the AI

| Market | Competitor | Source | Texts | Tokens | Seconds | Answer not usable |
|---|---|---|---|---|---|---|
| US | Fireflies.ai | reviews | 25 | 2302 | 1.6 | no |
| US | Otter.ai | reviews | 25 | 1660 | 0.8 | no |
| US | Gong | reviews | 25 | 1990 | 1.0 | no |
| US | Chorus.ai | reviews | 19 | 1526 | 57.6 | no |
| US | Avoma | reviews | 5 | 1034 | 0.8 | no |
| US | Fireflies.ai | reviews | 25 | 2136 | 1.4 | no |
| US | Otter.ai | reviews | 25 | 2107 | 1.8 | no |
| US | Gong | reviews | 25 | 1964 | 56.9 | no |
| US | Chorus.ai | comments | 1 | 429 | 0.5 | no |
| US | Fireflies.ai | reviews | 25 | 2120 | 1.3 | no |
| US | Otter.ai | reviews | 25 | 2187 | 1.4 | no |
| US | Gong | reviews | 7 | 2115 | 57.9 | no |
| US | Fireflies.ai | reviews | 17 | 1697 | 1.1 | no |
| US | Otter.ai | reviews | 25 | 1737 | 1.0 | no |
| US | Gong | comments | 15 | 1076 | 56.7 | no |
| US | Fireflies.ai | comments | 11 | 1131 | 0.7 | no |
| US | Otter.ai | comments | 15 | 1648 | 1.5 | no |
| US | Gong | comments | 15 | 1477 | 1.0 | no |
| US | Otter.ai | comments | 6 | 875 | 42.0 | no |
| US | Gong | comments | 11 | 1215 | 15.0 | no |
| India | ClearTax GST | comments | 3 | 577 | 0.4 | no |
| India | Zoho Invoice | reviews | 25 | 1396 | 0.9 | no |
| India | Tally.ERP 9 | comments | 2 | 461 | 0.4 | no |
| India | ProfitBooks | reviews | 3 | 496 | 0.5 | no |
| India | Zoho Invoice | reviews | 25 | 1598 | 1.0 | no |
| India | Zoho Invoice | reviews | 25 | 1531 | 26.8 | no |
| India | Zoho Invoice | reviews | 25 | 1524 | 31.7 | no |
| India | Zoho Invoice | comments | 15 | 1472 | 1.0 | no |
| India | Zoho Invoice | comments | 5 | 695 | 0.5 | no |
| UK | QuickBooks Online | comments | 15 | 1360 | 0.8 | no |
| UK | Xero Accounting | reviews | 25 | 1889 | 24.6 | no |
| UK | FreeAgent | reviews | 25 | 2114 | 1.3 | no |
| UK | Sage Business Cloud Accounting | comments | 1 | 453 | 0.5 | no |

## Written by hand after the run

This section was not written by the script. It holds the judgement of bar 1 and a hand check of a few tags, as `docs/evals/VOICE-1.md` said it would.

**Bar 1 (no wrongly matched app): met in all three markets.** Each of the 9 apps used was compared with the product's name and its seller:

- US: "Fireflies: AI Note Taker" (Fireflies.ai Corp.), "Otter Transcribe Voice Notes" (Otter.ai, Inc.), "Gong.io" (Gong.io Ltd.), "Chorus by ZoomInfo" (sold by Zoom Information, Inc. and matched by the chorus.ai domain; Chorus.ai belongs to ZoomInfo) and "Avoma" (Avoma Inc). All five are the product asked for.
- India: "Zoho Invoice Maker App" (Zoho Corporation) is Zoho Invoice; Day 0 had taken "Accounting App - Zoho Books" for it, and that app is now passed over. "ProfitBooks Accounting App" (ProfitBooks Solutions Private Limited) is ProfitBooks.
- UK: "Xero Accounting for business" (Xero Ltd) and "FreeAgent Mobile Accounting" (FreeAgent Central Ltd) are the products asked for.

**What the rule refused.** Day 0's three wrong matches were all refused: ClearPro (not ClearTax GST), TallyIra (not Tally.ERP 9) and Zoho Books (not Zoho Invoice). Three other refusals look like the competitor's own app under a different name: "Busy: GST Billing & Accounting" (Busy Infotech Private Limited) for "Busy Accounting Software", "Sage Accounting" (Sage (UK) Ltd) for "Sage Business Cloud Accounting", and "KashFlow Go" (IRIS Payroll Solutions Ltd) for "KashFlow Accounting". "QuickBooks Small Business" (Intuit Inc.) for "QuickBooks Online" is the maker's app too, but it may be another product. The rule is strict on purpose; the cost is that these competitors have no reviews here. The reviewer decides whether to loosen it (RR-04 report, question 1).

**Tags read by hand: 12 chosen at random from the saved run (not a measure, only a look).** 8 looked right. 4 were weak: three texts with no content ("Amazing Great App", "Very good service" and a text that is only a rating) were tagged "ease of use" instead of "other", and a one-line review that only calls recording meetings a life saver was tagged "ease of use" and "accuracy". The tagging instructions do not say that a text that names no topic is "other", so counts like Zoho Invoice's "ease of use 76 of 99" are probably too high. Both Hacker News texts in the 12 that the AI said were not about the product were right.

**Why the UK failed bar 4.** The code stopped when the next call would have passed the cap (47,992 of 50,000 used or set aside) after 4 of the UK's 13 groups. The US took 32,426 tokens for 347 texts and India 9,750 for 128 (about 93 and 76 tokens a text), so the 230 UK texts would have needed about 17,500 to 21,500 tokens in all, about 12,000 to 15,000 more than the 5,816 they got. This is the shortfall that `VOICE-1.md` wrote down: the cap was too small for three markets, not a fault in the code. The bars were not changed and the check was not run again. In the US all 13 untagged texts are Hacker News comments for Gong, which the AI left out of its answers.
