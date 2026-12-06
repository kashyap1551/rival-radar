# Facts check 2 (RR-03, part B5)

Written before any live call. The bars below are fixed now and are not changed after the run. It follows [check 1](FACTS-1-results.md), which met bar 2 in all three markets and bar 1 only for the UK (US 22.2% and India 35.7% of the AI's claims refused by code, 16 of 18 of them because "the plan's name is not in the quote").

## What changed since check 1

1. **The prompt** asks for a plan's name only on a "plan" claim (and on a free plan or trial claim when the page names that plan), exactly as the page writes it, with the name first in the lines it cites.
2. **The quote window.** For a span of lines longer than 300 characters, code cuts the quote to the shortest run of those lines (at most 300 characters) that holds every number of the claim and the plan's name, and that ends on a line with one of the numbers. A plan's name that comes after the price is not used: it belongs to the next plan. If no run holds both, the plan rule refuses the claim, as before.
3. **The page for the country** is not part of this check (it works on pages that were already saved). It is tested on fixtures.
4. **The route's limits.** Each competitor is one request, run as the live facts route runs it: a new Groq client for each request, one request to Groq may take 90 seconds, the client waits at most 20 seconds for a "busy" answer, the claims call ends within 200 seconds of the start and the support check within 270. A "wait" answer longer than that is waited out and the request is made again, as the browser does (at most 90 seconds each time, at most 5 times for one competitor).

## What is run

`npm run eval -- facts2` runs the facts step once for each competitor of 2 markets, then once for one more competitor, as a full report would:

1. **US and India:** the home and pricing pages saved in Day 0 (`day0/raw/us/state.json` and `day0/raw/in/state.json`, never committed): the same pages as check 1, 5 competitors each. A competitor with no saved page is read live. There is no UK market in this check.
2. **Xero (UK), apart:** the pages that check 1 read live and saved in `day0/raw/facts-1.json` (never committed). It is run only to answer one of the questions below, and is in no bar.
3. **The facts.** For each competitor the code numbers the lines of the saved pages, and `qwen/qwen3.8-27b` returns claims and what it did not find. Code copies each quote and applies the rules of PRD section 9. The verifier looks each quote up in the saved page again.
4. **The support check.** For each claim code kept, `openai/gpt-oss-20b` says whether the quote states the claim: yes, partly or no.

Free Groq account only. No other paid or metered service.

## Pass bars, for each of the two markets (US and India)

The same as check 1:

1. **At most 10% of the AI's claims are refused by code**, that is, of all the claims the AI wrote for the market's competitors. Claims moved to "not found" and claims dropped by the support check are counted and reported, and are not "refused by code" for this bar.
2. **Every kept quote is found in its saved page**, checked again by the verifier's own function on the page texts, apart from the code that copied the quote.

A market that is not run because of a token cap counts as failed. Xero is in neither bar.

## Also reported (not part of the bar)

1. **The 7 right claims that check 1 lost.** Check 1 refused them because their quote, cut to the line with the price, lacked the plan's name. I read them against the saved pages by hand. Each is found again by code: a kept plan claim of the same competitor whose `plan` holds the plan's words (as whole words) and whose sentence holds the price.

   | # | Competitor | Plan | Price |
   |---|---|---|---|
   | 1 | Avoma (US) | Enterprise | $39 |
   | 2 | Xero (UK, apart) | Standard | $54 (after $5.40 for 3 months) |
   | 3 | Tally (India) | Silver | ₹750, 1 month |
   | 4 | Tally (India) | Silver | ₹2,250, 3 months |
   | 5 | Tally (India) | Silver | ₹9,000, 12 months |
   | 6 | Tally (India) | Gold | ₹6,750, 3 months |
   | 7 | Tally (India) | Gold | ₹27,000, 12 months |

   For each: kept again, written by the AI and refused, or not written by the AI this time. The AI may write other claims than it did in check 1, so "not written" is a possible answer, and is not a fault of the code.
2. **The 6 prices on the wrong plan that check 1 rightly refused.** They are the Day 0 problem 5 again: a price put on a plan that is not its own.

   | # | Competitor | Plan the AI named | Price | What the page shows |
   |---|---|---|---|---|
   | 1 | Busy (India) | Smart | ₹16,500 | the ₹16,500 plan is Standard |
   | 2 | Busy (India) | Mobile Accounting | ₹5,000 | the plan is Start |
   | 3 | Busy (India) | Mobile Accounting | ₹8,000 | the plan is Smart |
   | 4 | Busy (India) | Mobile Accounting | ₹12,000 | the plan is Power |
   | 5 | Avoma (US) | Organization | $19 | Team costs $19 |
   | 6 | Avoma (US) | Team | $29 | Organization costs $29 |

   For each: kept (this is a failure of the new quote window), written by the AI and refused again, or not written by the AI this time.
3. **How many claims each rule refused**, and how that compares with check 1, where 16 of the 18 claims refused in the US and India together were refused by the plan rule (`plan_not_in_quote`).
4. **The support check's counts:** yes, partly, no, and any claim it did not answer.
5. **The Day 0 accuracy problems 2, 4 and 5**, as in check 1.
6. **Every call to the AI** (RR-03, answer 6): the seconds it took in all; the seconds the client held the request back; the seconds Groq took to answer; every wait Groq asked for, and its seconds; the requests sent; and whether the call was stopped and why. Also, for each competitor, how many times the request was waited out and asked again, and for how long.
7. **Tokens used for each model, and the time for each market.**

## Token cap

60,000 tokens in all: at most 45,000 on `qwen/qwen3.8-27b` and at most 15,000 on `openai/gpt-oss-20b`. The code refuses a call that would pass either cap (the largest size the call may have is set aside before it is sent), stops, and says which competitors were not run. The order is US, India, then Xero.

## One run

One run. A second run is made only if a fault in the code made the check fail, and the report then says which fault and shows both runs. The bars are not changed.

## Where the result goes

`docs/evals/FACTS-2-results.md`, written by the script: for each market and competitor the counts, each kept fact with its quote and page address, each claim set aside with its reason, the "not found" lines, the answers to the three problems and the two lists above, and the call table. Quotes are at most 300 characters; no page text is kept in it, and no keys. The full outcomes are saved under `day0/raw/` (never committed).
