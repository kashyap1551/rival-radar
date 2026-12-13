# Support check 1 (RR-04, part C)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written before any live call. In [FACTS-2](FACTS-2-results.md) the support check (`openai/gpt-oss-20b`, "does the quote state the claim?") gave no answer for 7 of the 21 claims that India's three competitors sent to it (Busy 6 of 8, ClearTax 1 of 7, Tally 0 of 6; 19 of the 21 were kept), and none in the US. Those 7 claims were shown as readings. The reviewer asked why (RR-03 question 8, answered yes in RR-04).

## What is known before the run

- A call whose answer could not be used at all is not what happened: it would leave every claim of its competitor unanswered and put the note "The check that each quote states its claim gave an answer that could not be used" on the competitor, and none had that note. Busy's call was answered for 2 of its 8 claims (1 yes, 1 partly), ClearTax's for 6 of 7.
- So the model's answer was read, and some of its entries were left out when the code read it: an entry is dropped when its `n` or its `answer` has the wrong shape (the answer must be "yes", "partly" or "no"), when `n` is more than the number of claims, or when `n` repeats. Or the model wrote fewer entries than claims. The raw answer was not kept, so nothing more is known. This check records it.

## What is run

Two runs, each on `openai/gpt-oss-20b` only, with the same code as the live facts step (`askSupport` in `src/lib/facts/find.ts`), the same instructions and the same limits of the route. The claims are the ones FACTS-2 sent to its support check, read from `day0/raw/facts-2.json` (never committed): the claims it kept, and the claims its support check dropped as "no". The pages are not read and no other model is called.

1. **Run 1, to find the cause** (`npm run eval -- support1`, cap 3,000 tokens): only the competitors that had a claim left unanswered (Busy and ClearTax, 15 claims in 2 calls). The raw answer of every request is recorded. Then I find the cause and make the smallest change that fixes it.
2. **Run 2, after the change** (`npm run eval -- support2`, cap 7,000 tokens): the saved claims of every competitor that had any (FACTS-2 made 8 support calls: 4 in the US, 3 in India and Xero's), to compare the counts before and after.

**The cap is 10,000 tokens for both runs together** (3,000 and 7,000). The code refuses a call that would pass its run's cap (the largest size the call may have is set aside before it is sent), stops, and says which competitors were not run. FACTS-2's support checks used 6,024 tokens for 8 calls, so run 2 is expected to use about 6,000.

## What is reported

1. **The raw answers** of run 1 (cut at 700 characters in the results file; whole in `day0/raw/`, never committed), for each request: what the model wrote, why it stopped (`stop` or `length`) and whether the schema took it.
2. **The cause**, in words, and the change made.
3. **Before and after counts** for each competitor and in all: yes, partly, no, not answered. "Before" is FACTS-2's. The AI may answer differently this time for a claim it also answered then; the report says how many of the answers changed. That is not a fault of the code.
4. **Tokens** for `openai/gpt-oss-20b` in each run.

## No bar

This is not a pass or fail check. What I look for after the change: no claim is left without an answer in run 2. If some still are, the report says how many and why, and does not run again unless a fault in the code made it happen.

## One run each

One run 1 and one run 2. A run is repeated only if a fault in the code, named in the report, made it fail, and the report then shows both. The 10,000-token total is not passed.

## Where the result goes

`docs/evals/SUPPORT-1-results.md` (run 1) and `docs/evals/SUPPORT-2-results.md` (run 2), written by the script. Raw answers: `day0/raw/support-1.json` and `support-2.json`.
