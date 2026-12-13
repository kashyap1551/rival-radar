# RR-12 report: the new India and UK samples published, a daily cap for free briefs, and a "Try again later" that waits

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** Parts A, B, C, D, E and F are done and pushed on `rr-12-publish`; nothing is merged. **No live AI call was made: 0 tokens, no network.** No stop condition of `docs/AUTOPILOT.md` was met. Four things are for you to decide, and none blocks the deploy (questions 1 to 4).

- **Published.** The new India report (76 claims, 8 lessons) and the new UK report (59 claims, 8 lessons) are now `public/samples/in-gst-billing.json` and `public/samples/uk-mtd-bookkeeping.json`. Bar 2 is still missed (India 10.2%, UK 15.7%); it is recorded, as you decided.
- **The e2e of the published samples passed:** 124 of 124, exit 0, including the repeated-lessons check on both reports. **The repeat check does not flag India's l1 and l8**, so your flag stands as a reading and the check cannot see it (see "The published samples").
- **Bar 2 as two numbers** is in the stats, the results files and DROPS-1, for all six saved full reports.
- **`BRIEFS_DAILY_CAP`** (default 10), a **greyed "Try again in {n} minutes"** when Groq's wait is known, and **the lines a refused claim cited** are built, with tests.
- **A correction of mine:** the README sentence in the pushed commit d1d1673 said a set-aside claim "is never shown". That is too strong: the step lists on the run page show a set-aside claim, labelled as set aside, with its reason; the finished report and its export only count them. The final commit of this round fixes the sentence. I did not rewrite the pushed commit.

## Parts

| Part | Done | Commits | Files |
|---|---|---|---|
| A. Records | Yes. The merge hash of #12 (`667d71ca73c39b0c53d5827fdbb61121dd3377fc`); the AI reviewer's ratings of the SAMPLES-4 lessons in the reviewer column (India 7 of 8, UK 8 of 8, both PASS, and the two flags); the decision to publish; your answers to the 11 questions of RR-11. Item 10 of DEPLOY.md's section 8 is marked confirmed, with the quote. One dated line each in DECISIONS | f568de2 | `docs/DECISIONS.md`, `docs/evals/SAMPLES-4-results.md`, `docs/rounds/RR-12.md` |
| A. Bar 2 as two numbers (answer 2) | Yes, for all six saved full reports | d1d1673 | `src/lib/samples/stats.ts`, `src/lib/samples/results.ts`, `src/lib/samples/drops.ts`, `docs/evals/DROPS-1.md`, `tests/drops.test.ts` |
| B. A daily cap for free briefs | Yes | 9dd8897 | `src/lib/intake/dailyCap.ts`, `src/lib/intake/serve.ts`, `src/lib/intake/deps.ts`, `src/lib/build/scan.ts`, `src/app/run/[id]/RunView.tsx`, `.env.local.example` (one line appended, never opened), `docs/DEPLOY.md`, `tests/intake.test.ts`, `tests/bundleScan.test.ts`, `tests/deploy.test.ts`, `e2e/intake.e2e.ts` |
| C. "Try again later" that waits | Yes | d7aa936 | `src/lib/run/runner.ts`, `src/lib/run/steps.ts`, `src/lib/run/types.ts`, `src/app/run/[id]/RunView.tsx`, `src/app/wording.ts`, `tests/waits.test.ts` (new), `e2e/intake.e2e.ts` |
| D. The lines a refused claim cited | Yes. Nothing shown to users changes | 06fbe69 | `src/lib/facts/lines.ts`, `src/lib/facts/types.ts`, `src/lib/facts/find.ts`, `src/lib/offer/find.ts`, `src/lib/history/types.ts`, `src/lib/history/judge.ts`, `src/lib/history/find.ts`, `tests/facts.test.ts`, `tests/offer.test.ts`, `tests/history.test.ts` |
| E. The samples | Yes. Both reports published, e2e passed, screenshots taken, README's sample paragraph updated | f73c329 | `public/samples/in-gst-billing.json`, `public/samples/uk-mtd-bookkeeping.json`, `docs/DECISIONS.md`, `docs/HANDOFF.md`, `docs/PRD.md`, `README.md` |
| F. Finish | Yes: verify and e2e read directly; PRD, HANDOFF and DECISIONS up to date; pushed; not merged | the commit with this report | `docs/rounds/RR-12-report.md`, `README.md` |

Cut order: nothing was cut. Commits carry no `Co-Authored-By` trailer, as the round says.

## What changed

- **B, the day's number of free briefs.** `BRIEFS_DAILY_CAP` (a whole number, default 10, `0` stops free briefs, anything else is 10) counts free briefs in the server's memory for the UTC day, by its own counter apart from `REPORTS_DAILY_CAP`'s. A brief is counted when its first step has worked. Over the number, `propose` answers 429 with "Today's free briefs are used up. Try again tomorrow, or open a sample report." and the page shows the link to the samples beside it. The name is in the example settings file (a line with a short comment, appended with `printf >>`), in the bundle scan's list of names (it is not a secret, and has no place in a served file) and in DEPLOY.md's table. **One thing differs from "like `REPORTS_DAILY_CAP`" on purpose** (question 2): the number is asked of every free brief that reaches the first step, whatever `usedTokens` says, because the browser sends that number and a visitor could send 1.
- **C, a button that waits.** A step stopped for now with a wait that the server named (Groq's `retryAfterMs`, the only answer that names one) keeps `retryAt` (the time it stopped plus the wait, at most a day) in its saved state, so a reload keeps it. The page greys that step's button and says "Try again in {n} seconds, minutes or hours" until the wait is over (rounded up, so it never says too soon), then it reads "Try again later" and works. The code field's "Carry on" does not try a step again before its wait is over. When no wait is named (the day's numbers, a lock, a limit for a visitor, a host's 429) nothing is kept and the button works at once, as before. The lock's `Retry-After` and a visitor limit's wait are not used here, because the round names Groq's (question 3).
- **D, the cited lines.** The record of a refused claim keeps the lines it cited: `Dropped.cited` (facts and features: `[first, last]`, the smaller first) and `RefusedChange.cited` (history: the lines of the older and the newer copy), for a refusal by a rule, by the verifier and by the support check. A test shows that from the record and the pages a later check can tell a line past the pages from two lines on two pages. The saved runs of DROPS-1 were made before this and have none, so the two "lines not found" drops of DROPS-1 stay unexplained until a later run.
- **Bar 2 as two numbers (answer 2).** The bar is unchanged: the share of all dropped claims, at most 10%. Beside it every results file now gives two numbers: claims **refused by the plan rules** (`plan_not_in_quote`: the plan a claim names is not in its quote; `plan_not_named`: a plan claim names none; the same two reasons in the facts, history and features steps) and **every other drop**. They are counted by code from the run and from the list of drops, and the file refuses to be written if the two counts differ.

## Bar 2 as two numbers, for all six saved full reports

| Report | Written | Refused by the plan rules | Share | Every other drop | Share | All dropped | Share | Bar 2 |
|---|---|---|---|---|---|---|---|---|
| US (first run, SAMPLES-1) | 60 | 5 | 8.3% | 4 | 6.7% | 9 | 15.0% | FAIL |
| US (newest run) | 67 | 5 | 7.5% | 3 | 4.5% | 8 | 11.9% | FAIL |
| India (first run, SAMPLES-1) | 77 | 1 | 1.3% | 2 | 2.6% | 3 | 3.9% | pass |
| India (newest run, **now published**) | 98 | 4 | 4.1% | 6 | 6.1% | 10 | 10.2% | FAIL |
| UK (first run, SAMPLES-1) | 86 | 12 | 14.0% | 5 | 5.8% | 17 | 19.8% | FAIL |
| UK (newest run, **now published**) | 70 | 6 | 8.6% | 5 | 7.1% | 11 | 15.7% | FAIL |

Reading it: for the two published reports, the plan rules alone are 4.1% (India) and 8.6% (UK) of what the AI wrote, and every other drop is 6.1% and 7.1%. For both reports each number alone is under 10%; only their sum is over it. The first runs were made before the fixes of RR-07 to RR-09, so they are shown only because the round asks for old and new. Counted by code, the plan rules refused **10 of the 21** drops of the two new reports; DROPS-1's own reading called **7 of the 21** "a wrong plan's name" (question 1).

## The published samples

| | India (GST billing) | UK (Making Tax Digital) |
|---|---|---|
| File | `public/samples/in-gst-billing.json` | `public/samples/uk-mtd-bookkeeping.json` |
| Claims, lessons | 76, 8 (replaces 50 claims, 6 December) | 59, 8 (replaces 60 claims) |
| Bars printed by the command | quotes true, tokens, time and lessons check true; **bar 2 missed (10.2%)** | the same; **bar 2 missed (15.7%)** |
| How it was made | from the saved run in `.cache/samples/`, which was complete; **no AI call**. The token and time lines the command printed (139,806 tokens, 14 min 44 s; 87,540 tokens, 11 min 48 s) are the saved totals of the earlier live runs | the same |
| Personal data and keys | a scan of the file found no email address and no key shape; the long digit runs are Wayback Machine times and App Store review ids | the same |

**The e2e on the production build** (`next build`, `next start`, no keys, an invented access code): **124 tests passed in 5.0 minutes, exit 0, none failed or skipped**, read from the log. The ones about the samples:

- **The repeated-lessons check** (`e2e/rr08.e2e.ts`, which runs `dropRepeats` and opens each report): **8 of 8 passed**, for both reports, desktop and phone, light and dark.
- **Each published sample opens as it is served** (`e2e/public.e2e.ts`, the US sample and the two new ones, no request to a step route): **12 of 12 passed.**
- **India's l1 and l8.** The check did **not** fail on them, so there is nothing to report as a failure, and I did not change the report by hand. It does not see them because of how it is written: `dropRepeats` drops a lesson only when **every** id it cites is cited by another lesson **of the same kind**. India's l1 is a "gap" (cites n013, c012) and l8 is an "avoid" (cites n013, c019): different kinds, and each has an id the other lacks. Your flag (both rest on n013, the e-way bill that can be made on a phone but not printed) stands as a reading. Both lessons are in the published report. Question 4.
- **The UK's l1 and l2** (your flag: what competitors lack, an inference from absence) are in the published report and carry the page's "Reading" mark, which the page explains as "A second check found that the entries it cites only partly state it, or could not be made: read it with care." I did not change them.
- **Screenshots**, desktop and phone, light and dark, of both reports: `screenshots/rr-12/published-<id>-<project>-<theme>.png` (as served) and `screenshots/rr-12/sample-<id>-<project>-<theme>.png` (the page with the checks of RR-08), 16 files, plus the new button and the brief's cap (`wait-greyed-*`, `wait-over-*`, `briefs-cap-*`, 12 files). The folder is not kept in git. The full-page images are very tall (the phone image of India is 390 by 26,426 pixels). I looked at a cut of the middle of the phone image of India: the customer-voice counts (for example "Missing features: 8 of 50, 2 of 8 at 1 or 2 stars (25%)") and each quote with its link to the review are drawn.

## The tests

| Check | Result |
|---|---|
| `npm run verify` | **exit 0**, run again after the reports were published: tsc OK, lint 0 errors 0 warnings, **1,172 tests in 63 files** (RR-11 ended at 1,151 in 62), build OK, bundle OK 166 files |
| `npm run e2e` | **exit 0**: **124 tests passed** in 5.0 minutes (RR-11 ended at 116: 4 new in part B for the brief's cap, 4 new in part C for the greyed button, which uses Playwright's fake clock; desktop and phone, light and dark), run after the reports were published |
| New unit tests | `tests/waits.test.ts` (new: the stored wait, the words of the button, `waitLeftMs`), a brief-cap suite in `tests/intake.test.ts`, the cited lines in `tests/facts.test.ts`, `tests/offer.test.ts` and `tests/history.test.ts`, bar 2's two numbers in `tests/drops.test.ts`, the new setting in `tests/bundleScan.test.ts` and `docs/DEPLOY.md` in `tests/deploy.test.ts` |
| No network, no AI | The tests block the network (`tests/setup/networkGuard.ts`). The e2e server has no key. `npm run sample -- drops1` and the two `--publish` commands read saved runs. Tokens used this round: **0** |

What the tests do **not** show: the greyed button is tested on the real page with a fake clock, but a real Groq wait has not been met on a deployed server; the day's numbers are tested in one process, and how they behave across several servers is not exact (DEPLOY.md, section 7).

## The DRAFT sentences

New wording, plain English, sentence case, no emoji. The first is the sentence of the round file, used as given.

1. "Today's free briefs are used up. Try again tomorrow, or open a sample report." (the day's number of free briefs)
2. Button, while a wait that the server named is not over: "Try again in {n} seconds", "Try again in {n} minutes" or "Try again in {n} hours" ("1 second", "1 minute" and "1 hour" in the singular). Under a minute it counts seconds; up to 90 minutes, minutes; then hours; always rounded up. When the wait is over it says "Try again later", as before.
3. README, the sample paragraph: "The US sample was made on 6 December 2026, after the fixes of the round RR-07; the India and UK samples were made again on 7 December 2026, after the fixes of RR-07 to RR-10, and replaced the first ones. Each run is recorded in the results files, with its misses next to its passes. The finished report says how many claims the checks set aside and does not show them."

## DEPLOY.md's steps, as they stand now

`docs/DEPLOY.md` is brought up to date for this round: `BRIEFS_DAILY_CAP` is in the table of settings (optional, default 10, kept in memory, not a secret); step 7 now also names "Today's free briefs are used up."; section 7 says that the button waits when Groq named the wait; item 10 of section 8 is **CONFIRMED** with your quote ("to prevent IP spoofing", https://vercel.com/docs/headers/request-headers, read by you on 2026-12-07); the limit of the in-memory numbers is stated plainly, and says **the access code is the guard**. The nine steps are the same in number and in order as in RR-11.

| Step | What you do | You are done when | Tell the reviewer |
|---|---|---|---|
| 1 | Make the access code: in Terminal, `openssl rand -base64 32`. Put it in your password manager. (Section 0.2) | The code is saved in your password manager | "Code made" (never the code itself) |
| 2 | Open `kashyap1551/rival-radar` on GitHub and check that it sits under your own account, not an organization. (Section 0.3) | You can see your own name in the address | "Repository is mine" |
| 3 | Sign in at vercel.com with GitHub. Choose "New Project" and import `rival-radar`. Leave everything it detects alone, and **do not press Deploy yet**. (Section 1, items 1 to 4) | The configure page is open and says Next.js | The framework name it shows |
| 4 | On that page add `GROQ_API_KEY`, `ACCESS_CODE` and, only if you want it, `TAVILY_API_KEY`, each for **Production only**, each hidden after saving. Type each value yourself. The Groq key is in `.env.local` on your computer. (Section 2) | All the names are in the list and none shows its value | The names you added, and what the dashboard calls the "hide the value" option (Secret or Sensitive) |
| 5 | Press Deploy. When it finishes, open the build log and find the Node.js version it prints. (Sections 1 and 5) | The build is green and you have the address | The address, and the Node version (22 or 24 is fine; if it is not, stop) |
| 6 | Check 1 and check 2 of section 6: the home page, then the three samples. | Each one opens | What you saw, in light and dark and on your phone |
| 7 | Check 3 of section 6: a free brief, with no code. | It ends in a report, or says "Today's free capacity is used up." or "Today's free briefs are used up." | The total time and any step that said "Stopped for now" or offered "Try again later" |
| 8 | Check 4 of section 6: a full report, with the code. Pick one country. It takes 10 to 13 minutes. | It ends in a report, or stops with a message that names the step and the model's allowance, keeps what was done and offers "Try again later" (or says "Today's free reports are used up." when the day's number is reached) | The total time, the time of "Read their history" and "Find the facts", any 504 or "Try again later" |
| 9 | Check 5 of section 6: find the function logs in the dashboard, if any step failed. | You know where the logs are, or that they are not where the page says | The step and the message |

Still **NOT CONFIRMED** (section 8, items 1 to 9): where Fluid Compute's switch is, which Node version Vercel picks, what the dashboard calls the option that hides a value, whether a fork's pull request gets a preview, whether Hobby may carry a commercial product, whether `iad1` is the best region, where the function logs are, how long each step takes on Vercel (nothing was measured there), and that the import page gives only "select a repo, and click Deploy". Steps 5 to 9 are where the first of these are answered.

## Questions for you

1. **Which number is "refused for a wrong plan"?** Counted by code, the plan rules refused **10 of the 21** drops of the two new reports (India 4 of 10, UK 6 of 11); DROPS-1's reading called **7 of the 21** "a wrong plan's name". The other 3 are layouts that no rule fits but that the same two reasons refuse (a billing period named as a plan, a price change whose new price stands alone on its line). I used the count by code as the first number, because every number is counted by code and a reading is the builder's, and I kept the reading beside it in DROPS-1. **Recommendation: keep the count by code.** If you want the first number to be "a wrong plan's name" only, it needs a person's reading of every drop, which the code cannot do.
2. **The brief cap ignores `usedTokens`.** For `REPORTS_DAILY_CAP` a report that is going on is never cut off, and the browser's `usedTokens` tells the server whether it has begun. For a free brief, a visitor who sent `usedTokens: 1` on a first request would then never be counted, so I count every free brief that reaches the first step. Nothing that is going on is cut off: a brief's first step is asked once. A brief is counted when its first step has worked, so a first step that fails is not counted, and a retry of it counts once when it works. **Recommendation: keep it.**
3. **Should a lock and a visitor limit also grey the button?** The server sends `Retry-After` with a lock (15 minutes) and with a limit for a visitor, but the round names only Groq's wait, so those buttons work at once and are refused again. **Recommendation: leave it** until the first deploy shows whether anyone presses the button in a lock; it is a small change if you want it.
4. **Should the repeat check also see a point repeated across kinds?** India's l1 and l8 (a gap and an avoid, both resting on n013) pass the check as it is written, by design: it drops a lesson only when all its ids are covered by one lesson of the same kind. A wider rule (drop the later lesson when it shares a claim id with an earlier one) would also drop lessons that cite one popular complaint for two honest reasons, and on India it would remove l8 and perhaps others. I did not build it and did not change the published report. **Recommendation: leave it**, as you flagged it and did not fail it, and the rule is easy to judge on the next sample.
5. **Bar 2 still fails for both published reports.** India 10.2% (4.1% by the plan rules, 6.1% the rest), UK 15.7% (8.6% and 7.1%). It is recorded and not hidden, as you decided. The page says how many claims were set aside; the finished report does not show them. Nothing to do unless you want the bar or the rules looked at again.
6. **A permission note.** Once, a single command that wrote the part A records and also named `.env.local.example` was refused by the permission layer. I did not look for another way around it: I redid part A without that file and committed it. Later, a plain `printf ... >> .env.local.example` and a plain `git add .env.local.example` were allowed, so the file was committed in part B. I never opened or printed it. If you want that file handled differently, say so.
