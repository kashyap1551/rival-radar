# CLAUDE-1: results

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Run on 2026-12-13. The pass bars are in [CLAUDE-1.md](CLAUDE-1.md). **The answers were rated blind by an AI reviewer (Claude, in a separate chat), not by the owner**, at the owner's request on 2026-12-13, without the key being opened: it did not know which model wrote each answer. Some of those answers were Claude's own, so the ratings may favour Claude, and no human rated them. The bars named the owner as the rater of the battlecards; this is the change from that.

## Counted by code

| Measure | Groq now | Claude Haiku 5.5 | Claude Sonnet 5.5 |
|---|---|---|---|
| Dropped claims (bar: at most 10%) | 17.9% (10 of 56) | 15.9% (10 of 63) | 6.5% (3 of 46) |
| Texts given a tag, of 30 | 30 | 30 | 30 |
| Lessons that passed the code's checks | 14 | 15 | 20 |
| Battlecard lines without a verified quote (bar: 0) | 0 of 94 | 0 of 94 | 0 of 94 |
| Openings on fewer than 3 counted complaints (bar: 0) | 0 of 4 | 0 of 6 | 0 of 6 |

## Rated blind by an AI reviewer

| Measure | Groq now | Claude Haiku 5.5 | Claude Sonnet 5.5 |
|---|---|---|---|
| Tags right, of 30 (bar: 24) | 26, pass | 23, **miss** | 27, pass |
| Lessons specific, of 10 (bar: 7) | 5, **miss** | 9, pass | 10, pass |
| Battlecards and openings useful, of 12 | 6 | 12 | 11 |
| Quote checks right, of the 10 they disagreed on | 6 | 5 | 7 |

Battlecards rated not useful: Groq, 6 (Fireflies AI, ClearTax GST, Zoho Books, TallyPrime, Busy GST, myBillBook GST); Haiku, none; Sonnet, 1 (ClearTax GST, where it had no suggestion). Identical answers were never rated differently.

## Recommended model for each step

The rules written before the run give the bars and say that a difference of one or two is not a difference. They name no tie-break, so this is the one used: keep the model in use if it passes; if it does not, take the cheapest one that does.

| Step (`src/lib/ai/models.ts`) | Recommended | Why | Claude entry today |
|---|---|---|---|
| `page_facts` | Sonnet 5.5 | The only one within 10% dropped | Haiku 5.5, which missed it |
| `fact_support` (checks the facts and the lessons) | Sonnet 5.5 | The 6.5% was measured with Sonnet doing both. Rated alone, the three are not told apart (6, 5, 7) | Haiku 5.5 |
| `lessons` | Haiku 5.5 | 9 of 10, not told apart from Sonnet's 10, and cheaper. Groq missed | Sonnet 5.5 |
| `tagging` | Stay on Groq | 26 of 30, not told apart from Sonnet's 27. Haiku missed | Haiku 5.5, which missed it |
| `battlecards` | Haiku 5.5 | 12 of 12, not told apart from Sonnet's 11, and cheaper. Groq 6 | Sonnet 5.5 |
| `white_space` | Haiku 5.5 | All three were rated useful; it goes with the cards so that one click asks one model | Sonnet 5.5 |
| Every other step | No change | Not measured | |

**Do not set `AI_PROVIDER=anthropic` with the model table as it is:** it would send `page_facts` and `tagging` to Haiku, which missed both bars, and would move steps that were not measured. Keeping tagging on Groq under that setting needs a one-line change. Nothing has been changed; each change needs the owner's ok.

## Cost

Claude: $0.1847 of the $4.00 cap, at the batch price. Groq's free plan: $0.

- claude-haiku-5-5: 65 answers, 111106 tokens in, 15234 out
- claude-sonnet-5-5: 53 answers, 106103 tokens in, 13667 out
- openai/gpt-oss-20b: 2 calls, 4323 prompt + 1055 completion = 5378 tokens
- qwen/qwen3.8-27b: 15 calls, 23241 prompt + 6591 completion = 29832 tokens
- total: 17 calls, 27564 prompt + 7646 completion = 35210 tokens
