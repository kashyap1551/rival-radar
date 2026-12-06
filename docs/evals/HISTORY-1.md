# History check 1 (RR-03, part D5)

Written before any live call. The bars below are fixed now and are not changed after the run. Check 1 of the history step is run once, on the competitors Day 0 read in the US and India.

## What is run

`npm run eval -- history1` runs the history step once for each competitor of 2 markets, as the live history route runs one competitor: a new Groq client for each request, one request to Groq may take 90 seconds, the client waits at most 20 seconds for a "busy" answer, a longer wait is waited out and the request made again as the browser does (at most 90 seconds each time, at most 5 times for one competitor), and the AI call ends within 270 seconds of the start.

1. **The competitors.** The same 10 as the facts check 2 (docs/evals/FACTS-2.md), from Day 0's saved sets (`day0/raw/us/state.json` and `day0/raw/in/state.json`, never committed):
   - US: Fireflies.ai, Otter.ai, Gong, Chorus.ai, Avoma.
   - India: ClearTax GST, Zoho Invoice, Tally.ERP 9, ProfitBooks, Busy Accounting Software.
2. **The page as it is today** is the home page and the pricing page that Day 0 saved for the competitor. It is the last copy. No competitor's page is read live in this check.
3. **The archived copies** are read live from `web.archive.org` and nowhere else: for the home page and the pricing page of each competitor, one copy for each quarter over the last two years (the closest to each of the 8 dates, if one lies within 45 days of it), by the Wayback CDX list and the "id_" copy. At most one request a second; a request may take 25 seconds and is asked once more after 3 seconds. This is the same reader as the route's.
4. **robots.txt.** Before a page's archive is asked for, the competitor's own `robots.txt` is read (one request for each site, as the pages step does) and the page is left alone if it asks us not to read it: no live and no archive read.
5. **The Tally copy of Day 0.** Day 0 saved a copy of Tally's pricing page of 2025-06-10 that shows ₹285 and ₹300 for one month. If the quarterly copies hold none within 20 days of that date, the copy Day 0 saved is added to Tally's copies, so that the case is really run. No other competitor gets a copy from Day 0.
6. **The changes.** For each competitor the code numbers the lines of the copies, shows the AI only the lines that differ between two copies in a row (with a few lines around them), and `openai/gpt-oss-120b` returns changes `{kind, plan, before lines, after lines}`. Code copies both quotes, applies the number rule and the plan rule of part B to each side, and Rule 5 to prices. Copies that are the same line for line are never sent to the AI.
7. **Rule 5 (PRD section 9, rule 5).** A price change counts only if the new price appears in 2 copies in a row, or in one copy and the live page, "appears" meaning the amounts and the plan's name together in one run of at most 300 characters.

Free Groq account only. No other paid or metered service.

### Where this reads Rule 5 more strictly than its words

Written down now, so that nobody reads it as a change after the run.

- **The old price must also be steady.** Rule 5 speaks of the new price only. The Tally bar below ("no counted Tally change from the 2025-06-10 copy") needs more: with the new price alone, the change from ₹285 (in the copy of 2025-06-10 only) to ₹750 (in every copy after it) would be counted. So a price change counts only when the old price too stands in the copy before it, unless the older copy is the first copy we have. A price that stands in one copy only, between two copies that do not show it, never gives a counted change, in either direction.
- **A price seen only on the live page is held back.** If the new price is in the last copy only (the page as it is today), it is "held back", not counted: there is no second copy yet.
- **"One copy and the live page" means next to each other.** The copy and the live page must be in a row.
- **A change must show something on both sides.** A plan that only appeared, or only disappeared, has no quote on one side and is not reported: an absence cannot be quoted.

## Pass bars, for each of the two markets (US and India)

1. **No counted Tally change from the copy of 2025-06-10** (India; the US has no Tally and shows "n/a"). The copy must be one of the copies compared. A counted change that has that copy on either side, as its before or its after, fails the bar. If Tally is not run or its copy is not compared, the bar is not tested and fails.
2. **At most 10% of the AI's changes are refused by code**: refused by code = changes the code's rules turned down (lines not in the copies, not in two copies in a row, a quote too short, no amount on a side, a number not in its quote, a plan not named or not in a quote, the quotes show no change, two currencies, a quote not found). A price change that Rule 5 holds back is not "refused by code": it is counted apart as "held back". The same change given twice counts once. A market where the AI gives no change at all cannot show the rate: the bar is "not tested" and fails.
3. **Every kept change has both quotes found** in their saved copies, checked again by the verifier's own function on the copies' texts, apart from the code that copied the quotes. A market with no kept change cannot show it: the bar is "not tested" and fails.
4. **At least 2 competitors of the market end with dated changes, or with a clear "did not change"**: the competitor's result is "changes", or "unchanged" (the pages did not change, or no change of the kinds looked for was found). "Not confirmed" and "no history" do not count.

A market that is not run because of the token cap counts as failed.

## Also reported (not part of the bar)

1. **The Tally case**: whether the copy was among the copies compared, whether it was added from Day 0, and every change the AI gave that has it on either side, with what the code did to it (held, set aside).
2. **How each competitor ended**: dated changes, "pages did not change", not confirmed, or the reason no history could be read (robots.txt, no copy in the archive, the archive did not answer, no page to read).
3. **Copies**: how many archived copies were read for each competitor, and their dates.
4. **Held back and set aside**: every price change held back by Rule 5 and why; every change refused by the code and the rule; counts for each rule.
5. **Every call to the AI**: the seconds it took in all, the seconds the request was held back, the seconds Groq took, each wait Groq asked for, the requests sent, and whether it was stopped.
6. **Tokens** for `openai/gpt-oss-120b`, and **the time** for each market.

## Token cap

60,000 tokens in all, every one of them on `openai/gpt-oss-120b`. The code refuses a call that would pass the cap (the largest size the call may have is set aside before it is sent), stops, and says which competitors were not run. The order is US, then India. The archive reads and the robots.txt reads use no tokens.

## One run

One run. A second run is made only if a fault in the code made the check fail, and the report then says which fault and shows both runs. The bars are not changed.

## Where the result goes

`docs/evals/HISTORY-1-results.md`, written by the script: the bars, the Tally case, how each competitor ended, the call table, the rules that set changes aside, and for each competitor its copies, kept changes (both quotes, dates, addresses), held-back changes and set-aside changes. Quotes are at most 300 characters; no page text is kept in it, and no keys. The full outcomes are saved under `day0/raw/` (never committed).
