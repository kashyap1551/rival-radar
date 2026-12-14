# Sample reports and the free brief, check 1 (RR-06, part E)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written before any live call. The ideas, the bars and the token caps below are fixed now and are not changed after the runs. This is the first time the whole pipeline of a full report runs live from start to end (the steps were checked one at a time in FACTS-2, HISTORY-2, VOICE-2 and LESSONS-1; the offer and how they sell, built in this round, have no eval of their own).

## What runs

`npm run sample -- <id>` runs the steps of a report exactly as the report page does, in one process on the builder's computer: the browser's runner, the browser's step code and the step routes' own code (`src/lib/*/serve.ts`) answer each other in memory, so every step reads the same websites, the App Store, Hacker News and the web archive, and asks the same models, as the live site will. Free Groq account only; no other paid or metered service. The run is saved in `.cache/samples/` (never committed) after every change. A run that stops is continued by the same command. A run never switches model.

A full report uses a random access code that exists in that process only. No real access code is read or used.

## The ideas (fixed)

| Id | Country | Idea |
|---|---|---|
| `us-meeting-notes` | United States | An app that records sales calls and meetings, writes the notes and action items, and sends them to the CRM, for small sales teams in the United States. |
| `in-gst-billing` | India | A GST billing and invoicing app for small shops and traders in India, with e-invoices, e-way bills and payment reminders on WhatsApp. |
| `uk-mtd-bookkeeping` | United Kingdom | Bookkeeping software for UK sole traders and small landlords that keeps digital records and sends quarterly updates to HMRC for Making Tax Digital for Income Tax. |

The three ideas are the ones in `src/lib/samples/list.ts`, word for word (a test compares them with this file). Each report is a full report on one country.

**The competitors are not chosen by hand.** The report takes the first 5 proposals that passed the checks, in the order the proposal list gives them (the ones ticked by default first). No one reads the list first, and the same choice is never redone to get a better report.

## The bars, for each of the three reports

1. **Every shown claim has a found quote.** For every claim in the finished report whose address is a page that the run kept (the facts, the features, and the changes whose newer words stand on the live page), the verifier's `containsQuote` finds the quote again in that saved page: **100%**. A change whose newer words stand on a web archive copy rests on a copy whose text the run does not keep; those claims are **counted and listed apart**, not counted as found here. For them the check is the one the history step made when it copied the quote from a numbered line of the copy (HISTORY-2). A report with no claim whose page was kept cannot show this bar: "not tested", and it fails.
2. **At most 10% of claims dropped.** Dropped is what the checks took out of what the AI wrote: refused by the code's rules, answered "no" by the support check, and set aside when "Check the evidence" looked for the quote again. It is counted out of everything the AI wrote in the facts, changes, features and open-roles steps. A price change held back by rule 5 is not dropped (it is a real change not yet counted), and a claim moved to "not found" is not dropped; both are counted and shown. The results also give the share refused by code alone, which is how FACTS-2 counted its bar 1.
3. **At most 150,000 tokens**, all models together, as the report counts them.
4. **At most 25 minutes.** The seconds each step ran for, added up, as the script measures them. The confirm step is automatic, so it adds none. A wait for the free allowance of a minute counts. A stop (an allowance used up for the day) does not: time is counted only while a step runs.
5. **The lessons check of RR-06 B3 ran.** The lessons result keeps the counts of the check ("the entries it cites state it": yes, partly, no, not answered) and carries no note that the check could not be made.

A report that is not finished because a model's daily allowance ran out, or because a cap would have been passed, is **STOPPED**, not failed: what is done is saved and the results say which step stopped. It is not counted as a pass either.

## The free brief

One run, on the US idea (`npm run sample -- brief`), with no access code: 3 competitors, their websites and history, no reviews, `openai/gpt-oss-120b` only for every AI call (facts, the support check, history, lessons and the lessons check). Bars: **at most 30,000 tokens**, **at most 5 minutes**, and bars **1** and **2** as above. The results also show the tokens by model: only `openai/gpt-oss-120b` may appear. The brief is not published; its numbers go in the results.

A free brief that meets a used-up daily allowance of that model stops with "Today's free capacity is used up. Read a sample report, or come back tomorrow." and is reported STOPPED.

## Token caps and the daily allowance

The caps are the report's own: **150,000 tokens** for a full report and **30,000** for the free brief. The routes refuse a call that would pass them. Each model has its own daily allowance on the free account (about 200,000 tokens a day, and about 8,000 a minute); the three models are separate. If a model's allowance for the day runs out, the run stops cleanly, saves what is done and prints the command that goes on (`npm run sample -- <id>`). It never uses another model in its place.

The order of the runs: the three sample reports first (US, India, UK), then the free brief. The free brief is cut first if an allowance does not allow all four (RR-06, cut order).

## Also reported (not part of the bars)

1. **Each step**: status, tokens and seconds, for each report.
2. **Tokens by model**, and the number of calls.
3. **What the checks took out**, by step: written by the AI, refused by code, support check "no", held back, set aside.
4. **The lessons**, each with its kind, the ids it cites and a column for the reviewer. The bar for the reviewer is **7 of 10 lessons specific**, as in LESSONS-1. The builder does not rate them.
5. **30 tagged texts**, drawn at random with the fixed seed 20261206 from every text that got a tag in the three full reports, each with a column for the reviewer ("right", "weak" or "wrong"), as in VOICE-2. The builder does not judge them.

## What this check cannot show, written down now

- **Whether the lessons are specific, and whether the tags are right.** Only the reviewer can say; the two tables are left for that.
- **Whether the competitors are the right ones.** They are the first that passed the checks; the report names each with the reason it was proposed.
- **That the reports are the same on another day.** Pages and prices change; each sample says on what day it was made, and is not updated (the site says so).
- **Anything about the offer and how they sell beyond their bars.** Part C was tested on invented pages; this is the first live run of both steps, so their results are reported as they come, with no bar of their own.
- **The time of a free brief on a busy day.** The 5 minutes are measured on one run.
