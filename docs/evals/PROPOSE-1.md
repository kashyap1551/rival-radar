# Propose check 1 (RR-01, part G)

Written before any live call. The bar below is fixed now and is not changed after the run.

## What is run

`npm run eval -- propose` runs the propose step of RR-01 (part D2) once for each of the 3 ideas below, as a full report would (8 proposals asked for):

- `openai/gpt-oss-120b` names up to 8 competitors, each with a company name, a product name, a domain, a product page and a reason. Tavily candidates are added to the question only if `TAVILY_API_KEY` is set when the script runs. The script says whether they were used.
- The code then checks every proposal as the live product does: the domain is an ordinary public address (names looked up, every address public), the home page and the product page answer, and robots.txt allows both. Real websites are read, one request a second for each site.
- Free Groq account only. No other paid or metered service.

## The 3 ideas

| # | Country | Idea |
|---|---|---|
| 1 | US | An AI tool that finds and ranks B2B leads for small sales teams. |
| 2 | India | A UPI app for flatmates to split rent, bills and groceries. |
| 3 | UK | Invoicing and tax returns for UK sole traders under Making Tax Digital. |

## Pass bar, for each idea

1. At least 5 proposals pass all the checks of part D.
2. Each passing proposal has a product page on its own domain.

## For the owner to judge

For each idea, the top 5 names: the first 5 proposals, in the AI's order, that passed the checks. Are at least 4 of the 5 ones you would name? This is not part of the bar. The code cannot know it.

## Token cap

20,000 tokens in all, counted over every call of the check. The code refuses a call that would pass the cap. The tokens and the time are printed for each idea and in all.

If the check fails because of a fault in the code, the fault is fixed and the whole check is run once more, only if the tokens left allow it. Both runs are then reported.

## Where the result goes

`docs/evals/PROPOSE-1-results.md`, written by the script: names, domains, product page addresses, reasons, and what each check found. No page texts, no keys. The round report summarises it.
