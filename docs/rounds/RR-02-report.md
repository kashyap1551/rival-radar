# RR-02 report: real competitors from evidence, then facts that hold up

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status:** DONE, with one result the reviewer has to decide on: the live facts check (part D) missed its pre-registered bar 1 for the US and India markets (it met it for the UK, and met bar 2 everywhere). Everything is built, tested and pushed on `rr-02-facts`. The reviewer opens the pull request (`gh` is not installed) and merges.

## Summary

- **Built:** competitor candidates from the App Store (no key), a fallback for a wrong product page and one more request for names; the steps "Read their pages" and "Find the facts" are real. The AI points at numbered lines, code copies the quote, code refuses a claim by rule, the verifier finds each quote again in its saved page, and a second small model (`openai/gpt-oss-20b`) says whether the quote states the claim. A report page shows each fact with its quote, and lists what was set aside and why.
- **Part A:** the reviewer's answers to the RR-01 questions are recorded and built (access code in `sessionStorage`, 30 checks for each visitor in 10 minutes, waits said in words).
- **Checks:** `npm run verify` is green (561 tests in 26 files) and `npm run e2e` is green (28 browser tests).
- **Live check PROPOSE-2 (part B6):** the bar was met for all 4 ideas in all 3 runs (at least 5 passing proposals, and Apollo or ZoomInfo, Splitwise, and Vyapar or myBillBook found). Runs 2 and 3 were made only because of two code faults, said below. 10,707 tokens in all of the 15,000 allowed for each run, `openai/gpt-oss-120b` only.
- **Live check FACTS-1 (part D):** one run, 48,087 of 90,000 tokens, 383 seconds. **Bar 1 (at most 10% of the AI's claims refused by code) failed for the US (22.2%) and India (35.7%) and passed for the UK (6.1%). Bar 2 (every kept quote found in its saved page) passed for all three.** 16 of the 18 refusals were one rule: "the plan's name is not in the quote". By my reading of the pages, 6 of those 16 put a price on the wrong plan, so the rule did its job; at least 7 were right and were lost because the quote was cut to a line without the plan's name. Question 2 asks what to do. I did not run again: no code fault caused it.
- **The three Day 0 accuracy problems** (2, 4 and 5) are answered in the results file and below. Problem 2's history half needs the history step, which is not built.
- **Owner's next steps:** judge the names in `docs/evals/PROPOSE-2-results-3.md` (new item 3 in `docs/HANDOFF.md`); keep the Day 0 rating before RR-05.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Parts

| Part | Done | Files |
|---|---|---|
| A. The reviewer's answers | Yes, one dated line each in DECISIONS; Q3 to Q15 limits listed in HANDOFF. No Co-Authored-By trailer on any commit (RR-01 answer 8) | `docs/DECISIONS.md`, `docs/HANDOFF.md`, `src/lib/run/{access,mode}.ts`, `src/app/run/[id]/{CodePrompt,RunView}.tsx`, `src/lib/intake/rateLimit.ts`, `src/lib/ai/groq.ts`, `tests/accessMode.test.ts` |
| B1, B2. App Store candidates, the AI chooses with them in front of it | Yes. The propose call also returns 2 or 3 search terms (no extra call). Code searches the iTunes Search API for each chosen country, keeps the 15 apps with the most ratings that give a seller domain (store addresses such as apps.apple.com are not a seller's site), and merges them with the AI's proposals by domain. A proposal that only the App Store found says so, with its rating count. Tavily stays optional | `src/lib/intake/{candidates,prompts,propose,types}.ts`, `src/lib/sources/appstore.ts`, `tests/candidates.test.ts` |
| B3. Product page fallback | Yes. When the AI's product page is "not found", code looks in the home page's links for one whose text or path holds the product's name (a link into another language is skipped), otherwise it uses the home page with a note | `src/lib/intake/check.ts`, `tests/intake.test.ts`, PRD section 3 |
| B4. One more request for names | Yes. Fewer than 5 passing (full) or 3 (brief): one more propose call that lists the names tried. Never more than one | `src/lib/intake/propose.ts`, `tests/intake.test.ts` |
| B5. Tests | Yes: merging by domain, the rating-count order, each step of the fallback, the single extra call, a country with no App Store results | `tests/candidates.test.ts`, `tests/intake.test.ts` |
| B6. Live check PROPOSE-2 | Yes. Bar met for all 4 ideas, 3 runs. See "Live runs" | `docs/evals/PROPOSE-2.md` (committed before any call, f4c077b), `docs/evals/PROPOSE-2-results{,-2,-3}.md`, `src/lib/eval/propose2.ts`, `scripts/eval.ts`, `tests/evalPropose2.test.ts` |
| C. Facts with evidence | Yes, rules 1 to 4 of PRD section 9. The pages step reads the home, product and pricing page (3 competitors at once, under 48 seconds, robots.txt obeyed, the web archive for a failure that is not a refusal). The facts step numbers the lines, the AI returns claims `{field, text, first, last, plan}` and "not found" items, and code copies the quote (at most 300 characters) and applies the rules in this order: absence, lines on one page, quote too short, a number not in the quote, plan not named, plan not in the quote, says something is absent, and the verifier. Then the support check: yes keeps a fact, partly keeps a reading, no drops it | `src/lib/facts/{types,lines,rules,answer,prompts,find,words,pages,serve}.ts`, `src/app/api/run/{pages,facts}/route.ts`, `src/lib/run/{types,runner,api,executors,steps}.ts`, `src/lib/intake/{serve,deps,within}.ts`, `src/app/run/[id]/FactsList.tsx`, `src/app/wording.ts`, `tests/{facts,factsPages,factsRun,runner}.test.ts`, `e2e/intake.e2e.ts` |
| C5. Tests from the Day 0 problems (fake AI answers) | Yes: us-c025 refused by the plan rule; Gong's "no free plan and no free trial" becomes "not found"; a number not in the quote refused; "partly" kept as a reading; "no" dropped; the quote copied exactly from the lines given | `tests/facts.test.ts` |
| D. Live check FACTS-1 | Run once. Bar 1 missed for US and India. See "Part D in detail" | `docs/evals/FACTS-1.md` (committed before any call, 822e066), `docs/evals/FACTS-1-results.md`, `src/lib/eval/facts.ts`, `scripts/eval.ts`, `tests/evalFacts.test.ts` |
| E. Finish | Yes. Branch pushed, not merged | this report, `docs/DECISIONS.md`, `docs/HANDOFF.md`, `docs/PRD.md` |

Also in this round:

- `src/lib/ai/budget.ts` is now model-aware: a cap can belong to one model (`Cap.model`), and `groq.ts` says which model a call is for. FACTS-1 needed it (60,000 on Qwen, 30,000 on gpt-oss-20b).
- The new job `fact_support` runs on `openai/gpt-oss-20b` (`src/lib/ai/models.ts`). In the free brief both the facts and the support check use the brief's model.
- Capacity errors carry `retryAfterMs`. The browser waits up to 90 seconds, at most 5 times for one competitor, and then stops the step as "Stopped for now".
- Each step can save partial work (`StepTools.commit`), so a reload in the middle of the facts step keeps the competitors already done.

## Checks

| Command | Result |
|---|---|
| `npm run verify` | tsc OK; lint OK, 0 errors, 0 warnings; test OK, 26 files, 561 passed, 0 skipped; build OK |
| `npm run e2e` | 28 passed (the start page, the report page with reload and closed-tab resume, the facts list, a wait for the free AI allowance, the access code asked again in a new tab, a refused step with retry, a missing report; plus the home page; desktop 1280 and phone 390, light and dark; no serious accessibility findings) |

Last round: 417 tests in 19 files and 20 browser tests. Unit and browser tests make no network or AI calls. The browser tests answer the API routes themselves. Both live checks are also run end to end in unit tests on an invented network and a fake AI, including the token caps stopping them.

## Live runs

All on the free Groq account. No search key was set (Tavily not used). No other paid or metered service.

### PROPOSE-2 (part B6): `openai/gpt-oss-120b` only

| Run | Passed all checks (ideas 1, 2, 3, 4) | Bar | Tokens | Seconds |
|---|---|---|---|---|
| 1 | 14, 15, 16, 11 | met for all 4 | 3,599 | 93.5 |
| 2 | 14, 15, 16, 11 | met for all 4 | 3,574 | about 90 |
| 3 | 14, 15, 16, 12 | met for all 4 | 3,534 | 75.1 |

The AI was asked once for every idea in every run (the extra request was never needed), and 15 App Store candidates were found for every idea. In all: 10,707 tokens; each run was under its cap of 15,000.

- **Why three runs.** The bar was met in run 1. I looked at the results and found two faults in my code, and ran again for each, as the round file allows:
  1. An App Store seller address that points to the store itself (apps.apple.com) was taken as a competitor's own site. Fixed in 99d9ad0: store addresses are not seller domains.
  2. The link fallback could pick a page in another language (for example `/de-de/`). The first fix (the page's `lang` attribute) was not enough, so run 2 still showed it; the second fix (df03636) looks at the address's language segment as well. Run 3 shows neither fault.
- The bar was not changed. Runs 1 and 2 and their results files are kept (`PROPOSE-2-results.md`, `-results-2.md`), and `-results-3.md` is the last.
- **Where the proposals came from, idea 1:** 8 named by the AI and 8 found only in the App Store; of 14 passing, 8 were found only in the App Store. See question 1.
- **For the owner:** the top 5 names for each idea are in `PROPOSE-2-results-3.md`. "At least 4 of 5 are names you would expect" is not part of the bar. The code cannot know it.

### FACTS-1 (part D): one run

| Model | Calls | Prompt | Answer | Total | Cap |
|---|---|---|---|---|---|
| `qwen/qwen3.8-27b` | 14 | 33,913 | 5,803 | 39,716 | 60,000 |
| `openai/gpt-oss-20b` | 11 | 5,717 | 2,654 | 8,371 | 30,000 |
| All | 25 | 39,630 | 8,457 | 48,087 | 90,000 |

| Market | Time | Competitors |
|---|---|---|
| US (Day 0's saved pages) | 65.8 s | 5 of 5 |
| India (Day 0's saved pages) | 123.9 s | 5 of 5 |
| UK (the first 5 passing proposals of idea 3, read live) | 193.1 s | 5 of 5 |
| All | 382.9 s | |

The live page reads for the UK are not in these times, and they use no tokens. The script's AI client does not apply the live routes' limits (30 seconds for one AI call, at most 20 seconds of waiting), because FACTS-1.md did not say it would. The only wait the client reported was one of 8 seconds.

## Part D in detail

The bars were fixed in `docs/evals/FACTS-1.md` before the run, and not changed.

| Market | AI claims | Refused by code | Rate | Bar 1 (at most 10%) | Kept | Quotes not found in the saved page | Bar 2 |
|---|---|---|---|---|---|---|---|
| US | 27 | 6 | 22.2% | **FAIL** | 21 | 0 | PASS |
| India | 28 | 10 | 35.7% | **FAIL** | 18 | 0 | PASS |
| UK | 33 | 2 | 6.1% | PASS | 30 | 0 | PASS |

**The support check** (all markets): yes 65, partly 4 (kept as readings), no 1 (dropped), not answered 0. The one "no" was a right drop: KashFlow's "free 14-day trial that does not require a credit card" with the quote "Try IRIS KashFlow FREE for 14 days!".

**The refusals, by rule** (all markets, 18 refused by code): the plan's name is not in the quote 16; the lines it named are not on the pages 2. One more claim was dropped by the support check (not "refused by code"). Nothing was refused for a number missing from the quote, a quote that was too short, or a quote the verifier could not find.

**Why bar 1 failed.** 16 of the 18 refusals by code are `plan_not_in_quote`. I read them against the saved pages by hand (this is my reading, not code's):

- **6 were right to refuse.** The AI put a price on the wrong plan. In Busy it named three "Mobile Accounting" plans and a "Smart" plan at ₹16,500, while the page calls the mobile plans START, SMART and POWER and the ₹16,500 plan "Standard". In Avoma it said Organization costs $19 and Team costs $29, while the page shows Team $19 and Organization $29. This is the Day 0 problem 5 in a new form, and the rule caught it.
- **At least 7 were right claims that were lost.** Xero's Standard plan, Avoma's Enterprise plan and 5 of Tally's Silver and Gold prices. The AI's lines held the plan's name and the price, but together they were longer than 300 characters, so code cut them to the one line that holds the price (the PRD's rule, part C2), and that line lacked the plan's name.
- **3 were claims that were not about a plan at all** (Fireflies: audience, promise and sales motion). The AI gave them a plan name, and the rule "any claim that names a plan has it in the quote" refused them. They would have been kept without the plan name.

So the code did what it was written to do and the failure is in the design of the rule and the prompt, not a fault: I did not rerun. A fix is small and I describe it in question 2.

**The three Day 0 accuracy problems** (the answers are written by the script from the results; see the results file for each quote):

| Problem | Caught? | By which rule |
|---|---|---|
| 2. Busy's free plan (said to have become a trial) | Yes, for today's pages | Busy's pricing page shows "100% Free Billing & Accounting Free"; the kept fact quotes it, and no "not found" line says there is no free plan. The history half of the problem needs the history step, which is not built |
| 4. Gong's "no free plan and no free trial" | Yes | **The AI's own "not found" answer**, not the code rule: Gong's outcome has 0 claims moved to "not found" by the absence rule and 0 refused, and shows "Not found on the pages read: a free plan / a free trial / published plan prices (home page and pricing page, read on 6 December 2026)". The code rule is tested with fake answers (`tests/facts.test.ts`) but was not needed in this run |
| 5. Thin quotes (a price with no plan, such as "$30" and "$19.99") | Yes | `plan_not_in_quote` refused 16 claims (6 of them prices on a wrong plan, above). Of the 29 plan claims that were kept, 0 lack the plan's name or a number in their quote, and 0 kept quotes are too short |

**Other things the run showed:**

- **Zoho Invoice** gave 0 claims. Day 0 saved a German page for the whole Zoho suite (Day 0 problem 1, fixed in RR-01), so there was nothing about Invoice to find. **Chorus.ai** (14 characters, needs JavaScript), **ProfitBooks** (91 characters, an archive copy) and **Sage** (turned our reader away; no archive copy; 0 tokens) gave 0 claims for the same kind of reason: nothing to read. For each, the report lists what was not found and says why.
- **The UK pages are the US pages for two products.** `quickbooks.intuit.com` and `xero.com` gave prices in dollars. See question 3.
- **Slow calls.** 6 of the 14 Qwen calls took 53 to 64 seconds (Gong, ClearTax, ProfitBooks, QuickBooks, Xero, FreeAgent); the others took 0.2 to 16 seconds. Every slow call came soon after other Qwen calls, which fits Groq's one-minute allowance of 8,000 tokens for the model, but I did not record the cause. See question 6.

## Screenshots

Saved in `screenshots/rr-02/` (not committed; the folder is ignored). Each is taken on desktop (1280) and phone (390), in light and dark, so 8 files:

- `run-code-*`: a full report opened in a new tab, asking for the access code
- `facts-*`: "What the pages say", with kept facts and their quotes, a reading, the "not found" lines and the "Set aside" list

## New wording (DRAFT)

Every sentence below is new in this round and is DRAFT until the owner approves it. Text that is built from a name or number is shown with `{…}`. Items marked "(the reviewer's)" were given in `docs/rounds/RR-02.md`.

**Access code and limits.**
- "Enter the access code to carry on, or leave it empty to continue as a free brief." (the reviewer's) · "Access code" · "Carry on"
- "The access code is missing in this tab. Enter it above to carry on, or leave it empty to continue as a free brief."
- "Too many checks in a short time. Wait a few minutes and try again." (the reviewer's)
- A wait, in words: "{n} second(s)", "about {n} minutes", "about {n} hours" (the reviewer's)

**Confirm step.**
- "The home page answers."
- "Also in the App Store: {n} ratings."
- "Found in the App Store ({n} ratings)." (the reason for a competitor only the App Store found)
- "Product page not found; the home page is used." (the reviewer's)
- "The AI gave no search words for the App Store, so it was not searched."

**Progress lines.**
- "No competitors were confirmed, so there is nothing to read."
- "Read the pages of {n} of {m} competitors."
- "Read {n} page(s) of {m} competitor(s)."
- "No page could be read for: {names}."
- "Finding the facts: {name} ({n} of {m})."
- "Finding the facts: {name}. The free AI allowance is used up for the moment; waiting {wait}, then going on."
- "Found {n} fact(s) for {m} competitor(s), {k} of them shown as readings."
- "Set aside: {n} refused by the checks, {m} dropped after the support check. Not found on the pages: {k}."

**"What the pages say" (the facts list).**
- "What the pages say"
- "Each fact shows the words it rests on. Code copied those words from the page and found them there again. A reading is a fact whose words only partly state it: read it with care."
- "Reading" · "From the {page}, read on {date}:" · "A copy from the web archive."
- "No facts were found for this competitor."
- "Set aside ({n})" · "These claims were not kept, and why." · "Its quote was:" · "Notes"
- Page names: "home page", "product page", "pricing page"; "(archive copy)"

**Not found.** "Not found on the pages read: {what} ({pages}, read on {date})." (the reviewer's wording, filled in)

**Why a claim was set aside.**
- "the lines it named are not on the pages"
- "the quote is too short to prove it"
- "a number in it is not in the quote"
- "it gives a price but names no plan"
- "the plan's name is not in the quote"
- "it says something is missing, which a page cannot prove"
- "the quote was not found in the saved page"
- "the quote does not state it"

**Notes on a competitor's pages.**
- "No page could be read, so no facts were looked for."
- "The AI gave {n} claims; the first {max} were checked."
- "The check that each quote states its claim gave an answer that could not be used, so these facts are shown as readings."
- "Reading the pages took too long, so only what was read in time is kept."
- "home page: its robots.txt asks us not to read it." (and the same for the other pages; the reason wording is RR-01's)
- "product page: the same as the home page, so it is not read twice."
- "pricing page: not found." · "home page: not a usable domain."
- "home page: long, so only its first part is kept."

**For the owner only** (the script and its results file): the FACTS-1 and PROPOSE-2 results headings and tables, "Written by `npm run eval -- facts`", "Caught: yes/no", "Not found in the saved page", "OWNER: …" lines.

## Questions

1. **App Store candidates are ranked by rating count, so big apps that are not competitors appear.** In PROPOSE-2 idea 1 (B2B leads), 8 of the 14 passing proposals were found only in the App Store, and several are not lead tools (for example Perplexity, You.com, Coursiv). They come after the AI's names, but the confirm step ticks the first 8 that pass, so when the AI's own names fall short, App Store apps are ticked. Choices: **a.** rank the candidates by the App Store's search relevance (the order the API returns) instead of by ratings; **b.** do not tick a proposal that only the App Store found; **c.** leave it, since the user confirms. I recommend **a and b**. This is a change to PRD section 3, so I did not make it.
2. **FACTS-1 bar 1 failed for the US and India. What now?** Cause: see "Why bar 1 failed". The round file allows a second run only for a code fault, and I found none, so I made none. A fix, if you want it:
   - **a.** In the prompt, ask for a plan name only on plan claims (this removes 3 of the 16).
   - **b.** For a span longer than 300 characters, keep the line with the numbers and the nearest lines before it, so that the plan's name comes with them, and cut to 300 characters. This changes the rule in part C2 of the round file (the line with the numbers). It is a code change that tests can cover.
   - **c.** Then run a pre-registered FACTS-2 on the same saved pages: about 48,000 tokens of the 90,000 for one run. The bar stays as it is.
   - **d.** Or accept: the rule also caught 6 prices on the wrong plan, which is the Day 0 problem 5. A refused claim costs the founder a missing price, not a wrong one.

   I recommend **a, b and c**.
3. **Pages are read from the competitor's own domain, whatever the country.** In FACTS-1 the UK idea read the US pages of QuickBooks and Xero (prices in dollars). The PRD does not say which country's page to read. Should the pages step look for a country page (for example `/uk/`, `/en-gb/`) first, or only say which country the page seems to be for? I did neither.
4. **The facts route trusts the page text that the browser sends it** (the server keeps nothing between steps). A visitor can only change their own report with it, and each quote is checked against the text they sent, so a visitor could send invented page text and get "verified" quotes for it. The route is limited for each visitor and by the access code. Is that acceptable until RR-06, or should the server fetch the pages itself again in the facts step (two more website reads for each competitor, and the same timing risk)? I left it and listed it in HANDOFF.
5. **The new per-visitor limits were not set by you:** 60 pages requests and 30 facts requests in 10 minutes, kept in each server's memory like the check route (so not exact on Vercel). A full report of 8 competitors needs about 3 page requests and 8 facts requests for one visitor. Are these numbers right?
6. **Slow Qwen calls could fail in the live product.** In FACTS-1, 6 of 14 Qwen calls took 53 to 64 seconds (the rest took 0.2 to 16). The live facts route stops an AI call after 30 seconds and does at most 20 seconds of waiting. If the slow calls were waits that Groq asked for, the route turns them into "wait, then go on" and the browser does that (tested in `e2e/intake.e2e.ts`); if they were slow answers, the route stops them and the step fails with "Try again", and may fail again. The script did not record which. The step took 66 to 193 seconds for 5 competitors, against an estimate of 120 seconds (`src/lib/run/steps.ts`; 40 for the brief). The average was about 3,400 tokens for each competitor (48,087 over the 14 that had pages), so a full report of 8 competitors would use about 27,000 tokens on the facts step and a brief of 3 about 10,000, under the caps of 150,000 and 30,000. Choices: **a.** leave it and measure it at RR-06 on Vercel; **b.** make the script use the routes' limits and record the time of each call, then run a short check (one market, about 15,000 tokens). I recommend **a**, unless you want the facts step shown to work before RR-06.
7. **"Refused by code" for bar 1** counts only claims refused by a rule or by the verifier. A claim moved to "not found" (absence) and a claim dropped by the support check are counted and reported but not in the bar, as `FACTS-1.md` said before the run. In this run the first was 0 and the second was 1, so it made no difference.
8. **The Day 0 pages have no separate product page,** so for the US and India markets FACTS-1 read only the home and pricing page (and ClearTax and Zoho Invoice have no pricing page). The UK market read three pages.
9. **PROPOSE-2 needed 3 runs** because of the two faults above. The bar was met in all three; I report all three so that you can see that the faults did not change whether it passed.
