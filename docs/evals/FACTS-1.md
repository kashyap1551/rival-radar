# Facts check 1 (RR-02, part D)

Written before any live call. The bars below are fixed now and are not changed after the run.

## What is run

`npm run eval -- facts` runs the facts step of RR-02 once for each competitor of 3 markets, as a full report would, and then checks the result with code that does not use the AI:

1. **The pages.**
   - US and India: the home and pricing pages saved in Day 0 (`day0/raw/us/state.json` and `day0/raw/in/state.json`, never committed): 5 competitors each. A competitor with no saved page is read live. The Day 0 pages have no separate product page.
   - UK, Making Tax Digital: the first 5 passing proposals of the idea "Invoicing and tax returns for UK sole traders under Making Tax Digital." in the last PROPOSE-2 run (`day0/raw/propose-2-3.json`, never committed). Their home, product and pricing pages are read live with the same code as the live product, one request a second for each site, robots.txt obeyed (no live and no archive read of a page it forbids).
2. **The facts.** For each competitor the code numbers the lines of the saved pages, and `qwen/qwen3.8-27b` returns claims (a sentence, the first and last line, a plan name where there is one) and what it did not find. Code copies each quote from the lines and applies the rules of PRD section 9 (see below). The verifier looks each quote up in the saved page again.
3. **The support check.** For each claim code kept, `openai/gpt-oss-20b` says whether the quote states the claim: yes, partly or no. No drops the claim; partly keeps it as a reading.

Free Groq account only. No other paid or metered service.

## The rules the code applies to each claim

A claim is refused by code when:

- its quote is too short (8 characters, or 2 with a digit);
- a number or an amount in the claim is not in its quote ("₹1,100" is 1100, "$19.99" is 19.99);
- it is a plan claim that names no plan, or the plan it names is not in the quote;
- it says that something is absent and its quote does not say so;
- the lines it names are not on the pages, or are on two pages;
- the verifier does not find its quote in the saved page.

A claim that says "no free plan" or "no free trial" is not refused: it becomes a "not found" line, as does anything the AI lists as not found.

## Pass bars, for each market

1. **At most 10% of the AI's claims are refused by code**, that is, of all the claims the AI wrote for the market's competitors. Claims moved to "not found" and claims dropped by the support check are counted and reported, and are not "refused by code" for this bar.
2. **Every kept quote is found in its saved page**, checked again by the verifier's own function on the page texts, apart from the code that copied the quote.

A market that is not run because of a token cap counts as failed.

## Also reported (not part of the bar)

- The support check's counts: yes, partly, no, and any claim it did not answer.
- Where claims were refused or dropped: how many by each rule.
- The Day 0 accuracy problems (docs/rounds/RR-00-report.md), each with the question "is it now caught, and by which rule?" and the evidence:
  - **Problem 2, Busy's free plan.** Day 0 said the free version had become a 15-day trial, while today's pricing page still shows a free plan. That came from the history step, which RR-02 does not build. What this check can show is what the facts say today: it counts as caught when a kept fact for Busy states a free plan with a quote from today's page, and no "not found" line says there is no free plan. The history half of the problem is for the round that builds the history step.
  - **Problem 4, Gong's "no free plan and no free trial".** Caught when no kept claim for Gong says that a free plan or a free trial is absent. The report says what became of each such claim: moved to "not found" by the absence rule, or listed as "not found" by the AI itself.
  - **Problem 5, thin quotes** (a price with no plan, such as "$30" and "$19.99"). Caught when every kept plan claim has its plan's name and all its numbers in its quote. The report counts the plan claims refused by each rule.
- Tokens used for each model, and the time for each market.

## Token cap

90,000 tokens in all: at most 60,000 on `qwen/qwen3.8-27b` and at most 30,000 on `openai/gpt-oss-20b`. The code refuses a call that would pass either cap (the largest size the call may have is set aside before it is sent), stops, and says which competitors were not run. The order is US, India, UK.

## One run

One run. A second run is made only if a fault in the code made the check fail, and the report then says which fault and shows both runs. The bars are not changed.

## Where the result goes

`docs/evals/FACTS-1-results.md`, written by the script: for each market and competitor the counts, each kept fact with its quote and page address, each claim set aside with its reason, the "not found" lines, and the answers to the three problems. Quotes are at most 300 characters; no page text is kept in it, and no keys. The full outcomes are saved under `day0/raw/` (never committed).
