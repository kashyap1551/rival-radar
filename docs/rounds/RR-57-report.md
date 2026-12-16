# RR-57 report: every number true

Overnight queue of 16 December 2026, round 4 of 5. Branch `overnight-1216`. Written after the work. No AI call, no network, no key.

## Count

| Document | Lines with a digit | Lines that hold a number to check | The rest |
|---|---|---|---|
| `README.md` | 27 | 23 | 4 lines with only a date, a round id or a link |
| `docs/PRD.md` | 109 | 50 | 59 lines with only a heading number, a round id, a date or a table index |
| `private/CASE-STUDY-SITE.md` | 10 | 8 | 2 (a link, a picture name) |

Every one of the 81 lines is in a row below, alone or in a named group. Verdicts: **true** (found at its source and equal), **fixed**, **dated** (a measurement of a stated day; true on that day), **plan** (an aim or a limit, checked against the code where the code decides it), **outside** (its source is another company's page or document; not re-read tonight).

## Fixed

| Where | Was | Now | Why |
|---|---|---|---|
| PRD section 7, "Fixes after the first samples (RR-07)": time estimates | "800 seconds for a full report and 290 for a free brief" | the same sentence, then: RR-14 set them again, 1,457 seconds for a full report of 6 competitors and 310 for a free brief of 3 | `src/lib/run/steps.ts`, summed: the old figures were replaced in RR-14 and the PRD still gave them as the estimates. |
| PRD section 1, goal | "in about 15 minutes" | kept as the aim, with what was measured: 10 to 14 minutes on the builder's computer (RR-06, `docs/rounds/RR-06-report.md`), about 25 minutes on the live site with 6 competitors (RR-14, `src/lib/run/steps.ts` comment) | the goal read as a fact; it was not met on the live site. |
| Case study, bold line under "Four checks" | "The tag bar was never met" | "missed in all four ratings", then: a later rating of the same 30 texts on 13 December gave 26 right (bar 24), but the step had been tuned on those texts | `docs/evals/CLAUDE-1-results.md` (Groq: 26, pass) and the README, which already says 26. The two documents contradicted each other. |
| Case study, "What I do not know yet" | "Tags are 22 of 30 right at best" | "22 of 30 in the four ratings, and 26 of 30 in a later one on the same texts, which they were tuned on" | the same source. |

The case study is in `private/` (git ignores it) and was approved as written by the reviewer, an AI, on 15 December: the two changes are marked for the owner in `docs/MORNING.md`. The text before the change is in `private/CASE-STUDY-SITE.before-RR-57.md`.

**Left for RR-58, on purpose:** the test counts. The README says "On 13 December 2026, 1,675 unit tests and 363 browser tests passed" (true on that day, from the RR-41 report) and the case study says "Today 1,737 unit tests and 374 browser tests pass" (true on 15 December, RR-51). Today's numbers are 1,792 unit tests; the browser tests are to be run three times in RR-58, and both lines are to be written from that.

**Not changed, and worth knowing:** the case study says the sample reports dropped 11.9%, 10.2% and 15.7% of claims. Those are the shares measured in each sample's run (`docs/evals/DROPS-1.md`) and they are right. The published samples now show 8, 15 and 16 dropped claims, because RR-45 and RR-46 took more claims out afterwards; the shares were not measured again.

## Table

### README

| Line | Number | Source | Verdict |
|---|---|---|---|
| 13 | "of 5 competitors, only 2 (US), 2 (India) and 1 (UK)" can stand on the price scale | `positioningOf` run on the three published samples: 5, 5, 5 points; 2, 2, 1 placed. Now a test (`tests/documentNumbers.test.ts`). | true |
| 23 | "counted at least 3 times" | the openings rule, `docs/evals/CLAUDE-1.md` and `src/lib/battlecards` | true |
| 25, 31 | Claude Sonnet 5.5, Haiku 5.5, Groq for tagging | `src/lib/ai/models.ts` | true |
| 29 to 37 | The table: 17.9% (10 of 56), 15.9% (10 of 63), 6.5% (3 of 46); 5, 9, 10 of 10 lessons; 6, 12, 11 of 12; 26, 23, 27 of 30; 0 of 94; bars 10%, 7 of 10, 24 of 30, 0 | `docs/evals/CLAUDE-1-results.md`, every cell | true, dated 13 December |
| 33, 34 | "13 December 2026", "one run" | same file | true |
| 35 to 37 | the prose after the table: AI reviewer, "a difference of one or two" | same file | true |
| 41 | "10 requests", "2 competitors", "10 claims kept and 1 dropped, 9 lessons, 2 battlecards with 24 lines, 3 openings", "$0.043" | `docs/rounds/RR-40-report.md` lines 7 and 97 ($0.0426) | true, dated 13 December |
| 60, 61 | Mermaid flow: "at least 2 entries", "at most 30 words", "One rewrite is asked for", "two copies", "two years" | `src/lib/report/lessons.ts` (cite 2), `src/lib/brief/verdict.ts`, `src/lib/history/copies.ts` (`COPY_YEARS` 2), the rewrite in `lessons.ts` | true |
| 81, 82 | "Claude Haiku 5.5", "Claude Sonnet 5.5" | models.ts | true |
| 105, 112 to 114 | "about 4 full reports and 10 free briefs a day" | `src/lib/intake/dailyCap.ts` (4 and 10); now a test | true |
| 113 | "1,675 unit tests and 363 browser tests" on 13 December; "two clicks", "0.3 seconds" on 9 December | `docs/rounds/RR-41-report.md` 49 and 50; `RR-26-report.md` 34 | dated; to be written from today's numbers in RR-58 |
| 112 | "22 of 30 right at first and 26 of 30", "the bar was 24" | `docs/DECISIONS.md` (RR-09) and `CLAUDE-1-results.md` | true |
| 70 to 72 | "30 days", "2 years" in the quotes from Anthropic, "read on 13 December 2026" | Anthropic's pages | outside; quoted and dated |

### PRD (by line)

| Line(s) | Numbers | Source | Verdict |
|---|---|---|---|
| 6 | 5 to 8 competitors; about 15 minutes | `CONFIRM_RANGE` (5 to 8); measured times above | true / fixed (see above) |
| 13 | 3 sample reports | `public/samples` | true |
| 14 | 20 to 600 characters; 3 countries | `IDEA_MIN`, `IDEA_MAX`; `Country` | true (test) |
| 15 | up to 8; 2 or 3 search terms; first 15 apps; fewer than 5 or 3 pass | `PROPOSE_COUNT` 8; `prompts.ts` ("2 or 3"); `KEEP_CANDIDATES` 15; `ENOUGH_PASSING` | true |
| 20 | $29 once, $49 a month | `PLANS` in `src/app/wording.ts` | true (test) |
| 24 | 3 competitors; defaults 4, 10, 20 | `CONFIRM_RANGE.brief`; `dailyCap.ts` | true (test) |
| 33 | at least 2 competitors had features | `evidence.ts` line 244 | true |
| 35 | 1- and 2-star; 2 example quotes; 100 reviews; 50 comments; groups of 25 and 15 | `EXAMPLES_PER_TOPIC` 2; `MAX_REVIEWS` 100; `MAX_COMMENTS` 50; `TAGGING.batchSize` | true (test) |
| 36 | 5 to 10 lessons; at least 2 claim ids | `LESSONS_STEP` minimum 5, count 10; `lessons.ts` 205 | true (test) |
| 42, 43 | 1 request a second; 10 s timeout; one snapshot a quarter for 2 years | `website.ts` 94 and 95; `wayback.ts`; `COPY_INTERVAL_MONTHS` 3, `COPY_YEARS` 2 | true |
| 44 | 500 reviews, 10 pages of 50; 100 in total | `MAX_REVIEWS` 500, `REVIEWS_PER_PAGE` 50; `voice/read.ts` | true |
| 45 | 50 comments, last 2 years | `MAX_COMMENTS`, `COMMENT_YEARS` | true |
| 46 | Tavily 1,000 credits a month | Tavily's terms | outside |
| 47, 129, 130, 157 | G2 and the like; round ids; "R3" is a label | none | not numbers |
| 50 | Groq limits: 30 a minute, 1,000 a day, 8,000 tokens a minute, 200,000 a day | Groq's documentation, read 6 December | outside, dated |
| 58 to 63 | Artificial Analysis: 20 against 4; 71% against 13%; 1430 against 618; model names | the Artificial Analysis site, read 6 December | outside, dated |
| 67 | 429 | the HTTP status for "too many requests" | not a claim |
| 69 | 150,000 tokens, 25 minutes; 30,000, 5; about 4 full reports a day; 200,000 a day; 78,383, 82,158, 108,911; 10 to 13 minutes; 119,000, 93,000, 57,000; 25,702 in 5 min 26 s | `TOKEN_CAP`, `MINUTE_BAR`; `DEFAULT_REPORTS_DAILY_CAP`; the tables of `RR-06-report.md` (sums 119,380; 93,015; 57,057) and `SAMPLES-1-results.md` | true; the free brief took 5 min 26 s, over its own 5 minutes, and the text says so |
| 73 | 60 and 300 seconds | `maxDuration` of the routes (60 for pages and address checks; 300 for history and facts; 120 and 180 for others, not claimed) | true |
| 74 | 40,000 characters of each page | `MAX_PAGE_CHARS` | true (test) |
| 75 | at most 4 pairs | `MAX_PAIRS_ASKED` | true (test) |
| 76 (no digit claim beyond) | at most 5 redirects; ports 80 and 443 | `MAX_REDIRECTS` 5 | true |
| 80 | 5 to 10 lessons; 2 ids; 20 MB at most | `MAX_REPORT_FILE_BYTES` 20 MiB | true |
| 81 | up to 12 features; first 7,000 characters; at most 60 roles | `MAX_FEATURES`, `CAREERS_SHOWN_CHARS`, `MAX_ROLES` | true (12 by test) |
| 83 | 3 lines, 60 characters; at least 5 texts, 2 most recent, 200 characters; 5 seconds, 10 seconds; 800 and 290 seconds | `NAME_LINES_UP`, `HEADING_CHARS`; `EXAMPLE_TOPIC_MIN`, `EXAMPLES_PER_TOPIC`, `EXAMPLE_CHARS`; `website.ts`; steps.ts | true except the times: fixed |
| 84 to 86 | VOICE-3 19, 9, 2; VOICE-4 22, 7, 1; bar 24 and 1; 3,188 of 3,500; 8 lessons in 7,896 tokens; 87,540 tokens in 11 min 48 s; 139,806 in 14 min 44 s; 15.7%, 10.2% | `DECISIONS.md`; `LESSONS-2-results.md` (3,188 appears three times; 7,896 line 40); `SAMPLES-4-results.md` lines 11 and 12 | true, dated 7 December |
| 88 | fewer than 5 comments give no counts | `day0/voice.ts` 61 | true |
| 93 | phone width 390 px | `playwright.config.ts` | true |
| 104 | 2 archived copies in a row; 300 characters | `MAX_QUOTE` 300 and the history rule | true |
| 110 | 100%; at most 10% dropped; 7 of 10 lessons | a target, not a result. Results: 100% of shown claims have a found quote (RR-00 onwards); dropped 11.9%, 10.2%, 15.7% (bar missed, recorded); lessons 7 of 8 and 8 of 8 (RR-12) | plan; the misses are on record in `docs/LIMITS.md` |
| 132 | 7 of 8 and 8 of 8 specific; default 10 | `docs/rounds/RR-12.md` 14 and 16; `dailyCap.ts` | true |
| 131 | ten wrong codes | `WRONG_CODES_BEFORE_LOCK` 10 | true (test) |
| 149 | at least 2 citations | `lessons.ts` | true |
| 1, 12, 25, 108, 114, 120, 126 and the like | "version 1", "RR-00" and table indexes | none | not numbers |

### Case study

| Line | Number | Source | Verdict |
|---|---|---|---|
| 27 | 20.0%; bar 10%; 62 quotes | `RR-00-report.md` 82 ("10 of 50 AI claims dropped (20.0%); 62 of 62 kept quotes found") | true |
| 28 | six prices on the wrong plan; 11.1% and 12.5% | `FACTS-2.md` 47; `FACTS-2-results.md` 9 and 10 | true |
| 29 | best of four ratings: 22 right, 1 wrong; bar 24 and at most 1 | SAMPLES-1 16 right; VOICE-3 19, 2 wrong; VOICE-4 22, 1 wrong (and the second rating, `SAMPLES-2`) | true; the later 26 is now said (fixed above) |
| 30 | 150,000 tokens, 25 minutes; 11.9%, 10.2%, 15.7% | `TOKEN_BAR`, `MINUTE_BAR`; `DROPS-1.md` 15, 16 and 86 | true (see "not changed") |
| 32, 47 | the tag bar; 22 of 30 | see above | fixed |
| 36 | four prices | `RR-45-report.md` 32 ("4 left out, all ClearTax GST") | true |
| 40 | two more | `RR-46-report.md`, the table of two items found (the third row is a page, not a claim) | true |
| 49 | about 4 full reports a day | `DEFAULT_REPORTS_DAILY_CAP` | true |
| 53 | 1,737 unit and 374 browser tests | `RR-51-report.md` 12 and 13 | dated 15 December; to be written from today's in RR-58 |

## Pass bars

| # | Bar | Result |
|---|---|---|
| 1 | Every number in the table | Met: 81 lines in 3 tables; the 65 other digit lines hold no claim (the script listing them is in the scratchpad and the rule is under "Count"). |
| 2 | Every difference fixed, old and new shown | Met: 4 fixes, shown above. |
| 3 | No change to a number its source supports; no wording change beyond the fix | Met: the PRD diff is 2 added parentheses; the case study diff is 2 lines. |
| 4 | Unchecked numbers listed with why | Met: Tavily, Groq limits, Artificial Analysis, Anthropic quotes, Vercel limit (outside, dated). The Vercel limit, 300 seconds, is the route setting that was checked. |
| 5 | A test for numbers the code decides | Met: `tests/documentNumbers.test.ts`, 12 tests: it fails when the PRD or README no longer matches a constant (idea length, caps, token caps, review and comment reads, page text, batch sizes, features, pairs, lessons, lock, plan prices, time estimates, price-map counts). |
| 6 | Case study corrected in place, owner told, nothing committed | Met. `git ls-files private` is empty. The site holds no copy in this repository. |
| 7 | No AI, no network; verify green | Met: see "Checks" below. |

## What I could not do

- Re-read Anthropic's, Groq's, Tavily's or Artificial Analysis's pages: their figures are dated and quoted, and re-reading them is a network call this night does not make. RR-58 checks every link, which is a different thing.
- Say that "1 request a second per site" holds in practice: it is the code's setting.

## Checks

`npm run verify`: tsc OK, lint 0 warnings, 107 files, 1,804 tests passed, build OK, bundle OK (180 files). No browser test was needed: only two documents, a test file and the private case study changed.
