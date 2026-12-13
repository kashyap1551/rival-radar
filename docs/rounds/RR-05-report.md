# RR-05 report: lessons with numbers you can trace, the report page, the exports, and the fixes from RR-04

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status:** DONE for parts A to E and G. **Parts F1, F2 and F3 are not built** (they were optional and the cut order says to cut them first); the reason and a proposal are in question 2. Everything else is built, tested and pushed on `rr-05-report`. The reviewer opens the pull request (`gh` is not installed) and merges. I did not merge and did not push to `main`.

- **The report page exists.** When the last step finishes, the page shows a contents list and the eight sections of the PRD. Every claim opens to the words it rests on and its address, a reading carries the reading mark, and a lesson opens to the claims and counted numbers it rests on. Sections 4 (offer) and 5 (how they sell) say "Not in this report yet."
- **Lessons: rule 7 is in code.** Every digit number in a lesson must be written in a claim or counted number that the lesson cites, and every lesson cites at least 2 ids that were in the list it was shown. LESSONS-1 (live, `qwen/qwen3.8-27b`): the US and India each showed 10 lessons and all passed the second reading of the ids and of rule 7; 3 of the 13 the AI wrote in the US were dropped (23.1%), 0 of 10 in India. **Bar 4 (7 of 10 rated specific) is for the reviewer: I rated nothing.** Question 1.
- **VOICE-2 (the UK, with the new caps and the new tagging sentence) met bars 2 to 4:** 3 competitors with counts, 0 of 48 example quotes not found, 0 of 130 texts untagged. Bar 1 and the 30 tagged texts are for the reviewer. Question 1.
- **LESSONS-1 was run twice because of a fault in my script, not in the bars.** The script did not wait out a short wait from Groq as `LESSONS-1.md` says it does, so India was not run the first time (0 tokens). I fixed the script and ran India alone. Both results files say so.
- **The browser tests found one real bug in the finished report,** which I fixed: a competitor with nothing read showed only "no app" lines and not "No reviews or comments were found for this competitor." (the check used the wrong condition). The tests now cover it.
- **No live end-to-end run of the whole report was made.** The live checks cover the steps (VOICE-2 and LESSONS-1 read saved evidence); the report page, the assembly and the exports are tested on fixtures only. Question 5 (the 150,000-token cap) comes from that.
- **Checks:** `npm run verify` green (824 tests in 41 files; RR-04: 733 in 36); `npm run e2e` green (40 browser tests; RR-04: 28).

## Parts

| Part | Done | Commits | Files |
|---|---|---|---|
| A. Records | Yes. The merge commit of #5, the rated Day 0 lessons (Qwen stays the lessons model), and each of the reviewer's answers to RR-04 as a dated line in DECISIONS; HANDOFF items 1 and 2 | cf76c8a | `docs/DECISIONS.md`, `docs/HANDOFF.md`, `day0/DAY0-REPORT.md`, `docs/rounds/RR-05.md` |
| B1. Rule 6 | Kept strict (nothing to build; F1 was meant to let the founder pick an app) | | |
| B2. Tagging sentence | One sentence added: a text that names no topic is "other". **There is no instruction fingerprint in the code, so nothing was bumped** (DECISIONS says so) | ab87ad0 | `src/lib/day0/prompts.ts`, `src/lib/day0/pipeline.ts` |
| B3. Tagging budget | At most the newest 50 reviews and the newest 25 comments of a competitor are tagged; everything is still read and counted. The view says "The newest {n} of {m} reviews were tagged." (DRAFT). Tests: the caps and which texts are chosen | ab87ad0 | `src/lib/voice/tag.ts`, `src/lib/day0/voice.ts`, `src/app/run/[id]/VoiceList.tsx`, `src/app/wording.ts`, `tests/voiceCaps.test.ts` |
| B4. History bar 2 | For checks after HISTORY-2: at most 1 refusal when the AI gives fewer than 10 changes, otherwise at most 10%. HISTORY-2's own result stays FAIL, with a dated note that the bar changed after the result was seen | ab87ad0 | `src/lib/eval/history.ts`, `docs/evals/HISTORY-2.md`, `docs/evals/HISTORY-2-results.md`, `tests/evalHistory.test.ts` |
| B5. Limits of RR-04 | Accepted as set (DECISIONS) | cf76c8a | `docs/DECISIONS.md` |
| B6. Top of the home page | A pair of copies is also worth asking about when a changed line is among the first 12 non-empty lines of the home page copies; the cap of 4 pairs stays. Test: an audience change with no amount or plan word is found | ab87ad0 | `src/lib/history/find.ts`, `tests/history.test.ts` |
| B7. Q7, Q8, Q9 | `requireComplete` on every AI call; the history route asks about one pair per request (the first request plans and uses no AI, each later one asks one pair), so a wait never repeats spent pairs; a tag group that came back short or unusable is asked once more for the missing texts only. One test each | ab87ad0 | `src/lib/facts/find.ts`, `src/lib/intake/propose.ts`, `src/lib/history/{find,serve}.ts`, `src/lib/voice/{tag,serve}.ts`, `src/lib/run/{api,executors,runner,types}.ts`, `src/lib/intake/{deps,rateLimit}.ts`, `src/lib/sources/cache.ts`, `tests/{history,historyRun,voiceServe,voiceRun,runner,factsRun}.test.ts`, `tests/helpers/historyPlan.ts` |
| B8. No UK re-run of VOICE-1 | Recorded | cf76c8a | `docs/DECISIONS.md` |
| B9. VOICE-2 | Written before any call (ab1f924), one run, results with the builder's note and the 30 texts for the reviewer | ab1f924, 4063548 | `docs/evals/VOICE-2.md`, `docs/evals/VOICE-2-results.md`, `src/lib/eval/voice.ts`, `scripts/eval.ts`, `tests/evalVoice.test.ts` |
| C1 to C4. Lessons | Yes. `buildEvidence` gives each kept claim an id and each code count an id and is the one function the lessons step and the report both use. One request on `qwen/qwen3.8-27b` (a free brief: `openai/gpt-oss-120b`, so the public never uses up Qwen) returns 5 to 10 lessons, a role for each competitor and what is changing. The server checks every lesson: at least 2 cited ids that were shown, rule 7, the generic-phrase check, no repeat. A refused lesson is asked for once more with the reason, and is otherwise dropped and counted. Fewer than 5 are shown as they are, with a sentence. If Qwen is not available the step stops and never switches model. 31 tests | 4775bf6 | `src/lib/report/{evidence,lessons,serve,types}.ts`, `src/app/api/run/lessons/route.ts`, `src/lib/intake/{serve,deps,rateLimit}.ts`, `tests/lessons.test.ts` |
| C5. LESSONS-1 | Written before any call (6b8446c), run twice (see Live runs), results with builder's notes and a table for the reviewer's rating | 6b8446c, 4775bf6 | `docs/evals/LESSONS-1.md`, `docs/evals/LESSONS-1-results.md`, `docs/evals/LESSONS-1-results-2.md`, `src/lib/eval/lessons.ts`, `scripts/eval.ts`, `tests/evalLessons.test.ts` |
| D. The report page | Yes. The last three steps are built: "Check the evidence" (code), "Write the lessons" and "Put the report together" (code). The page: export bar, contents list, sections 1 to 8, each claim with its quote and address when opened, readings marked, lessons with "Based on". Once the report is done the progress and the step details fold away behind titles. e2e: light, dark, 390 px, axe | 0c9000c | `src/lib/report/assemble.ts`, `src/app/run/[id]/{ReportView,RunView,VoiceList}.tsx`, `src/lib/run/{executors,steps,runner,types,api}.ts`, `src/lib/ai/ledger.ts`, `src/app/wording.ts`, `tests/report.test.ts`, `tests/reportRun.test.ts`, `tests/helpers/reportRun.ts`, `e2e/intake.e2e.ts` |
| E1. JSON | Yes. A file with `app`, `version` and the report; "Open a saved report" on the start page checks it with a zod schema (a compile-time check keeps the schema and the `Report` type together) and refuses a file that is too big, is not JSON, is not ours, is from another version or is damaged, each with a sentence. A round trip test and four refusals in the browser | 0c9000c | `src/lib/report/file.ts`, `src/app/start/OpenSaved.tsx`, `src/app/start/page.tsx`, `src/app/download.ts`, `tests/report.test.ts` |
| E2. Markdown | Yes. Headings, lists, links and quotes only; every claim is a link with its quote; same words as the page. A snapshot test | 0c9000c | `src/lib/report/markdown.ts`, `tests/__snapshots__/report.test.ts.snap` |
| E3. Print | Yes. A print stylesheet (the buttons and the contents list left out, light colours, no section broken across pages where it can be helped), every closed quote opened for the print and closed again after it, and every link shows its address as its text. e2e checks all three and writes a PDF | 0c9000c | `src/app/globals.css`, `src/app/run/[id]/ReportView.tsx`, `e2e/intake.e2e.ts` |
| F1, F2, F3 | **Not built.** Question 2 | | |
| G. Finish | verify and e2e green, branch pushed, not merged. `docs/PRD.md`, `docs/HANDOFF.md` and `docs/DECISIONS.md` brought up to date | the commit with this report | `docs/PRD.md`, `docs/HANDOFF.md`, `docs/DECISIONS.md`, this report; the last small change: the sentence that explains a reading now appears under the contents list and in the Markdown file |

Parts D and E are one commit, because the report page imports the exports; the checks for both ran together.

## Checks

- `npm run verify`: tsc OK; lint OK, 0 errors, 0 warnings; **824 tests in 41 files passed**; build OK.
- `npm run e2e`: **40 browser tests passed**: the 28 of RR-04 (changed to open the folded steps and to expect the last three steps done) and 12 new (3 tests in light and dark, desktop and 390 px): the finished report (eight sections, claims opening to words and address, the reading mark, the lessons and what they rest on, sources and limits, every link shows its address, axe, no sideways scroll, a reload asks for nothing); the downloads (JSON with version, Markdown, the file opening again on the start page without any step route being called, a text file, a foreign JSON file, a file of another version and a damaged file refused); and the print (buttons and contents left out, every quote opened and closed again, a PDF made).
- Tests never call the network or the AI. Live calls were made only by `npm run eval -- voice2` and `npm run eval -- lessons1`.

## Live runs

All on the free Groq account. No search key was set. No other paid or metered service.

### VOICE-2 (part B9): one run, the UK

| Model | Calls | Prompt | Answer | Total | Cap |
|---|---|---|---|---|---|
| `openai/gpt-oss-20b` | 9 | 7,926 | 4,399 | 12,325 | 22,000 |

Time: 151.7 s. The other models were given no allowance and were not called.

| Market | Apps used | Bar 1: no wrong app | Competitors with counts | Bar 2 (3 or more) | Example quotes | Not found | Bar 3 | Texts to tag | Untagged | Bar 4 (5% or less) |
|---|---|---|---|---|---|---|---|---|---|---|
| UK | 2 | for the reviewer (the builder reads it as met) | 3 of 5 | PASS | 48 | 0 | PASS | 130 | 0 (0.0%) | PASS |

- **Bar 1:** the apps are "Xero Accounting for business" (Xero Ltd) and "FreeAgent Mobile Accounting" (FreeAgent Central Ltd), each with a seller matched by its web address. QuickBooks, Sage and KashFlow had no app that is clearly theirs, as in VOICE-1; the apps the search passed over are listed in the results file.
- **The 30 tagged texts** (fixed seed) are in the results file with a column for the reviewer. I did not judge them, so this run does **not** show that the new sentence ("a text that names no topic is other") made the tags better.
- Two comment groups took 57 seconds each while the others took 0.4 to 1.3 seconds; I do not know why (most likely the AI service waiting). Both finished.
- The UK now fits its cap: 130 texts tagged for 12,325 tokens (95 a text), against 164 of 230 left untagged in VOICE-1 when the cap ran out.
- One run; the bars were not changed.

### LESSONS-1 (part C5): two runs

| Run | Market | Model | Calls | Prompt | Answer | Total | Time |
|---|---|---|---|---|---|---|---|
| 1 | US | `qwen/qwen3.8-27b` | 3 | 7,645 | 6,919 | 14,564 | 125.2 s |
| 1 | India | `qwen/qwen3.8-27b` | 0 | 0 | 0 | 0 | 136.1 s (waited, then gave up) |
| 2 (India only) | India | `qwen/qwen3.8-27b` | 1 | 1,932 | 3,312 | 5,244 | 37.8 s |
| | Both runs | | 4 | | | **19,808 of 40,000** | |

Why two runs: in run 1 India met Groq's per-minute limit for Qwen (8,000 tokens a minute); the client waited 10 seconds eight times and gave up, and the script did not wait and ask again as `LESSONS-1.md` says it does. That is a fault in the script, so I fixed it, added the market as an argument and ran India alone. In run 2 the client waited twice for 10 seconds and the call went through. The bars were not changed.

| Market | Entries given (claims and counted numbers) | Lessons shown | Bar 1 (5 or more) | Bar 2 (cite 2 or more valid ids, rule 7) | Written by the AI | Dropped | Bar 3 (30% or less) | Bar 4 |
|---|---|---|---|---|---|---|---|---|
| US | 46 | 10 | PASS | PASS | 13 | 3 (23.1%) | PASS | for the reviewer |
| India | 33 | 10 | PASS | PASS | 10 | 0 (0.0%) | PASS | for the reviewer |

- **The US dropped 3:** two cited fewer than 2 ids, and one wrote a price (15) that none of its cited entries writes: rule 7 working as meant.
- **2 of the 10 US lessons cite a reading** and carry the mark on the page.
- **Bar 2 was read again by code apart from the step's own** (`recheckLesson`), as the round file asks. It reads digits only, and none of the shown US lessons contains a spelled-out number from two to ten. I have not counted that for India.
- **The US call took 125 seconds for 3 calls** because the free allowance is 8,000 tokens a minute. The route allows 120 seconds for up to two calls; see limits below.
- **The players and what is changing** are in the results files with their ids; nothing was dropped from the summary.

## Screenshots

Saved in `screenshots/rr-05/` (not committed; the folder is ignored). Each is taken on desktop (1280) and phone (390), in light and dark, so 4 files each:

- `report-top-*`: the top of the report page (export bar, reading note, contents list).
- `report-*`: the whole finished report with every quote closed. `report-opened-*`: the same with every quote opened (what the print shows).
- `report-print-*`: the report under print styles, as `.png` and as `.pdf` (the PDF is light whatever the screen is, so the four PDFs are alike).
- `open-saved-*`: the start page with "Open a saved report". `open-saved-refused-*`: a refused file with its sentence.
- `report-from-file-*`: a report opened from a saved file.

## New wording (DRAFT)

Every sentence below is new in this round and is DRAFT until the owner approves it. Text built from a name or number is shown with `{…}`. All of it is in `src/app/wording.ts` except where a file is named.

**The run page.**
- "Your report is ready." · "This report was opened from a saved file. Nothing in it was read or asked again." · "How the report was made" · "What each step found, in detail"

**Progress lines for the last three steps** (`src/lib/run/executors.ts`, `src/lib/report/lessons.ts`).
- "Checked {n} claim(s) against the saved pages and copies, and counted {m} number(s). {k} could not be found again and was/were set aside."
- "Writing the lessons"
- "{n} lesson(s) kept. {n} lesson(s) dropped by the checks. Fewer than 5 passed the checks, so only those are shown." (and the notes below, when they apply)
- "A second ask for the lessons that failed the checks was not made: there was no time left." · "...: the free AI allowance was used up for the moment." · "The second ask for the lessons that failed the checks gave an answer that could not be used."
- "There is not enough evidence to write lessons: fewer than 2 claims or counted numbers were found."
- "The report is put together." · "Opened from a saved file." (`src/lib/report/file.ts`)

**From part B.**
- "The newest {n} of {m} reviews/comments were tagged."
- "The archive's copies changed while the history was being read. Try again." (`src/lib/history/find.ts`)
- "The AI left some texts of a group out of its answer, also when asked again, so those texts were left untagged." (`src/lib/voice/tag.ts`)

**The report page.**
- Contents and sections: "Contents" · "Market on one page" · "Positioning" · "Pricing ladder" · "Offer" · "How they sell" · "Customer voice" · "Lessons for you" · "Sources and limits" · "Report made on {date}." · "A reading is a fact whose words only partly state it: read it with care."
- Not built: "Not in this report yet." · "Reviews and comments are part of the full report only."
- Market: "The players" · "Leader" · "Challenger" · "Newcomer" · "Not enough evidence" · "A role is the AI's reading of the evidence. It is shown only when it cites a claim or a counted number." · "What is changing" · "Nothing could be said about what is changing from the evidence read." · "It rests on"
- Claims: "Reading" · "Show the words it rests on" · "Before:" · "After:" · "Read on {date}." · "A copy from the web archive." · "Counted by code"
- Positioning and pricing: "Audience" · "Promise" · "Not found on the pages read." · "Changes over time" · "No change was found." · "Plans and prices, as published" · "No plan with a price was found on the pages read." · "Prices are shown in the currency the page uses. Nothing is converted." · "Free plan" · "Free trial" · "Shown on the pages read." · "Price and plan changes, with dates"
- Lessons: "Gap to take" · "Worth copying" · "Avoid" · "Suggested pitch" · "Suggested price" · "Each lesson cites at least 2 claims or counted numbers, and every number in it is written in one of them. Open one to see what it rests on." · "Based on" · "Rests on a reading" · "No lessons were written: there was not enough evidence." · "Only {n} lesson(s) passed the checks, so only it is / those are shown. Nothing was added to fill the list." · "{id} (not in this report)"
- Sources and limits: "Pages, copies and reviews read" · "web archive copy" · "What could not be read" · "Everything that was asked for could be read." · "What the checks set aside" · "{n} claim(s) was/were set aside by the checks." · "{n} lesson(s) was/were dropped by the checks." · "These lessons were not kept, and why." · "Tokens used by each model" · "No count of tokens by model is kept for this report." · "{model}: {n} call(s), {t} tokens ({p} in, {c} out)"
- Section 4 and 5 notes, shown only once those parts exist: "A grid of the features each competitor's own pages list." · "How each competitor sells, and which roles it is hiring for." (not shown in this round)

**Exports.**
- "Save or share this report" · "Download as JSON" · "Download as Markdown" · "Print or save as PDF" · "The JSON file holds the whole report and can be opened again on the start page. The Markdown file can be pasted into Notion or Google Docs. To make a PDF, print and choose Save as PDF."
- "Open a saved report" · "Choose a JSON file that you saved from a report." · "Saved report (JSON file)" · "Opening the file" · "The file could not be read. Choose a JSON file that you saved from a report."
- When a file is refused (`src/lib/report/file.ts`): "This file is too big to be a saved report." · "This file is not a saved report: it could not be read as JSON." · "This file is not a saved report from Rival Radar." · "This saved report is from another version ({n}). This page opens version 1." · "This saved report is damaged or has been changed by hand, so it was not opened. First problem: {where}: {why}."

**For the owner only** (the scripts and their results files): the VOICE-2 and LESSONS-1 headings, tables and builder's notes.

## Limits I set without you

The round file did not set these; each stays until a round says otherwise (they are in HANDOFF).

- **Lessons route:** 20 requests for each visitor in 10 minutes (`LESSONS_LIMIT`; a report needs one, and a few more for a step tried again); the route may run 120 seconds; the first call must be started within 70 seconds and a second ask only before 105 seconds; each call times out after 60 seconds; the answer is at most 3,500 tokens (3,000 for the second ask); at most 10 lessons.
- **If the second ask cannot be made** (no time, a busy allowance or an unusable answer), the lessons that already passed stand alone and the report says so; nothing is added.
- **The evidence shown to the AI is cut to about 12,000 characters** (a line is cut at a set length; the lines that cover the whole market come first, then one line at a time from each competitor in turn). The lessons cannot cite what was cut, and the report does not say how many entries were left out.
- **History limit raised from 30 to 120 requests in 10 minutes,** because a competitor now takes one request to plan and one for each pair asked about (at most 4), so 8 competitors take at most 40. A later request of one competitor must name a day within 3 days of now, or it is refused.
- **Rule 7 reads digits only.** A competitor's own name counts as part of a claim ("Tally.ERP 9"). Numbers in words ("two", "all three") are not read.
- **A saved report file is at most 20 MB** and only version 1 opens. A report opened from a file cannot be continued or run again.
- **Print:** the quotes are opened by a script on `beforeprint`. A browser that does not fire that event prints them closed (the JSON and Markdown files hold them all). I tested print in Chromium only.
- **A role in "The players" is shown only when it cites a claim or a counted number;** otherwise "Not enough evidence".
- **A report saved by an earlier round** does not write lessons or put a report together when opened (its last three steps are saved as "not built", which counts as done): start a new report.

## Questions

1. **For you to rate:** LESSONS-1 bar 4 (20 lessons, a column in each results file; bar: 7 of 10 specific in each market) and VOICE-2's bar 1 and 30 tagged texts. I rated none. If the lessons fail bar 4, the code checks are not the problem: they check ids and numbers, not whether a lesson is specific.
2. **Parts F1, F2 and F3 are not built. Why, and what I propose.** Each adds claims or counted numbers (a feature grid, open roles, the reviews of an app the founder picked). The lessons are written from a numbered list of claims and counts, and the report page cites by those ids. If a part adds entries after the lessons were written, the ids either move or the lessons never cite the new entries, and a founder's pick would also change the voice counts the lessons already cite. I did not want to ship that half-decided, and F2 and F3 could not be checked live this round. **Proposal for RR-06:** build F2 and F3 as steps before "Check the evidence", so that their claims get ids with the rest and the lessons are written from all of it; for F1, run "Check the evidence", "Write the lessons" and "Put the report together" again after the pick (one more Qwen call). **Is that the order you want, and do you want F1's re-run to cost a Qwen call?**
3. **Rule 7 checks numbers, not comparisons.** A lesson such as "the lowest paid tier among the competitors read" passes if its numbers are written in the cited claims, even though no cited entry says "lowest". Spelled-out numbers are also not read. A stricter check would send the lesson's claims to a second AI call (cost: about one more call of 2,000 to 3,000 tokens per lesson batch on `openai/gpt-oss-20b`). **Add it, or leave rule 7 as a floor and rely on your rating of bar 4?**
4. **"Free trial: Not found on the pages read." can stand beside a trial change found in the history** (an older copy showed a trial the page does not show today). It is true and each side shows its date, but it may read as a contradiction. **Leave it, or add a line "an older copy showed one" under the ladder entry?**
5. **No full report has been run end to end on live data,** so the 150,000-token cap is unchecked. From the live figures so far, 8 competitors would cost about 25,000 (facts) + 30,000 to 55,000 (history) + about 50,000 (tags, now at most 75 texts each at about 85 tokens) + 5,000 to 15,000 (lessons) + 2,500 (proposals), which is 112,000 to 148,000: tight. These are my estimates, not a measurement. **Run `npm run sample` for one real idea in RR-06 to measure it?**
6. **The progress and the step details fold away once the report is ready** (a reader can open them). I chose this so that the report is the page. **Is that right, or should the steps stay open?**
7. **The wording of "Pricing ladder", "Market on one page" and the five lesson kinds** is the PRD's and DRAFT; the other sentences are mine. Please read the list above.
