# CLAUDE-1: Claude beside Groq, and the battlecards (RR-39)

Written on 2026-12-11, before any real run. No paid call has been made. Nothing here runs until Chinmay types "go RR-39-B".

## The question

1. Does Claude meet the three bars the site publishes as missed or open, where Groq's current models did not?
2. Are the battlecards and the openings worth showing?

## Pass bars

For the new work:

| Bar | How it is measured |
|---|---|
| 0 battlecard lines without a verified quote | A script looks for every line's quote in its saved page or review with the site's verifier, and counts the failures |
| Every opening ("white space") rests on at least 3 counted complaints | The script counts the complaints again from the report |
| Chinmay rates each battlecard useful or not | Blind: he does not see which model wrote it. No number to reach was set; the counts for each model are reported |

For the rematch on the published misses (docs/LIMITS.md):

| Bar | Today | Test set |
|---|---|---|
| Tags: at least 24 of 30 right | 22 of 30 | The same 30 saved texts |
| Dropped claims: at most 10% | A little above 10% | The facts step on the saved pages of the US and India samples |
| Lessons: at least 7 of 10 specific | Not rated | 10 lessons for each model, from the evidence of the US and India samples |

## Models compared, by role

| Role | Groq now | Claude |
|---|---|---|
| Facts and lessons | qwen/qwen3.8-27b | claude-haiku-5-5, claude-sonnet-5-5 |
| Proposals and tagging | openai/gpt-oss-120b | claude-haiku-5-5, claude-sonnet-5-5 |
| Quote checks | openai/gpt-oss-20b | claude-haiku-5-5, claude-sonnet-5-5 |

Quote checks have no published bar. All three answer the same claims and quotes, and the pairs they disagree on are rated blind.

## Blind rating

Each rating sheet shows the answers under the letters A, B and C, in a new random order for each item. The file that says which letter is which stays on this computer, is not committed, and is opened after the ratings are in.

## Cost

Stop before spend passes 4 US dollars. Every call is priced from the table in `src/lib/ai/providers.ts` before it is sent, and the exact cost is reported. Questions whose answers can wait go through Anthropic's Message Batches, at half price.

## What is cut first

If time or money runs short: the answers to objections, then the openings, then the battlecards. Never cut: the quote verifier, and counts made by code.

## What this will not settle

One person's ratings of 30 texts and 10 lessons are a small sample: a difference of one or two is not a difference. No model and no setting of the live site changes without Chinmay's ok.
