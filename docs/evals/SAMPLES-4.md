# The India and UK samples, finished: check 4 (RR-09, part D)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written before any live call of part D. The checks, the bars, the caps and the rules below are fixed now and are not changed after the runs. This is [SAMPLES-3](SAMPLES-3.md) carried on: its two runs did not finish (India stopped at the lessons, UK at the history), and RR-09 part B found what it could about the lessons ([LESSONS-2](LESSONS-2.md), [its results](LESSONS-2-results.md)). The ideas, the five bars and the way every number is counted are those of [SAMPLES-1](SAMPLES-1.md); only what is different is written here.

## What changed since SAMPLES-3

1. **Nothing that a report holds.** Part B built nothing for the lessons (the rule of LESSONS-2 read run 1 as R3, which names no fix) and part C changed no rule (Busy's four refused prices are a known limit, [BUSY-1](BUSY-1.md)). Every step of a report runs as it did in SAMPLES-3.
2. **What a failed ask leaves behind (RR-09, part B1).** Every raw answer of a full run's asks is kept in `.cache/samples/<id>.answers.jsonl` (git-ignored, never published): the whole answer of an ask that failed, its finish reason, and the numbers Groq gave for it. The results show the finish reason and the tokens of each failed ask, never the text.
3. **The tags.** They stay on `openai/gpt-oss-120b` with the sentence of RR-08, by the reviewer's decision of 2026-12-07 (VOICE-4: 22 right, 7 weak, 1 wrong). There is no tag check in this file and no more tag rounds.

## The rule for a step whose answer cannot be used (RR-09, part A, answer 2 to RR-08's questions)

**A step whose answer cannot be used (not valid JSON, cut off, or refused by Groq as not valid JSON) is reported at once, and the command is not run again for it: the same input gives the same failure.** Only a network trouble or a model's daily allowance is continued by the same command. A run is made once. The results say what stopped it. Nothing is switched to another model, ever.

## What runs, in this order

1. **UK** (`npm run sample -- uk-mtd-bookkeeping`): the stopped run of RR-08 is continued by the same command. It stopped at "Read their history" because the day's allowance of `openai/gpt-oss-120b` was used up, which is a stop the rule lets the same command continue. It is continued once. If the allowance is still used up, the run stops cleanly as before and the exact command is written for the owner in the report; if a step's answer cannot be used, the rule above applies.
2. **India: not run again here.** The stopped run of RR-08 stands at 132,003 of 150,000 tokens (of which 47,038 are the lessons step's, most of it the client's guess for answers that Groq refused without a count), and its lessons step failed on the saved evidence again in LESSONS-2 (run 1, R3: both tries refused by Groq as not valid JSON, no token count, no text). Continuing it would give the same input to the same step, which the rule above forbids, and a fresh run would take about 130,000 tokens to reach the same step. The command to go on, when the reviewer has decided what to do about the lessons step (the questions are in the report of RR-09): `npm run sample -- in-gst-billing`. The India sample file is not replaced.
3. **The results** are written by `npm run sample -- results4` to `docs/evals/SAMPLES-4-results.md`, which refuses to write over a file that holds the reviewer's ratings. The reviewer's column for the lessons is left blank.

## Bars (the five of SAMPLES-1, as SAMPLES-3 wrote them)

- **Bar 1:** every shown claim has a found quote (100%, the claims whose page the run kept; a change that rests on an archive copy is counted apart).
- **Bar 2:** at most 10% of what the AI wrote is dropped (refused by code, support check "no", set aside when the evidence is checked again). A price change held back by Rule 5 is not dropped. A lesson dropped for making the same point is not in this bar (it is counted in the lessons).
- **Bar 3:** at most 150,000 tokens, all models together.
- **Bar 4:** at most 25 minutes, the seconds each step ran for.
- **Bar 5:** the lessons check ran.
- **For the reviewer:** the lessons' column ("specific", bar 7 of 10) is left blank. Reported with each run: how many lessons were dropped for making the same point, and which model wrote the tags.
- The competitors are still the first 5 proposals that pass the checks, in the order the list gives them; nothing is chosen by hand.
- **`public/samples/uk-mtd-bookkeeping.json` is replaced only if the run finishes, makes its report and meets its bars**, as SAMPLES-3 says. A run that finishes and misses a bar is shown in the results and does not replace the public file; the reviewer decides. The earlier runs stay in the results as earlier attempts. If a sample is replaced, the end-to-end checks of the published samples are run (they include the check for repeated lessons).

## Caps and allowances

- The cap is the report's own: **150,000** tokens for a full report, counted over the whole run including its earlier stopped part (UK stands at 22,703). The routes refuse a call that would pass it. All of it is on the free Groq account; nothing else is paid or metered.
- Each model has its own daily allowance on the free account (about 200,000 tokens a day, and about 8,000 a minute). The runs of RR-07, RR-08 and LESSONS-2 were made on the same account and may have used part of today's; `openai/gpt-oss-120b` ran out in RR-08. If a model's allowance runs out, the run stops cleanly, saves what is done and prints the command that goes on; the round is then reported with that command. About 4 full reports a day on the free plan is a known limit of the deployed site (`docs/DEPLOY.md`, PRD section 7).

## What this check cannot show, written down now

- **That the lessons are specific.** Only the reviewer can say; the column is blank.
- **Whether the lessons step works for India.** LESSONS-2 run 1 says it failed again on India's saved evidence; this file does not try again.
- **That the new reports are comparable to the old ones.** Pages, prices, the archive's copies and the network change, and so can the competitors. The bars are compared, not the reports.
- **The time on Vercel.** Nothing has been timed there; that is the owner's step ([DEPLOY.md](../DEPLOY.md)).

## Added in RR-10, before any call of part C

Written on 2026-12-07 after LESSONS-2 run 2 met its bar ([results](LESSONS-2-results.md)) and before the two commands below were run. Nothing above is changed; this says what is different now.

1. **The lessons step asks with thinking off** (`reasoningEffort: "none"`, RR-10 part B1). Nothing else in a report changes. It is the one change since the stopped runs, and it is the reason the rule above ("a step whose answer cannot be used is not run again") is lifted for the lessons step of the two stopped runs: the cause that LESSONS-2 found (thinking using the answer's limit) has been changed, and the same step on India's saved evidence has finished once since.
2. **UK**: continued once by `npm run sample -- uk-mtd-bookkeeping`, from where it stopped (the lessons: Qwen's allowance was used up after the first ask was cut off). It stands at 79,421 of 150,000 tokens.
3. **India**: continued **once** by `npm run sample -- in-gst-billing`, from its failed lessons step. It stands at 132,003 of 150,000 tokens, of which 47,038 are the old lessons step's, mostly guessed (Groq gave no count); a lessons ask now costs about 5,400 tokens with its check about 8,000, so it can finish under the cap with room for one second ask. **A fresh India run is made only if this continued run fails**, and only within the cap (150,000, counted from zero for the fresh run) and the allowance. If a step's answer cannot be used again, the rule above applies: it is reported at once and not run again.
4. **If a model's allowance stops a run**, it stops cleanly, saves what is done, and the exact command for the owner is written in the report (round file, C3). No model is ever used in place of another.
5. **The bars are the five above, unchanged.** Bars 1 and 5 have not been tested for either run yet. Bar 2 stands at its measured value for the steps that ran in each run (UK 11 of 70, 15.7%; India 10 of 98, 10.2%), because the earlier steps are not run again; a bar that FAILs stays a FAIL in the results and the public file is not replaced for it, as written above ("A run that finishes and misses a bar ... does not replace the public file; the reviewer decides").
6. **Tokens that Groq did not count** are shown as "guessed (Groq gave no count)" wherever a total includes them (RR-10, part A). A step that stopped records only its total, so the old India lessons step's 47,038 tokens cannot be split into the guessed part and the rest.
7. **The lessons' "specific" column and the check for repeated lessons.** The column stays blank for the reviewer. The end-to-end checks of the published samples (they include the check for repeated lessons) are run only if a public sample is replaced.
