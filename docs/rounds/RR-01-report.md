# RR-01 report: idea intake, competitor proposals and confirmation, the pipeline runner

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status:** DONE, with one result the owner has to decide on: the live propose check (part G) missed its pre-registered bar for 2 of the 3 ideas. Everything is built, tested and pushed on `rr-01-intake`. The reviewer opens the pull request (`gh` is not installed) and merges.

## Summary

- **Built:** a start page (idea, countries, optional access code), three server steps (propose, check, confirm), a competitor check that never trusts the AI, address safety for every address an AI or a user supplies, and a pipeline runner that saves each step in the browser and resumes after a reload or a closed tab. The steps after "confirm" show "Not built yet."
- **Checks:** `npm run verify` is green (417 tests in 19 files) and `npm run e2e` is green (20 browser tests: desktop and 390px phone, light and dark, no serious accessibility findings).
- **Live check, part G:** one run, 2,637 of 20,000 tokens, 28.3 seconds, free Groq account, no search key. **Bar 1 (at least 5 proposals pass all checks) failed for idea 1 (2 passed) and idea 2 (the AI named only 4). It passed for idea 3 (8 of 8).** Bar 2 passed for all three, but only because the code makes it true: see "Part G" below. Question 1 asks what to do.
- **Most important finding:** without a search key, the AI's product page addresses are often wrong. For the US idea, 5 of 8 product pages answered "not found".
- **Owner's next steps:** judge the names in `docs/evals/PROPOSE-1-results.md`, answer question 1, and keep the Day 0 rating before RR-05 (`docs/HANDOFF.md`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Parts

| Part | Done | Files |
|---|---|---|
| A. The reviewer's 8 answers | Yes, one dated line each. No Co-Authored-By trailer on any commit (answer 8) | `docs/DECISIONS.md`, `docs/rounds/RR-01.md` |
| B. Documents | Yes: PRD sections 3, 6, 8 and 9, AUTOPILOT steps 4 and 5 and the stop list, the `private/` rule, HANDOFF | `docs/PRD.md`, `docs/AUTOPILOT.md`, `CLAUDE.md`, `.gitignore`, `docs/HANDOFF.md` |
| C. Address safety | Yes. A name must resolve only to public addresses, and the check runs again inside the connection's own lookup. Only http and https on ports 80 and 443, at most 5 redirects, each one checked. A real probe against a loopback server (outside the repository) got 0 connections | `src/lib/sources/{ip,resolve,safeFetch,address,http,website}.ts`, `tests/addressSafety.test.ts`, `tests/website.test.ts`, `tests/helpers/fakeNet.ts` |
| D. Intake: propose and confirm | Yes. Full report asks the AI for 8 and confirms 5 to 8; the free brief asks for 5 and confirms exactly 3. A user can add a competitor by domain. Optional Tavily search candidates, used only if `TAVILY_API_KEY` is set | `src/lib/intake/{types,prompts,check,propose,serve,deps}.ts`, `src/lib/sources/tavily.ts`, `src/app/api/run/{propose,check,confirm}/route.ts`, `tests/intake.test.ts` (38 tests) |
| E. Pipeline runner | Yes. Ten steps, only propose and confirm are real. Saved in IndexedDB after every step (memory fallback), a step found "running" is rerun, token caps (150,000 full, 30,000 brief) enforced on the server for each request | `src/lib/run/*`, `src/app/{start,run}/*`, `src/app/{wording,styles,page}.*`, `src/app/globals.css`, `tests/runner.test.ts` (24 tests), `e2e/intake.e2e.ts` |
| F. Small fixes | Yes. `Accept-Language: en` on every website request; "page served in {language}" in Day 0 limits; one list of failure reasons | `src/lib/sources/{http,website,html,language,reasons}.ts`, `src/lib/day0/{pipeline,types}.ts`, `tests/day0Run.test.ts` |
| G. Small live check | Run once; bar 1 missed for ideas 1 and 2. See below | `docs/evals/PROPOSE-1.md` (committed before the run, c3fe673), `docs/evals/PROPOSE-1-results.md`, `scripts/eval.ts`, `src/lib/eval/propose.ts`, `tests/evalPropose.test.ts` |
| H. Finish | Yes. Branch pushed, not merged | this report, `docs/DECISIONS.md`, `docs/HANDOFF.md` |

Also in this round: `src/lib/ai/groq.ts` now stops with the model's name if Groq has retired it (`model_gone`) and never switches model on its own (answer 5).

## Checks

| Command | Result |
|---|---|
| `npm run verify` | tsc OK; lint OK, 0 errors, 0 warnings; test OK, 19 files, 417 passed, 0 skipped; build OK |
| `npm run e2e` | 20 passed (the start page, the report page with reload and closed-tab resume, a refused step with retry, a missing report; plus the RR-00 home page) |

Unit and browser tests make no network or AI calls. The browser tests answer the three API routes themselves. The live check is also run from end to end in a unit test on an invented network, including the token cap stopping it.

## Live runs

One run of `npm run eval -- propose`. The code refuses a call that would pass 20,000 tokens. Search candidates (Tavily) were **not used**: no key was set.

| Idea | Country | Proposals | Passed all checks | Tokens | Seconds |
|---|---|---|---|---|---|
| 1. B2B leads | US | 8 | 2 | 794 | 9.1 |
| 2. UPI flatmates | India | 4 | 4 | 1,023 | 9.0 |
| 3. MTD invoicing | UK | 8 | 8 | 820 | 10.1 |
| **All** | | | | **2,637 of 20,000** | **28.3** |

| Tokens for each model | Calls | Prompt | Answer | Total |
|---|---|---|---|---|
| openai/gpt-oss-120b | 3 | 981 | 1,656 | 2,637 |

No other model was called, and no paid service was used. The reading of websites (one request a second for each site) is inside the seconds above.

## Part G: the propose check in detail

The bar was fixed in `docs/evals/PROPOSE-1.md` before the run: for each idea, (1) at least 5 proposals pass all the part D checks, and (2) each passing proposal has a product page on its own domain.

| Idea | Bar 1 | Bar 2 | What happened |
|---|---|---|---|
| 1 (US) | **FAIL** (2) | PASS | Clearbit and LeadIQ passed. ZoomInfo, Apollo, Seamless.AI, Lusha and Hunter: "product page: the page was not found". Sales Navigator (LinkedIn): "its robots.txt asks us not to read it" |
| 2 (India) | **FAIL** (4) | PASS | The AI named only 4 products: Splitwise, Google Pay, PhonePe, Paytm. All 4 passed. The AI was told "up to 8" and chose 4 |
| 3 (UK) | PASS (8) | PASS | FreeAgent, Xero, QuickBooks, Sage, KashFlow, Clear Books, Zoho Books, Wave. Sage turned our reader away; it passed with a note that its archived copy will be tried |

- **Bar 2 is weak.** The check turns any product page that is not on the proposal's own domain into a failure ("no product page on its own domain"), so a passing proposal always meets bar 2. It cannot fail while the check is in place. It would only catch a bug.
- **No rerun.** `docs/evals/PROPOSE-1.md` allows a rerun only when a fault in the code caused the failure. I found none that did. I did not change the bar and did not run again to look for a pass. 17,363 tokens of the cap are unused.
- **What I cannot say from this run:** whether the 5 "not found" pages in idea 1 were addresses the AI invented, or real pages that moved, or pages that answer "not found" to our reader. The results file did not show the address tried for a failed proposal, which `PROPOSE-1.md` had promised it would. That is a gap in my results writer. Commit 44cc813 fixes it: failed rows now show the address ("Product page tried"), and a line says "Only N passed" when fewer than 5 pass. The committed results file was written by the script before that fix (f4135b0), so it lacks both. I did not edit the file by hand.
- **For the owner to judge:** the top names for each idea are in `docs/evals/PROPOSE-1-results.md`. The question "at least 4 of these 5 are names you would expect" is not part of the bar. Only idea 3 has 5 names to judge; idea 2 has 4 and idea 1 has 2.

## Screenshots

Saved in `screenshots/rr-01/` (not committed; the folder is ignored). Each is taken on desktop (1280) and phone (390), in light and dark, so 24 files:

- `start-*`: the start page
- `start-problems-*`: the start page with each missing thing explained
- `confirm-*`: the report page at the confirm step (6 chosen, 2 that cannot be used, with the reason)
- `run-confirmed-*`: the report after confirming, reopened from a closed tab
- `run-refused-*`: a step that Groq refused, with "Try again"
- `run-missing-*`: a report that is not on this device

## New wording (DRAFT)

Every sentence below is new in this round and is DRAFT until the owner approves it. Text that is built from a name or number is shown with `{…}`.

**Home page.** "Start a report" (the button).

**Start page.**
- "Start a report"
- "Describe your idea and pick the countries you want to sell in. We propose competitors, and you confirm them before anything else is read."
- "Your idea" · "Between 20 and 600 characters." · "{n} of 600 characters"
- "Countries" · "Pick at least one."
- "Access code (optional)"
- "With the owner's access code you get a full report on 5 to 8 competitors. Without it you get a free brief on 3 competitors."
- "Find competitors" · "Starting"
- "Your reports" · "Reports in progress are kept in this browser. Open one to carry on where it stopped." · "Open the report: {idea}"
- "This browser cannot keep reports. Progress is lost when you close this tab."
- "Write at least 20 characters about your idea." · "Keep your idea to 600 characters or fewer." · "Pick at least one country." · "Pick a country from the list."

**Report page.**
- "Your report" · "Opening your report" · "Your idea" · "Full report" · "Free brief" · "Progress"
- "This report is not on this device" · "Reports are kept in the browser they were started in. Start a new one." · "Start a new report"
- "Tokens used: {n} of {cap}" · "Sources read: {n}" · "Tokens used: {n}" · "Show the sources"
- "The steps that are built are done. The rest is not built yet."
- "Your answer is needed: confirm the competitors below."
- "A step stopped. You can try it again in the list below." · "Try again"
- "This browser cannot keep reports. Keep this tab open: progress is lost when it closes."
- "Now: {step}" · "Less than a minute left" · "About {n} minutes left" ("About 1 minute left")
- Step statuses: "Waiting", "Running", "Done", "Needs your answer", "Failed", "Stopped for now", "Not built yet", "Skipped"
- Step names: "Propose competitors", "Confirm competitors", "Read their pages", "Read their history", "Find the facts", "Read reviews and comments", "Tag reviews and comments", "Check the evidence", "Write the lessons", "Put the report together"
- "Not built yet." · "Not part of the free brief."

**Confirm step.**
- "Confirm your competitors" · "Tick the competitors to include. Pick 5 to 8." · "Tick the competitors to include. Pick exactly 3."
- "The home page and the product page answer." · "Cannot be used. {reason}" · "Product page" · "Remove" · "Remove {name}"
- "{n} chosen." · "{n} chosen. Pick 5 to 8 competitors. You have picked {n}." · "{n} chosen. Pick exactly 3 competitors. You have picked {n}."
- "You can pick at most {n}. Untick one to pick another."
- "Add a competitor by domain" · "Domain" · "For example example.com. We check it the same way." · "Product name (optional)" · "Add and check" · "Checking"
- "{name} is already in the list." · "Type a domain first."
- "Confirm competitors" · "Confirming" · "Your competitors"
- "No competitors were proposed. Add one by domain below."
- "Added by you." (the reason shown for a competitor added by domain)

**Why a check failed** (shown after "Cannot be used." and in the results file). The words before the colon are "Domain", "Home page" or "Product page":
- "not an ordinary public web address"
- "its robots.txt asks us not to read it"
- "the site turned our reader away"
- "the page was not found"
- "the site answered with an error"
- "no answer within 10 seconds"
- "the site could not be reached"
- "the answer was not a web page"
- "too many redirects"
- "not a usable domain"
- "no product page on its own domain"
- Note on a passing competitor: "The site turned our reader away. We will try its archived copy."
- Note in Day 0 limits: "{home or product} page served in {language}"

**Messages from the server and the browser.**
- "Today's free capacity is used up. Read a sample report, or come back tomorrow."
- "That access code is not right."
- "This site is not set up to write reports yet."
- "The request could not be read."
- "The step failed. Try again."
- "The server could not be reached. Check your connection and try again."
- "The server answered {status}."
- "The access code is missing on this device. Go back to the start page and enter it again, or leave it empty for the free brief."
- "Go back to the start page to change it, or leave it empty for the free brief."
- "The token cap for {label} would be passed: {used} of {limit} tokens are used or set aside. Nothing more was sent."
- "Groq's limit for {model} is used up for now (it asks to wait {n} s). Stopped at "{step}". Try again later." This one is not new, but a user can now see it. See question 9.
- "The model {model} is no longer available on Groq. Nothing was switched to another model. Change its name in src/lib/ai/models.ts." (for the owner, not for a founder)

**For the owner only** (the script and its results file): "OWNER: add the Groq key to .env.local. …", "Search candidates (Tavily): …", the results headings, "Only {n} passed, so there are not 5 to judge. Would you name these {n}? [ ] yes [ ] no", "Are at least 4 of these 5 ones you would name? [ ] yes [ ] no", "Product page tried".

## Questions

1. **The propose check missed bar 1 for ideas 1 and 2. What now?** The cause for idea 1 is, as far as I can tell, product page addresses from the AI's memory; for idea 2 it is that the AI named only 4. Choices:
   - **a.** Set `TAVILY_API_KEY` (a search result gives real addresses). This is built and costs no code. It needs your key, so I could not do it. I would then run a second, separately pre-registered check (`PROPOSE-2`) at about 3,000 tokens.
   - **b.** When the AI's product page is "not found", fall back to the home page, as "add by domain" already does. More proposals would pass, and the product page would be less exact.
   - **c.** Ask the AI again, for different names, when fewer than 5 pass.
   - **d.** Accept it: a user can add a competitor by domain.

   I recommend **a**, then **b** if it is still short. This is your decision: a change to what counts as a product page goes against PRD section 3, so I did not make it.
2. **The access code is kept in the browser's localStorage** so that a resumed report can send it. Anyone with access to that browser can read it. Is that acceptable for the owner's code?
3. **Duplicates are found by domain only.** Two products on one domain (for example two Google apps) collapse into one.
4. **A competitor added by domain uses its home page as the product page,** and the company name is guessed from the page title.
5. **A refusal with status 403 ("the site turned our reader away") passes the check, with a note,** because the archived copy can still be read. A robots.txt refusal and a page that is not a web page fail.
6. **`/api/run/check` has no rate limit and makes no AI call, so no token cap applies to it.** Anyone can call it, with or without an access code (a wrong code gets 401). Each call makes the server read the home page and robots.txt of one public site, and returns only whether it passed and the page title (used as the company name). The limits are public addresses only, 10 seconds for each page and 1 request a second for each site. Should it be limited for each visitor before RR-06 (Vercel)?
7. **Two tabs on the same report can both run a step.** The lock works inside one tab only.
8. **The 1 request a second for each site is not shared between requests,** because each request builds its own reader. Two users reading the same site at once can send 2 requests a second.
9. **"it asks to wait 7200 s" is shown to users as raw seconds** (the RR-00 Groq message). I suggest "about 2 hours". I left it because it changes wording from RR-00 and a test.
10. **"Try again later"** is a message plus a "Try again" button; it does not wait for you.
11. **The time estimate** is the sum of the step estimates: 850 seconds (about 14 minutes) for a full report and 235 seconds for the brief. The estimates for the unbuilt steps are guesses.
12. **The language note** ("page served in German") is shown only in the Day 0 limits for now, not on a confirm card.
13. **A port in a typed domain is dropped,** not refused (`example.com:8080` becomes `example.com`), because only ports 80 and 443 are ever used. The old test that expected a refusal was removed.
14. **The brief asks the AI for 5,** so that 3 are likely to pass the checks.
15. **"Based on third-party documentation"** (answer 6) is in DECISIONS only. No code uses it yet, because "Sources and limits" is not built.
