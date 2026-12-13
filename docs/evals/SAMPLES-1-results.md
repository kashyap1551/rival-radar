# Sample reports and the free brief: results (RR-06, part E)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written by `npm run sample -- results` on 2026-12-06. The ideas, the bars and the caps are in `docs/evals/SAMPLES-1.md`, written before any call. This file holds counts, names and the report's own words (each claim's quote is at most 300 characters and is in the report file). No page text, no keys, no raw run data.

## Summary

| Run | Mode | Tokens | Time | Bar 1 | Bar 2 | Bar 3 | Bar 4 | Bar 5 | State |
|---|---|---|---|---|---|---|---|---|---|
| Free brief: Meeting notes for sales teams (United States) | brief | 25,702 | 5 min 26 s | pass | pass | pass | FAIL | n/a | report made |
| Meeting notes for sales teams (United States) | full | 78,383 | 10 min 21 s | pass | FAIL | pass | pass | pass | report made |
| GST billing for small shops (India) | full | 82,158 | 10 min 14 s | pass | pass | pass | pass | pass | report made |
| Making Tax Digital bookkeeping (United Kingdom) | full | 108,911 | 13 min 22 s | pass | FAIL | pass | pass | pass | report made |

## Free brief: Meeting notes for sales teams (United States)

Idea: An app that records sales calls and meetings, writes the notes and action items, and sends them to the CRM, for small sales teams in the United States.

Mode: free brief. Countries: US. Competitors confirmed: Gong.io, Chorus, Fireflies AI.

| Step | Status | Tokens | Seconds |
|---|---|---|---|
| Propose competitors | done | 684 | 20 |
| Confirm competitors | done | 0 | 0 |
| Read their pages | done | 0 | 23 |
| Read their history | done | 11,865 | 187 |
| Find the facts | done | 8,732 | 92 |
| Read reviews and comments | skipped | 0 | 0 |
| Tag reviews and comments | skipped | 0 | 0 |
| Find their offer | skipped | 0 | 0 |
| Find how they sell | skipped | 0 | 0 |
| Check the evidence | done | 0 | 0 |
| Write the lessons | done | 4,421 | 4 |
| Put the report together | done | 0 | 0 |
| **All** | | **25,702** | **326** (5 min 26 s) |

Tokens by model:

- `openai/gpt-oss-120b`: 25,702 tokens in 16 calls.

Only `openai/gpt-oss-120b` may appear for the free brief: pass.

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 8 of 8 claims found again in the page the run kept; 3 more rest on a web archive copy that the run does not keep (shown claims: 11) | pass |
| 2. At most 10% of claims dropped | 1 of 12 written by the AI (8.3%); refused by code alone: 0.0% | pass |
| 3. At most 30,000 tokens | 25,702 | pass |
| 4. At most 5 minutes | 5 min 26 s | FAIL |


What the checks took out of what the AI wrote:

| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |
|---|---|---|---|---|
| Facts | 9 | 0 | 1 | 0 |
| Changes over time | 3 | 0 | 0 | 0 |
| Features | 0 | 0 | 0 | 0 |
| Open roles | 0 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | |

## Meeting notes for sales teams (United States)

Idea: An app that records sales calls and meetings, writes the notes and action items, and sends them to the CRM, for small sales teams in the United States.

Mode: full report. Countries: US. Competitors confirmed: Chorus, Fireflies AI, Otter Business, Avoma, Loop Notes+.

Earlier attempts, stopped before the report was made and started again: 1 (792 tokens in all, which are not in the table below).

- Attempt 1: 792 tokens, 42 s, 0 proposals passed the checks. Stopped at "Confirm competitors" needs_you: too few proposals passed the checks. Why the others did not pass: no answer within 10 seconds (7), the site could not be reached (1).

| Step | Status | Tokens | Seconds |
|---|---|---|---|
| Propose competitors | done | 802 | 53 |
| Confirm competitors | done | 0 | 0 |
| Read their pages | done | 0 | 24 |
| Read their history | done | 13,779 | 161 |
| Find the facts | done | 14,093 | 54 |
| Read reviews and comments | done | 0 | 42 |
| Tag reviews and comments | done | 12,428 | 63 |
| Find their offer | done | 11,944 | 67 |
| Find how they sell | done | 4,191 | 30 |
| Check the evidence | done | 0 | 0 |
| Write the lessons | done | 21,146 | 127 |
| Put the report together | done | 0 | 0 |
| **All** | | **78,383** | **621** (10 min 21 s) |

Tokens by model:

- `qwen/qwen3.8-27b`: 39,208 tokens in 13 calls.
- `openai/gpt-oss-20b`: 20,403 tokens in 19 calls.
- `openai/gpt-oss-120b`: 18,772 tokens in 12 calls.

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 46 of 46 claims found again in the page the run kept; 4 more rest on a web archive copy that the run does not keep (shown claims: 50) | pass |
| 2. At most 10% of claims dropped | 9 of 60 written by the AI (15.0%); refused by code alone: 11.7% | FAIL |
| 3. At most 150,000 tokens | 78,383 | pass |
| 4. At most 25 minutes | 10 min 21 s | pass |
| 5. The lessons check ran | yes 0, partly 9, no 1, not answered 0 | pass |

What the checks took out of what the AI wrote:

| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |
|---|---|---|---|---|
| Facts | 21 | 2 | 2 | 0 |
| Changes over time | 7 | 3 | 0 | 0 |
| Features | 31 | 2 | 0 | 0 |
| Open roles | 1 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | |

## GST billing for small shops (India)

Idea: A GST billing and invoicing app for small shops and traders in India, with e-invoices, e-way bills and payment reminders on WhatsApp.

Mode: full report. Countries: IN. Competitors confirmed: Zoho Books, ClearTax GST, Tally.ERP 9, Busy Accounting, QuickBooks Online.

| Step | Status | Tokens | Seconds |
|---|---|---|---|
| Propose competitors | done | 876 | 29 |
| Confirm competitors | done | 0 | 0 |
| Read their pages | done | 0 | 22 |
| Read their history | done | 19,129 | 190 |
| Find the facts | done | 15,971 | 90 |
| Read reviews and comments | done | 0 | 25 |
| Tag reviews and comments | done | 9,802 | 63 |
| Find their offer | done | 12,645 | 59 |
| Find how they sell | done | 10,939 | 72 |
| Check the evidence | done | 0 | 0 |
| Write the lessons | done | 12,796 | 63 |
| Put the report together | done | 0 | 0 |
| **All** | | **82,158** | **614** (10 min 14 s) |

Tokens by model:

- `qwen/qwen3.8-27b`: 33,314 tokens in 12 calls.
- `openai/gpt-oss-120b`: 30,944 tokens in 18 calls.
- `openai/gpt-oss-20b`: 17,900 tokens in 16 calls.

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 44 of 44 claims found again in the page the run kept; 6 more rest on a web archive copy that the run does not keep (shown claims: 50) | pass |
| 2. At most 10% of claims dropped | 3 of 77 written by the AI (3.9%); refused by code alone: 2.6% | pass |
| 3. At most 150,000 tokens | 82,158 | pass |
| 4. At most 25 minutes | 10 min 14 s | pass |
| 5. The lessons check ran | yes 6, partly 0, no 4, not answered 0 | pass |

What the checks took out of what the AI wrote:

| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |
|---|---|---|---|---|
| Facts | 27 | 1 | 1 | 0 |
| Changes over time | 9 | 0 | 0 | 3 |
| Features | 20 | 1 | 0 | 0 |
| Open roles | 21 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | |

## Making Tax Digital bookkeeping (United Kingdom)

Idea: Bookkeeping software for UK sole traders and small landlords that keeps digital records and sends quarterly updates to HMRC for Making Tax Digital for Income Tax.

Mode: full report. Countries: GB. Competitors confirmed: QuickBooks Self-Employed, Xero Accounting, FreeAgent, Sage Business Cloud Accounting, KashFlow Accounting.

| Step | Status | Tokens | Seconds |
|---|---|---|---|
| Propose competitors | done | 871 | 17 |
| Confirm competitors | done | 0 | 0 |
| Read their pages | done | 0 | 23 |
| Read their history | done | 32,720 | 332 |
| Find the facts | done | 20,711 | 107 |
| Read reviews and comments | done | 0 | 30 |
| Tag reviews and comments | done | 10,411 | 64 |
| Find their offer | done | 17,883 | 71 |
| Find how they sell | done | 9,708 | 36 |
| Check the evidence | done | 0 | 0 |
| Write the lessons | done | 16,607 | 122 |
| Put the report together | done | 0 | 0 |
| **All** | | **108,911** | **802** (13 min 22 s) |

Tokens by model:

- `qwen/qwen3.8-27b`: 46,858 tokens in 12 calls.
- `openai/gpt-oss-120b`: 43,299 tokens in 26 calls.
- `openai/gpt-oss-20b`: 18,754 tokens in 17 calls.

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 54 of 54 claims found again in the page the run kept; 6 more rest on a web archive copy that the run does not keep (shown claims: 60) | pass |
| 2. At most 10% of claims dropped | 17 of 86 written by the AI (19.8%); refused by code alone: 17.4% | FAIL |
| 3. At most 150,000 tokens | 108,911 | pass |
| 4. At most 25 minutes | 13 min 22 s | pass |
| 5. The lessons check ran | yes 7, partly 0, no 2, not answered 0 | pass |

What the checks took out of what the AI wrote:

| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |
|---|---|---|---|---|
| Facts | 25 | 4 | 2 | 0 |
| Changes over time | 17 | 11 | 0 | 0 |
| Features | 35 | 0 | 0 | 0 |
| Open roles | 9 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | |

## The lessons, rated by the reviewer

The bar is **7 of 10 lessons specific** (a lesson is specific when it names a competitor or a number and says what to do about it), as in [LESSONS-1](LESSONS-1.md). **Rated by the reviewer, 2026-12-07** (RR-07, part A): free brief **6 of 7, PASS**; US **5 of 9, FAIL**; India **6 of 6, PASS**; UK **5 of 7, PASS**. Five of the six "no" ratings are lessons built on review counts (RR-07, part B2 fixes the cause). Flags, not failures: the free brief's lesson 1 says "no competitor" from 3 competitors; India's lesson 6 reads "shift towards cloud" from two entries. Each lesson cites claims or counted numbers by id; the report file holds the words they rest on.

| Report | # | Kind | Lesson | Cites | Specific? (reviewer: yes or no) |
|---|---|---|---|---|---|
| Free brief: Meeting notes for sales teams (United States) | 1 | gap | There is no competitor offering a low-cost entry plan below $10 per seat, leaving a price-sensitive segment untapped. | c009, c010 | yes (flag: "no competitor" is said from 3 competitors) |
| Free brief: Meeting notes for sales teams (United States) | 2 | gap | No competitor highlights integration with multiple CRMs in a single tagline, a gap for a unified solution. | c001, c007 | no ("in a single tagline" names nothing to act on) |
| Free brief: Meeting notes for sales teams (United States) | 3 | copy | Include real-time transcription and AI-generated summaries, a core feature of Fireflies AI. | c007, c008 | yes |
| Free brief: Meeting notes for sales teams (United States) | 4 | copy | Adopt a clear, seat-based pricing model like Fireflies' $10 per seat annual plan. | c009, c010 | yes |
| Free brief: Meeting notes for sales teams (United States) | 5 | copy | Emphasize revenue-focused AI insights, mirroring Gong's claim of helping the whole GTM organization win. | c001, c002 | yes |
| Free brief: Meeting notes for sales teams (United States) | 6 | avoid | Do not require prospects to book a demo before revealing pricing, as Gong does. | c003, c004 | yes |
| Free brief: Meeting notes for sales teams (United States) | 7 | avoid | Steer clear of positioning only for "Enterprise" customers; Gong shifted to "Sales teams" indicating a broader market need. | c006, c005 | yes |
| Meeting notes for sales teams (United States) | 1 | gap (reading) | Chorus has 15 negative out of 19 App Store reviews, with 7 about bugs. A reliable product for small sales teams is an opening. | n001, n002 | no (review counts turned into generic advice) |
| Meeting notes for sales teams (United States) | 2 | gap (reading) | Avoma targets sales leaders and enablement teams, not small sales teams specifically. A product built around the small-team workflow with CRM sync is underserved. | c024, c025 | yes |
| Meeting notes for sales teams (United States) | 3 | gap (reading) | 27 features are listed on only one competitor's page, meaning the market is fragmented. A focused product for small sales teams with CRM sync does not need to match every feature. | n013, n012 | no ("the market is fragmented" rests on the count of features on only one page, which name matching inflates) |
| Meeting notes for sales teams (United States) | 4 | gap (reading) | Fireflies AI's 50 App Store reviews show 10 mentions of accuracy as a top topic. A product that emphasizes reliable transcription and note accuracy for sales calls addresses a real pain point in the category's most-reviewed player. | n004, c002 | no (generic advice: "reliable transcription") |
| Meeting notes for sales teams (United States) | 5 | copy (reading) | CRM integration is listed by both Avoma and Fireflies AI. It is table stakes for this category. | n012, c015, c036 | yes |
| Meeting notes for sales teams (United States) | 6 | copy (reading) | Both Fireflies AI and Avoma offer a free entry point. A free plan or trial lowers the barrier for small teams trying the product. | n014, c003, c028 | yes |
| Meeting notes for sales teams (United States) | 7 | avoid (reading) | Chorus's 19 App Store reviews show 7 about bugs and 6 about support. Do not ship with known reliability gaps. | n001, n002 | no (generic advice: "do not ship with known reliability gaps") |
| Meeting notes for sales teams (United States) | 8 | avoid (reading) | Avoma includes AI sales coaching, sales forecasting, and an AI copilot designed for sales leaders and enablement teams. A small-team product should not build these enterprise features; keep focus on recording, notes, and CRM sync. | c037, c038, c039, c024 | yes |
| Meeting notes for sales teams (United States) | 9 | price (reading) | Suggested price: $15 per seat per month, between Fireflies AI's $10 Pro plan and $19 Business plan. | c004, c005 | yes |
| GST billing for small shops (India) | 1 | gap | Busy Accounting targets MSMEs and small shops specifically, but its free tier is described as having only essential features, suggesting a gap for a more robust free or low-cost entry point for very small traders. | c029, c034 | yes |
| GST billing for small shops (India) | 2 | copy | Copy Tally.ERP 9's approach of printing IRN, QR, and e-Way Bill numbers directly on the invoice to ensure compliance visibility for users. | c020, c039 | yes |
| GST billing for small shops (India) | 3 | copy | Adopt Tally.ERP 9's strategy of offering a free trial to lower the barrier to entry for skeptical small business owners. | c016, c030 | yes |
| GST billing for small shops (India) | 4 | copy | Mirror Busy Accounting's focus on automatic generation of e-invoices and e-way bills to reduce manual effort for users. | c039, c040 | yes |
| GST billing for small shops (India) | 5 | avoid | Avoid positioning the product as a general accounting suite like Zoho Books, which is designed for companies of every size and may overwhelm small shop owners. | c002, c012 | yes |
| GST billing for small shops (India) | 6 | avoid | Do not rely on desktop-only software like Tally.ERP 9, as the evidence shows a shift towards cloud access and mobile apps which are critical for small traders on the go. | c023, c044 | yes (flag: "shift towards cloud" is a reading of two entries) |
| Making Tax Digital bookkeeping (United Kingdom) | 1 | gap | FreeAgent is the only one of 4 competitors showing a free plan; a free tier for landlords with a single property could capture users who find even £13.50 too much. | n010, c034, c048 | yes |
| Making Tax Digital bookkeeping (United Kingdom) | 2 | gap | QuickBooks Self-Employed is shifting its messaging away from sole traders toward 'growing businesses', leaving a gap for a product that stays focused on the self-employed and landlords. | c004, c005 | yes |
| Making Tax Digital bookkeeping (United Kingdom) | 3 | copy | Xero explicitly names 'MTD for Income Tax' in its product description; the founder should use the same regulatory language to signal compliance to HMRC-bound users. | c017, c043 | yes |
| Making Tax Digital bookkeeping (United Kingdom) | 4 | copy | KashFlow shows both monthly and annual prices side by side, which reduces purchase friction for price-sensitive sole traders. | c048, c050 | yes |
| Making Tax Digital bookkeeping (United Kingdom) | 5 | copy | QuickBooks Self-Employed's AI chat lets users ask plain-language questions about their finances, which is useful for sole traders and landlords who are not accountants. | c015, c001 | yes |
| Making Tax Digital bookkeeping (United Kingdom) | 6 | avoid | Xero's 15 App Store reviews about bugs, 14 of which gave 1 or 2 stars, show that reliability failures drive strong negative sentiment and churn. | n002, n003 | no (review counts with no decision; it also claims churn, which no entry states) |
| Making Tax Digital bookkeeping (United Kingdom) | 7 | avoid | FreeAgent has 12 of 50 App Store reviews about missing features, indicating users feel the product does not cover their full workflow. | n005, c031 | no (review counts with no decision) |

## 30 tagged texts, judged by the reviewer

Drawn at random with the fixed seed 20261206 from every text that got a tag in the full reports (up to 30). **Judged by the reviewer, 2026-12-07** (RR-07, part A): **16 right, 11 weak, 3 wrong** (VOICE-2 was 21, 7 and 2). Each row: the text (cut at 300 characters, links and numbers taken out when it was read), the topics and tone the AI gave, whether the AI said it is about the product, and a column for the reviewer ("right", "weak" or "wrong"). No name of a writer is ever read.

| # | Competitor | Source | Date | Text | Topics | Tone | About the product | Reviewer |
|---|---|---|---|---|---|---|---|---|
| 1 | FreeAgent | review, 4 stars | 2024-11-27 | Website is much better It’s a reasonable app but misses key details that are easily viewed on the website, such as, Salary. There is no apparent “my money” section. If there is, it’s not readily accessible. ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-12000426016)) | missing features | negative | yes | right |
| 2 | Xero Accounting | review, 5 stars | 2026-07-13 | Great App! Fantastic App to use for MTD. Very helpful customer services. Easy to follow webinars. Very informative and clear to follow and use. ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-14298784171)) | support | positive | yes | weak (misses ease of use) |
| 3 | Otter Business | comment | 2025-08-18 | And out of nowhere, after posting this comment, Otter.ai now has responded after ghosting me for 3,5 weeks. They are no longer quoting the CCPA, but now are misinterpreting the GDPR and claim that every user is their own little GDPR data controller island and they're merely a "hosting platform". ([link](https://news.ycombinator.com/item?id=44945777)) | other, support | negative | yes | right |
| 4 | Xero Accounting | review, 1 stars | 2026-05-11 | Update means doesn’t update! Last weeks update has stopped bank fees on the app. Despite going back in on laptop and re linking it still doesn’t work. Useless ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-14055225938)) | bugs | negative | yes | right |
| 5 | Fireflies AI | review, 5 stars | 2025-08-26 | This App is Amazing Is a game changer app ([link](https://apps.apple.com/us/app/id6463164203?see-all=reviews#review-13064405387)) | ease of use | positive | yes | weak (general praise tagged "ease of use") |
| 6 | Chorus | review, 1 stars | 2023-04-03 | Forced reroute to app with limited features Chorus now won’t allow me to log into the site via mobile browser. It is forcing me to use the app, I am continuously rerouted no matter how I try to log in. The app has limited features and I cannot complete the urgent task I’m trying to do - in this case ([link](https://apps.apple.com/us/app/id1591442342?see-all=reviews#review-9784564595)) | other, support | negative | yes | wrong ("other, support" for an app with limited features) |
| 7 | FreeAgent | review, 5 stars | 2026-11-10 | Early days but excellent compared to previous Accountant changed hands and recommended getting a Mettle account and FreeAgent which is free with the account. So much better and many more feature than my previous cash flow software. ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-14774416745)) | missing features, price | positive | yes | weak ("missing features" for a text praising more features) |
| 8 | Fireflies AI | review, 1 stars | 2026-04-16 | Keep charging after cancel It’s ridiculous how they keep charging you after you cancel, even after making the cancellation process already difficult. It should be one click. ([link](https://apps.apple.com/us/app/id6463164203?see-all=reviews#review-13964814229)) | price | negative | yes | right |
| 9 | Chorus | review, 1 stars | 2025-09-23 | Crashes and gets stuck constantly When using the app to simply play videos it gets stuck 99% of the time. It freezes or crashes completely. It makes you wonder if they test this or based on the other comments even care at all. ([link](https://apps.apple.com/us/app/id1591442342?see-all=reviews#review-13173244495)) | bugs, speed | negative | yes | right |
| 10 | Zoho Books | review, 5 stars | 2026-02-23 | Good Professional Billing app Overall experience is good free version only gives you most of the features no ads love it. ([link](https://apps.apple.com/in/app/id710446064?see-all=reviews#review-13782713362)) | price | positive | yes | right |
| 11 | Zoho Books | review, 5 stars | 2026-07-15 | Excellent App! Humne haal hi mein apne e-commerce business ke liye Zoho Books use karna shuru kiya hai aur hum iske features se kaafi impress hain. Iska UI bahut clean aur easy to use hai, jisse bookkeeping kaafi simple ho gayi hai. Already loving it! Highly recommended. ([link](https://apps.apple.com/in/app/id710446064?see-all=reviews#review-14306712130)) | ease of use | positive | yes | right |
| 12 | Fireflies AI | review, 4 stars | 2026-11-11 | Duo app need updating They need to update the duo app then this will be a five star. Love using their software and can’t wait for the hardware to come out. Take the time to fully leverage the duo please. Not just a simple port. ([link](https://apps.apple.com/us/app/id6463164203?see-all=reviews#review-14777891562)) | missing features | mixed | yes | right |
| 13 | FreeAgent | comment | 2026-08-25 | They really stuffed it up pretty good. They had it all: Lines of dependable PC hardware, an excellent operating system that was much more advanced than what people were used to, and they were even selling a cost-competitive CPU (the 6x86) with their branding soon-enough. But even with a properly-big ([link](https://news.ycombinator.com/item?id=49439116)) | other | mixed | no | right |
| 14 | Fireflies AI | review, 4 stars | 2026-08-02 | No Tutorial I wish there was a good tutorial that came with the subscription, it’s really a shot in the dark knowing if it’s working correctly or not. Would also like to have video of both people in the zoom call, unfortunately it’s only the person that’s doing the talking is being videoed. ([link](https://apps.apple.com/us/app/id6463164203?see-all=reviews#review-14380746269)) | support | mixed | yes | weak (misses the wanted video feature) |
| 15 | Xero Accounting | review, 5 stars | 2026-07-08 | Easy to use for a limited company I use it remotely for quoting, invoicing and purchasing and I find it very very easy to use! Highly recommend above the other apps for accounting ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-14279203551)) | ease of use | positive | yes | right |
| 16 | Zoho Books | review, 5 stars | 2026-07-10 | Excellent Before using zoho, I am doing invoice and quote, dc etc. in ms excel it is very different to tracking. Once started in zoho my account tracking is very very easier thanks for Mr. Founder. And finally in my lifetime once I want to meet Dr. Sridhar Vembu sir 🙏🙏 ([link](https://apps.apple.com/in/app/id710446064?see-all=reviews#review-14285684852)) | ease of use | positive | yes | right |
| 17 | Xero Accounting | review, 5 stars | 2026-01-03 | Why have I waited almost 20 years Wish I’d done it sooner, haves so much time and stress ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-13588642550)) | ease of use | positive | yes | weak ("saves time" tagged "ease of use") |
| 18 | Fireflies AI | review, 5 stars | 2025-10-10 | Nailed it! I have only one issue… I am the risk manager for a hospital and to be able to use this app for work meetings I need to know that recordings and summaries are not stored on your servers, and that the app is compliant with the HIPAA standard, otherwise I would be committing a crime every ([link](https://apps.apple.com/us/app/id6463164203?see-all=reviews#review-13249883412)) | missing features | positive | yes | weak (tone is mixed, not positive) |
| 19 | Zoho Books | review, 5 stars | 2026-01-21 | No update of 12 percent slab Please do this ([link](https://apps.apple.com/in/app/id710446064?see-all=reviews#review-13658497341)) | missing features | mixed | yes | right |
| 20 | Fireflies AI | review, 5 stars | 2025-09-25 | The Best Best AI notetaking app I’ve used, and I believe I’ve tried most of the top contenders. Huge asset. ([link](https://apps.apple.com/us/app/id6463164203?see-all=reviews#review-13185517201)) | ease of use | positive | yes | weak (general praise tagged "ease of use") |
| 21 | FreeAgent | comment | 2025-03-31 | Thanks for the recommendation, will take a look at Starling Bank and FreeAgent. ([link](https://news.ycombinator.com/item?id=43539958)) | other | positive | yes | weak (a plan to look, not praise) |
| 22 | Fireflies AI | review, 5 stars | 2026-04-21 | Amazing App This app really is an assistant that does it all, you have to try it!!! ([link](https://apps.apple.com/us/app/id6463164203?see-all=reviews#review-13983181567)) | ease of use | positive | yes | weak (general praise tagged "ease of use") |
| 23 | QuickBooks Online | comment | 2026-11-09 | I started with mercury recently and absolutely love it. The Books stuff seems to be OK, which is a huuuuge improvement over QuickBooks Online which is now an unwieldy pile of crap that nobody should use. As of Jan 1 Mercury says they will start charging $30/month, which is cheaper than other ([link](https://news.ycombinator.com/item?id=50421089)) | speed | negative | yes | wrong ("speed" for "an unwieldy pile" (wrong in VOICE-2 too)) |
| 24 | Zoho Books | review, 5 stars | 2026-11-09 | PGM India It is working very well. Our company has used this software for five years. ([link](https://apps.apple.com/in/app/id710446064?see-all=reviews#review-14772150624)) | other | positive | yes | right |
| 25 | Fireflies AI | review, 5 stars | 2026-04-12 | LOVE THIS APP I'm using this app to transcribe some very long courses I'm taking. The app summarized things PERFECTLY and concisely. This app is everything I needed and more. Highly recommend! ([link](https://apps.apple.com/us/app/id6463164203?see-all=reviews#review-13950806614)) | accuracy | positive | yes | right |
| 26 | FreeAgent | review, 5 stars | 2024-08-16 | It just gets better and better! When our accountant suggested changing to FreeAgent I thought, no, not another half baked bookkeeping programme! I could not have been more wrong! This does everything I need and now, with the app, adding a copy of a bill is so quick and easy. It was quite time ([link](https://apps.apple.com/gb/app/id975591071?see-all=reviews#review-11617213180)) | other | positive | yes | weak ("quick and easy" tagged "other") |
| 27 | Fireflies AI | review, 5 stars | 2025-08-20 | Best Meeting Notes and Video Summaries! I have tested multiple AI note taking platforms in the past 6 months and this is hands down the BEST one I have found. Multiple integrations with meetings on the TIER 1 platforms make the integration seamless. And the response from my colleagues and our ([link](https://apps.apple.com/us/app/id6463164203?see-all=reviews#review-13039603206)) | integrations | positive | yes | right |
| 28 | Xero Accounting | review, 5 stars | 2025-12-29 | Easy to use This app is very user friendly, even for a novice. ([link](https://apps.apple.com/gb/app/id441880705?see-all=reviews#review-13568323541)) | ease of use | positive | yes | right |
| 29 | Otter Business | comment | 2025-08-18 | I remember being on sensitive zoom calls and seeing Otter.ai join. Had to track down which person was using it, and even they were clueless as to how it got there, and the client kept rejoining despite the user trying to stop it. I've never used this service so I don't know if the user was being ([link](https://news.ycombinator.com/item?id=44943100)) | other, support | negative | yes | weak (support not named) |
| 30 | QuickBooks Online | comment | 2025-04-09 | I'm building something similar. One area I see being a massive problem is separating 'brands' and 'products', especially with companies that do a really poor job of delineating between their different brands over time. For example 'Quickbooks', 'Quickbooks Online', 'Intuit Quickbooks' all show up ([link](https://news.ycombinator.com/item?id=43636408)) | other | mixed | yes | wrong (about the product "yes" for a comment about naming brands in data) |
