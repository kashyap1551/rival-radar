# RR-11 report: why the UK drops claims, and the site made ready to deploy

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** Parts A, B, C, D and E are done and pushed on `rr-11-deploy-ready`; nothing is merged. **No live AI call was made: 0 tokens, no network.** No stop condition of `docs/AUTOPILOT.md` was met. One thing for you to decide, and it is not a blocker: **no rule was changed for the UK's 15.7% and India's 10.2%** (question 1), because the one change that would help also shows wrong-plan prices again.

- **DROPS-1.** Every drop of the new UK (11 of 70) and India (10 of 98) reports has an id and a cause, from the saved runs. **No rule changed**; each cause is a known limit. Bar 2 is the same before and after, for all six saved full reports.
- **Part C.** The access code is the first line of all 11 step routes; ten wrong codes lock an address for 15 minutes; a build that holds a setting name or a key shape in a downloadable file fails `npm run verify`; a step stopped by the free allowance names itself, keeps what was done and offers "Try again later"; a server cap of full reports a day; a 404 page and an error page; e2e on the production build.
- **Part D.** The 16 lessons of the new India and UK reports are listed for you to rate, with id, kind and cited ids.
- **A mistake of mine to correct:** the commit message of C2 (`bd45468`) says the scan looks for "every secret value in the environment". It does not: it looks for the **names** of the settings and the **shape** of a Groq or Tavily key. I did not rewrite a pushed commit; the records and DEPLOY.md say what it does.

## Parts

| Part | Done | Commits | Files |
|---|---|---|---|
| A. Records | Yes. The merge hash of #11 (`9a4fcd4e8010a74a3711a947f9cf0cb9e9e3a744`) and the answers to the eight questions of RR-10, one dated line each | a1b4399 | `docs/DECISIONS.md`, the round file |
| B. DROPS-1 | Yes. All 21 drops by id and cause; the rule written first; the one candidate change measured on all six saved full reports and not built; bar 2 before and after | 8b508a0 | `docs/evals/DROPS-1.md`, `src/lib/samples/drops.ts`, `src/lib/samples/layout.ts`, `scripts/sample.ts` (`drops1`), `tests/drops.test.ts` |
| C1. The code first | Yes, all 11 routes, with the lock | 593eb63 | `src/lib/access/lockout.ts`, `src/lib/intake/serve.ts`, the other six `serve.ts` files, `src/lib/intake/deps.ts`, `tests/gate.test.ts` |
| C2. No key in the browser | Yes, as a fifth gate of `npm run verify` and a test of the running server | bd45468, 041b151 | `src/lib/build/scan.ts`, `scripts/scanBundle.ts`, `scripts/verifySummary.ts`, `tests/bundleScan.test.ts`, `e2e/rr11.e2e.ts` |
| C3. A stop for now | Yes | 593eb63 | `src/lib/run/api.ts`, `src/app/run/[id]/RunView.tsx`, `src/app/wording.ts`, `tests/stops.test.ts` |
| C4. The day's number | Yes | 593eb63 | `src/lib/intake/dailyCap.ts`, `src/lib/intake/serve.ts`, `tests/intake.test.ts` |
| C5. Error pages | Yes (built first in the cut order, so nothing was cut) | 0ea2272 | `src/app/not-found.tsx`, `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/ErrorPanel.tsx`, `tests/errorPages.test.ts` |
| C6. e2e on the production build | Yes | 041b151 | `e2e/rr11.e2e.ts`, `e2e/intake.e2e.ts` |
| D. The lessons for you | Yes | b9427a0 | `docs/evals/SAMPLES-4-results.md`, `src/lib/samples/results.ts`, `tests/samplesStats.test.ts` |
| E. Finish | Yes: verify and e2e read directly; PRD, HANDOFF, DECISIONS brought up to date; pushed; not merged | 3028d3b and the commit with this report | `docs/PRD.md`, `docs/HANDOFF.md`, `docs/DECISIONS.md`, `docs/DEPLOY.md`, this report |

Cut order: nothing was cut.

## DROPS-1, in numbers

From the saved runs only. The tables with every id are in `docs/evals/DROPS-1.md`.

| Report | Written by the AI | Dropped | Refused by a rule of the code | Support check said no | Lines not found | Share | Bar 2 |
|---|---|---|---|---|---|---|---|
| India (GST billing) | 98 | 10 | 4 | 4 | 2 | 10.2% | FAIL |
| UK (Making Tax Digital) | 70 | 11 | 8 | 3 | 0 | 15.7% | FAIL |

**The causes, 21 drops in all:**

- **7 are a wrong plan's name, which the check rightly refuses** (the fault FACTS-1 found): India's in-F5, in-F6 and in-F7 (Busy GST; the AI's name is 73 to 177 lines from the price, and the page's own name stands directly above it) and the UK's uk-F4 to uk-F7 (Xero; the AI's names are on no line of the page, and one word on a line of its own stands directly above each price).
- **7 are the support check saying the quote does not state the claim** (India in-F1, in-F2, in-F3, in-O1; UK uk-F1, uk-O1, uk-F9). I read each pair in the saved run: the quote states less than the claim. That is a reading of seven pairs, not a test.
- **7 are a layout that no rule fits:** two claims whose lines are not on one page (India in-F4, in-F8), a price change whose new price stands alone on its line (India in-H1), a "change" that is two labels of one page (UK uk-H1), a billing period named as a plan (UK uk-F2, uk-F3), and a quote too short to prove its claim (UK uk-F8).

**The rule, written before any change:** change a rule only if one change removes at least 3 drops and a test on all saved full reports shows no wrong fact comes back (FACTS-1's wrong-plan prices stay refused). **Result: no rule changed.** The one change that removes 3 or more drops writes the plan's name from the heading directly above the price. It would stand on 16 drops across the six saved reports, and **4 of them are prices that FACTS-1 refused on the wrong plan**, so the second half of the rule fails.

## Bar 2, before and after (no rule changed, so after is before)

| Report | Written | Dropped | Share before and after | Bar | Share if the change above were built (not a result) |
|---|---|---|---|---|---|
| US (first run, SAMPLES-1) | 60 | 9 | 15.0% | FAIL | 11.7% |
| US (newest run) | 67 | 8 | 11.9% | FAIL | 7.5% |
| India (first run) | 77 | 3 | 3.9% | pass | 2.6% |
| India (newest run) | 98 | 10 | 10.2% | FAIL | 7.1% |
| UK (first run) | 86 | 17 | 19.8% | FAIL | 16.3% |
| UK (newest run) | 70 | 11 | 15.7% | FAIL | 10.0% |

## What part C built

- **C1, the code first.** `guard` (`src/lib/intake/serve.ts`) is the first line of every one of the 11 routes: `propose`, `check`, `confirm`, `pages`, `history`, `facts`, `reviews`, `tags`, `offer`, `selling`, `lessons`. It runs before the body is read and before any limit. No code goes on as the free brief; a wrong code is a 401; the tenth wrong code from one address within 15 minutes locks that address for 15 minutes (429, with `Retry-After`). While locked, a request that carries a code is refused without the code being looked at, so a right code does not open it either. A right code clears that address's wrong codes. The count is in the server's memory.
- **C2, no key in the browser.** After the build, `npm run verify` looks in `.next/static`, the pages built ahead of time (`.next/server/app`) and `public/` (166 files) for the name of every setting and for the shape of a Groq key (`gsk_` and 20 characters) or a Tavily key. A hit names the file and never the value. The e2e suite also fetches the home page, the start page, the samples, the plans page and the 404 page from the running production server, with every script and style they ask for, and scans them the same way.
- **C3, a stop for now.** A 429 of any kind, or the answers "cap", "capacity", "too_many", "locked" and "daily_cap", stops the step "for now". The page then says which step stopped and that what was done is kept, shows the server's sentence, and offers "Try again later" for that step. Other failures say the step "failed" and offer "Try again". No blank page and no stack: the tests look for both.
- **C4, the day's number.** `REPORTS_DAILY_CAP` (default 4; `0` stops full reports) counts full reports **in the server's memory**, for the UTC day, after the first step has worked, and only for a report that has not begun (no tokens used yet): a report that is going on is never cut off. The free brief is not counted. Over the number, `propose` answers 429 with the sentence you wrote.
- **C5, error pages.** `not-found.tsx` (404), `error.tsx` (a page that fails while it is drawn, with "Try again") and `global-error.tsx` (the layout itself fails), in the site's colours and type, each with a link back to the samples first. They show no error message, no digest and no stack.
- **C6, e2e on the production build.** The suite already builds with `next build` and serves with `next start`, with empty keys and an invented access code. The home page, a sample report, a free brief, a full report through to its lessons, and the allowance message were already covered by the 92 older tests (stubbed in the browser). I added: **real-server** tests (no stub) for a wrong code, the lock on all 11 routes with the right code also refused, the 404 page, a route that does not exist, and the files the server hands out; and two **stubbed** tests, a step in the middle stopped for now (it names "Find the facts", keeps the two competitors done, and carries on from the third) and the day's number reached.

## The tests

| Check | Result |
|---|---|
| `npm run verify` | **exit 0**: tsc OK, lint 0 errors 0 warnings, **1,151 tests in 62 files**, build OK, bundle OK 166 files |
| `npm run e2e` | **exit 0**: **116 tests passed** in 5.0 minutes (92 older, 8 new in `e2e/intake.e2e.ts`, 16 new in `e2e/rr11.e2e.ts`; desktop and phone, light and dark), against `next build` and `next start` with no keys |
| New unit tests of this round | `tests/drops.test.ts` 13, `tests/gate.test.ts` 50 (every route: no code, wrong code, locked), `tests/stops.test.ts` 24 (a 429 at each of the 9 steps, and the page's words), `tests/bundleScan.test.ts` 4, `tests/errorPages.test.ts` 7, plus the daily number in `tests/intake.test.ts`, the gate in `tests/verifySummary.test.ts`, the lessons table in `tests/samplesStats.test.ts` and `docs/DEPLOY.md` in `tests/deploy.test.ts` |
| No network, no AI | The tests block the network (`tests/setup/networkGuard.ts`). The e2e server has no key. Tokens used this round: **0** |

What the tests do **not** show: the error pages are tested as components (what they draw and that Try again calls `retry`), not by making a real page fail in the browser, because the production build has no way to make one fail without a hook only for tests. The lock and the day's number are tested in one process; how they behave across several servers is not tested and is not exact (question 4).

## The DRAFT sentences

New wording, plain English, sentence case, no emoji. The first two are the sentences of the round file, used as given.

1. "Too many wrong codes. Try again in 15 minutes." (the lock)
2. "Today's free reports are used up. Try again tomorrow, or open a sample report." (the day's number)
3. Button: "Try again later" (a step stopped for now)
4. "The step "{name}" stopped for now. Everything done so far is kept. Try again later: the button in the list below carries on from this step."
5. "The step "{name}" failed. Everything done so far is kept. You can try it again from the list below."
6. 404 page: "This page was not found" / "The address may have a typing mistake, or the page may have moved. The sample reports are still here." / buttons "Open a sample report" and "Go to the home page".
7. Error page: "Something went wrong" / "This page could not be shown. You can try again, or open a sample report, which needs no AI and no work on the server." / buttons "Try again" and "Open a sample report".

## DEPLOY.md's steps, as they stand now

`docs/DEPLOY.md` was gone through as if deploying and brought up to date. Its nine steps for the owner are unchanged in number; steps 7 and 8 now name the new words. What changed elsewhere in the file: `REPORTS_DAILY_CAP` is in the table of settings (optional, default 4, kept in memory, not a secret); check 4 says what ten wrong codes do; section 7 says the lock, the day's number and the per-visitor limits are all in memory, what a stopped report looks like, and what the key check in `npm run verify` does and does not look for; section 8 has a new item 10 (whether `x-forwarded-for` is the visitor's own on Vercel, **NOT CONFIRMED**).

| Step | What you do | You are done when | Tell the reviewer |
|---|---|---|---|
| 1 | Make the access code: in Terminal, `openssl rand -base64 32`. Put it in your password manager. (Section 0.2) | The code is saved in your password manager | "Code made" (never the code itself) |
| 2 | Open `kashyap1551/rival-radar` on GitHub and check that it sits under your own account, not an organization. (Section 0.3) | You can see your own name in the address | "Repository is mine" |
| 3 | Sign in at vercel.com with GitHub. Choose "New Project" and import `rival-radar`. Leave everything it detects alone, and **do not press Deploy yet**. (Section 1, items 1 to 4) | The configure page is open and says Next.js | The framework name it shows |
| 4 | On that page add `GROQ_API_KEY`, `ACCESS_CODE` and, only if you want it, `TAVILY_API_KEY`, each for **Production only**, each hidden after saving. Type each value yourself. The Groq key is in `.env.local` on your computer. (Section 2) | All the names are in the list and none shows its value | The names you added, and what the dashboard calls the "hide the value" option (Secret or Sensitive) |
| 5 | Press Deploy. When it finishes, open the build log and find the Node.js version it prints. (Sections 1 and 5) | The build is green and you have the address | The address, and the Node version (22 or 24 is fine; if it is not, stop) |
| 6 | Check 1 and check 2 of section 6: the home page, then the three samples. | Each one opens | What you saw, in light and dark and on your phone |
| 7 | Check 3 of section 6: a free brief, with no code. | It ends in a report, or says "Today's free capacity is used up." | The total time and any step that said "Stopped for now" or offered "Try again later" |
| 8 | Check 4 of section 6: a full report, with the code. Pick one country. It takes 10 to 13 minutes. | It ends in a report, or stops with a message that names the step and the model's allowance, keeps what was done and offers "Try again later" (or says "Today's free reports are used up." when the day's number is reached) | The total time, the time of "Read their history" and "Find the facts", any 504 or "Try again later" |
| 9 | Check 5 of section 6: find the function logs in the dashboard, if any step failed. | You know where the logs are, or that they are not where the page says | The step and the message |

## Questions for you

1. **Build the plan rule that writes the name from the heading (DROPS-1)?** It would take the UK from 15.7% to 10.0% and India from 10.2% to 7.1% (the UK is then at the bar's edge, not under it), and the newest US report from 11.9% to 7.5%. But it would also show again 4 of FACTS-1's wrong-plan prices (3 distinct prices of its six), now under the page's own name for the plan. The rule you set says those stay refused, so I did not build it. **My recommendation: do not build it**; the seven plan refusals are the check working. If you want it anyway, it needs its own measured check first (the builder read only the four Xero quotes, not the other 12 places it would stand).
2. **Should bar 2 count the wrong-plan refusals apart?** Bar 2 counts every claim our checks refused, so it counts the AI's mistakes that we catch as well as rules that may be too strict. Seven of the 21 drops are wrong-plan names, which is the check doing its job. **Recommendation:** keep the bar, but report two numbers from now on (all refusals, and refusals other than a wrong plan's name), so a rule that is too strict is not hidden by one that is right. I did not change the bar.
3. **A locked address can still ask for the free brief.** The lock is on codes: a request with no code is not a guess at the code, so it goes on as the free brief. The alternative is that a locked address is refused everything. **Recommendation: leave it**; a stranger who guesses wrong ten times can only get what anyone gets.
4. **The lock, the day's number and the per-visitor limits are in each server's memory.** On Vercel each server counts for itself and a restart clears the count, so ten wrong codes may be ten on each server, and the day's number may be passed. The code is 24 characters or more, so the lock is a second guard. An exact count needs a store outside the server (a database or a key-value store), which is another service to set up and may not be free. **Recommendation: leave it for the first deploy** and watch the Groq allowance; DEPLOY.md and HANDOFF say so.
5. **Does Vercel let a visitor choose `x-forwarded-for`?** The lock and the limits count the first address in that header, then `x-real-ip`. If a visitor could choose it, they could never be locked. I did not read Vercel's page on it this round and nothing was deployed (DEPLOY.md, section 8, item 10, **NOT CONFIRMED**). It is a short check at the first deploy: send a request with a made-up `x-forwarded-for` and see whether the server counts the made-up address.
6. **The free brief is not under `REPORTS_DAILY_CAP`.** It uses about 27,000 tokens of `openai/gpt-oss-120b`, the same daily allowance a full report draws on, so a flood of free briefs could use up the day and stop full reports partway ("stopped for now"). The brief already has its own "free capacity used up" stop. Should briefs count toward the day's number (for example a quarter of a report each)?
7. **"Try again later" tries again at once.** The button carries on from the step that stopped, but it does not wait or say when to come back (only a Groq wait is shown in the server's own sentence). A button that is greyed until the wait is over is a small change. Do you want it?
8. **The scan checks names and shapes, not values.** A key that is split, encoded or sent by a route would not be found. A stronger check would read the keys from the environment while `verify` runs, never print them, and look for them in the downloadable files. I did not add it: it is a change to a gate, and it needs the keys in the environment while `verify` runs, which CI does not have, so it would run only where a key is set. Want it?
9. **`REPORTS_DAILY_CAP` and the example settings file.** The repository may have an example settings file for the owner (`.env.local.example`). CLAUDE.md forbids me to read any `.env*` file, so I did not open or change it. If it exists, add `REPORTS_DAILY_CAP` there; DEPLOY.md already lists it. Step 4 of the owner's steps does not ask for it, because the default (4) is what you set in RR-09.
10. **The lines a refused claim cited are not saved.** It is one more field on the saved record, and it would tell DROPS-1 which of the two ways the two "lines not found" drops failed (a line past the pages, or two lines on two pages). Do you want it in a later round?
11. **The commit message of C2** says "every secret value in the environment"; the code looks for names and shapes only. I left the pushed commit as it is (your answer to question 6 of RR-10 says to leave pushed commits) and wrote the true wording in DECISIONS, HANDOFF and DEPLOY.md.
