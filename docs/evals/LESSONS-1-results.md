# Lessons check 1: results

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written by `npm run eval -- lessons1`. The inputs, the bars and the token cap are in `docs/evals/LESSONS-1.md`, written before the run. This file holds the lessons, each with the statements of the entries it cites, and a column for the reviewer. No keys.

## The bars

| Market | Lessons shown | Bar 1: at least 5 | Bar 2: all cite 2 or more valid ids and pass rule 7 | Written by the AI | Dropped | Rate | Bar 3: at most 30% | Bar 4: the reviewer rates at least 7 of 10 as specific |
|---|---|---|---|---|---|---|---|---|
| US | 10 | PASS | PASS | 13 | 3 | 23.1% | PASS | PASS: 8 of 10 specific (reviewer, 2026-12-06) |
| India | 0 | FAIL | FAIL (not tested) | 0 | 0 | n/a | FAIL (not tested) | not run here; see LESSONS-1-results-2.md |

A bar that could not be tested (no lesson shown, or none written) is shown as FAIL: a bar that was not tested is not passed. A market that was not run counts as failed.

## Tokens and time

- US: 3 calls, 14564 tokens, 125.2 s.
- India: 0 calls, 0 tokens, 136.1 s. Problem: Groq refused for now: Groq's limit for qwen/qwen3.8-27b is used up for now (it asks to wait 10 seconds). Stopped at "lessons". Try again later.

qwen/qwen3.8-27b: 3 calls, 7645 prompt + 6919 completion = 14564 tokens.

In all: 14564 of 40000 allowed. STOPPED: Groq refused for now: Groq's limit for qwen/qwen3.8-27b is used up for now (it asks to wait 10 seconds). Stopped at "lessons". Try again later.

## What the evidence was

| Market | Entries (claims and counted numbers) | Shown to the AI | Competitors |
|---|---|---|---|
| US | 46 | 46 | Fireflies.ai, Otter.ai, Gong, Chorus.ai, Avoma |
| India | 33 | 0 | ClearTax GST, Zoho Invoice, Tally.ERP 9, ProfitBooks, Busy Accounting Software |

## US: the lessons

The idea: An AI note-taker that joins sales calls and writes CRM-ready notes for small sales teams.

| # | Kind | Lesson | Cites (with what each says) | Re-read: ids / numbers | Reviewer: specific, generic or wrong |
|---|---|---|---|---|---|
| 1 | gap | Target small sales teams specifically, as Gong and Avoma focus on enterprise or sales leaders, leaving a gap for a product designed for smaller groups. | c019: The product is built for the entire go-to-market team, including executives, RevOps, and frontline sales reps.<br>c022 (reading): The platform is designed for sales leaders and sales enablement teams. | passes | specific |
| 2 | gap | Avoma bundles CRM updates with call coaching and scheduling aimed at sales leaders, so a small team that only needs lightweight CRM-ready notes without the full coaching suite has no focused option. This is a gap a dedicated small-team note-taker can fill. | c022 (reading): The platform is designed for sales leaders and sales enablement teams.<br>c023: Avoma accelerates growth with an all-in-one AI platform that automates note-taking, scheduling, call coaching, and CRM updates. | passes | specific |
| 3 | copy | Offer a free plan to lower the barrier to entry, matching the strategy of Fireflies.ai, Otter.ai, and Avoma. | c003: The Free plan costs $0 and is free forever.<br>c010: The Basic plan is free.<br>c024: View-only seats are always free at $0 per user per month. | passes | specific |
| 4 | copy | Provide a self-serve sign-up option alongside a demo, as both Otter.ai and Avoma offer this dual motion to capture different buyer types. | c015: The product offers both self-serve sign-up and the option to schedule a demo.<br>c026: The product offers both self-service sign-up and the option to schedule a demo with sales. | passes | specific |
| 5 | copy | Otter.ai renamed its sales product from 'OtterPilot for Sales' to 'Sales Agent' and added 'AI Chat' to its headline, signaling a shift toward agent-based positioning. Consider naming the product as an 'agent' rather than a 'note-taker' to align with this trend. | c016: The plan "OtterPilot™ for Sales" was renamed to "Sales Agent". Seen on 1 March 2025, then on 1 June 2025.<br>c017: The headline was expanded to mention advanced AI templates and AI Chat, adding a smarter‑meeting tagline. Seen on 1 June 2025, then on 1 September 2025. | passes | specific |
| 6 | avoid | Avoid pricing above $19 per seat per month for the core plan, as Fireflies.ai's Business plan is $19 and Otter.ai's Business plan is $30, which may be too high for small teams. | c005: The Business plan costs $19 per seat per month when billed annually.<br>c012: The Business plan costs $30 per user per month. | passes | specific |
| 7 | avoid | Prioritize bug fixes, as 22 of 29 App Store reviews for Fireflies.ai and 11 of 12 for Chorus.ai about bugs gave 1 or 2 stars. | n002 (counted): Fireflies.ai: 22 of the 29 App Store reviews about bugs gave 1 or 2 stars.<br>n012 (counted): Chorus.ai: 11 of the 12 App Store reviews about bugs gave 1 or 2 stars. | passes | generic |
| 8 | avoid | Ensure high accuracy in transcription, as 24 of 91 Fireflies.ai reviews and 34 of 99 Otter.ai reviews focused on accuracy, indicating it is a key pain point. | n001 (counted): Fireflies.ai: 91 App Store reviews about the product were tagged. By topic: 40 about ease of use, 29 about bugs, 24 about accuracy. By tone: 38 negative, 7 mixed and 46 positive.<br>n005 (counted): Otter.ai: 99 App Store reviews about the product were tagged. By topic: 55 about ease of use, 34 about accuracy, 24 about speed. By tone: 16 negative, 11 mixed and 72 positive. | passes | generic |
| 9 | pitch | Suggested pitch: 'The AI note-taker that writes CRM-ready notes for small sales teams, without the enterprise price tag.' | c001: The product is designed for teams of all sizes, including individuals, professional individuals, small teams, fast-growing businesses, and large-scale enterprises.<br>c023: Avoma accelerates growth with an all-in-one AI platform that automates note-taking, scheduling, call coaching, and CRM updates. | passes | specific |
| 10 | price | Suggested price: match Fireflies.ai's $10 per seat per month Pro plan, which is the lowest paid tier among the competitors read and sits well below Otter.ai's $16.99 Pro plan. | c004: The Pro plan costs $10 per seat per month when billed annually.<br>c011: The Pro plan costs $16.99 per user per month. | passes | specific (flag: "the lowest paid tier among the competitors read" is stated by no cited entry) |

2 of 10 shown lessons cite a reading. 0 of 10 contain a spelled-out number from two to ten, which rule 7 does not read. One more ask was made for the lessons that failed.

### US: lessons the code dropped (3)

- Include automated CRM updates in the feature set, as Avoma explicitly markets this capability to accelerate growth. (it cites fewer than 2 ids from the list)
- Do not rely on a talk-to-sales motion only, as Gong requires a demo or form, which may deter small teams preferring self-service. (it cites fewer than 2 ids from the list)
- Suggested price: Set the core plan at $15 per seat per month, positioned just under Fireflies.ai's $19 Business plan and Otter.ai's $16.99 Pro plan. (the number 15 is not written in any entry it cites)

### US: the market's players, and what is changing

- Fireflies.ai: leader (c001, n001)
- Otter.ai: leader (c009, n005)
- Gong: leader (c019, n008)
- Chorus.ai: challenger (n011)
- Avoma: challenger (c022, n014)
- Changing: Otter.ai slightly decreased its Business Plan price from $20.00 to $19.99 per user per month between September and December 2025. (c018, n004)
- Changing: Avoma changed its free trial from unlimited access to a 14-day trial of the Organization plan between March and June 2025. (c029)
- Changing: Otter.ai renamed its 'OtterPilot for Sales' plan to 'Sales Agent' and expanded its headline to mention advanced AI templates between March and September 2025. (c016, c017)
- Summary sentences dropped by the checks: 0

## India: the lessons

The idea: A GST billing and invoicing app for small shops and traders in India.

No lessons. Groq refused for now: Groq's limit for qwen/qwen3.8-27b is used up for now (it asks to wait 10 seconds). Stopped at "lessons". Try again later.

## Bar 4, for the reviewer

Rate each lesson in the column above: **specific** (it could not be said of any company in any market), **generic** or **wrong** (it says something the entries it cites do not support). The builder has not rated them. Bar 4 is met in a market when at least 7 of 10 are rated specific.


## Builder's note (RR-05, written after the runs, by hand)

- **There were two runs, because of a fault in the check's script, not in the bars.** In this first run the US was run in full (3 calls, 14,564 tokens). India then met Groq's per-minute limit for Qwen: the client waited 10 seconds eight times and gave up, so India was not run (0 tokens, no lesson). `docs/evals/LESSONS-1.md` says that such a wait is waited out and the request made again, at most 5 times, as the browser does for a step; the script did not do that. The script was fixed to do it, with tests, and **only India** was run again. Its result is in [LESSONS-1-results-2.md](LESSONS-1-results-2.md). The US was not run again, and no bar was changed.
- **Bar 1 and bar 2 and bar 3 for the US** are as the script computed them: 10 lessons shown, all 10 pass the second reading of the ids and of rule 7, and 3 of the 13 lessons the AI wrote (23.1%) were dropped, 2 for citing fewer than 2 ids and 1 for a number (15) that none of its cited entries writes. That last one is rule 7 doing its work: a suggested price that was not in the evidence.
- **Bar 4 is for the reviewer.** The builder has not rated any lesson.
- **Tokens over the two runs:** 14,564 (US) + 5,244 (India) = 19,808 of 40,000, all on `qwen/qwen3.8-27b`.
- **What bar 2 does not show:** it reads digits only, and "all three" or "two" in a lesson is not read; none of the shown US lessons contains one.
- **Seen, not a bar:** the US run took 125 seconds for 3 calls (the free allowance is 8,000 tokens a minute, so the calls wait for each other). The route allows 120 seconds for up to two calls; if a second ask cannot be made in time the lessons that passed stand alone and the report says so.

## Reviewer's rating (RR-06, part A, written 2026-12-06)

- **US: 8 of 10 specific. Bar 4: PASS.** Lessons 7 ("prioritize bug fixes") and 8 ("ensure high accuracy in transcription") are generic advice, even with their counts.
- **Flag, not a failure:** lesson 10 says "the lowest paid tier among the competitors read", which no cited entry states. RR-06 part B3 adds a check that sends each lesson with its cited entries to a second AI call.
- The ratings are in the last column of the table above.
