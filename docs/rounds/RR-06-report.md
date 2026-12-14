# RR-06 report: the offer and how they sell, a lessons check, the free brief, the access code, the home and plans pages, and 3 sample reports

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status:** DONE for parts A to F. Everything is built, tested and pushed on `rr-06-public`; it is not merged. **Three live bars were missed, and the bars were not changed after the runs** (see "Live runs" and questions 1 and 2): bar 2 of SAMPLES-1 (at most 10% of claims dropped) for the US sample (15.0%) and the UK sample (19.8%), and the free brief's 5 minutes (5 min 26 s). The rest of the bars were met. Two things need the reviewer before the samples are shown to anyone: the US sample has no Gong in it (question 3), and the lessons and tags in the results file wait for the reviewer's rating (question 6).

- **The first full live runs of the whole pipeline were made, start to end.** Three full reports and one free brief ran the same steps as the report page, in one process on this computer. All four finished with a report. Tokens: 78,383 (US), 82,158 (India), 108,911 (UK) against the cap of 150,000; the free brief 25,702 against 30,000. Time: 10 min 21 s, 10 min 14 s and 13 min 22 s against 25 minutes; the free brief 5 min 26 s against 5 minutes.
- **Every shown claim has a found quote** (bar 1): 46 of 46, 44 of 44 and 54 of 54 claims found again in the page the run kept, and 8 of 8 in the free brief. 4, 6, 6 and 3 more claims rest on a web archive copy whose text the run does not keep; they are counted apart (`docs/evals/SAMPLES-1.md` says how, written before the run).
- **The offer and how they sell are built** as two steps before "Check the evidence" (F2 and F3), so their claims and counts get ids and the lessons can cite them. First live run of both: 29, 19 and 35 features, and 1, 21 and 9 open roles counted.
- **The lessons have a second check** (a small model says whether the entries a lesson cites state it). It ran in all four reports.
- **The access code is held in the page's memory only**, never stored. A reload asks for it again (question 4).
- **The free brief, the home page, the plans page and the sample reports exist.** The three samples are published in `public/samples/` and shown read-only; opening one calls no step route and uses no AI (tested in a real browser on the real files, light and dark, desktop and 390 px).
- **One network trouble:** in the first attempt of the US sample, 7 of 8 home pages did not answer within 10 seconds, so no competitor passed and the run stopped before its report. I started it again (`--again`); its 792 tokens are in the results. The second attempt also lost some competitors to the same slow network (question 3).
- **Checks:** `npm run verify` green (920 tests in 48 files; RR-05: 824 in 41); `npm run e2e` green (76 browser tests; RR-05: 40).

## Parts

| Part | Done | Commits | Files |
|---|---|---|---|
| A. Records | Yes. The merge hash of #6, the ratings of LESSONS-1 (US 8 of 10, India 10 of 10) and of VOICE-2 (21 right, 7 weak, 2 wrong), RR-05's wording approved, the answers to RR-05's questions: each a dated line in DECISIONS, and the ratings in the results files' reviewer columns | e45a8d3 | `docs/DECISIONS.md`, `docs/HANDOFF.md`, `docs/evals/LESSONS-1-results.md`, `docs/evals/LESSONS-1-results-2.md`, `docs/evals/VOICE-2-results.md`, `docs/rounds/RR-06.md`, `src/app/wording.ts`, `src/lib/run/executors.ts` |
| B3. The lessons check | Yes. After the code's checks, `openai/gpt-oss-20b` (a free brief: `openai/gpt-oss-120b`) gets each lesson with the entries it cites and says yes, partly or no. "No" drops the lesson and counts it; "partly", or no answer, shows it as a reading. A check that cannot be made (no time, cap, allowance, unusable answer) says so and shows every lesson as a reading. The "lowest paid tier" case is a test | 5af9e19 | `src/lib/report/lessonCheck.ts`, `src/lib/report/lessons.ts`, `tests/lessons.test.ts` |
| B4. Small samples | A count built on fewer than 10 texts carries "(only {n} texts)" in the evidence; the lessons are told never to draw a conclusion about a market from it | 5af9e19 | `src/lib/report/evidence.ts`, `src/lib/report/lessons.ts`, `tests/report.test.ts` |
| B5. A suggested price | In a "price" lesson only, one number that no cited entry writes may stand if it lies between two cited prices of the same currency and period; it is marked "Our suggestion". $15 between $10 and $19.99 is kept; $45 is dropped. Rule 7 is unchanged for everything else | 5af9e19 | `src/lib/report/lessons.ts`, `src/lib/report/types.ts`, `src/lib/report/file.ts`, `src/app/run/[id]/ReportView.tsx`, `src/lib/report/markdown.ts`, `tests/lessons.test.ts` |
| B6. The older copy | Under "Not found on the pages read" for a free plan or a free trial: "An older copy showed one ({date})." when the history has it | 5af9e19 | `src/lib/report/assemble.ts`, `src/app/run/[id]/ReportView.tsx`, `src/lib/report/markdown.ts` |
| B8. Tagging sentence | "Give only the topics the text itself names; most texts have one." added to the tagging instructions | 5af9e19 | `src/lib/day0/prompts.ts`, `tests/voiceCaps.test.ts` |
| C1. The offer (F2) | Yes. Step "Find their offer": one request for each competitor on `qwen/qwen3.8-27b`, which sees the saved pages with numbered lines and gives up to 12 features as a name, a sentence and the first and last line; code copies the quote and applies the rules of section 9; `openai/gpt-oss-20b` checks that the quote states the feature; the quote is looked for once more in the saved page when the evidence is checked. The grid marks "Only {name}'s pages list it" and never "only they have it". Full report only; the route refuses a request without the code | 1636ba9 | `src/lib/offer/*`, `src/app/api/run/offer/route.ts`, `src/lib/run/{types,steps,runner,api,executors,store,idb}.ts`, `src/lib/report/{evidence,assemble,types,file,markdown}.ts`, `src/app/run/[id]/ReportView.tsx`, `src/lib/intake/{serve,deps,rateLimit}.ts`, `src/lib/ai/models.ts`, tests |
| C2. How they sell (F3) | Yes. Step "Find how they sell": the careers page is found from the home page's links, then `/careers`, `/jobs` and `/about/careers` (the same robots.txt and address rules); `openai/gpt-oss-120b` gives at most 60 open roles with team and line; code finds the title in the line, copies the quote and counts the roles by team, each count with an id. How customers buy and whether a trial or demo is shown come from the facts. No careers page: it says so | 1636ba9 | `src/lib/selling/*`, `src/app/api/run/selling/route.ts` and the files above |
| C3. Evidence | Yes. Both feed `buildEvidence` (claims `c###`, counts `n###`), so the lessons can cite them | 1636ba9 | `src/lib/report/evidence.ts` |
| D1. The access code | Yes. Held in a variable of the open page, sent in a header with each request, never written to `sessionStorage`, `localStorage` or anywhere else; a code left by an older version is removed. A wrong code is refused with "That access code is not right." and the page asks again. The retry buttons wait while the page asks for the code | a20233e | `src/lib/run/access.ts`, `src/app/run/[id]/RunView.tsx`, `tests/accessMemory.test.ts`, `tests/accessMode.test.ts` |
| D2. The free brief | Yes. It was built in RR-01 to RR-05 (3 competitors, website and history, no reviews, `gpt-oss-120b` for every AI call, every check, 30,000 tokens). New here: the used-up sentence is one constant, and a stopped free brief offers "Read a sample report". The offer and how they sell are skipped in a brief, and their routes refuse it | a20233e | `src/lib/intake/{types,serve}.ts`, `src/app/run/[id]/RunView.tsx` |
| D3. The home page | Yes. Two sentences, "Start a free brief", "Read a sample report", and a field for the access code of a full report | a20233e | `src/app/page.tsx`, `src/app/HomeActions.tsx`, `src/app/wording.ts` |
| D4. The plans page | Yes. Free brief, Full report $29 once, Radar $49 a month, each marked "Planned"; no form, no payment | a20233e | `src/app/plans/page.tsx`, `src/app/wording.ts` |
| D5. Sample reports | Yes. `npm run sample -- <id>` runs the steps in one process (the browser's runner and the server routes' own code), saves after every change, continues after a stop, never switches model and writes `public/samples/<id>.json`; `-- brief` makes the free brief; `-- results` writes the results file. The site lists the samples and shows one read-only from its saved file | a20233e | `scripts/sample.ts`, `src/lib/samples/{list,stats,results}.ts`, `src/app/samples/*`, `package.json`, tests |
| E. Live | Yes. `docs/evals/SAMPLES-1.md` committed before any call; then the 3 samples, one free brief and the results; the 3 samples are in `public/samples/` | d17a2c6, 7b250f2 | `docs/evals/SAMPLES-1.md`, `docs/evals/SAMPLES-1-results.md`, `public/samples/*.json` |
| F. Finish | verify and e2e green, branch pushed, not merged. The careers note now names the three paths that are tried; the PRD, HANDOFF and DECISIONS are brought up to date | the commit with this report | `docs/PRD.md`, `docs/HANDOFF.md`, `docs/DECISIONS.md`, this report, `src/lib/selling/find.ts`, `src/lib/samples/results.ts`, tests |

Not cut: nothing from the cut order (F3, F2, the free brief's live run) was cut.

## Checks

- `npm run verify`: tsc OK; lint OK, 0 errors, 0 warnings; **920 tests in 48 files passed**; build OK.
- `npm run e2e`: **76 browser tests passed** (desktop 1280 and phone 390, light and dark): the 40 of RR-05 (changed so that a reload asks for the code again and a new tab types it), the offer and how-they-sell views, the home page and the code in memory, the plans page, the sample list, a sample opened from an answered address, each of the 3 published files opened as served (accessible, no sideways scroll, no step route called, with every quote opened), a missing, a broken and an unknown sample, and a free brief that meets the used-up sentence.
- Tests never call the network or the AI. Live calls were made only by `npm run sample`.

## Live runs

All on the free Groq account. No search key was used. No other paid or metered service. The runs ran on this computer, in one process, with the step routes' own code (no run went through Vercel). The ideas, the bars and the caps are in `docs/evals/SAMPLES-1.md`, committed before the first call (d17a2c6). Results, with the steps' tokens and seconds: `docs/evals/SAMPLES-1-results.md`.

### Tokens by model

| Run | `qwen/qwen3.8-27b` | `openai/gpt-oss-120b` | `openai/gpt-oss-20b` | Total | Cap | Time |
|---|---|---|---|---|---|---|
| US sample, first attempt (stopped before the report) | 0 | 792 | 0 | 792 | | 42 s |
| US sample (meeting notes for sales teams) | 39,208 | 18,772 | 20,403 | **78,383** | 150,000 | 10 min 21 s |
| India sample (GST billing) | 33,314 | 30,944 | 17,900 | **82,158** | 150,000 | 10 min 14 s |
| UK sample (Making Tax Digital) | 46,858 | 43,299 | 18,754 | **108,911** | 150,000 | 13 min 22 s |
| Free brief (US idea) | 0 | 25,702 | 0 | **25,702** | 30,000 | 5 min 26 s |
| **All** | 119,380 | 119,509 | 57,057 | **295,946** | | |

On the day, `openai/gpt-oss-120b` used about 60% of its free allowance (about 200,000 tokens a day) and `qwen/qwen3.8-27b` about 60%. No allowance ran out, so nothing was STOPPED by one. The free brief used only `openai/gpt-oss-120b` (checked by code in the results).

### The bars

| Run | 1. Found quotes | 2. At most 10% dropped | 3. Tokens | 4. Time | 5. Lessons check ran |
|---|---|---|---|---|---|
| US | PASS (46 of 46) | **FAIL, 9 of 60 (15.0%)** | PASS | PASS | PASS (yes 0, partly 9, no 1) |
| India | PASS (44 of 44) | PASS, 3 of 77 (3.9%) | PASS | PASS | PASS (yes 6, partly 0, no 4) |
| UK | PASS (54 of 54) | **FAIL, 17 of 86 (19.8%)** | PASS | PASS | PASS (yes 7, partly 0, no 2) |
| Free brief | PASS (8 of 8) | PASS, 1 of 12 (8.3%) | PASS | **FAIL, 5 min 26 s** | n/a |

- **Bar 2 (US, UK).** "Dropped" counts everything the checks took out of what the AI wrote: refused by code, support check "no", and set aside at "Check the evidence". By step: US facts 4 of 21, changes 3 of 7, features 2 of 31; UK facts 6 of 25, **changes 11 of 17**, features 0 of 35. The largest single cause is the plan rule in history: 9 of the UK's 11 refused changes and 3 of the US's 3 were "the plan's name is not in the quote". The share refused by code alone was 11.7% (US) and 17.4% (UK). This is the plan rule already named in HANDOFF (RR-03) and shown in HISTORY-1 and HISTORY-2; the live runs show it again at the size of a whole report. Question 1.
- **The free brief's time.** The history step read 3 competitors in 187 of its 326 seconds, which is the web archive's pace (one request a second, one copy for each quarter over two years). The lessons took 4 seconds. Question 2.
- **Bar 1 reading.** Of the claims shown, 4, 6, 6 and 3 are changes whose newer words stand on an archive copy; the run does not keep that text, so the check for them is the one the history step made when it copied the quote from a numbered line of the copy. This was set in the eval file before the runs.
- **The lessons check said "partly" to 9 of the 10 US lessons**, so every lesson of that report is shown with the reading mark. In the India and UK reports it said "yes" to 6 of 10 and 7 of 9. Question 5.
- **The offer and how they sell, first live run (no bar of their own):** features kept 29 / 19 / 35 (set aside 2 / 1 / 0); open roles counted 1 / 21 / 9 (careers pages read for 3 / 5 / 5 of 5 competitors). In the US report only 1 role was counted: of the 3 careers pages read, 2 gave no role to the AI (one of them is a job board of another site that the home page links to). I have not looked at why; a page built with scripts is the likely cause, and the report says "no open role found" for each competitor.
- **The first US attempt:** 7 of 8 proposals failed the home-page check with "no answer within 10 seconds" and 1 with "the site could not be reached"; no competitor passed, so the script stopped at the confirm step without a report. A test of the network by hand showed some hosts taking 6 to 20 seconds that minute. I started the run again; both attempts are in the results. In the second attempt 10 of the 16 proposals (Gong.io, ExecVision, Rewatch and others) again failed the same check for the same reason, so the 5 chosen were not the first 5 of the market (question 3).
- Bars were not changed after any result. Each run was made once, except the US sample's second attempt.

## Screenshots

Saved in `screenshots/rr-06/` (not committed; the folder is ignored). Each is taken on desktop (1280) and phone (390), in light and dark, so 4 files each:

- `home-*`, `plans-*`, `samples-*`: the home page, the plans page, the list of samples.
- `sample-*`: a sample opened from a fixture; `published-{id}-*`: each of the three published files, as the site serves them; `sample-missing-*`: a sample that is not published.
- `run-capacity-*`: a free brief that met the used-up sentence, with the link to the samples.
- `offer-*`, `selling-*`: the offer grid and how they sell, in a finished report.

## New wording (DRAFT)

Every sentence below is new in this round and is DRAFT until the owner approves it. The sentences that RR-05's report listed are approved (A4) and are not repeated. Text built from a name or number is shown with `{…}`. The home, plans and sample texts are in `src/app/wording.ts` (`HOME`, `PLANS`, `SAMPLES_VIEW`, `RUN.readSample`, `REPORT_VIEW`).

**Home page** (the two sentences under the name are the new wording of the page)
- Know who you are up against before you build.
- Describe your idea, and Rival Radar reads your competitors' websites, how their prices have moved and what their customers say, then shows the words behind every claim.
- Start a free brief
- Three competitors, their websites and how those changed. No code needed.
- Read a sample report
- Three finished reports on real markets. Opening one uses no AI and starts no work.
- Have an access code?
- With the owner's access code you get a full report on 5 to 8 competitors, with reviews, comments, their offer and who they are hiring.
- Access code · Start a full report · Enter your access code, or start a free brief. · See the planned plans

**Plans page**
- Plans · These are planned plans and planned prices. Nothing can be bought yet, and no payment is taken. · Planned · Planned prices may change before anything is sold.
- Free brief, Free: 3 competitors · Their websites today, and how those changed over two years · No reviews or comments · Open to anyone, while the day's free capacity lasts
- Full report, $29 once: 5 to 8 competitors · Everything in the free brief · App Store reviews and Hacker News comments, counted by code · Their offer, how they sell and who they are hiring · Lessons for you, each with the evidence it rests on
- Radar, $49 a month: Everything in the full report · A weekly re-check of the same competitors · What changed this week, with the words before and after
- Start a free brief · Read a sample report

**Sample reports**
- Sample reports · Three finished reports on real markets. They are read-only: opening one uses no AI and starts no work on the server. · Read this sample · Countries: {names}
- Meeting notes for sales teams (United States) · GST billing for small shops (India) · Making Tax Digital bookkeeping (United Kingdom), each with its idea in one sentence (`src/lib/samples/list.ts`)
- Opening the sample · This sample is not published yet. · This sample could not be opened.
- This is a sample report, made on {date}. It is not updated.
- All sample reports · Start your own free brief

**Free brief**
- Today's free capacity is used up. Read a sample report, or come back tomorrow. (the PRD's words)
- Read a sample report (the link under a stopped step)

**Offer and how they sell** (sections 4 and 5)
- Part of the full report only. · The offer is part of the full report only. · How they sell is part of the full report only.
- The features that each competitor's own product and pricing pages list. A dash means that the pages read do not list it. It does not mean that the product lacks it.
- No feature could be kept from the pages read. · Feature · Listed · Not listed on the pages read · Features that each competitor's pages list
- Only {name}'s pages list it · Marked only when at least 2 competitors had features to compare. The same feature may be named differently on another site.
- How each competitor sells: how a customer buys, whether its pages show a free trial or a demo, and the open roles on its careers page. The roles are counted by code.
- How they sell could not be read for any competitor. · How customers buy · Self-serve · Talk to sales · Both self-serve and talk to sales · Not found on the pages read. · Demo · Open roles by team · No careers page was read. · No open role was found on its careers page. · Show the roles and the words they rest on · Careers page
- No careers page was found. The links of the home page, /careers, /jobs and /about/careers were tried. · The careers page is long, so only its first part is kept. · The careers page was read, and the AI found no open role on it. · Reading the careers page took too long, so it was not used. · The careers page was not looked for, because the home page could not be read ({why}).

**Progress lines**
- Finding the offer: {name} ({n} of {total}). · Finding how they sell: {name} ({n} of {total}). · No page was read for this competitor, so there is no offer to read.
- Found {n} features for {n} competitors. {n} could not be kept and were set aside.
- Read the careers page of {n} competitors of {n} and counted {n} open roles.
- The AI gave {n} features; the first 12 were checked. · The AI gave {n} roles; the first 60 were checked, so the counts are of those.

**Lessons check and readings**
- Reading · A second check found that the entries it cites only partly state it, or could not be made: read it with care.
- Our suggestion · The price is our suggestion, between two prices that the lesson cites.
- An older copy showed one ({date}).
- (only {n} texts) after a count built on fewer than 10 texts.
- The entries it cites do not state it (the second check) · The check that the cited entries state each lesson gave an answer that could not be used, so every lesson is shown as a reading. · … was not made: there was no time left, so every lesson is shown as a reading. · … was not made: the token cap of this report would have been passed, so every lesson is shown as a reading. · … was not made: the free AI allowance was used up for the moment, so every lesson is shown as a reading.

## Questions

1. **Bar 2 failed for the US (15.0%) and the UK (19.8%).** I counted every drop, which is the stricter reading of "at most 10% of claims dropped" and was fixed before the runs; counting only refusals by code it is 11.7% and 17.4%, so the same two fail either way. Most of it is the plan rule in history (9 of the UK's 11 refused changes). Do you want (a) the plan rule changed in RR-07 (it asks that the plan's name stand in the quote together with the price), (b) the bar read as "of the claims that were shown or held", or (c) nothing, because every claim that is shown has its quote and the drops are the checks working? I recommend (a), as the UK's changes section lost 11 of 17. The three samples are published as they are; if you would rather show only samples that met every bar, deleting `public/samples/us-meeting-notes.json` and `public/samples/uk-mtd-bookkeeping.json` makes the site say "not published yet", and nothing else changes.
2. **The free brief took 5 min 26 s against 5 minutes**, 187 seconds of it reading the history of 3 competitors. Do you want (a) the limit set at 6 minutes (the PRD says 5), or (b) the brief to read fewer copies (one for each half-year, so about half the archive requests)? I recommend (b), because the time is the archive's pace and a brief is meant to be quick. The step estimate of 235 seconds for a brief is also too low (326 measured), and 950 seconds for a full report is high (614 to 802 measured); I left both as they are until you decide.
3. **The US sample has no Gong in it, and the competitors were chosen by the network of that minute.** Of its 16 proposals, 11 failed the home-page check, 10 of them with "no answer within 10 seconds" or "could not be reached" (Gong among them) and 1 because of its robots.txt; Gong passed in the free brief half an hour later. The sample took the first 5 that passed (Chorus, Fireflies AI, Otter Business, Avoma and Loop Notes+, an App Store find). `SAMPLES-1.md` says the choice is not redone to get a better report, so I did not run it again. Do you want it run again now that the network is better (`npm run sample -- us-meeting-notes --again`, about 78,000 tokens, free account, the first run kept in the results as an earlier attempt)? I recommend yes: a market page without its best-known competitor looks wrong, and the cause was the network, not the idea. Separately: the 10-second limit of the home-page check is from RR-01; should it be longer for the sample script only?
4. **The access code is in the page's memory only** (DECISIONS, part D1), as the round file says; RR-02's answer 2 had said `sessionStorage`. A reload of a full report that is still running asks for it again, and the Retry buttons wait for it. A finished report opens without it. Is the reload prompt acceptable for the owner's own use? If not, the only other place that is not storage is the URL, which I would not use.
5. **The lessons check said "partly" to 9 of the 10 US lessons**, so all of them carry the reading mark, while India and the UK got "yes" for 6 of 10 and 7 of 9. When almost every lesson of a report is a "reading", the mark stops telling readers which lessons to trust. Is `openai/gpt-oss-20b` too strict here, or are the US lessons really only partly stated by what they cite? The reviewer's rating of the lessons (the table in the results file) will show which; one fix would be to ask the check twice and keep the more favourable answer only when both agree, which doubles its small cost.
6. **For the reviewer: two tables in `docs/evals/SAMPLES-1-results.md` are left blank on purpose.** The 29 lessons (bar: 7 of 10 specific) and the 30 tagged texts (right, weak or wrong). I have not rated either.
7. **The sample ideas.** The round file names a UK Making Tax Digital idea as the third sample; PRD section 3 named AI lead-finding tools (Pipefinch's own market). I followed the round file and changed the PRD (DECISIONS records it). The third can be swapped by changing `src/lib/samples/list.ts` and `docs/evals/SAMPLES-1.md` and running that report.
8. **Self-set limits** (none was given): the offer route may run 180 seconds and how they sell 120, 12 features and 60 roles are read, and both routes are limited to 30 requests in 10 minutes for each visitor; the step estimates are 60 and 40 seconds. All in `src/lib/intake/rateLimit.ts`, `src/lib/offer/serve.ts`, `src/lib/selling/serve.ts` and `src/lib/run/steps.ts`; none was measured on Vercel (OWNER step, HANDOFF item 4).
9. **The grid matches features by their names only** (case, plural and punctuation ignored). Two names for one feature give two rows, and "Only {name}'s pages list it" can then be wrong. The page says so beside the mark. A model that groups synonyms would cost another call for each report; do you want it in RR-07?
