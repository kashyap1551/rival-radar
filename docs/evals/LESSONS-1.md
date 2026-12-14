# Lessons check 1 (RR-05, part C5)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written before any live call. The inputs, the bars and the token cap below are fixed now and are not changed after the run. It is the first check of the "Write the lessons" step as the report runs it: the same code, with rule 7 (every number in a lesson comes from a cited claim or a counted number).

## What is run

`npm run eval -- lessons1` writes the lessons for each of two markets, once each, the way the lessons route does it: one call that asks for the lessons, the market's players and what is changing; the code checks; and, if some lessons failed, one more call that asks for new ones with the reasons given. Nothing is read from the web and no competitor is asked about again.

1. **The markets** are Day 0's two ideas: **US** (an AI note-taker that joins sales calls and writes CRM-ready notes for small sales teams) and **India** (a GST billing and invoicing app for small shops and traders in India).
2. **The evidence** is what the three earlier checks saved, in `day0/raw/` (never committed), read back as the report's steps would have kept it:
   - the claims of [FACTS-2](FACTS-2.md) (`facts-2.json`): each kept fact with its quote, page and date;
   - the changes of [HISTORY-2](HISTORY-2.md) (`history-2.json`): each kept price, plan, free-tier, trial, promise or audience change with the two quotes and the two dates;
   - the counts of [VOICE-1](VOICE-1.md) (`voice-1.json`): for each competitor and source, how many texts were read and how many were about each topic, and how many of those at 1 or 2 stars.
   The competitors are the ones those checks ran for (US: Fireflies.ai, Otter.ai, Gong, Chorus.ai, Avoma; India: ClearTax GST, Zoho Invoice, Tally.ERP 9, ProfitBooks, Busy Accounting Software). A competitor with nothing saved adds nothing.
3. **The ids.** Code gives each claim an id (`c001`, `c002`, ...) and each counted number its own id (`n001`, `n002`, ...): every voice count of a topic, every price move with its two dates, and the number of competitors that show a free plan and a free trial on the pages read. The AI is shown the ids with the statements and cites them. The evidence the AI is shown is cut to about 3,000 tokens, with every competitor kept in the list.
4. **The model** is `qwen/qwen3.8-27b` only. The check gives the other two models no allowance, so a call to them would be refused. If Qwen is not available the check stops and says so; nothing is switched to another model.

Free Groq account only. No other paid or metered service.

## Pass bars, for each of the two markets

1. **At least 5 lessons shown.** Shown means they passed all of the step's code checks.
2. **100% of the shown lessons cite at least 2 valid ids and pass rule 7.** Valid means the id is on the list the AI was shown. Rule 7 means every number and every amount of money in the lesson is written in one of the claims or counted numbers that the lesson cites. This is re-read by the check's own code, written apart from the step's code (it does not use the step's functions), on the lessons as they will be shown.
3. **At most 30% of the AI's lessons dropped.** The rate is the lessons the code turned down, in the first answer and in the second, out of all the lessons the AI wrote in both. A market where the AI wrote none cannot show it: "not tested", and it fails.
4. **Specific: the reviewer rates at least 7 of 10 lessons as specific**, after the run. The results file leaves a table for it, with each lesson, the ids it cites and their statements. A lesson is specific when it could not be said of any company in any market. The builder does not rate them and does not say how many look specific. A market with fewer than 10 shown lessons is rated on the ones shown, and 7 are still needed.

A market that is not run because of the token cap counts as failed.

### What this check cannot show, written down now

- **That a lesson is true or good advice.** Rule 7 and the id check show that the numbers and the sources are real, not that the advice follows from them.
- **Spelled-out numbers.** Rule 7 reads digits ("$19", "14", "3,000", "12%"). "Three competitors" is not read as a number. This is a limit of the rule as built, and the results file says how many shown lessons contain a spelled-out number from one to ten.
- **Whether the players and the summary are right.** They are shown in the results file with their ids and are not part of the bars. A role with no valid id is shown as "not enough evidence".
- **The same check on a free brief.** A free brief runs on `openai/gpt-oss-120b`, which this check does not use.

## Also reported (not part of the bars)

1. **Every lesson**, with its kind, the ids it cites and whether each id is a claim or a counted number, and a column for the reviewer ("specific", "generic" or "wrong").
2. **Every lesson that was dropped**, with the reasons the code gave.
3. **The market's players** (role and ids, or "not enough evidence") and **what is changing** (with ids), and how many entries the checks dropped.
4. **How many lessons cite a reading** (a claim marked as a reading), shown with the reading mark.
5. **Tokens** for `qwen/qwen3.8-27b` in all, the number of calls, and **the time**.

## Token cap

**40,000 tokens in all**, every one of them on `qwen/qwen3.8-27b`. The code refuses a call that would pass the cap (the largest size the call may have is set aside before it is sent), stops, and says which market was not run. The order is US, then India. Qwen's free allowance is 8,000 tokens a minute, so the second call of a market may wait for the next minute; the wait is part of the time and is waited out, at most 5 times. Reading costs nothing. A call has about 3,500 tokens of instructions and evidence and may answer with up to 3,500, so one market costs at most about 14,000 tokens (two calls), and 40,000 leaves room for a call that has to be asked again.

If Groq refuses because the day's allowance is used up, the check stops cleanly, keeps what it has, and says so. It is not run again the same day with a changed bar.

## One run

One run. A second run is made only if a fault in the code made the check fail, and the report then says which fault and shows both runs. The bars are not changed.

## Where the result goes

`docs/evals/LESSONS-1-results.md`, written by the script: the bars, every lesson with the table for the reviewer, the dropped lessons, the players, the tokens and the time. The full answers are saved under `day0/raw/lessons-1.json` (never committed).
