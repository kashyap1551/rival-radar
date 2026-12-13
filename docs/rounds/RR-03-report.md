# RR-03 report: facts fixed and re-tested, server-signed pages, then the history of prices and promises

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status:** DONE, with two live results the reviewer has to decide on. Everything is built, tested and pushed on `rr-03-history`; the reviewer opens the pull request (`gh` is not installed) and merges.

- **FACTS-2 (part B5) missed bar 1 in both markets, by one claim each** (US 11.1%, India 12.5%; the bar is 10%). Bar 2 passed. In India all 3 refusals were wrong-plan prices, so the bar, as written, counts the code doing its job. Question 1.
- **HISTORY-1 (part D5): India met all four bars; the US missed bar 2 (5 of 5 AI changes refused by code) and bar 3 (nothing was kept, so it could not be shown).** The refused changes were wrong or mis-paired changes, so I found no code fault and did not run again. Question 2.

## Summary

- **Part A:** the reviewer's answers to RR-02's questions are recorded as dated lines in `docs/DECISIONS.md`; Q1 (App Store order, never ticked) and Q3 (country pages) are built.
- **Part B:** the facts step asks for a plan's name only on plan claims; the quote window keeps a plan's name with its price; the page meant for the report's country is looked for first; every AI call records its time, its waits and why it stopped; the facts route is built for Vercel's 300-second limit, one competitor a request. FACTS-2 ran once: 35,017 of 60,000 tokens.
- **Part C:** the pages route signs each page (HMAC-SHA256, key derived from `GROQ_API_KEY` with HKDF and a fixed label, so there is no new secret). The facts and history routes refuse text that does not match: "This page text was changed after it was read. Read the pages again." The key is never in any output (tested).
- **Part D:** "Read their history" is real. For each competitor: one archived copy of the home page and the pricing page for each quarter over two years, with the page as it is today as the last copy; the AI sees only the lines that changed between two copies in a row; code copies both quotes, applies the number and plan rules to each side, and applies Rule 5 to prices. A competitor ends with dated changes, "no change", "not confirmed" or the reason no history could be read. A progress line, a results list and a view on the report page are built and tested (light, dark, 390 px, axe). HISTORY-1 ran once: 30,785 of 60,000 tokens.
- **Part E:** the reviewer's judging of the PROPOSE-2 names is recorded in `docs/HANDOFF.md` (item 3) and `docs/DECISIONS.md`.
- **Checks:** `npm run verify` green (661 tests in 31 files); `npm run e2e` green (28 browser tests).
- **Owner's next steps:** unchanged: rate the Day 0 lessons before RR-05 (HANDOFF item 1).

## Parts

| Part | Done | Commits | Files |
|---|---|---|---|
| A. The reviewer's answers | Yes. One dated line each (Q1 to Q9, and the E judging). Q1 built: the App Store's own order, searches merged one rank at a time, a proposal only the App Store found is never ticked, PRD section 3 changed | 274ae93, d70741e | `docs/DECISIONS.md`, `docs/PRD.md`, `src/lib/intake/candidates.ts` and its tests |
| B1. Plan names only on plan claims | Yes (prompt) | 4d34390 | `src/lib/facts/prompts.ts`, `tests/facts.test.ts` |
| B2. The quote window | Yes. For a span over 300 characters, code cuts to the shortest run of the cited lines (at most 300 characters) that holds every number and the plan's name and ends on a line with one of the numbers; a plan's name that comes after the price is not used. Tested: the TallyPrime Silver block keeps "TallyPrime Silver" with "₹ 750"; a price under the wrong plan is still refused | 4d34390 | `src/lib/facts/{find,rules,words}.ts`, `tests/facts.test.ts` |
| B3. Country pages | Yes, on fixtures only (no live check). The page's `hreflang` alternates, then `/uk/`, `/en-gb/`, `/in/`, `/en-in/` on the same domain; an address that gives the same page, a "not found" page or another language is not used; notes when none is found and when the currency is not the country's. First country only | 4d34390 | `src/lib/facts/{country,pages}.ts`, `tests/factsPages.test.ts` |
| B4. Per-call records, the route's limits | Yes. `CallRecord` for each call (seconds in all, held, Groq's own, each wait, requests, stopped and why). Facts route: `maxDuration = 300`, one competitor a request, one Groq request up to 90 s, at most 20 s of waiting, deadlines 200 s (claims) and 270 s (support) | c2df0d9 | `src/lib/ai/groq.ts`, `src/lib/facts/serve.ts`, `src/app/api/run/facts/route.ts`, `docs/DECISIONS.md` (Vercel source) |
| B5. Live check FACTS-2 | Run once. Bar 1 missed in both markets, bar 2 met. See "Live runs" | 93d4b52 (before any call), c2df0d9, d70741e | `docs/evals/FACTS-2.md`, `docs/evals/FACTS-2-results.md`, `src/lib/eval/facts.ts`, `scripts/eval.ts`, `tests/evalFacts.test.ts` |
| C. Pages the server can trust | Yes. `signingKey` (HKDF-SHA256, empty salt, label "rival-radar page signature v1"), `signPage` over `[reportId, url, sha256(text), capturedAt]`, constant-time compare. Tests: one changed character, another report's signature, a missing or malformed signature, no key in any output | 64c0c18 | `src/lib/facts/{sign,serve,types}.ts`, `src/lib/run/{api,executors}.ts`, `tests/{sign,factsPages}.test.ts` |
| D1. Snapshots | Yes. Wayback CDX, one copy for each quarter over two years (the closest within 45 days), `id_` copies, `web.archive.org` only, robots.txt asked first (`web.allowed`), at most 1 request a second | 9794ee2 | `src/lib/history/copies.ts`, `src/lib/sources/{wayback,website}.ts` |
| D2. Changes | Yes. Lines numbered across the copies; the AI (`openai/gpt-oss-120b`, the brief's model in a free brief) sees only the lines that differ between two copies in a row, with a few around them (at most 2,000 tokens); it returns `{kind, plan, before lines, after lines}`; code copies both quotes; number and plan rules on each side | 9794ee2 | `src/lib/history/{types,answer,prompts,find,judge}.ts` |
| D3. Rule 5 | Yes, read more strictly than its words (below). Tested with the Day 0 Tally case: the copy of 2025-06-10 never gives a counted change | 9794ee2 | `src/lib/history/judge.ts`, `tests/history.test.ts` (24 tests) |
| D4. Each competitor ends with | Yes: dated changes, "no change", "not confirmed" (the pages changed, nothing could be quoted from both copies) or "no history" with the reasons | 9794ee2 | `src/lib/history/{find,serve}.ts`, `src/app/api/run/history/route.ts`, `tests/historyRun.test.ts` (10 tests) |
| D5. Live check HISTORY-1 | Run once. India met all four bars; the US missed bars 2 and 3. See "Live runs" | 8f50c98 (before any call), b77f2db | `docs/evals/HISTORY-1.md`, `docs/evals/HISTORY-1-results.md`, `src/lib/eval/history.ts`, `scripts/eval.ts`, `tests/evalHistory.test.ts` (5 tests) |
| D6. The step in the runner, the progress view | Yes. The step "Read their history" is built (150 s full, 50 s brief), one request for each competitor with the same waiting as the facts step; a view on the report page. e2e on fixtures: light, dark, 390 px, axe | 9794ee2 | `src/lib/run/{api,executors,runner,steps,types}.ts`, `src/app/run/[id]/{HistoryList,RunView}.tsx`, `src/app/wording.ts`, `e2e/intake.e2e.ts` |
| E. The judging of the names | Yes | d70741e | `docs/HANDOFF.md`, `docs/DECISIONS.md` |
| F. Finish | Yes. verify and e2e green, branch pushed, not merged | 2c1ef3c, this report | `docs/PRD.md` (section 8 and rule 5), `docs/HANDOFF.md`, `docs/DECISIONS.md` |

Also in this round:

- **The route limits.** History: `maxDuration = 300`, one competitor a request, archive reads at most 150 s, the AI call ends by 270 s. Source for the 300 seconds, in DECISIONS: Vercel's docs (https://vercel.com/docs/functions/limitations, last updated 2026-08-24).
- **A limit for the history route**, 30 requests for each visitor in 10 minutes (`HISTORY_LIMIT`), kept in the server's memory like the others. The reviewer did not set it. Question 6.
- **Rule 5 as built** (written in `docs/evals/HISTORY-1.md` before the run, and in PRD section 9): a price change counts only if the new price stands in 2 copies in a row (or in one copy and the page today, next to each other); a new price seen only in the last copy is held back; the old price must also stand in the copy before the older copy (unless the older copy is the first one), so a price that stands in one copy only never gives a counted change, in either direction; "stands" means the amounts and the plan's name together in one run of at most 300 characters. A change must show something quotable on both sides, so a plan that only appeared or disappeared is not reported. This is stricter than the reviewer's words; I needed it for the Tally bar.

## Checks

| Command | Result |
|---|---|
| `npm run verify` | tsc OK; lint OK, 0 errors, 0 warnings; test OK, 31 files, 661 passed, 0 skipped; build OK |
| `npm run e2e` | 28 passed (the start page, the report page with reload and closed-tab resume, the history and facts lists, a wait for the free AI allowance, the access code asked again in a new tab, a refused step with retry, a missing report; plus the home page; desktop 1280 and phone 390, light and dark; no serious accessibility findings) |

Last round: 561 tests in 26 files. Unit and browser tests make no network or AI calls; the browser tests answer the API routes themselves, and the history live checks are also run end to end in unit tests on an invented network and a fake AI, including the token cap stopping them.

## Live runs

All on the free Groq account. No search key was set. No other paid or metered service.

### FACTS-2 (part B5): one run

| Model | Calls | Prompt | Answer | Total | Cap |
|---|---|---|---|---|---|
| `qwen/qwen3.8-27b` | 11 | 25,130 | 3,863 | 28,993 | 45,000 |
| `openai/gpt-oss-20b` | 8 | 4,055 | 1,969 | 6,024 | 15,000 |
| All | 19 | 29,185 | 5,832 | 35,017 | 60,000 |

| Market | Time |
|---|---|
| US (Day 0's saved pages) | 66.9 s |
| India (Day 0's saved pages) | 101.0 s |
| Xero (UK, apart, not in a bar) | 1.8 s |

| Market | AI claims | Refused by code | Rate | Bar 1 (at most 10%) | Kept quotes | Quotes not found | Bar 2 |
|---|---|---|---|---|---|---|---|
| US | 27 | 3 | 11.1% | **FAIL** | 23 | 0 | PASS |
| India | 24 | 3 | 12.5% | **FAIL** | 19 | 0 | PASS |

- **The refusals.** In the US and India, 6 claims were refused by `plan_not_in_quote` (3 and 3), and 3 more were dropped by the support check (not counted in bar 1). **US (3, all Avoma):** "Organization, $19 a seat a month" (the saved page shows $19 under Startup, and $29 under Organization, both billed annually), "Organization, $29, billed monthly" (a monthly price the annual figures on the saved page do not show, so I take it as not supported), and "Enterprise, $39, billed annually only", a right claim: its quote ("$39 $39 Per "recorder" seat per month…") lacks the heading "Enterprise" above it. **India (3, all Busy):** "Smart, ₹16,500" (the page calls that plan Standard), "Power, ₹5,000" and "Power+, ₹8,000" (neither price belongs to those plans). So the rule did its job in India, and in the US it cost one right claim. By my reading of the saved pages, right claims lost: US 1 of 27, India 0 of 24. This is my reading, not code's. (Xero, apart, also had 2 refused: Standard $54 and Lite $7, both right claims lost for the same reason.)
- **The 7 right claims FACTS-1 lost:** 1 kept again (Tally Silver ₹750, 1 month), 2 written by the AI and refused again (Avoma Enterprise $39; Xero Standard $54), 4 not written by the AI this time.
- **The 6 wrong-plan prices of FACTS-1:** 0 kept. 2 written by the AI and refused again, 4 not written this time.
- **Why the 2 right claims were refused again** (Avoma Enterprise $39, Xero Standard $54). The AI cited the line with the price and not the heading above it that holds the plan's name, so the quote window had no plan name to keep. This is the known weakness: the window works only inside the lines the AI cited.
- **Support check:** yes 31, partly 4, no 3, not answered 7. All 7 "not answered" are in India (Busy 6, ClearTax 1); they are kept as readings. I did not look into why. Question 8.
- **Time and waits (Q6).** 19 calls; the slowest took 59.1 s; Groq's own slowest answer took 2.8 s; none was stopped. 3 calls took more than 30 s (Gong 59.1, Zoho 58.0, Busy 37.6) and in each of them the client was holding the request back for the per-minute allowance (58.3, 57.4 and 35.7 s), with a "wait" from Groq of 9, 7 and 1 s. So the slow Qwen calls of RR-02 were waits for the allowance, not slow answers. The 30-second cut-off of RR-02 would have stopped these; the new limits (90 s a request, 20 s of busy wait, the browser waiting out the rest) do not.
- **Day 0 accuracy problems 2, 4 and 5:** answered in the results file.
- **One run.** No code fault was named, so no second run. The bar was not changed.

### HISTORY-1 (part D5): one run, `openai/gpt-oss-120b` only

| Model | Calls | Prompt | Answer | Total | Cap |
|---|---|---|---|---|---|
| `openai/gpt-oss-120b` | 7 | 28,154 | 2,631 | 30,785 | 60,000 |

| Market | Time |
|---|---|
| US | 295.0 s |
| India | 192.6 s |

Almost all of the time is archive reads (16 to 18 copies for a competitor, at most 1 request a second): 63 to 78 s a competitor. The AI's 7 calls took 0.7 to 2.2 s each, none was held back, none was stopped.

| Market | Competitors | AI changes | Refused by code | Rate | Bar 2 (at most 10%) | Kept | Quotes not found | Bar 3 | Decided competitors | Bar 4 (at least 2) | Bar 1 (Tally) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| US | 5 of 5 | 5 | 5 | 100.0% | **FAIL** | 0 | 0 | **FAIL** (not tested) | 2 | PASS | n/a |
| India | 5 of 5 | 1 | 0 | 0.0% | PASS | 1 | 0 | PASS | 4 | PASS | PASS |

**How each competitor ended.**

| Competitor | Ended | AI changes | Kept |
|---|---|---|---|
| Fireflies.ai | not confirmed | 2 | 0 |
| Otter.ai | not confirmed | 1 | 0 |
| Gong | no change | 0 | 0 |
| Chorus.ai | no change (7 copies, none differs) | 0 | 0 |
| Avoma | not confirmed | 2 | 0 |
| ClearTax GST | no change | 0 | 0 |
| Zoho Invoice | no change (3 copies, none differs) | 0 | 0 |
| Tally.ERP 9 | no change | 0 | 0 |
| ProfitBooks | no history (robots.txt asks us not to read the home page; no pricing page was read) | 0 | 0 |
| Busy Accounting Software | dated changes | 1 | 1 |

**The 5 refused US changes**, all refused by a rule that did its job:

- **Fireflies, "Pro plan price increased from $10 to $18"** (`plan_not_in_quote`): the quotes were "$10 Per seat/month billed annually" and "$18 $10 -40% per seat / month, billed annually". The page shows a discount ($18 struck through, $10 now), not a rise, so the AI's change was wrong, and its quotes had no plan name.
- **Otter, "Business plan price dropped from $30 to $24"** (`plan_not_in_quote`): the later quote is "$30 $24 /user/month 20% off for 3 months", a promotion; the price did not drop. Wrong, and no plan name in the quote.
- **Fireflies, headline "AI Notetaker" to "AI Assistant"** and **Avoma, Plus $49 to $24 and Business $79 to $29** (`not_consecutive`, 3 changes): the AI paired lines from two copies that are not next to each other. I do not have the cited lines in the saved outcome, so I cannot say which copies it paired.

**The Tally case.** The copy of 2025-06-10 was one of the 16 Tally copies compared (it was in the quarterly list, so Day 0's copy was not added). The AI gave no change for Tally, so no change has it on either side and bar 1 passes. This is a weak pass: **no price change of any competitor was counted or held back in the live run**, so Rule 5 has only been tested on fixtures (including the Tally case with ₹285 and ₹300). Question 3.

**The one kept change** (Busy, home page, audience): before, 2026-06-14, "BUSY - Accounting & GST Billing Software for SMBs in India BUSY is India's trusted accounting & GST billing software for SMBs…"; after, 2026-08-10, "BUSY - Accounting & GST Billing Software for MSMEs in India". Both quotes were found again by the verifier's own function.

**What "no change" means here.** Gong had 16 pairs of copies that all differed as text and the AI named no change in the lines it was shown, so the result is "no change to prices, plans, the free tier, the trial, the promise or the audience was found". It is not "the pages are the same", and the wording says so. The page text differs in every pair, mostly from scripts and page furniture. Question 4.

- **One run.** No code fault was named, so no second run. The bars were not changed.

## Screenshots

Saved in `screenshots/rr-03/` (not committed; the folder is ignored). Each is taken on desktop (1280) and phone (390), in light and dark, so 4 files:

- `history-*`: "What changed over time", with a kept change and its two quotes, a held-back price change, a set-aside change and the copies compared

## New wording (DRAFT)

Every sentence below is new in this round and is DRAFT until the owner approves it. Text built from a name or number is shown with `{…}`. Items marked "(the reviewer's)" were given in `docs/rounds/RR-03.md`.

**When the page text was changed.**
- "This page text was changed after it was read. Read the pages again." (the reviewer's)

**Country pages (notes on a competitor's pages).**
- "page for {country} not found; prices may be for another country." (the reviewer's wording, filled in; e.g. "page for the United Kingdom not found; …")
- "{page}: its prices are in {currency}, not {currency} (the currency of {country})."

**Progress lines for the history step.**
- "Reading the history: {name} ({n} of {m})."
- "Reading the history: {name}. The free AI allowance is used up for the moment; waiting {wait}, then going on."
- "No page was read for this competitor, so there is no history to read."
- "Read the history of {n} competitor(s). {n} change(s) found for {m} competitor(s). {n} competitor(s) with no change. {n} competitor(s) with changes that could not be confirmed. {n} competitor(s) with no history that could be read. {n} price change(s) held back until a second copy shows the new price."

**"What changed over time" (the history list).**
- "What changed over time"
- "Each change shows the words from both copies of the page. Code copied those words from the saved copies and found them there again. A price change is counted only when the old price and the new price each stand in two copies in a row."
- "Between {date} and {date}" · "Before, in the copy of {date}:" · "After, in the copy of {date}:" · "the page as it is today" · "A copy from the web archive."
- "No changes to show for this competitor."
- "Held back ({n})" · "These price changes are not counted yet, and why."
- "Set aside ({n})" · "The AI gave these changes, and the checks did not keep them." · "Its quotes were:"
- "Copies compared ({n})" · "Notes"
- Result badges: "Changes found" · "No change" · "Not confirmed" · "No history"

**How a competitor's history ends.**
- "Found {n} change(s) between {date} and {date}." (+ " {n} price change(s) held back: the new price was not seen in two copies in a row.")
- "No change to prices, plans, the free tier, the trial, the promise or the audience was found between {date} and {date}."
- "The pages did not change between {date} and {date}."
- "The pages changed between {date} and {date}, but no change could be shown with a quote from both copies."
- "No history could be read. {reasons}"

**Why a price change is held back.**
- "The new price is seen in one copy only, so it is not counted as a change yet."
- "The new price is seen in the last copy only, so it is not counted as a change yet."
- "The old price is seen in one copy only, between copies that do not show it, so it is not counted as a change."

**Why a change was set aside.**
- "the lines it points to are not in the copies"
- "the two sides are not from two copies of the same page in a row"
- "a quote is too short to prove it"
- "a price change must show an amount on both sides"
- "a number in it is not in its quote"
- "it gives a price but names no plan"
- "the plan's name is not in the quote"
- "the two quotes do not show a change"
- "the two copies show different currencies, which is more likely the visitor's country than a change"
- "a quote was not found in its saved copy"

**Notes on a competitor's history.**
- "{page}: no page was read, so there is no history of it."
- "{page}: its robots.txt asks us not to read it." (the reason wording is RR-01's)
- "{page}: the web archive did not answer, so its history could not be read."
- "{page}: the web archive gave no list of copies."
- "{page}: the web archive has no copy of it in the last two years."
- "{page}: {n} archived copy/copies could not be read."
- "The web archive is not available here, so no history was read."
- "Only one copy of each page could be read, so there is nothing to compare."
- "The AI gave {n} changes; the first {max} were checked."
- "Reading the web archive took too long, so only the copies read in time are used."

**For the owner only** (the scripts and their results files): the FACTS-2 and HISTORY-1 headings and tables, the "Tally case" section, "OWNER: …" lines.

## Questions

1. **FACTS-2 bar 1 failed in both markets, by one claim each. What now?** Bar 1 counts every claim the code refused, but in India all 3 refusals were wrong-plan prices that the rule was written to stop (and in the US 2 of 3). Counting only right claims lost, by my reading, the rate is US 1 of 27 (3.7%) and India 0 of 24 (0%). I did not change the bar, and I did not run again (no code fault). Options: **a.** accept that the bar was missed and read it as above (recommended: the code did what the PRD asks, and no wrong price was kept: 0 of 6); **b.** you redefine bar 1 for later checks as "right claims lost" (it needs a person's reading, because code cannot tell a right claim from a wrong one); **c.** in a later round, when the line directly above the AI's cited lines is exactly the plan's name, add it to the quote (this would have saved Avoma's Enterprise $39; the risk is layouts where the name comes after its price and so belongs to the plan below).
2. **HISTORY-1 US missed bars 2 and 3.** In the US every change the AI gave was refused: 2 were wrong readings of a discount or a promotion (the rule refused them for a missing plan name, but they were wrong in themselves), and 3 paired lines from copies that are not next to each other. Nothing was kept, so bar 3 could not be shown. No code fault, so no second run. The AI is given all the changed lines of a page at once, and it mixes copies up. A fix I would suggest: **a.** ask for one pair of copies at a time (one call a pair; US competitors have 16 pairs but most pairs have no price-like change, so I would call only the pairs where a changed line holds an amount, a plan word or a trial word), and **b.** tell the AI that a struck-through price and "x% off" are not a change of price; then **c.** run a pre-registered HISTORY-2 on the same competitors (about 60,000 tokens). Or accept the result as "the rules kept wrong changes out, the AI was poor at finding right ones" and move on. I recommend a, b and c.
3. **Rule 5 is untested on live data.** In the live run no price change was counted or held back for any of the 10 competitors, and the Tally bar passed because the AI gave no change for Tally. The rule is tested on fixtures, including the Day 0 Tally copy. Is that enough until HISTORY-2, or do you want a live case with a known price change (I do not know of one among these competitors)?
4. **"No change" is a statement about what the AI was shown** (at most 2,000 tokens of changed lines), not about the pages. Gong's 16 pairs all differed as text. Is the wording ("No change to prices, plans, the free tier, the trial, the promise or the audience was found between {date} and {date}") fair, or should it say less?
5. **Stored reports from before RR-03 have no signature.** "Find the facts" refuses them with "Read the pages again", and nothing reads the pages again by itself: the founder starts a new report. Acceptable, as nobody but us has a report yet?
6. **Limits I set without you:** 30 history requests for each visitor in 10 minutes (a full report of 8 competitors needs 8). Also: history archive reads wait up to 25 seconds with one more try after 3 seconds, while the pages route waits 8 seconds and does not try again. The history route's time budget for archive reads is 150 s. Are these right?
7. **Country pages are untested live and look only at the first country.** The pages are chosen by the country of the first country of the idea. A report for two countries gets the first one's pages. Is that right until a later round?
8. **The support check did not answer for 7 of India's 19 claims** (Busy 6, ClearTax 1), so they are shown as readings. I did not look into the cause (an unusable answer from `openai/gpt-oss-20b`, or a cut-off). Should a later round look at it before anyone relies on "reading" for India?
9. **Xero apart in FACTS-2.** The round file said the same saved pages as FACTS-1, US and India, and said nothing about Xero; I ran Xero apart (1.8 s, no bar) only to answer the "7 right claims" question, because one of the 7 is Xero's. Was that the right reading?
