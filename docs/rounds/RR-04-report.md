# RR-04 report: history that finds real changes, the support check fixed, then the customer voice

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status:** DONE, with live results the reviewer has to decide on. Everything is built, tested and pushed on `rr-04-voice`; the reviewer opens the pull request (`gh` is not installed) and merges. I did not merge and did not push to `main`.

- **HISTORY-2 (part B4): India met all four bars; the US met bars 1, 3 and 4 and missed bar 2 by one refusal** (1 of 7 changes refused by code, 14.3%; the bar is 10%). One real price change was counted (Otter) and two were held back by Rule 5 (Tally), so Rule 5 now has live data. Question 4.
- **The support check (part C) is fixed.** The cause was an answer cut off at the token limit that still read as valid JSON (and ClearTax's call, which failed twice with an answer that was not valid JSON). After the fix no claim was left without an answer (7 of 51 before, 0 after).
- **VOICE-1 (part D6): the US and India met all four bars; the UK met bars 1 to 3 and failed bar 4 (71.3% untagged)** because the token cap (50,000) was reached after 4 of its 13 groups. `VOICE-1.md` had warned that the cap might be too small; it was, by about 12,000 to 15,000 tokens. Not a fault in the code, so no second run. Questions 1 to 3 and 11.
- **Checks:** `npm run verify` green (733 tests in 36 files); `npm run e2e` green (28 browser tests).

## Summary

- **Part A:** the reviewer's answers to RR-03 are recorded as dated lines. Answer 1c is built: a plan's name on the line above the cited lines joins the quote. The "no change" wording says less. The pages-follow-the-first-country limit is in HANDOFF.
- **Part B:** history asks about one pair of copies at a time, and only for pairs where a changed line holds an amount, a plan word or a trial word (at most 4 pairs for a competitor). A discount, a struck-through price, "x% off", a promotion or a coupon is not a price change, in the instructions and in code.
- **Part C:** the raw answer of every support call is recorded; the cause is found and fixed; the check was re-run on the saved FACTS-2 claims.
- **Part D:** "Read reviews and comments" and "Tag reviews and comments" are real. An App Store app is taken only if its name holds the product's name and its seller is the competitor (rule 6); up to 100 reviews and 50 Hacker News comments are read, signed by the server, tagged one group at a time by `openai/gpt-oss-20b`, counted by code in the browser, and shown with two linked example quotes for each topic.
- **Owner's next steps:** unchanged: rate the Day 0 lessons before RR-05 (HANDOFF item 1).

## Parts

| Part | Done | Commits | Files |
|---|---|---|---|
| A. The reviewer's answers | Yes. Seven dated lines in DECISIONS (answers 1 to 9). 1c built: the line directly above the cited lines is added to the quote when it is exactly the claim's own plan name, the name is one of the plan names the AI gave for this competitor, and the line above the name holds no amount (so a "name after its price" layout never takes the plan below); the joined quote is still at most 300 characters. Tests: Avoma's Enterprise $39 is kept; the other layout is not taken. The no-change wording is the one asked for (DRAFT). Answer 7 is in HANDOFF | b493b13 | `docs/DECISIONS.md`, `docs/HANDOFF.md`, `src/lib/facts/{rules,find}.ts`, `src/lib/history/find.ts`, `tests/facts.test.ts`, `tests/history.test.ts` |
| B1 to B3. One pair at a time, eligible pairs only, the discount rule | Yes. One call for each pair (older copy, newer copy, each only with the lines that differ and 2 lines before and 1 after each, at most 700 tokens for the answer); a pair is asked about only when a changed line holds an amount, a plan word or a trial word; at most 4 pairs for a competitor (pairs whose amounts differ first, then the oldest), and a note says how many were left. Code also refuses a price change whose newer quote still shows the old price ("the old price is still shown") and one whose quotes speak of a discount, a coupon or an offer ("promotion"). A change must have both sides in the two copies of the pair it was asked about. Tests: one call for each eligible pair, none for pairs without a signal, the discount case refused, a cap of 4, an unreadable pair | 77eabb1 (HISTORY-2 written before any call), 0194c08 | `docs/evals/HISTORY-2.md`, `src/lib/history/{find,judge,prompts,types}.ts`, `src/lib/eval/history.ts`, `scripts/eval.ts`, `docs/PRD.md`, `tests/history.test.ts`, `tests/evalHistory.test.ts` |
| B4. Live check HISTORY-2 | Run once. India met all four bars; the US missed bar 2. See "Live runs" | 77eabb1 (before any call), 2dee73c | `docs/evals/HISTORY-2.md`, `docs/evals/HISTORY-2-results.md` |
| C. The support check | Yes. Each support call's raw answer is recorded (also a refused one, with Groq's `failed_generation`). Cause: see below. Fix: room for the model's thinking (`min(1500, 600 + 25 for each claim)`, was `min(900, 250 + 15 for each claim)`) and `requireComplete`, which refuses a cut-off answer even when it reads. Re-run on the saved FACTS-2 claims | 31963b9 (written before any call), e3aa883, e860d9c, 4793855 | `docs/evals/SUPPORT-1.md`, `docs/evals/SUPPORT-{1,2}-results.md`, `src/lib/ai/groq.ts`, `src/lib/facts/{find,prompts}.ts`, `src/lib/eval/support.ts`, `scripts/eval.ts`, `tests/{groq,facts,evalSupport}.test.ts` |
| D1. App matching by product name | Yes (rule 6). See "What rule 6 does" below. Tests: Zoho Books is not taken for Zoho Invoice, TallyIra not for Tally, ClearPro not for ClearTax, a domain alone with another name is refused, a name inside a longer word is refused, another company's app with the same name is refused; and the product's own app is taken (Zoho Invoice, Otter) | a259494 | `src/lib/sources/appstore.ts`, `tests/appstore.test.ts` |
| D2, D3. Reviews and comments | Yes. Up to 100 reviews for a competitor across the chosen countries, newest first, the Day 0 redaction (links, addresses, long numbers, `@names`); up to 50 comments from the last two years found by the product's name and its domain, kept only if the text names the product; each text cut at 1,500 characters at a word before it is signed, so that what is signed, tagged and quoted is one text. The route is `/api/run/reviews`, one request for one competitor, no AI, full report only | a259494 | `src/lib/voice/{read,types,serve}.ts`, `src/app/api/run/reviews/route.ts`, `src/lib/intake/{serve,deps,rateLimit}.ts`, `tests/voiceRead.test.ts`, `tests/voiceServe.test.ts` |
| D4. Tagging | Yes. Topics: ease of use, price, bugs, speed, support, missing features, integrations, accuracy, other ("accuracy" replaces Day 0's "privacy"); tone; whether the text is about the product. One request tags one group (25 reviews or 15 comments) on `openai/gpt-oss-20b`, after the server has checked the signature of every text and that its source is what its address says. A group whose answer cannot be used after the one retry stays untagged and is counted as untagged | a259494 | `src/lib/voice/{tag,serve}.ts`, `src/lib/facts/sign.ts`, `src/lib/day0/prompts.ts`, `src/lib/report/types.ts`, `src/app/api/run/tags/route.ts`, `tests/voiceServe.test.ts` |
| D5. The steps in the runner and the view | Yes. Both steps are built; the browser asks one group at a time, waits out a busy allowance as the other steps do, saves after every group, and when every group of a competitor has been tried it counts by code (`countsOf`, the same function the check uses): texts read, about the product, about something else, untagged; for each topic the count, the number at 1 or 2 stars, and two examples, each found again in its text with the verifier's `containsQuote`. "What customers say" shows the app used (or why none), the counts, the share at 1 or 2 stars and the linked quotes. e2e on fixtures: light, dark, 390 px, axe | a259494, b27b63d | `src/lib/run/{api,executors,runner,steps,types}.ts`, `src/lib/day0/voice.ts`, `src/app/run/[id]/{VoiceList,RunView}.tsx`, `src/app/wording.ts`, `e2e/intake.e2e.ts`, `tests/voiceRun.test.ts` |
| D6. Live check VOICE-1 | Run once. US and India met all four bars; the UK failed bar 4. See "Live runs" | 1112eb4 (before any call), 22e222f, f2d22aa | `docs/evals/VOICE-1.md`, `docs/evals/VOICE-1-results.md`, `src/lib/eval/voice.ts`, `scripts/eval.ts`, `tests/evalVoice.test.ts` |
| E. Finish | Yes. verify and e2e green, branch pushed, not merged | 4c3bddf, this report | `docs/PRD.md` (section 4 voice paragraph and history paragraph), `docs/HANDOFF.md`, `docs/DECISIONS.md` |

Also in this round:

- **A refused app search names the apps it passed over** (`considered`, up to 10 as "name (seller)"). It is saved with the report and used in the VOICE-1 results so a reader can see whether the rule was too strict. The view does not show it yet.
- **The server signs each review and comment** with the same key, label and scheme as the pages of RR-03 (HMAC-SHA256 over the report id, the text's address, a hash of its text and its date). The tags route refuses a text that does not match, with "A review or comment was changed after it was read. Read the reviews and comments again."
- **Limits I set without you** (question 10).

### What rule 6 does

An app is taken only if **both** hold: its name holds the product's name as whole words (after lower-casing and removing marks; "Otter.ai" is also "Otter", "Tally.ERP 9" is also "Tally", "Fireflies.ai" is also "Fireflies"; the maker's domain is not a way of writing the product's name, because "zoho" would be "Zoho Books" too), and its seller is the competitor: its address or bundle id is on the competitor's domain, or its name, without the words of its legal form ("Inc.", "Private Limited" and the like), is the company's name. "TallyIra" does not hold "tally"; "Zoho Books" does not hold "zoho invoice"; "Notewell Garden Club" is not "Notewell". Anything else is "no app that is clearly theirs was found". The report names every app it used.

### The support check: what was wrong (part C)

FACTS-2's support check gave no answer for 7 of the 21 claims that India's competitors sent to it (Busy 6 of 8, ClearTax 1 of 7). Run 1 recorded the raw answers:

- **Busy:** the model stopped because of the token limit (`finish_reason` "length") after 2 of 8 entries and wrote `{"checks":[{"n":1,"answer":"partly"},{"n":2,"answer":"yes"}]}`. That reads as valid JSON, so the code took it as whole and the other 6 claims had no answer. The 900-token limit was too small for a model that thinks before it answers.
- **ClearTax:** in FACTS-2 one of its 7 claims had no answer (the cause was not recorded). In run 1 its call failed on both tries because the answer was not valid JSON; the raw text of a refused answer was not recorded then (the hook that records Groq's `failed_generation` was added after), so I cannot say whether it was cut off too. With more room, ClearTax answered all 7 in run 2.

Fix, smallest: more room (600 tokens and 25 for each claim, at most 1,500) and a cut-off answer is refused, as an answer that does not read, even when it parses. That scope is the support check only.

| Support check, before and after (all 8 calls of FACTS-2) | yes | partly | no | not answered |
|---|---|---|---|---|
| Before (FACTS-2) | 37 | 4 | 3 | 7 |
| After (run 2) | 42 | 6 | 3 | 0 |

The US competitors and Tally gave identical counts as before; ClearTax's and Busy's missing answers were filled in (Busy 1/1/0/6 became 6/2/0/0, ClearTax 5/0/1/1 became 6/0/1/0); Xero moved one "yes" to "partly" (6/0/0 to 5/1/0). The old per-claim answers were not saved, so I cannot say claim by claim how many changed.

## Checks

- `npm run verify`: tsc OK; lint OK, 0 errors, 0 warnings; **733 tests in 36 files passed** (RR-03: 661 in 31); build OK.
- `npm run e2e`: **28 browser tests passed** (light and dark, desktop and 390 px, axe on each page; the voice view is checked in all four).
- Tests never call the network or the AI. Live calls were made only by `npm run eval -- history2`, `support1`, `support2` and `voice1`.

## Live runs

All on the free Groq account. No search key was set. No other paid or metered service.

### HISTORY-2 (part B4): one run

| Model | Calls | Prompt | Answer | Total | Cap |
|---|---|---|---|---|---|
| `openai/gpt-oss-120b` | 28 | 38,245 | 6,487 | 44,732 | 60,000 |

Time: US 316.8 s, India 229.2 s.

| Market | AI changes | Refused by code | Rate | Bar 2 (at most 10%) | Kept | Quotes not found | Bar 3 | Decided competitors | Bar 4 | Bar 1 (Tally) |
|---|---|---|---|---|---|---|---|---|---|---|
| US | 7 | 1 | 14.3% | **FAIL** | 6 | 0 | PASS | 5 | PASS | n/a |
| India | 8 | 0 | 0.0% | PASS | 6 | 0 | PASS | 4 | PASS | PASS |

- **The one refusal** (Avoma, `plan_not_in_quote`): "price decreased from $59 to $19 per user per month", quotes "$59 /user/month Schedule a Demo" and "Annual billing $19 /user/month". Two different plans or billing modes, so the refusal was right.
- **A real price change was counted** (question 3 of RR-03 asked me to say): Otter, Business plan, home page, "From $20.00/month per user" in the copy of 2025-09-01 and "From $19.99/month per user" in the copy of 2025-12-01, both quotes found in their copies. **Two were held back by Rule 5:** Tally's 1 Month plan ₹285 to ₹750 and 3 Month plan ₹300 to ₹2,250 (the copy of 2025-06-10 against 2025-09-14), "the old price is seen in one copy only, between copies that do not show it". Nothing is counted from Day 0's Tally copy, so bar 1 passes with live data this time. Rule 5 is no longer tested on fixtures only.
- **The discount rules** refused nothing in the live run (0 for "the old price is still shown", 0 for "promotion"); the one US refusal was a plan rule.
- **Busy's audience change** (SMBs to MSMEs) was found again. The rule asks only about pairs with an amount, a plan word or a trial word on a changed line; the likely reason is that its line holds "billing" (a plan word), but I did not check which line it was. Question 6.
- **Pairs left out:** at most 4 pairs a competitor were asked about, and the note says how many were left: Fireflies 3, Otter 10, Gong 6, Avoma 4, ClearTax 3, Tally 5, Busy 9. Fireflies and Gong ended as "no change" after 4 questions.
- **ProfitBooks:** no history (no pricing page was read and its home page's robots.txt asks us not to read it).
- **One run.** No code fault was named, so no second run. The bars were not changed. The code that ran differs from the final code only in the support-check changes in `groq.ts` (`requireComplete`, the raw-answer hook), which came after the run began and do not touch the history route.

### SUPPORT-1 and SUPPORT-2 (part C): one run each

| Model | Run | Calls | Prompt | Answer | Total | Cap |
|---|---|---|---|---|---|---|
| `openai/gpt-oss-20b` | 1 (the cause) | 3 | 2,451 | 370 | 2,821 | 3,000 |
| `openai/gpt-oss-20b` | 2 (after the fix) | 8 | 4,055 | 2,112 | 6,167 | 7,000 |
| | Both | 11 | 6,506 | 2,482 | 8,988 | 10,000 |

Time: 1.9 s (run 1), 4.8 s (run 2). Run 1's ClearTax call failed: that is a result (the cause above), not a fault of the code, and run 2 is the one after the change.

### VOICE-1 (part D6): one run

| Model | Calls | Prompt | Answer | Total | Cap |
|---|---|---|---|---|---|
| `openai/gpt-oss-20b` | 33 | 29,417 | 18,575 | 47,992 | 50,000 |

Time: US 361.1 s, India 93.2 s, UK 60.3 s. The other two models were given no allowance and were not called.

| Market | Apps used | Bar 1: no wrong app | Competitors with counts | Bar 2 (3 or more) | Example quotes | Not found | Bar 3 | Texts read | Untagged | Bar 4 (5% or less) |
|---|---|---|---|---|---|---|---|---|---|---|
| US | 5 | PASS | 5 of 5 | PASS | 105 | 0 | PASS | 347 | 13 (3.7%) | PASS |
| India | 2 | PASS | 3 of 5 | PASS | 25 | 0 | PASS | 128 | 0 (0.0%) | PASS |
| UK | 2 | PASS | 3 of 5 | PASS | 35 | 0 | PASS | 230 | 164 (71.3%) | **FAIL** |

- **Bar 1** was judged by hand against the product's name and the seller of each of the 9 apps (table in the results file): all right. The Day 0 matches are gone: ClearPro, TallyIra and Zoho Books were all passed over, and Zoho Invoice's own app ("Zoho Invoice Maker App") was taken instead.
- **India's bar 2 is a weak pass.** Of the 3 competitors with counts only Zoho Invoice has real counts (100 reviews); ProfitBooks has 3 reviews and Tally's only counted topic is "other" (2 comments). In India ClearTax, Tally and Busy have no app, and in the UK QuickBooks, Sage and KashFlow have none (question 1).
- **The UK failed bar 4 because the cap was reached.** The code refused the next call (47,992 of 50,000 used or set aside) after 4 of the UK's 13 groups; Xero's and FreeAgent's reviews were tagged for the first 25 of 100 each. The US took 32,426 tokens for 347 texts (93 a text), India 9,750 for 128 (76), so the UK's 230 texts needed about 17,500 to 21,500 in all, about 12,000 to 15,000 more than the 5,816 it got. `VOICE-1.md` said this might happen.
- **The US's 13 untagged texts** are all Hacker News comments for Gong: the AI left 13 of the 41 entries out of its answers. The groups were not refused; the answers were short.
- **Hacker News comments are often not about the product** (Gong: 22 of 41, Zoho Invoice: 17 of 20, Fireflies: 6 of 11), because the name is a common word; the AI's "about" flag sets them aside and they are counted apart, not in the topic counts.
- **Tags read by hand:** 12 chosen at random (a look, not a measure), 8 looked right, 4 were weak: three texts with no content were tagged "ease of use" instead of "other", and a one-line review that only calls recording meetings a life saver was tagged "ease of use" and "accuracy". Question 2. Written in the results file.
- **One run.** The UK failure is the cap, not a fault in the code, so no second run. The bars were not changed.

## Screenshots

Saved in `screenshots/rr-04/` (not committed; the folder is ignored). Each is taken on desktop (1280) and phone (390), in light and dark, so 4 files:

- `voice-*`: the whole report page after all steps, with "What customers say": a competitor with an app, reviews and comments (two apps' countries: one app used and one "no app"); a competitor with no app and one comment; one with nothing read; one with a text that could not be tagged.

## New wording (DRAFT)

Every sentence below is new in this round and is DRAFT until the owner approves it. Text built from a name or number is shown with `{…}`. "(the reviewer's)" marks wording given in `docs/rounds/RR-04.md`.

**History.**
- "No change was found in the lines we compared ({n} pairs of copies, {date} to {date})." (the reviewer's)
- "{n} more pair(s) of copies with changed prices or plans was/were not asked about."
- "The AI's answer about {the page copies of two dates} could not be used."
- "The AI ran out of time at {the page copies of two dates}, so the pairs after it were not asked about."
- Why a change was set aside: "the old price is still shown next to the new one, which is a discount and not a change of price" · "the quote speaks of a discount, a coupon or an offer, which is not a change of price"

**Progress lines for the two new steps.**
- "Reading reviews and comments: {name} ({n} of {m})."
- "Read {n} review(s) and {m} comment(s) for {k} competitor(s). {j} competitor(s) with an app that is clearly theirs."
- "Tagging reviews and comments: {name} ({n} of {m}), group {g} of {t}."
- "Tagging reviews and comments: {name}. The free AI allowance is used up for the moment; waiting {wait}, then going on."
- "Tagged {a} of {b} text(s) for {n} competitor(s) with counts. {k} text(s) could not be tagged."

**When the server refuses.**
- "Reviews and comments are part of the full report only."
- "A review or comment was changed after it was read. Read the reviews and comments again."

**"What customers say".**
- "What customers say"
- "Reviews come from the App Store and comments from Hacker News. An AI only tags each text by topic and tone. Code counts the tags, and code found each example quote again in the text it was taken from."
- "{country} App Store: {app}, sold by {seller}." (or "an unnamed seller") · "Its seller's web address is the competitor's own." · "Its seller's name is the company's name."
- "{country} App Store: no app that is clearly theirs was found, so no reviews were read there."
- "App Store reviews" · "Hacker News comments"
- "{n} read. {n} about the product. {n} about something else. {n} could not be tagged."
- "Tone: {n} positive, {n} mixed, {n} negative."
- "{Topic}: {n} of {m}" · "{n} of {m} at 1 or 2 stars ({p}%)"
- "A {n}-star App Store review that mentions {topic}." · "A Hacker News comment that mentions {topic}." (these two are Day 0's sentences, now shown)
- "No reviews or comments were found for this competitor." · "No text could be counted by topic." · "Notes"

**Notes on a competitor's reviews.**
- "The App Store search did not answer for {country}: {reason}."
- "{app} ({country}): {problem}." · "{app} ({country}) has no reviews in the {country} store."
- "Hacker News: {reason}."
- "The AI's answer for a group of texts could not be used, so those texts were left untagged."
- "no app that is clearly theirs was found" (Day 0's wording, kept)

**For the owner only** (the scripts and their results files): the HISTORY-2, SUPPORT-1, SUPPORT-2 and VOICE-1 headings and tables, the "Written by hand after the run" section of VOICE-1.

## Questions

1. **Rule 6 refuses apps that look like the competitor's own.** Besides Day 0's three wrong matches, it passed over "Busy: GST Billing & Accounting" (Busy Infotech Private Limited) for "Busy Accounting Software", "Sage Accounting" (Sage (UK) Ltd) for "Sage Business Cloud Accounting", and "KashFlow Go" (IRIS Payroll Solutions Ltd) for "KashFlow Accounting"; "QuickBooks Small Business" (Intuit Inc.) for "QuickBooks Online" may be another product. Each of those competitors has no reviews now. Loosening the rule in general (a bare brand name, seller on the competitor's domain) would also admit "Zoho Books" for "Zoho Invoice". I kept it strict, as you asked for "clearly theirs". **Keep it strict for now, and in a later round let the founder pick an app from the ones the search found (the list is already saved as `considered`)?**
2. **The tagging instructions do not say that a text that names no topic is "other".** In 3 of the 12 tags read by hand a text with no content was tagged "ease of use", so counts like Zoho Invoice's "ease of use 76 of 99" are probably too high. One sentence added to the instructions would fix it, but I did not change them after VOICE-1 measured them. **Add it, and measure the tags again by hand in RR-05?**
3. **A full report may not fit the 150,000-token budget with all the reviews.** Tagging cost 76 to 93 tokens a text in VOICE-1: a competitor with 100 reviews and 50 comments is about 11,000 to 14,000 tokens, so 8 competitors is about 90,000 to 110,000 on top of the facts, the history (HISTORY-2 took 5,200 to 7,100 for a competitor with pairs to ask about) and the lessons. When the cap is reached the tags step stops as "cap" and the rest is untagged. Options: tag at most 60 reviews and 30 comments, or the newest 50 of each; tag only reviews that name a topic keyword; or raise the cap. **Which, or something else?**
4. **HISTORY-2's bar 2 failed on one refusal in seven.** A rate of 10% cannot be met when there are 7 changes and one is refused; the refusal was right. The bar is unchanged and I did not run again. **Should bar 2 become "at most 1 refusal when the AI gives fewer than 10 changes", or pool the two markets (2 of 15 = 13.3%, still above)?**
5. **Answer 1c, as I read it.** "The page's plan list" is the plan names the AI gave for this competitor's claims; the line above the cited lines must be exactly one of them, and the line above that must hold no amount. If you meant a list read from the page itself, that is a change to make.
6. **Promise and audience changes are found only when a changed line also holds an amount, a plan word or a trial word** (your answer 2). Busy's audience change was found again, but only because its line says "billing". **Add the top lines of the home page as always eligible?** It would cost one more call for a competitor.
7. **Only the support check refuses a cut-off answer that still reads.** The facts, history, proposal and tagging calls still accept one (Groq's JSON mode can return fewer entries when the answer is cut off). I saw no sign of it in these runs, but the support check had hidden it for months. **Apply `requireComplete` to the other calls too, at the cost of a retry on each cut-off answer?**
8. **A request told to wait starts again from the beginning.** The facts and history routes ask for a whole competitor in one request, so when Groq asks for a wait of up to 90 seconds in the middle, the browser waits and asks the whole competitor again: the pairs already asked are asked again and their tokens are spent twice. HISTORY-2 and VOICE-1 did not show it (the tags route asks one group per request and loses nothing). **Make the history route ask for one pair per request too?**
9. **A group of texts that could not be tagged is not asked again** (after the retry that every call has). "Try again" on a stopped step goes on with the groups not yet tried; it does not retry the failed ones. VOICE-1 had none in the US and India, but the AI left 13 entries of Gong's comments out of its answers. **Ask once more for a group that came back short or unusable?**
10. **Limits I set without you:** 30 reading requests and 120 tagging requests for each visitor in 10 minutes (a report of 8 competitors needs 8 reading requests and at most about 64 tagging requests); the reading route may run 120 seconds and the tags route 60; a text is cut at 1,500 characters at a word; a tags request may hold 30 texts or 120,000 bytes. The reviews and tags routes are for the full report only (a free brief skips the steps).
11. **VOICE-1's UK result is a result of the cap.** The UK's 164 untagged texts would have needed about 12,000 to 15,000 more tokens, so the three markets together needed about 60,000 to 63,000 against the 50,000 cap. **Run it again for the UK alone with a cap of 25,000 (its 230 texts need about 17,500 to 21,500), or leave it as it is?** The report page shows the same "untagged" count, so a founder sees what was left out.
