# Support check 2 (every saved claim of FACTS-2, after the fix): results

Written by `npm run eval -- support2`. What is run, the cap and how the counts are read are in `docs/evals/SUPPORT-1.md`, written before the run. The claims are the ones FACTS-2 sent to its support check (its kept claims, and the claims that check dropped). Quotes are at most 300 characters; no page text and no keys are kept here.

## Before and after

| Market | Competitor | Claims | Before: yes / partly / no / not answered | After: yes / partly / no / not answered | Tokens | Seconds |
|---|---|---|---|---|---|---|
| US | Fireflies.ai | 8 | 7 / 0 / 1 / 0 | 7 / 0 / 1 / 0 | 877 | 0.8 |
| US | Otter.ai | 8 | 8 / 0 / 0 / 0 | 8 / 0 / 0 / 0 | 580 | 0.3 |
| US | Gong | 3 | 2 / 1 / 0 / 0 | 2 / 1 / 0 / 0 | 603 | 0.5 |
| US | Avoma | 5 | 3 / 2 / 0 / 0 | 3 / 2 / 0 / 0 | 622 | 0.6 |
| India | ClearTax GST | 7 | 5 / 0 / 1 / 1 | 6 / 0 / 1 / 0 | 1039 | 0.8 |
| India | Tally.ERP 9 | 6 | 5 / 0 / 1 / 0 | 5 / 0 / 1 / 0 | 726 | 0.6 |
| India | Busy Accounting Software | 8 | 1 / 1 / 0 / 6 | 6 / 2 / 0 / 0 | 963 | 0.5 |
| UK | Xero Accounting | 6 | 6 / 0 / 0 / 0 | 5 / 1 / 0 / 0 | 757 | 0.7 |
| all | | 51 | 37 / 4 / 3 / 7 | 42 / 6 / 3 / 0 | 6167 | |

## Tokens

openai/gpt-oss-20b: 8 calls, 4055 prompt + 2112 completion = 6167 tokens.

In all: 6167 of 7000 allowed for this run.

## Claims with no answer

None: every claim was answered.

## The raw answers

What the model wrote back for each request, cut at 700 characters here (the whole answer is in `day0/raw/`, never committed). `usable` is whether the schema took it.

- Fireflies.ai, attempt 1, stopped by "stop", usable: `{"checks":[{"n":1,"answer":"yes"},{"n":2,"answer":"yes"},{"n":3,"answer":"yes"},{"n":4,"answer":"yes"},{"n":5,"answer":"yes"},{"n":6,"answer":"yes"},{"n":7,"answer":"yes"},{"n":8,"answer":"no"}]}`
- Otter.ai, attempt 1, stopped by "stop", usable: `{"checks":[{"n":1,"answer":"yes"},{"n":2,"answer":"yes"},{"n":3,"answer":"yes"},{"n":4,"answer":"yes"},{"n":5,"answer":"yes"},{"n":6,"answer":"yes"},{"n":7,"answer":"yes"},{"n":8,"answer":"yes"}]}`
- Gong, attempt 1, stopped by "stop", usable: `{"checks":[{"n":1,"answer":"yes"},{"n":2,"answer":"yes"},{"n":3,"answer":"partly"}]}`
- Avoma, attempt 1, stopped by "stop", usable: `{"checks":[{"n":1,"answer":"partly"},{"n":2,"answer":"yes"},{"n":3,"answer":"yes"},{"n":4,"answer":"partly"},{"n":5,"answer":"yes"}]}`
- ClearTax GST, attempt 1, stopped by "stop", usable: `{"checks":[{"n":1,"answer":"yes"},{"n":2,"answer":"yes"},{"n":3,"answer":"yes"},{"n":4,"answer":"yes"},{"n":5,"answer":"yes"},{"n":6,"answer":"yes"},{"n":7,"answer":"no"}]}`
- Tally.ERP 9, attempt 1, stopped by "stop", usable: `{"checks":[{"n":1,"answer":"yes"},{"n":2,"answer":"yes"},{"n":3,"answer":"yes"},{"n":4,"answer":"yes"},{"n":5,"answer":"yes"},{"n":6,"answer":"no"}]}`
- Busy Accounting Software, attempt 1, stopped by "stop", usable: `{"checks":[{"n":1,"answer":"partly"},{"n":2,"answer":"yes"},{"n":3,"answer":"yes"},{"n":4,"answer":"yes"},{"n":5,"answer":"yes"},{"n":6,"answer":"yes"},{"n":7,"answer":"yes"},{"n":8,"answer":"partly"}]}`
- Xero Accounting, attempt 1, stopped by "stop", usable: `{"checks":[{"n":1,"answer":"yes"},{"n":2,"answer":"yes"},{"n":3,"answer":"partly"},{"n":4,"answer":"yes"},{"n":5,"answer":"yes"},{"n":6,"answer":"yes"}]}`
