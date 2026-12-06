# Propose check 2 (RR-02, part B6)

Written before any live call. The bar below is fixed now and is not changed after the run. It follows [check 1](PROPOSE-1-results.md), which passed for 1 of 3 ideas (2, 4 and 8 proposals passed).

## What is run

`npm run eval -- propose2` runs the propose step of RR-02 once for each of the 4 ideas below, as a full report would (8 proposals asked for):

- `openai/gpt-oss-120b` names up to 8 competitors, each with a company name, a product name, a domain, a product page and a reason, and writes 2 or 3 short App Store search terms in the same answer.
- The App Store is searched with those terms for the idea's country (Apple's iTunes Search API, no key). The 15 apps with the most ratings whose seller gives a domain are merged with the AI's proposals by domain. A product that only the App Store found is added after the AI's.
- The code checks every proposal as the live product does: the domain is an ordinary public address, the home page and the product page answer, and robots.txt allows both. When the AI's product page is "not found", code looks in the home page's links for one whose text or address holds the product's name, and otherwise uses the home page.
- If fewer than 5 proposals pass, the AI is asked once more, never more than once.
- Tavily candidates are added to the question only if `TAVILY_API_KEY` is set when the script runs. The script says whether they were used.
- Real websites are read, one request a second for each site. The step is given 55 seconds, as in the real route.
- Free Groq account only, `openai/gpt-oss-120b` only. No other paid or metered service.

## The 4 ideas

| # | Country | Idea |
|---|---|---|
| 1 | US | An AI tool that finds and ranks B2B leads for small sales teams. |
| 2 | India | A UPI app for flatmates to split rent, bills and groceries. |
| 3 | UK | Invoicing and tax returns for UK sole traders under Making Tax Digital. |
| 4 | India | A GST billing and invoicing app for small shops in India. |

## Pass bar, for each idea

1. At least 5 proposals pass all the checks.
2. And, for three of the ideas, a product that anyone in the market would name is among the passing proposals:
   - idea 1: Apollo or ZoomInfo
   - idea 2: Splitwise
   - idea 4: Vyapar or myBillBook

"Among the passing proposals" means: the name, ignoring case, spaces and punctuation, is in the product, the company or the domain of a proposal that passed. An idea that is not run because of the cap counts as failed.

## For the owner to judge

For each idea, the top 5 names: the first 5 proposals, in the order shown, that passed. Are at least 4 of the 5 ones you would name? This is not part of the bar. The code cannot know it.

## Token cap

15,000 tokens in all, counted over every call of the check (`openai/gpt-oss-120b` only). The code refuses a call that would pass the cap. The tokens and the time are printed for each idea and in all.

## One run

One run. A second run is made only if a fault in the code made the check fail, and the report then says which fault, and shows both runs. The bar is not changed.

## Where the result goes

`docs/evals/PROPOSE-2-results.md`, written by the script: names, domains, product page addresses, where each proposal came from (the AI, the App Store, or both), what each check found, and how many times the AI was asked. No page texts, no keys. The names, domains and addresses of the passing proposals are also saved under `day0/raw/` (never committed), so that the facts check (FACTS-1) can read the UK idea's top 5 live.
