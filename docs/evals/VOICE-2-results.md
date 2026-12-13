# Customer voice check 2: results

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written by `npm run eval -- voice2`. The markets, the bars and the token cap are in `docs/evals/VOICE-2.md`, written before the run. This file holds counts, app names and addresses, and at the end 30 tagged texts (each cut at 300 characters, with the links and numbers taken out when it was read) for the reviewer to judge. No keys.

## The bars

| Market | Bar 1: no wrongly matched app (judged by hand from the apps below) | Competitors with topic counts | Bar 2: at least 3 | Example quotes | Not found in their text | Bar 3: all found | Texts to tag | Left untagged | Rate | Bar 4: at most 5% |
|---|---|---|---|---|---|---|---|---|---|---|
| UK | PASS (reviewer, 2026-12-06: both apps are the competitors' own) | 3 of 5 | PASS | 48 | 0 | PASS | 130 | 0 | 0.0% | PASS |

A bar that could not be tested (no example quote, or no text read) is shown as FAIL: a bar that was not tested is not passed.

## Tokens and time

- UK: 151.7 s, 9 calls to the AI, 12325 tokens.

openai/gpt-oss-20b: 9 calls, 7926 prompt + 4399 completion = 12325 tokens.

In all: 12325 of 22000 allowed.

## The apps used, for bar 1

Each row is an app whose reviews were read. Bar 1 is judged by comparing the product's name with the app's name and seller.

| Market | Product | Country | App used | Seller | Seller matched by | Reviews read |
|---|---|---|---|---|---|---|
| UK | Xero Accounting | GB | Xero Accounting for business | Xero Ltd | its web address | 100 |
| UK | FreeAgent | GB | FreeAgent Mobile Accounting | FreeAgent Central Ltd | its web address | 100 |

## Where no app was used, and what the search passed over

- UK, QuickBooks Online, GB: no app that is clearly theirs was found. The search found: QuickBooks Small Business (Intuit Inc.); QuickBooks Workforce (Intuit Inc.); Self Employed－Tax & Expenses (Protection & Security App LLC); HMRC (HMRC); LA Clippers + Intuit Dome (LA Clippers LLC); Square Invoices: Invoice Maker (Block, Inc.); Microsoft Excel (Microsoft Corporation); YouTube (Google LLC).
- UK, Sage Business Cloud Accounting, GB: no app that is clearly theirs was found. The search found: Sage Accounting (SAGE (UK) LTD); Xero Accounting for business (Xero Ltd); Dext: Expense Tracker (Dext Software Limited); EasyBooks Invoices, Accounting (Marla International Limited); FreeAgent Mobile Accounting (FreeAgent Central Ltd); Sage Sole Trader - MTD Ready (Sage Global Services Ltd); Kashoo Cloud Accounting (Kashoo Cloud Accounting USA Inc.); QuickFile Accounting Software (Quick File Ltd).
- UK, KashFlow Accounting, GB: no app that is clearly theirs was found. The search found: KashFlow Go (IRIS PAYROLL SOLUTIONS LTD); Xero Accounting for business (Xero Ltd); FreeAgent Mobile Accounting (FreeAgent Central Ltd); EasyBooks Invoices, Accounting (Marla International Limited); Sage Accounting (SAGE (UK) LTD); Dext: Expense Tracker (Dext Software Limited); Digi Business Accounting (Digi Khata Private Limited); Addictive Accounting (One Thumb Learning LLC).

## Each competitor

| Market | Competitor | Reviews read | Comments read | Older texts not sent | Groups tried (texts still missing) of | Tokens | Seconds reading | Note |
|---|---|---|---|---|---|---|---|---|
| UK | QuickBooks Online | 0 | 19 | 0 | 2 (0) of 2 | 2132 | 3.5 |  |
| UK | Xero Accounting | 100 | 5 | 50 | 3 (0) of 3 | 4799 | 9.5 |  |
| UK | FreeAgent | 100 | 5 | 50 | 3 (0) of 3 | 5023 | 9.1 |  |
| UK | Sage Business Cloud Accounting | 0 | 1 | 0 | 1 (0) of 1 | 371 | 4.7 |  |
| UK | KashFlow Accounting | 0 | 0 | 0 | 0 (0) of 0 | 0 | 4.2 |  |

## The counts

Counted by code from the AI's tags. Read = about the product + about something else + untagged + older texts that were not sent.

### UK

- QuickBooks Online, Hacker News comments: read 19, about the product 13, about something else 6, untagged 0. support 7, 2 examples; integrations 4, 2 examples; price 3, 2 examples; bugs 3, 2 examples; speed 3, 2 examples; missing features 1, 1 example; other 1, 1 example
- Xero Accounting, App Store reviews: read 100, about the product 50, about something else 0, untagged 0, older and not sent 50. ease of use 21 (6 at 1 or 2 stars), 2 examples; bugs 16 (15 at 1 or 2 stars), 2 examples; speed 6 (4 at 1 or 2 stars), 2 examples; support 6 (2 at 1 or 2 stars), 2 examples; missing features 6 (3 at 1 or 2 stars), 2 examples; price 3 (2 at 1 or 2 stars), 2 examples; other 2 (1 at 1 or 2 stars), 2 examples; integrations 1 (0 at 1 or 2 stars), 1 example
- Xero Accounting, Hacker News comments: read 5, about the product 3, about something else 2, untagged 0. ease of use 1, 1 example; integrations 1, 1 example; accuracy 1, 1 example
- FreeAgent, App Store reviews: read 100, about the product 50, about something else 0, untagged 0, older and not sent 50. ease of use 14 (0 at 1 or 2 stars), 2 examples; bugs 14 (10 at 1 or 2 stars), 2 examples; missing features 10 (3 at 1 or 2 stars), 2 examples; other 7 (1 at 1 or 2 stars), 2 examples; support 5 (1 at 1 or 2 stars), 2 examples; speed 4 (3 at 1 or 2 stars), 2 examples; integrations 3 (0 at 1 or 2 stars), 2 examples; price 1 (0 at 1 or 2 stars), 1 example
- FreeAgent, Hacker News comments: read 5, about the product 4, about something else 1, untagged 0. integrations 3, 2 examples; other 1, 1 example
- Sage Business Cloud Accounting, Hacker News comments: read 1, about the product 0, about something else 1, untagged 0. No topic counted.
- KashFlow Accounting: nothing to count.

## Every call to the AI

| Market | Competitor | Source | Texts | Tokens | Seconds | Some texts still missing after the second ask |
|---|---|---|---|---|---|---|
| UK | QuickBooks Online | comments | 15 | 1388 | 0.8 | no |
| UK | Xero Accounting | reviews | 25 | 1825 | 0.7 | no |
| UK | FreeAgent | reviews | 25 | 2093 | 1.3 | no |
| UK | Sage Business Cloud Accounting | comments | 1 | 371 | 0.4 | no |
| UK | QuickBooks Online | comments | 4 | 744 | 57.5 | no |
| UK | Xero Accounting | reviews | 25 | 2147 | 1.2 | no |
| UK | FreeAgent | reviews | 25 | 2096 | 1.2 | no |
| UK | Xero Accounting | comments | 5 | 827 | 0.4 | no |
| UK | FreeAgent | comments | 5 | 834 | 57.2 | no |

## 30 tagged texts for the reviewer to judge

Drawn at random with the fixed seed 20261206 from every text that got a tag (see `docs/evals/VOICE-2.md`). The builder has not judged them. Each row: the text (cut at 300 characters, links and numbers taken out when it was read), the topics and tone the AI gave, whether the AI said it is about the product, and a column for the reviewer ("right", "weak" or "wrong").

| # | Competitor | Source | Date | Text | Topics | Tone | About the product | Reviewer |
|---|---|---|---|---|---|---|---|---|
| 1 | FreeAgent | review, 5 stars | 2025-11-06 | FreeAgent On the Phone Can’t get to your laptop? Use your phone to create an Invoice. Well done FreeAgent the Phone Application works well. ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-13363361750)) | ease of use | positive | yes | right |
| 2 | FreeAgent | review, 1 stars | 2026-11-03 | Rubbish!!! Doesn’t scan well at all. Just keeps attempting. The dates don’t match the dates!! As in, I click the 25th and it’ll think I’ve clicked on the 24th and won’t let me click the 25th so on and so fourth! ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-14747288481)) | bugs, speed | negative | yes | weak |
| 3 | QuickBooks Online | comment | 2025-07-27 | Working on Lunova — a QuickBooks Online app that you can create custom alerts via SMS/email such as when big deposits land, invoices go overdue, or vendor prices spike. Just cleared Intuit’s tech/security + marketing review (Took over 3 months... after building the MVP) and we’re now live on the QBO ([link](https://news.ycombinator.com/item?id=44704309)) | integrations, support | positive | yes | weak |
| 4 | Xero Accounting | review, 1 stars | 2026-01-18 | Missing funtionality? HIDDEN SUPPORT CONTACT HIDDEN SUPPORT option! Why is this more obvious to find????? Locked out of changing subscription - feels like a SCAM? Unable to manage Subscription - they even made a screen to talk about this limitation. Unable to see transaction inside contact details. ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-13647350064)) | support | negative | yes | weak |
| 5 | QuickBooks Online | comment | 2026-11-09 | I started with mercury recently and absolutely love it. The Books stuff seems to be OK, which is a huuuuge improvement over QuickBooks Online which is now an unwieldy pile of crap that nobody should use. As of Jan 1 Mercury says they will start charging $30/month, which is cheaper than other ([link](https://news.ycombinator.com/item?id=50421089)) | speed, other | negative | yes | wrong ("speed, other" for "an unwieldy pile") |
| 6 | Xero Accounting | review, 5 stars | 2026-08-13 | Makes it easy Very pleased with how it makes bookkeeping easier for Me. I can do it while on the go… very convenient. ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-14425265196)) | ease of use | positive | yes | right |
| 7 | Xero Accounting | review, 2 stars | 2026-05-10 | Too many limits Not being able to manage subscription for services is annoying. Credit card subscriptions for multiple services is the norm these days, why no recurring auto reconciled option for this. Also splitting income and outgoings by a percentage based on a category. These are two major ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-14051661504)) | missing features | negative | yes | right |
| 8 | Xero Accounting | comment | 2025-05-13 | Built xonboard, employee onboarding tool for Xero: [link removed] Got our first 100 users through the Xero App Store. Now getting well over 100 per month via that channel. No longer our biggest channel, but it was until we started actively marketing our product. The App Store model can work just ([link](https://news.ycombinator.com/item?id=43971263)) | integrations | positive | yes | right |
| 9 | FreeAgent | review, 1 stars | 2026-11-22 | Not so smart capture Receipt photos and emailed PDF’s (like from Screwfix and Curry’s) both get stuck buffering endlessly in the app. I’m forced to log and categorise every expense manually, which takes ages. I originally opened a bank account to gain access to this app/feature, so having it fail on ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-14819832156)) | bugs, speed | negative | yes | right |
| 10 | Xero Accounting | review, 1 stars | 2026-02-02 | Not mobile friendly I don’t find the Xero app mobile friendly at all. You can’t edit invoices once sent, can’t adjust details. Half the things you can see online you can’t see on your phone. I understand it’s a business app but it’s just very boring and hard to navigate. Just so many things I ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-13705957038)) | ease of use | negative | yes | right |
| 11 | FreeAgent | review, 5 stars | 2024-07-01 | The best I’ve ever used The best accounting software that I’ve ever used. ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-11443396271)) | other | positive | yes | right |
| 12 | Xero Accounting | review, 1 stars | 2026-01-03 | App just crashes I download the app chose my plan paid for subscription and then it just freezes never had chance to add business details in feels like a con ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-13590427197)) | bugs | negative | yes | right |
| 13 | FreeAgent | review, 4 stars | 2026-10-02 | Great solution, lacks income from property filing This is a great solution and having worked with many accounting systems over the years I am very impressed. My only frustration/gap is that it is not possible to directly file limited company accounts with HMRC due to not supporting income from ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-14621579183)) | missing features | mixed | yes | right |
| 14 | FreeAgent | review, 5 stars | 2025-08-22 | No cis option Only issue is there no option to add CIS deduction. The only way is to use the discount option for the 20%deduction. ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-13046379925)) | missing features | mixed | yes | right |
| 15 | Xero Accounting | review, 1 stars | 2026-06-08 | New version of app is terrible Old app was good to use and functional. New app is badly formatted and crashes often. ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-14158750119)) | bugs, speed | negative | yes | weak |
| 16 | FreeAgent | review, 4 stars | 2025-03-13 | Solid app but more integration needed I like the app a lot, however a critical integration with Revolut Pro is missing - pretty important feature for freelancers like myself. ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-12414949056)) | integrations | mixed | yes | right |
| 17 | FreeAgent | review, 5 stars | 2026-09-29 | Highly recommended I am so impressed with this App - far superior to Xero. Really easy to use. I recommend to all the other locksmiths we know. Highly recommended. ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-14608483274)) | ease of use, support | positive | yes | weak |
| 18 | FreeAgent | review, 5 stars | 2025-05-03 | Great app Little slow linked with my banking app, but over all love the approach and how professional it all looks ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-12615541429)) | speed | mixed | yes | right |
| 19 | Xero Accounting | review, 1 stars | 2026-05-18 | No Acess The app isn’t User friendly. Fort Knox would be a better name for this app. ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-14078061013)) | ease of use | negative | yes | right |
| 20 | FreeAgent | review, 5 stars | 2026-11-10 | Early days but excellent compared to previous Accountant changed hands and recommended getting a Mettle account and FreeAgent which is free with the account. So much better and many more feature than my previous cash flow software. ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-14774416745)) | ease of use, price | positive | yes | weak |
| 21 | Xero Accounting | review, 1 stars | 2026-11-23 | Not Intuitive No general search function, have to click into different headings just to find a search function and even then you are limited to only searching within the heading. For example to search for an invoice, you have to click sales and then see all under invoices before you get a search ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-14823972333)) | ease of use | negative | yes | right |
| 22 | Xero Accounting | comment | 2024-12-25 | We've used xero.com and freshbooks.com multiple times. Always been happy with both. Freshbooks mainly for recurring invoicing and xero for the accounting. ([link](https://news.ycombinator.com/item?id=42506701)) | ease of use | positive | yes | weak |
| 23 | FreeAgent | review, 5 stars | 2026-03-21 | Incredibly clever I was made aware of free agent from a tradesman coming to the house. I have now been able to add my bank accounts, have a business account with mettle so free banking, free invoicing, everything in one place and so easy to use, from phone to laptop so on the go really and ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-13870818151)) | integrations, ease of use | positive | yes | right |
| 24 | Xero Accounting | review, 1 stars | 2026-06-12 | Doesn’t Open - dreadful update Been with Xero for 7 years and have 5 businesses on the Xero app. Since the last update the app won’t even open. If it ain’t broke don’t fix it. My FD now looking at shifting our 5 accounts to another provider where the app works. Silly silly update Xero ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-14176457097)) | bugs | negative | yes | right |
| 25 | Xero Accounting | comment | 2026-05-05 | If you have ever used Xero.com to fill out timesheets you’ll personally know that they adhere to IBM’s strict tab standards ([link](https://news.ycombinator.com/item?id=48029276)) | accuracy | positive | yes | wrong (sarcasm tagged "accuracy, positive") |
| 26 | FreeAgent | review, 1 stars | 2025-01-31 | Send a tutorial How to use it ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-12252030334)) | support | negative | yes | right |
| 27 | FreeAgent | comment | 2025-03-31 | Thanks for the recommendation, will take a look at Starling Bank and FreeAgent. ([link](https://news.ycombinator.com/item?id=43539958)) | other | mixed | yes | right |
| 28 | Xero Accounting | review, 5 stars | 2026-07-13 | Great App! Fantastic App to use for MTD. Very helpful customer services. Easy to follow webinars. Very informative and clear to follow and use. ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-14298784171)) | support, ease of use | positive | yes | right |
| 29 | FreeAgent | review, 3 stars | 2025-12-12 | It’s ok The website has more features ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-13507292145)) | missing features | mixed | yes | right |
| 30 | Xero Accounting | review, 2 stars | 2025-11-19 | Good enough app. Overpriced I only use this because my accountant insisted. It’s good, but costs me £50 a month for each of my businesses. Absolute rip off really. ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-13417409965)) | price | negative | yes | right |

## Builder's note (RR-05, written after the run, by hand)

- **Bar 1 (no wrongly matched app):** the two apps used are Xero Accounting for business by Xero Ltd and FreeAgent Mobile Accounting by FreeAgent Central Ltd. Each seller matched the competitor's web address. By name and seller both look right to the builder, so bar 1 is read as met. The reviewer may disagree; the table above is what to check. QuickBooks, Sage and KashFlow had no app that is clearly theirs, as in check 1; the apps passed over are listed above.
- **Bars 2 to 4** are as the script computed them: 3 competitors with topic counts, 0 of 48 example quotes not found, 0 of 130 texts untagged. The bars were not changed. One run was made.
- **The 30 texts** have not been judged by the builder. The last column is for the reviewer.
- **Not shown by this check:** that the new tagging sentence made the tags better, and that the topic labels are right. See `VOICE-2.md`.
- **Seen in the call table, not a bar:** two calls took 57 seconds (one for QuickBooks comments, one for FreeAgent comments) while the others took 0.4 to 1.3 seconds. The cause is not known; it is most likely the AI service waiting. Both calls finished and both are inside the route limit.

## Reviewer's judgement (RR-06, part A, written 2026-12-06)

- **Bar 1: PASS.** Both apps are the competitors' own.
- **The 30 tagged texts: 21 right, 7 weak, 2 wrong.** Right: 1, 6 to 14, 16, 18, 19, 21, 23, 24, 26 to 30. Weak: 2, 3, 4, 15, 17, 20, 22. Wrong: 5 ("speed, other" for "an unwieldy pile") and 25 (sarcasm tagged "accuracy, positive"). The judgements are in the last column of the table above.
- **The common weakness is an extra topic that the text does not name.** RR-06 part B8 adds one sentence to the tagging instructions ("Give only the topics the text itself names; most texts have one."), and the SAMPLES-1 check measures it again.
- The new "other" sentence of RR-05 worked on text 11, but not on text 22.
