# RR-00 report: foundation and the Day 0 test

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status:** STOPPED, for one owner step only: the pull request has to be opened in the browser, because `gh` is not installed. Everything else in the round is built, run and pushed on `rr-00-foundation`. The Day 0 test missed one of its pass bars (bar 2, in both markets).

## Summary

- **Built:** the repository, the stack copied from Pipefinch, settings, four source adapters (websites, Wayback, App Store, Hacker News), the Groq client with token caps, the quote verifier and generic-phrase check, the report types, and the Day 0 test (`npm run day0`).
- **Checks:** `npm run verify` is green (199 tests) and `npm run e2e` is green (4 browser tests).
- **Day 0, live:** US and India on the free Groq account, 197,694 of the 400,000 tokens allowed, 9.2 and 9.0 minutes of running. No paid service.
- **Pass bars:** 1, 3, 4, 5 and 6 pass in both markets. Bar 2 fails in both: the verifier dropped 20.0% of the AI's claims in the US and 14.0% in India (limit 10%). Bar 7 is the owner's rating.
- **Most important finding:** a quote that is really on the page does not prove the sentence above it. Some kept claims and some lesson numbers are wrong. See "Accuracy problems" and question 1.
- **Owner's next steps:** rate the lessons in `day0/DAY0-REPORT.md`, open this pull request as a draft, set up Vercel with the reviewer (`docs/HANDOFF.md`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Parts

| Part | Done | Files |
|---|---|---|
| A. Repository | Yes. `gh` was missing, so the reviewer created the repository; I added `origin` and pushed `main` ("RR-00: start") and the branch | `.gitignore`, `README.md` |
| B. Stack | Yes. Pipefinch has no Vercel config file, so framework defaults apply | `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.mts`, `playwright.config.ts`, `.github/workflows/ci.yml`, `scripts/verify.ts`, `scripts/verifySummary.ts`, `src/app/*`, `src/instrumentation.ts`, `src/lib/access/*`, `e2e/*`, `tests/setup/*`, `tests/accessCode.test.ts`, `tests/ciConfig.test.ts`, `tests/networkGuard.test.ts`, `tests/verifySummary.test.ts` |
| C. Settings | Yes | `.env.local.example`, `src/lib/config.ts`, `tests/config.test.ts` |
| D. Source adapters | Yes | `src/lib/sources/{address,appstore,cache,hn,html,http,robots,wayback,website}.ts`, `tests/{appstore,hn,wayback,website}.test.ts`, `tests/fixtures/`, `tests/helpers/fakeNet.ts` |
| E. Groq client | Yes. Model map follows PRD section 7 as changed during the round (its own commit) | `src/lib/ai/{budget,groq,ledger,models,pacer}.ts`, `tests/groq.test.ts` |
| F. Verifier and phrases | Yes | `src/lib/evidence/verify.ts`, `src/lib/generic-phrases.ts`, `tests/verify.test.ts`, `tests/genericPhrases.test.ts` |
| G. Report types | Yes | `src/lib/report/types.ts`, `tests/reportTypes.test.ts` |
| H. Day 0 test | Run live; bar 2 failed | `src/lib/day0/*`, `scripts/day0.ts`, `tests/day0Parts.test.ts`, `tests/day0Run.test.ts`, `tests/helpers/fakeWorld.ts`, `day0/us.json`, `day0/in.json`, `day0/DAY0-REPORT.md` |
| I. Finish | Yes, except opening the pull request (OWNER) | `docs/DECISIONS.md`, `docs/HANDOFF.md`, this report |

The reviewer edited `docs/PRD.md` and `docs/rounds/RR-00.md` on disk while the round was running (new model roles, new Day 0 steps). I committed those edits as the reviewer's update and followed them.

## Checks

| Command | Result |
|---|---|
| `npm run verify` | tsc OK; lint OK, 0 errors, 0 warnings; test OK, 15 files, 199 passed, 0 skipped; build OK |
| `npm run e2e` | 4 passed (desktop and 390px phone, light and dark; no serious accessibility findings, no sideways scroll) |
| GitHub CI | Passed for the last code commit, 2ec120c (https://github.com/kashyap1551/rival-radar/actions/runs/47601189823). The commit that adds this report changes documents only |

Unit and browser tests make no network or AI calls; a guard fails any test that tries. The whole Day 0 test is also run from end to end in the unit tests, on an invented network.

## Live runs

All with `npm run day0`. The code refuses a request that would pass 160,000 tokens in a market or 400,000 in all, counted over every run.

| Run | US tokens | India tokens | Both | US minutes | India minutes |
|---|---|---|---|---|---|
| 1: the whole test | 68,204 | 51,440 | 119,644 | 5.0 | 4.8 |
| 2: facts, history comparisons and lessons again | 43,674 | 34,376 | 78,050 | 4.2 | 4.2 |
| **Total** | **111,878** | **85,816** | **197,694** | **9.2** | **9.0** |

Tokens for each model, both runs:

| Tokens: total (prompt + answer, calls) | us | in | both |
|---|---|---|---|
| openai/gpt-oss-120b | 48,085 (37,831 + 10,254, 37 calls) | 35,138 (26,566 + 8,572, 21 calls) | 83,223 (64,397 + 18,826, 58 calls) |
| openai/gpt-oss-20b | 27,284 (18,370 + 8,914, 19 calls) | 17,468 (10,806 + 6,662, 14 calls) | 44,752 (29,176 + 15,576, 33 calls) |
| qwen/qwen3.8-27b | 36,509 (25,906 + 10,603, 12 calls) | 33,210 (22,041 + 11,169, 12 calls) | 69,719 (47,947 + 21,772, 24 calls) |
| all models | 111,878 (82,107 + 29,771, 68 calls) | 85,816 (59,413 + 26,403, 47 calls) | 197,694 (141,520 + 56,174, 115 calls) |
| minutes of running | 9.2 | 9.0 | 18.2 |

The outputs were rebuilt twice more with `npm run day0 -- --resume`, which made no AI call (the token total did not move).

**Why there was a second run.** Run 1 showed three faults of mine:
1. India's second lesson set was empty. The writer cited claims as `c021` where the list said `in-c021`, and my code refused all 20 lessons.
2. For history, I sent the AI only the changed lines, so lines far apart looked like neighbours and it quoted across them.
3. For facts, the AI joined separate pieces with "...". I made the instruction stricter.

I fixed all three, did not loosen the verifier, and redid those steps in both markets. Reviews, comments and their tags were kept. Dropped claims went from 22.4% to 20.0% (US) and from 14.6% to 14.0% (India), so the stricter instruction barely helped. I did not run a third time: another full redo could have pushed the US market past bar 5's 150,000 tokens. Run 1's outputs are kept on this computer in `day0/raw/run1/` (not committed).

After run 2, I removed all links from the saved text of reviews and comments (one excerpt carried a link with a person's name in it) and rebuilt the outputs.

## Day 0 pass bars

### US

| # | Pass bar | Result | Detail |
|---|---|---|---|
| 1 | At least 5 competitors whose domains answered | PASS | 7 of 8 proposed domains answered |
| 2 | At most 10% of claims dropped by the verifier; every kept claim's quote found | FAIL | 10 of 50 AI claims dropped (20.0%); 62 of 62 kept quotes found |
| 3 | History: dated changes with both quotes for at least 2 competitors, or a clear note that the pages did not change | PASS | 3 with dated changes, 2 with a note of no change |
| 4 | Customer voice: topic counts for at least 3 competitors | PASS | 5 competitors with counts, 5 of them with App Store reviews |
| 5 | At most 150,000 tokens and 25 minutes | PASS | 111,878 tokens, 9.2 minutes |
| 6 | Both sets have 10 lessons, each with at least 2 found citations, all passing the generic-phrase check | PASS | Set A: 10 of 10 lessons pass; Set B: 10 of 10 lessons pass |
| 7 | OWNER: rate both lesson sets and the competitor list | OWNER | See the lists below. At least 7 of 10 specific in the set we keep. |

### India

| # | Pass bar | Result | Detail |
|---|---|---|---|
| 1 | At least 5 competitors whose domains answered | PASS | 7 of 8 proposed domains answered |
| 2 | At most 10% of claims dropped by the verifier; every kept claim's quote found | FAIL | 7 of 50 AI claims dropped (14.0%); 53 of 53 kept quotes found |
| 3 | History: dated changes with both quotes for at least 2 competitors, or a clear note that the pages did not change | PASS | 2 with dated changes, 0 with a note of no change |
| 4 | Customer voice: topic counts for at least 2 competitors | PASS | 4 competitors with counts, 4 of them with App Store reviews |
| 5 | At most 150,000 tokens and 25 minutes | PASS | 85,816 tokens, 9.0 minutes |
| 6 | Both sets have 10 lessons, each with at least 2 found citations, all passing the generic-phrase check | PASS | Set A: 10 of 10 lessons pass; Set B: 10 of 10 lessons pass |
| 7 | OWNER: rate both lesson sets and the competitor list | OWNER | See the lists below. At least 7 of 10 specific in the set we keep. |

### What bar 2 is dropping

17 claims in run 2. In each, the quote as given is not in the saved source, or is too short. Several of the facts are probably true; their quotes are not.
- A plan name joined to a price from another line, for example "Basic [...] Free".
- An "older" quote that is not in the older copy, including one written as a summary of it.
- Quotes too short to prove anything, such as "New" or "Express".

## Accuracy problems found while checking

**Owner: rate the lessons first, then read this.**

Every quote below really is in its saved source. The sentence built on it is wrong or not supported.

1. **Tally's price history is very likely wrong.** Six of its nine changes use "₹285" or "₹300" figures that appear only in the archived copy of 2025-06-10, where "1 Month ₹285" stands beside "Effective Price ₹1000/Month". That looks like a placeholder in that copy, not a price anyone paid. It gives, among others, "increased from ₹285 to ₹750" (in-c029) and "from ₹285 to ₹22,500" (in-c032). India Set A lesson 8 rests on two of these.
2. **Busy's free plan.** in-c048 says the permanent free version became a 15-day trial. The same pricing page today still shows "Express 100% Free Billing & Accounting Free" (in-c043).
3. **Numbers in lessons that no claim holds.** US Set B lesson 6 says "over 80% of negative reviews" of Gong and Chorus mention ease of use; counted over both, it is 25 of 32 (78%) by tone, or 21 of 28 (75%) by 1 or 2 stars. India Set B lesson 10 gives "Busy's ₹1,100 monthly equivalent"; no claim holds that figure.
4. **Absence read as fact.** "Gong has no free plan and no free trial" rests on sentences about asking for a custom proposal (us-c037, us-c038).
5. **Thin quotes.** us-c025 reports a Business plan price cut with the quotes "$30" and "$19.99", which name no plan. us-c001 lists four audiences and quotes one.
6. **Wrong product.** The App Store reviews counted for "Zoho Invoice", "Tally.ERP 9" and "ClearTax GST" come from the apps Zoho Books, TallyIra and ClearPro, matched by the maker's web domain. The home pages read for Zoho (served in German) and ClearTax (income tax filing) describe the company, not a GST billing product. The claim sentences do not say so; the table of customer voice names the apps.

For the owner's second question: "Tally.ERP 9" is the AI's name for a product whose pages today sell TallyPrime.

## The 40 lessons

Copied from `day0/DAY0-REPORT.md`, which holds the claims they cite and the boxes for rating. Which model wrote which set is recorded only in `day0/raw/`; I did not open or print that record.

### US, Set A

1. (gap) Gong has no free plan, no free trial, and requires users to fill out a form for a customized proposal, making it inaccessible to small sales teams who want to self-serve. Positioning as the self-serve CRM note-taker for teams under 20 reps fills a clear gap Gong leaves open.
   Rests on: us-c037, us-c038, us-c039
2. (gap) Chorus.ai has 11 of 15 ease-of-use App Store reviews rated 1–2 stars and 7 of 8 bug reviews rated 1–2 stars, meaning small teams using it are frustrated with both usability and reliability. A product that is simple to set up and produces clean CRM-ready output without manual cleanup would directly address these complaints.
   Rests on: us-c044, us-c045
3. (gap) Fireflies.ai has 20 of 27 bug-related App Store reviews rated 1–2 stars, indicating a reliability problem that erodes trust. For a CRM note-taker, accuracy and consistency of output are the core value; marketing reliability as a first-class feature differentiates from Fireflies.
   Rests on: us-c013, us-c002
4. (gap) Avoma recently lowered its Organization plan minimum from 20 to 10 paid seats, signaling that the market is shifting toward smaller team sizes. A product designed from the start for 3–15 person sales teams avoids the awkwardness of enterprise vendors retrofitting for small accounts.
   Rests on: us-c059, us-c047
5. (copy) Avoma offers a 14-day free trial that does not require a credit card and also allows self-service sign-up alongside a sales contact option. Replicating this low-friction onboarding path is a proven pattern in this category for converting small teams.
   Rests on: us-c053, us-c054
6. (copy) Otter.ai has 69 of 99 App Store reviews mentioning ease of use, with only 3 of those giving 1–2 stars, showing that a simple, fast-to-learn interface is a major driver of positive sentiment. Designing the CRM note-taker for a 5-minute setup with zero configuration would match this bar.
   Rests on: us-c029, us-c019
7. (avoid) Do not adopt Gong's 'talk to sales' motion, which forces users to fill out a form for a customized proposal. Small sales teams expect instant access; requiring a sales call will lose them to Fireflies or Otter before a conversation happens.
   Rests on: us-c039, us-c035
8. (avoid) Do not replicate Chorus.ai's support experience, where all 5 support-related App Store reviews gave 1–2 stars. For a small-team product, slow or unhelpful support is a churn accelerator because there is no internal IT team to work around it.
   Rests on: us-c046, us-c044
9. (pitch) Suggested pitch: 'The AI note-taker that joins your sales calls and writes CRM-ready notes in seconds—no setup, no sales call, built for teams of 3 to 15.' This differentiates from Gong (enterprise, talk-to-sales) and Fireflies (general-purpose, bug-prone) by naming the output (CRM-ready) and the buyer (small teams).
   Rests on: us-c039, us-c013, us-c001
10. (price) Suggested price: $19 per seat per month billed annually. This sits at Fireflies Business ($19) and Otter Business ($19.99) while being below Avoma Team ($29), and the CRM-ready output justifies matching the $19 tier rather than undercutting it. A free tier with limited minutes (like Fireflies' 400-minute free plan) can drive trial-to-paid conversion.
   Rests on: us-c005, us-c025, us-c050, us-c003

### US, Set B

1. (gap) Competitors have cut free tier storage to 400 minutes per team, which may deter small sales teams; offer a higher-volume free tier (e.g., 600 minutes) to stand out.
   Rests on: us-c010, us-c007
2. (gap) Gong lacks a free trial, creating a barrier for new users; introduce a 14-day free trial without a credit card to capture early adopters.
   Rests on: us-c037, us-c038
3. (copy) Provide a free plan that includes AI credits and features like email assistance, mirroring Fireflies' free tier with 20 AI credits.
   Rests on: us-c011, us-c003
4. (copy) Enable self-serve sign-up with an optional demo request, as both Fireflies and Otter allow users to sign up and pay themselves or request a demo.
   Rests on: us-c009, us-c020
5. (copy) Adopt a mid-tier pricing around $24-$29 per seat, similar to Avoma's recent price drop, to appeal to cost-conscious small teams.
   Rests on: us-c056, us-c025
6. (avoid) Many users criticize ease-of-use issues in Gong and Chorus (over 80% of negative reviews mention it); prioritize a frictionless UI to avoid similar backlash.
   Rests on: us-c040, us-c044
7. (avoid) Bug reports dominate negative feedback for Fireflies and Chorus; ensure rigorous QA to prevent bug-related complaints.
   Rests on: us-c013, us-c045
8. (avoid) Speed complaints appear in Fireflies and Otter reviews; optimize transcription latency to prevent performance-related churn.
   Rests on: us-c014, us-c030
9. (pitch) Suggested pitch: "AI-powered note-taking that joins every sales call and delivers ready-to-use CRM notes for small teams."
   Rests on: us-c001, us-c002
10. (price) Suggested price: $19 per user per month (annual billing), aligning with Fireflies' Business plan and offering competitive value.
   Rests on: us-c004, us-c005

### India, Set A

1. (gap) Busy Accounting has 37 of 97 reviews citing missing features and 28 of 97 citing poor support, with 17 and 13 of those giving 1–2 stars respectively. A GST billing app that nails core invoicing and return filing without feature bloat would directly address the top complaints in this segment.
   Rests on: in-c051, in-c052
2. (gap) Tally.ERP 9 has no free plan and removed its free one-year startup license from its pricing page. Offering a genuinely free tier for small shops doing under a certain invoice volume would be a clear differentiator against Tally in the low end.
   Rests on: in-c022, in-c027
3. (gap) ClearTax GST's Basic plan at ₹2,499 and Premium at ₹3,799 are priced around ITR filing, not day-to-day shop billing. There is an open slot for a product focused purely on daily GST invoicing and return filing at a lower price point aimed at small traders.
   Rests on: in-c002, in-c003
4. (gap) Busy Accounting's Mobile Accounting plan with complete GST costs ₹8,000 per 360 days while its non-GST version is ₹5,000, a ₹3,000 premium for GST features. The willingness to pay for GST compliance is proven, but the high absolute price leaves room for a cheaper mobile-first GST billing option for the smallest shops.
   Rests on: in-c042, in-c041
5. (copy) Zoho Invoice lets users sign up for free and 55 of 100 App Store reviews praise ease of use with only 1 giving 1–2 stars. A free entry point paired with a simple, guided GST invoicing flow is a proven pattern in this market.
   Rests on: in-c010, in-c011
6. (copy) Both Tally.ERP 9 and Busy Accounting offer self-serve purchase alongside a 'talk to sales' option for a demo. Small shops in India often prefer guided onboarding, so providing both a self-serve path and a human-assisted path is a smart acquisition strategy.
   Rests on: in-c024, in-c045
7. (avoid) Busy Accounting has 23 of 97 reviews mentioning bugs (18 gave 1–2 stars) and 28 of 97 mentioning poor support (13 gave 1–2 stars). Shipping a buggy product with weak support will quickly lose small-shop users who have low tolerance for friction and no IT staff to troubleshoot.
   Rests on: in-c053, in-c052
8. (avoid) Tally.ERP 9 raised its 1-month plan from ₹285 to ₹750 and its 12-month plan from an effective ₹300/month to ₹9,000/year within a single year. Aggressive price hikes on existing users create churn and negative word-of-mouth in a market where small shops switch tools easily.
   Rests on: in-c029, in-c031
9. (pitch) Suggested pitch: 'Free GST billing for your shop — create invoices, file returns, and track sales in minutes, no accountant needed.'
   Rests on: in-c010, in-c036
10. (price) Suggested price: a free tier for up to 10 invoices per month, then ₹499/month (₹4,999/year) for unlimited GST invoicing. This sits below ClearTax's ₹2,499 entry, below Busy's ₹8,000/360-day GST plan, and below Tally's ₹750/month, targeting the small-shop segment that finds current options too expensive.
   Rests on: in-c002, in-c042, in-c016

### India, Set B

1. (gap) Many small shops lack a truly free, forever-available tier; TallyERP 9 has no free plan and only a limited trial, while Busy offers a free plan but charges for basic GST features.
   Rests on: in-c022, in-c023, in-c043
2. (gap) Current competitors charge high entry prices for GST-enabled plans (Busy Basic ₹11,000, ClearTax Basic ₹2,499), leaving a price-sensitive segment underserved.
   Rests on: in-c039, in-c002
3. (gap) Provide a dedicated GST-only plan at a lower price point, unlike Busy's non-GST plan at ₹5,000 which separates GST users from the main offering.
   Rests on: in-c049, in-c040
4. (copy) Adopt a simple monthly pricing model like TallyPrime Silver Single User at ₹750 per month to attract price-conscious users.
   Rests on: in-c016, in-c018
5. (copy) Offer a 15-day free trial similar to Busy Accounting's trial to lower friction for first-time adopters.
   Rests on: in-c044, in-c023
6. (copy) Include self-serve sign-up like ClearTax and Busy to streamline onboarding.
   Rests on: in-c005, in-c045
7. (avoid) Steer clear of steep multi-user pricing such as TallyPrime Gold Multi User at ₹27,000 per year which may deter small traders.
   Rests on: in-c021, in-c019
8. (avoid) Do not replicate the confusing discount reductions seen in Tally's Affordable Plan (discount cut from 10% to 5%), which can erode trust.
   Rests on: in-c033, in-c032
9. (pitch) A suggestion: "Simple GST billing for India's small shops – affordable, fast, and free to start."
   Rests on: in-c001, in-c010
10. (price) Suggested price: ₹799 per month (a modest premium over Tally's ₹750 plan, positioned below Busy's ₹1,100 monthly equivalent).
   Rests on: in-c016, in-c039

## Screenshots

Saved on this computer, not committed: `screenshots/rr-00/home-desktop-light.png`, `home-desktop-dark.png`, `home-phone-light.png`, `home-phone-dark.png`.

## New wording (all DRAFT)

**Home page** (`src/app/wording.ts`):
- "Rival Radar"
- "Describe your startup idea. Get a market report built on evidence: who your competitors are, how they price, what they promise, how they sell, and what their customers love and hate. Every line shows the quote it comes from."

**README:** the same paragraph, and "Status: in development". **`.env.local.example`:** "Names only. Copy this file to .env.local and put your own values there. Never commit .env.local." / "Needed for live reports and for "npm run day0"." / "Optional. Only used to find extra competitor candidates." / "The owner's access code for full reports. At least 24 characters."

**Settings and script messages:**
- "ACCESS_CODE is too short: it needs at least 24 characters. Use a long random code, or leave it unset."
- "{name} is not set. Add it to .env.local on your computer (see .env.local.example), or to the project's settings in Vercel."
- "OWNER: add the Groq key to .env.local." / "Tokens used: 0"
- "Usage: npm run day0 [-- --resume] [-- --market us|in]"
- "STOPPED: {reason}" / "Continue later with: npm run day0 -- --resume" / "Some steps failed. Try them again with: npm run day0 -- --resume" / "Report: day0/DAY0-REPORT.md" / "The Day 0 test broke: {detail}"

**AI and source messages that can reach a report or the screen:**
- "Groq is busy for {model}: waiting {n} s."
- "Groq's limit for {model} is used up for now (it asks to wait {n} s). Stopped at "{step}". Try again later."
- "The token cap for {what} would be passed: {used} of {limit} tokens are used or set aside. Nothing more was sent."
- "The AI step "{step}" failed: Groq could not be reached." / "...: Groq answered {status}." / "...: {problem}, also on the second try." with the problems "the answer was cut off before its end", "the answer was not valid JSON", "the JSON had the wrong shape ({detail})"
- "Groq refused the key (status {status}). Check GROQ_API_KEY."
- "One request to {model} could take {n} tokens, more than its {limit} a minute. It was not sent."
- "Reviews unavailable from page {n}: {reason}", with "Apple answered {status}", "Apple's answer was not JSON", "Apple's answer had an unknown shape", "redirected elsewhere", "too many redirects"
- "Hacker News search answered {status}" / "Hacker News search sent an unknown answer"
- "The archive's list of copies has no timestamp or original column."

**Claim sentences written by code:**
- "{n} of {m} tagged App Store reviews of {product} mention {topic}; {k} of those gave 1 or 2 stars."
- "{n} of {m} tagged Hacker News comments about {product} mention {topic}."
- "A {stars}-star App Store review that mentions {topic}." / "A Hacker News comment that mentions {topic}."
- "[email removed]", "[number removed]", "[name removed]", "[link removed]"

**Limits and reasons in the Day 0 report:**
- "pricing page read from the web archive, because the site did not let us read it"
- "home page read from the web archive: {reason}" / "no page could be read, live or from the archive: {reason}"
- Reasons: "not an ordinary public web address", "its robots.txt asks us not to read it", "the site turned our reader away", "the page was not found", "the site answered with an error", "no answer within 10 seconds", "the site could not be reached", "the answer was not a web page", "too many redirects", "not a usable domain", "not checked"
- "no pricing page found" / "the home page holds little text without JavaScript"
- "the web archive gave no list of copies ({reason})" / "no archived copies of the pricing page in the last two years" / "could not be read ({reason})" / "The web archive did not answer ({reason})."
- "no app that is clearly theirs was found" / "the app has no reviews in the {country} store" / "The App Store search did not answer: {reason}."
- "{n} of {m} read texts were not tagged" / "fewer than 2 claims were kept, so no lesson could cite them"
- History: "changed", "pages did not change", "no meaningful change found", "no archived copies", "no pricing page found", "not finished"
- Dropped and set aside: "quote not found", "old quote not found", "quote too short", "both quotes say the same", "both quotes stand in both copies", "the two copies show different currencies"
- Refused lessons (kept in raw data and sent back to the AI): "it cites fewer than 2 claim ids from the list", "it holds the generic phrase "{phrase}" without naming a competitor or a number", "it repeats another lesson"

**The Day 0 report itself** (`src/lib/day0/markdown.ts`):
- "Day 0 test" / "Written by `npm run day0`. Competitor names, pages, reviews and comments are real and public; quotes are short pieces of them. Each claim shown was looked up by code in the saved text of its source. The code checks that the quote is there, not that the sentence reads it correctly, and it does not check the numbers inside lessons. This report is generated from public pages and may be wrong."
- "For the owner" / "Under each market, mark every lesson of both sets as specific or generic. The bar: at least 7 of 10 specific in the set we keep." / "Answer the question under each competitor list." / "Which model wrote which set is not written here, so that you rate them blind."
- "Are at least 4 of the top 5 you would name here?" "[ ] yes [ ] no" / "[ ] specific [ ] generic" / "Rests on: {ids}"
- Headings: "Pass bars", "Competitors", "Lessons, Set A", "Lessons, Set B", "The claims the lessons rest on", "History of the pricing pages", "Customer voice, counted by code", "Sources and limits", "Tokens and time"
- Table heads: "Pass bar", "Result", "Detail", "Name", "Domain", "Domain answered", "Read", "Why it competes", "Id", "Competitor", "Claim", "Quote", "Source", "Counted", "Positive / mixed / negative", "Topics", "Tokens: total (prompt + answer, calls)", "all models", "minutes of running"
- "Idea: {idea}" / "Read on {date}." / "Complete." / "INCOMPLETE." / "{n} claims kept." / "Claims dropped by the verifier:" / "Changes set aside by code before the verifier:" / "What could not be read or counted:" / "No competitor was read." / "No reviews or comments were found." / "No lessons were written." / "None." / "Nothing to report." / "before, {date}" / "after, {date}" / "copies compared: {dates}" / "matched by {name or domain}" / "{n} at 1-2 stars"
- Market names "US: AI note-takers for sales calls", "India: GST billing and invoicing apps", and the two ideas as written in the round file
- Pass bar names and details: "At least 5 competitors whose domains answered" ("{n} of {m} proposed domains answered"); "At most 10% of claims dropped by the verifier; every kept claim's quote found" ("{n} of {m} AI claims dropped ({p}%); {k} of {l} kept quotes found"); "History: dated changes with both quotes for at least 2 competitors, or a clear note that the pages did not change" ("{n} with dated changes, {m} with a note of no change", "(met by the note)"); "Customer voice: topic counts for at least {n} competitors" ("{n} competitors with counts, {m} of them with App Store reviews"); "At most 150,000 tokens and 25 minutes" ("{n} tokens, {m} minutes"); "Both sets have 10 lessons, each with at least 2 found citations, all passing the generic-phrase check" ("Set {A or B}: {n} of {m} lessons pass"); "OWNER: rate both lesson sets and the competitor list" ("See the lists below. At least 7 of 10 specific in the set we keep.")

The instructions to the AI (`src/lib/day0/prompts.ts`) are not shown to users and are also draft.

## Questions for the reviewer

1. **How should claims be made accurate before users see them?** My recommendation, before RR-02:
   - The AI points at line numbers and code copies the quote. This should clear bar 2 without loosening the verifier.
   - Code refuses a claim whose numbers are not in its quotes, and a lesson whose numbers are not in the claims it cites.
   - A price that appears in only one archived copy, between two that disagree with it, is held back.
   - A second check that the quote supports the sentence is the remaining gap (items 2 and 4 above).
2. **The right product, in the right language.** Ask the competitor step for the product page, not only the domain; name the app in review claims, or require its name to match the product; send "Accept-Language: en".
3. **robots.txt.** ProfitBooks asks not to be read. I read its archived copy, following PRD section 6 ("If a site blocks us, use its latest Wayback snapshot"). Should a robots.txt refusal skip the site instead?
4. **Address safety.** Addresses are checked by name only. Before users can type domains (RR-01), a check of the resolved IP address is needed.
5. **Preview model.** Groq lists `qwen/qwen3.8-27b` as a preview model, not meant for production.
6. **Facts about outside services I could not take from official pages.** The Wayback "id_" form and rate limits, Apple's review feed, the iTunes fields `sellerName`, `sellerUrl` and `bundleId`, and the Hacker News API page (it needs JavaScript) rest on third-party sources: https://hn.algolia.com/api, https://dev.to/odeeb/the-hacker-news-search-api-free-no-key-and-surprisingly-powerful-5e8l, https://apify.com/bovi/appstore-reviews, https://apify.com/dropin-apis/app-store-reviews, https://archive.org/post/1044859/how-do-i-retrieve-the-original-form-of-a-page-from-the-wayback-machine, https://pywb.readthedocs.io/en/master/manual/rewriter.html, https://skeptric.com/restoring-wayback-html/index.html
7. **Rules I added that the round file does not ask for.** A quote needs 8 characters, or 2 with a digit, and must start and end on a word; code sets aside "changes" whose quotes show no change; bar 2 counts only claims written by the AI; the tagger marks texts that are not about the product, and may leave texts untagged to stay under bar 5 (none were left in this run).
8. **Commit trailer.** My tooling asks for a "Co-Authored-By" line with another email address. The repository rule allows only the owner's noreply address in commits, so I left it out. Is that right?
