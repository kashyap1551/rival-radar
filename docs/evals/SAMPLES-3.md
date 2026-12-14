# VOICE-4, and the India and UK samples again, check 3 (RR-08, part C)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written before any live call of RR-08. The checks, the bars, the rule and the token caps below are fixed now and are not changed after the runs. This check re-tests what RR-08 changed after the reviewer read the results of [SAMPLES-2](SAMPLES-2-results.md): the tags written by `openai/gpt-oss-120b` with one more sentence (B1), the plan rule of the facts step (B2) and one lesson for each complaint (B3). The ideas, the five bars and the way every number is counted are those of [SAMPLES-1](SAMPLES-1.md); only what is different is written here.

## What changed since SAMPLES-2

1. **B1, the tags.** The job "tagging" runs on `openai/gpt-oss-120b` instead of `openai/gpt-oss-20b`, on the project's own Groq account. One sentence is added to the tagging instructions, as the round file wrote it: "If the text names a topic, give that topic, even when the text is mostly praise." The reason: VOICE-3 (the same 30 texts, tagged on `openai/gpt-oss-20b`) was judged by the reviewer 19 right, 9 weak, 2 wrong, below its bar; the small model applied the "other" sentence too widely and dropped topics that the text names. The support check (is the quote stating the claim?) stays on `openai/gpt-oss-20b`.
2. **B2, the facts step's plan rule.** The plan's name may stand as a heading up to 3 lines above the price (at most 60 characters, no amount, no other plan's name or price between it and the price), as in history since RR-07. The layout guard of RR-04 stays (a plan's name that follows its price is not taken).
3. **B3, one lesson for each complaint.** A lesson whose cited ids are all cited by another lesson of the same kind is dropped and counted (of two lessons with the same ids, the later one). The lessons' instructions add "A feature that two or more competitors list is table stakes, not a differentiator."

## What runs, in this order

1. **The cost of tagging, counted, with no AI call** (`npm run sample -- count-tags`). For each of the three saved full reports (the US sample of SAMPLES-2, and the India and UK samples of SAMPLES-1, before they are made again): the requests the tags step would send for the texts it read, with the instructions of RR-07 and with the new sentence, counted with the client's own estimate of tokens (about 4 characters each); the words of the answer that the saved tags make; and, beside them, the tokens that the saved run measured for the tags step. This is a floor: what the model thinks before it answers is counted by Groq and cannot be counted here. It is kept in `.cache/samples/tagcost.json` so that the later runs do not change it.
2. **VOICE-4** (`npm run sample -- voice4`): the same 30 texts as VOICE-3 and SAMPLES-1 (`.cache/samples/voice3-texts.json`), tagged by the step's own code, one request for each competitor and source, on the model of the job "tagging". **Cap 20,000 tokens**, only that model may be used. **Bar, judged by the reviewer: at least 24 right and at most 1 wrong** (VOICE-3 was 19, 9 and 2; SAMPLES-1 16, 11 and 3). The results show each text with its tags in SAMPLES-1, in VOICE-3 and now, and the reviewer's judgement of VOICE-3; the column for now is left blank. The builder does not judge them.
3. **The rule: does the larger tagging model fit?** Written now, applied to VOICE-4's tokens, and not changed after:
   - The larger model fits when **all** of these hold: VOICE-4 tagged 30 of 30 texts without stopping; VOICE-4 used at most 20,000 tokens; and **each of the three full reports**, with the tokens of its tags step multiplied by the ratio of VOICE-4's tokens to VOICE-3's (6,398), stays at **150,000 tokens or fewer** in all.
   - If it fits, the India and UK samples are made with the new tagging model (`MODEL_FOR_JOB.tagging`, as committed).
   - If it does not fit, the line in `src/lib/ai/models.ts` is put back to `openai/gpt-oss-20b` in a commit made before those runs; the samples are made with the small model; the results say so and say why; the reviewer decides.
   - **Not part of the rule, reported:** the tokens each model used in each run against its allowance of about 200,000 a day. `openai/gpt-oss-120b` is also the model of history, the proposals, the open roles and the whole free brief, so a full report that tags on it uses a part of the allowance that the public free brief shares.
4. **The India and UK samples again** (`npm run sample -- in-gst-billing --again` and `npm run sample -- uk-mtd-bookkeeping --again`), with the five bars of SAMPLES-1. **Cap 150,000 tokens each.**
   - Bar 1: every shown claim has a found quote (100%, the claims whose page the run kept; a change that rests on an archive copy is counted apart).
   - Bar 2: at most 10% of what the AI wrote is dropped (refused by code, support check "no", set aside when the evidence is checked again). A price change held back by Rule 5 is not dropped. A lesson dropped for making the same point is not in this bar (it is counted in the lessons).
   - Bar 3: at most 150,000 tokens, all models together.
   - Bar 4: at most 25 minutes, the seconds each step ran for.
   - Bar 5: the lessons check ran.
   - **For the reviewer:** the lessons' column ("specific", bar 7 of 10) is left blank. Reported with each run: how many lessons were dropped for making the same point, and which model wrote the tags.
   - The competitors are still the first 5 proposals that pass the checks, in the order the list gives them; nothing is chosen by hand.
   - `public/samples/in-gst-billing.json` and `public/samples/uk-mtd-bookkeeping.json` are replaced **only if the new run finishes and makes its report**. The earlier runs are kept in the results as earlier attempts.
5. **The US sample and the free brief are not run again.**

Each run is made once, except that a run that stops (a network trouble, a model's daily allowance) is continued by the same command. A run never switches model. The results are written by `npm run sample -- results3` to `docs/evals/SAMPLES-3-results.md`, which refuses to write over a file that holds the reviewer's ratings.

## Caps and allowances

- The caps are the report's own: **150,000** tokens for a full report and **20,000** for VOICE-4 on its own. The routes refuse a call that would pass them. All of it is on the free Groq account; nothing else is paid or metered.
- Each model has its own daily allowance on the free account (about 200,000 tokens a day, and about 8,000 a minute). The runs of RR-07 were made on the same account on 2026-12-07 and may have used part of today's. If a model's allowance runs out, the run stops cleanly, saves what is done and prints the command that goes on; the round is then reported STOPPED with that command. No model is ever used in place of another.

## What this check cannot show, written down now

- **Whether the new tags are right, and whether the lessons are specific.** Only the reviewer can say; both columns are blank.
- **What the larger model costs for every report.** VOICE-4 measures it on 30 texts; the projection scales each report's tags step by one ratio. The India and UK runs show the real figure for two reports.
- **The effect of B2.** The India and UK pages may show no plan whose name stands above a price in a way that B2 reads; the facts it keeps or refuses are reported, not compared one by one with SAMPLES-1, because pages, prices and the competitors can differ from day to day.
- **That the new reports are comparable to the old ones.** Pages, prices, the archive's copies and the network change; the proposals can differ, and so can the competitors. The bars are compared, not the reports.
- **The time on Vercel.** Nothing has been timed there; that is the owner's step ([DEPLOY.md](../DEPLOY.md)).
