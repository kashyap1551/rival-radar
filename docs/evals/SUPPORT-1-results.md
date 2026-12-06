# Support check 1 (the competitors with claims left unanswered, to find the cause): results

Written by `npm run eval -- support1`. What is run, the cap and how the counts are read are in `docs/evals/SUPPORT-1.md`, written before the run. The claims are the ones FACTS-2 sent to its support check (its kept claims, and the claims that check dropped). Quotes are at most 300 characters; no page text and no keys are kept here.

## Before and after

| Market | Competitor | Claims | Before: yes / partly / no / not answered | After: yes / partly / no / not answered | Tokens | Seconds |
|---|---|---|---|---|---|---|
| India | ClearTax GST | 7 | 5 / 0 / 1 / 1 | not run or stopped: The AI step "support check for ClearTax GST" failed: the answer was not valid JSON, also on the second try. | 1891 | 1.4 |
| India | Busy Accounting Software | 8 | 1 / 1 / 0 / 6 | 1 / 1 / 0 / 6 | 930 | 0.5 |
| all | | 15 | 6 / 1 / 1 / 7 | 1 / 1 / 0 / 6 | 2821 | |

## Tokens

openai/gpt-oss-20b: 3 calls, 2451 prompt + 370 completion = 2821 tokens.

In all: 2821 of 3000 allowed for this run.

## Claims with no answer

- ClearTax GST: no answer for items 1, 2, 3, 4, 5, 6, 7 of 7.
- Busy Accounting Software: no answer for items 3, 4, 5, 6, 7, 8 of 8.

## The raw answers

What the model wrote back for each request, cut at 700 characters here (the whole answer is in `day0/raw/`, never committed). `usable` is whether the schema took it.

- Busy Accounting Software, attempt 1, stopped by "length", usable: `{"checks":[{"n":1,"answer":"partly"},{"n":2,"answer":"yes"}]}`
