# Thinking check 1 (RR-15, part D): may the thinking steps move to Sonnet 5.5?

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written on 2026-12-08, before any call to the model and before the command was built. The cases, the bars, the cost cap and the rule below are fixed now and are not changed after a call.

## What is run

`RR_OPENROUTER_GO=yes npm run eval -- thinking1`, by the owner. `npm run eval -- thinking1 --dry` prints the plan and the estimates, makes no call and needs no key.

- The model is `anthropic/claude-sonnet-5.5` on OpenRouter, asked as the site asks it: the same instructions, the same body (Zero Data Retention, no data collection, only providers that support every parameter, as little thinking as the model allows), the same code checks and the same time limits.
- What stays on Groq's free plan in the site stays there in the test: the check of each lesson (`openai/gpt-oss-20b`).
- Proposals read real websites and the App Store, one request a second for each site, as the step does. Tavily candidates are added only if `TAVILY_API_KEY` is set; the result says whether they were.
- The command needs `OPENROUTER_API_KEY`, `GROQ_API_KEY` and `RR_OPENROUTER_GO=yes`.

## The cases

| # | Step | Input |
|---|---|---|
| L1 | Lessons | The saved evidence of the published sample "US meeting notes" |
| L2 | Lessons | The saved evidence of the published sample "India GST billing" |
| L3 | Lessons | The saved evidence of the published sample "UK bookkeeping" |
| P1 | Proposals | US: "An AI tool that finds and ranks B2B leads for small sales teams." |
| P2 | Proposals | India: "A UPI app for flatmates to split rent, bills and groceries." |
| P3 | Proposals | UK: "Invoicing and tax returns for UK sole traders under Making Tax Digital." |
| P4 | Proposals | India: "A GST billing and invoicing app for small shops in India." |
| V1 | One-line verdict | The brief of the published sample "US meeting notes" |
| V2 | One-line verdict | The brief of the published sample "India GST billing" |
| V3 | One-line verdict | The brief of the published sample "UK bookkeeping" |

**The lessons' input.** It is rebuilt from the run saved on the builder's computer for each sample (`.cache/samples/<id>.json`, not in git) with today's code. On 2026-12-08 the rebuilt claims and counted numbers were the same as the published sample's in all three; the model is shown 81 of 92 entries (US), 92 of 96 (India) and 77 of 77 (UK), with the same competitor names and country. The command compares them again before any call, and does not run a case whose claims differ.

**One difference that cannot be removed.** The instruction is today's. The saved US lessons were written before the line "A feature that two or more competitors list is table stakes, not a differentiator." was added (RR-08) and before Qwen's thinking was switched off (RR-10), so the US comparison is not like for like.

The proposal ideas are those of [PROPOSE-2](PROPOSE-2.md). The market's players and "what is changing" come in the lessons' own answer; there is no separate call for them.

## The bars

All must be met.

1. **Lessons.** In each of the three markets: at least 70% of the lessons are rated specific; every lesson passes the step's own code checks and its lesson check; and no market has more than 1 fewer specific lessons than the saved Qwen lessons.
2. **Proposals.** The PROPOSE-2 bar (for each idea at least 5 proposals pass all checks; Apollo or ZoomInfo is among the passing ones for P1, Splitwise for P2, Vyapar or myBillBook for P4), and no invented product name. The reviewer checks each name.
3. **One-line verdict.** All 3 pass the code check within two asks, and the reviewer finds none misleading.
4. **Zero tolerance.** Any invented claim or quote fails the test.

A case that is not run, for any reason, fails its bar.

**How bar 1 is read.**

- "Every lesson" is every lesson the step shows. It has passed the code checks, and its lesson check was made and did not answer "no". A lesson the checks drop is not shown; how many were dropped is reported.
- The 70% is of the lessons shown in that market. A market with none fails.
- "Fewer specific lessons than the saved Qwen lessons" compares the two counts from the same blind rating below. The earlier ratings (US 7 of 9, India 7 of 8, UK 8 of 8) are for reference only.
- Added by the reviewer on 2026-12-08, before any call: in each market, the lessons the checks drop may be at most one more than the saved Qwen run dropped for the same input.
- Baseline recounted on 2026-12-08 with today's code checks, before any call: US 8 shown and 2 dropped (as saved: 9 and 1), India 8 and 2 (as saved: 8 and 2), UK 8 and 2 (as saved: 8 and 2). The saved lesson-check answers are kept as they are. So the checks may drop at most 3 of Sonnet's lessons in each market.

## Blind rating

The command writes two files in `.cache/thinking/`, which git ignores:

- `rating-sheet.md`, for the reviewer only: for each market, Sonnet's lessons and the sample's saved lessons mixed under neutral labels, each with the entries it cites; the proposals' names; and the three verdict sentences beside their briefs' lines.
- `rating-key.json`: which label is whose. The reviewer does not open it before rating.

## Cost

The cap is **$1.00 for the whole test**, counted from the tokens at $2 per million in and $10 per million out. Before each request the command counts the worst it could cost (the input guessed high, and the whole limit of the answer) and stops rather than pass the cap. The count carries over if the command is run again. The dry run prints the plan, the token estimate and the dollar estimate. Each call's tokens, dollars and seconds are recorded.

## One run

One run. A case that got an answer keeps it and is not asked again. A case that could not be asked (a stop, a lost connection) may be run again, within the same $1.00. A second answer is taken only if a fault in the code spoiled the first, and the result then says which fault and shows both.

## The rule

- **All bars pass:** the owner sets `THINKING_PROVIDER=openrouter` in Vercel and deploys again.
- **Anything else:** Groq stays, and the result says which bar was missed and why.

## Where the result goes

`docs/evals/THINKING-1-results.md`, written by the command: for each case the counts, the code checks, tokens, dollars and seconds; the proposals' names and domains; and PASS or FAIL for each bar that code can read. The reviewer's ratings are added to it by hand. No lesson or verdict words and no page texts are kept there.
