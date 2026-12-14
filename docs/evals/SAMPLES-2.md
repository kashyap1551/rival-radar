# Sample reports and the free brief, check 2 (RR-07, part C)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written before any live call of RR-07. The checks, the bars and the token caps below are fixed now and are not changed after the runs. This check re-tests, on the same ideas, what RR-07 changed after the reviewer read the results of [SAMPLES-1](SAMPLES-1-results.md): the plan rule in history (B1), the evidence the lessons get (B2), the tagging instructions (B3), the free brief's archive copies (B4) and the home-page check's second try (B5). The ideas, the five bars and the way every number is counted are those of [SAMPLES-1](SAMPLES-1.md); only what is different is written here.

## What changed since SAMPLES-1

1. **B1, the plan rule in history.** A price change may stand when the plan's name is in the quote, or is a heading line at most 3 lines above the price (blank lines do not count, the line is at most 60 characters and holds no amount), with no other price and no other plan's heading between the name and the price. The quote then runs from the name to the price.
2. **B2, lessons that say what to do.** The lessons are no longer given the count of features that only one competitor's pages list (the grid keeps its mark). For each counted topic with at least 5 texts, they are given the 2 most recent texts of that topic as entries with ids, cut at 200 characters. The instructions say that a lesson built on reviews or comments must name what they complain about, citing a text, and one product decision.
3. **B3, sharper tags.** Four sentences are added to the tagging instructions (praise that names no topic is "other"; "missing features" only when something is missing or wanted; a text about something else that names the product in passing is not about the product; praise with a request is "mixed").
4. **B4, the free brief reads fewer archive copies:** one for each half-year instead of each quarter.
5. **B5, the home-page check:** for "no answer within 10 seconds" only, it asks once more after 5 seconds, for everyone.

## What runs, in this order

1. **The 30 texts are kept** (`npm run sample -- freeze-voice3`, calls nothing): the same 30 texts, drawn with the same seed 20261206 from the three saved reports of SAMPLES-1, before the US sample is made again. A test checks that the draw gives the texts of the SAMPLES-1 table, in its order.
2. **The plan rule re-checked on the saved runs** (`npm run sample -- recheck-history`, reads the web archive, no AI, no tokens). Post hoc: the rule was written after the results of SAMPLES-1. The saved runs do not keep what the AI pointed at or the text of the archive copies, so each change that SAMPLES-1 refused for "the plan's name is not in the quote" (US and UK) is rebuilt: its two copies are read again from the web archive; its two saved quotes are found again in them; the plan is taken to be the heading above the price whose words are in the change's own sentence; the change is judged again with every other rule as it was (`judgeChange`). A change that cannot be rebuilt is counted as still dropped. Reported: how many would now stand (a price change held back by Rule 5 stands, as it is not dropped), and bar 2 recomputed, both labelled "post hoc, rule written after the results", beside SAMPLES-1's. This is an estimate, not a new run.
3. **VOICE-3** (`npm run sample -- voice3`): the 30 texts, tagged again with the sentences of B3, by the same code, one request for each competitor and source, on `openai/gpt-oss-20b` only. **Cap 20,000 tokens.** Bar, judged by the reviewer: **at least 24 right and at most 1 wrong** (VOICE-2 and SAMPLES-1 were 21 and 2, and 16 and 3). The results show each text with its tags then, the reviewer's judgement then and its tags now; the reviewer's column for now is left blank. The builder does not judge them.
4. **The US sample again** (`npm run sample -- us-meeting-notes --again`), with the five bars of SAMPLES-1. **Cap 150,000 tokens.**
   - Bar 1: every shown claim has a found quote (100%, the claims whose page the run kept; a change that rests on an archive copy is counted apart).
   - Bar 2: at most 10% of what the AI wrote is dropped (refused by code, support check "no", set aside when the evidence is checked again). A price change held back by Rule 5 is not dropped.
   - Bar 3: at most 150,000 tokens, all models together.
   - Bar 4: at most 25 minutes, the seconds each step ran for.
   - Bar 5: the lessons check ran.
   - **Not a bar, reported:** whether Gong is among the competitors. The competitors are still the first 5 proposals that pass the checks, in the order the list gives them; nothing is chosen by hand.
   - **For the reviewer:** the lessons' column ("specific", bar 7 of 10) is left blank.
   - The earlier US run is kept as an earlier attempt in the results. `public/samples/us-meeting-notes.json` is replaced only if the new run finishes and makes its report.
5. **The free brief again** (`npm run sample -- brief --again`) on the US idea, with no access code: 3 competitors, their websites and history, no reviews, `openai/gpt-oss-120b` for every AI call. Bars: **bar 1** (every shown claim has a found quote), **bar 2** (at most 10% dropped), **at most 5 minutes**, **cap 30,000 tokens**, and only `openai/gpt-oss-120b` may appear. Its lessons are left blank for the reviewer. Its measured time is also what the step estimates of a brief are set from (B4).
6. **The UK sample is not run again.** Step 2 stands in for it.

Each run is made once, except that a run that stops (a network trouble, a model's daily allowance) is continued by the same command. A run never switches model. The results are written by `npm run sample -- results2` to `docs/evals/SAMPLES-2-results.md`, with the tokens and seconds of each step and the numbers of step 2 beside those of SAMPLES-1.

## Caps and allowances

- The caps are the report's own: **150,000** tokens for a full report, **30,000** for a free brief, and **20,000** for VOICE-3 on its own. The routes refuse a call that would pass them. All of it is on the free Groq account; nothing else is paid or metered.
- Each model has its own daily allowance on the free account (about 200,000 tokens a day, and about 8,000 a minute for `qwen/qwen3.8-27b`). Career Co-pilot may use `openai/gpt-oss-120b` on the same account the same day. If a model's allowance runs out, the run stops cleanly, saves what is done and prints the command that goes on; the round is then reported STOPPED with that command. No model is ever used in place of another.

## What this check cannot show, written down now

- **Whether the lessons are specific, and whether the new tags are right.** Only the reviewer can say; both columns are blank.
- **The plan rule's real effect from step 2.** It rebuilds the plan name from the change's sentence and reads the copies again; it is an estimate on the same changes. The US sample's new run is the real figure for one market, on a different day and with other changes.
- **That the new run is comparable to the old one.** Pages, prices, the archive's copies and the network change from day to day; the proposals can differ, and so can the competitors. The bars are compared, not the reports.
- **That the retry of the home-page check fixes a slow network.** It helps a site that answered slowly once; a site that is down stays down.
- **The time of a free brief on a busy day.** The 5 minutes are measured on one run.
