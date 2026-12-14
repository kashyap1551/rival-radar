# History check 2 (RR-04, part B4)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written before any live call. The bars below are fixed now and are not changed after the run. It follows [check 1](HISTORY-1-results.md), where India met all four bars (one change kept) and the US met bar 4 only: all 5 of the AI's changes were refused by code and none was kept. The same competitors, the same four bars and the same cap are used.

## What changed since check 1

1. **One call for each pair of copies.** The AI is asked about one pair of copies in a row at a time (the older copy and the newer copy of one page), and shown only the lines that differ between the two, with two lines before and one after each. At most 600 tokens of lines are shown for a pair.
2. **Only pairs worth asking about.** A pair is asked about only when a line that differs holds an amount of money, a plan word (plan, tier, pricing, price, billed, per seat, per user, per month, annually, monthly, free plan, and the like) or a trial word (trial, free for n days, money-back, no credit card). A pair with no such line is never asked about. No call is made for copies that are the same line for line.
3. **At most 4 pairs for a competitor**, one call each, to keep to the cap: a call costs about 1,500 tokens (the instructions are about 650 of them). When more pairs qualify, the ones whose amounts differ come first, then the oldest; the note on the competitor says how many were left.
4. **The discount rule.** The instructions say that a struck-through price, "x% off", an introductory price, a promotion or a coupon is not a change of price. Code also refuses a price change whose newer quote still shows the old price (the amount of the older side), as "the old price is still shown", and one whose quotes speak of a percentage off, a discount, a coupon, "limited time" or an introductory offer, as "promotion".
5. **The pair is checked.** A change must have its two sides in the two copies of the pair the AI was shown; lines of any other copy are refused as "not in a row".
6. **The wording of "no change"** is now "No change was found in the lines we compared ({n} pairs of copies, {date} to {date})." (RR-04, answer 4).

Everything else is as in [HISTORY-1](HISTORY-1.md): the copies, the robots.txt rule, the Tally copy of Day 0, the number rule and the plan rule on each side, and Rule 5 (read as that file says, more strictly than its words).

## What is run

`npm run eval -- history2` runs the history step once for each competitor of 2 markets, as the live history route runs one competitor: a new Groq client for each request, one request to Groq may take 90 seconds, the client waits at most 20 seconds for a "busy" answer, a longer wait is waited out and the request made again as the browser does (at most 90 seconds each time, at most 5 times for one competitor), and the AI calls end within 270 seconds of the start.

1. **The competitors.** The same 10 as the history check 1 (US: Fireflies.ai, Otter.ai, Gong, Chorus.ai, Avoma; India: ClearTax GST, Zoho Invoice, Tally.ERP 9, ProfitBooks, Busy Accounting Software), from Day 0's saved sets (`day0/raw/us/state.json` and `day0/raw/in/state.json`, never committed).
2. **The page as it is today** is the home page and the pricing page that Day 0 saved. It is the last copy. No competitor's page is read live in this check.
3. **The archived copies** are read live from `web.archive.org` and nowhere else: one copy for each quarter over the last two years for the home page and the pricing page of each competitor, at most one request a second, as in check 1. A page whose robots.txt asks us not to read it is left alone.
4. **The Tally copy of Day 0** (2025-06-10, ₹285 and ₹300 for one month) is added to Tally's copies if the quarterly copies hold none within 20 days of that date.
5. **The changes.** As above. `openai/gpt-oss-120b` only.

Free Groq account only. No other paid or metered service.

## Pass bars, for each of the two markets (US and India)

The same four bars, with the same words, as [HISTORY-1](HISTORY-1.md):

1. **No counted Tally change from the copy of 2025-06-10** (India; the US shows "n/a"). If Tally is not run or its copy is not compared, the bar is not tested and fails.
2. **At most 10% of the AI's changes are refused by code.** Refused by code means a change that the code's rules turned down: the rules of check 1 and the two new ones (the old price is still shown; a promotion). A price change that Rule 5 holds back is counted apart as "held back". The same change given twice counts once. A market where the AI gives no change at all cannot show the rate: the bar is "not tested" and fails.
3. **Every kept change has both quotes found** in its saved copy, by the verifier's own function. A market with no kept change cannot show it: "not tested" and fails.
4. **At least 2 competitors of the market end with dated changes, or with a clear "no change"** (the result is "changes" or "unchanged"). "Not confirmed" and "no history" do not count. A competitor that no pair was asked about, or whose pairs the AI answered with no change, ends as "no change" and counts.

A market that is not run because of the token cap counts as failed.

### What this check cannot show, written down now

- **Promise and audience changes are found only when a changed line also holds an amount, a plan word or a trial word** (RR-04, answer 2: "call only for pairs where a changed line holds…"). The one change that check 1 kept (Busy's audience, "SMBs" to "MSMEs") has no such word, so it will probably not be found again. India's bar 3 may then be "not tested" and fail. That would be a result of the rule, not a fault in the code, and the bars are not changed.
- **A "no change" says what the AI was shown**, not that the pages are the same.

## Also reported (not part of the bar)

1. **The Tally case**, as in check 1.
2. **How each competitor ended**, and for each: copies read, pairs compared, pairs with lines that differ, pairs asked about, pairs left over (the note).
3. **A real price change** (RR-04, answer 3): whether any price change was counted or held back for any competitor, with its quotes and dates. If none was, the report says that Rule 5 has still only been tested on fixtures.
4. **Every call to the AI**, with the pair it was about: the seconds it took in all, the seconds the request was held back, the seconds Groq took, each wait Groq asked for, the requests sent, and whether it was stopped.
5. **Held back and set aside**: every price change held back by Rule 5 and why; every change refused by code and the rule; counts for each rule, in particular the two discount rules.
6. **Tokens** for `openai/gpt-oss-120b`, and **the time** for each market.

## Token cap

60,000 tokens in all, every one of them on `openai/gpt-oss-120b`. The code refuses a call that would pass the cap (the largest size the call may have is set aside before it is sent), stops, and says which competitors were not run. The order is US, then India. The archive reads and the robots.txt reads use no tokens. Check 1 used 30,785 tokens for 7 calls; this check makes more, smaller calls (at most 4 for each of the 7 competitors that have copies that differ, so at most 28 calls, about 42,000 tokens).

## One run

One run. A second run is made only if a fault in the code made the check fail, and the report then says which fault and shows both runs. The bars are not changed.

## Where the result goes

`docs/evals/HISTORY-2-results.md`, written by the script: the bars, the Tally case, how each competitor ended, the call table, the rules that set changes aside, and for each competitor its copies, kept changes (both quotes, dates, addresses), held-back changes and set-aside changes. Quotes are at most 300 characters; no page text is kept in it, and no keys. The full outcomes are saved under `day0/raw/` (never committed).

## Note, 2026-12-06 (RR-05), written after the result was seen

The reviewer changed bar 2 for checks **after** this one to "at most 1 refusal when the AI gives fewer than 10 changes, otherwise at most 10%". The bar above is the one this check was run with, and its result (the US failed bar 2 with 1 of 7 refused) stays FAIL in [HISTORY-2-results.md](HISTORY-2-results.md).
