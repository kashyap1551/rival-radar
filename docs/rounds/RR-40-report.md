# RR-40: one model per step, ready to go live

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

## Status

Phase A and Phase B are done. The smoke test passed on 2026-12-13: 10 AI requests, $0.0426 on Claude. Nothing is merged; no pull request was opened.

**Before merging: put `ANTHROPIC_API_KEY` in Vercel first.** From this merge on, the site uses Claude with no other setting. Without the key, every full report stops at the facts step with "The AI for this step is not set up."

## Which step runs where

| Step | Runs on |
|---|---|
| `page_facts`, `fact_support` (the quote check of facts, offer features and lessons) | Claude Sonnet 5.5 |
| `lessons`, `battlecards`, `white_space` | Claude Haiku 5.5 |
| `tagging` | Groq |
| `competitor_proposals`, `history_changes`, `offer_features`, `open_roles`, `brief_verdict`, `market_summary` | Groq (not measured; the thinking ones still follow `THINKING_PROVIDER`) |
| Every step of a free brief | Groq |

## Parts

**1. One table.** `src/lib/ai/models.ts`: a step with a Claude entry runs on Claude, a step with `null` on Groq. Each Claude step is asked as it was measured in CLAUDE-1. `AI_PROVIDER` is now the switch that takes Claude out: unset or `anthropic` follows the table; anything else, a typo too, puts every step on Groq, including the thinking steps on OpenRouter. Three routes chose longer time limits because Claude was switched on; they now look at the step's own model.

**2. Battlecards.** The button, its code box and its help line are on the page only when the battlecards step is on Claude and the key is set. The server decides and tells the page yes or no. The battlecards route also refuses in that case, so a page left open cannot get cards from Groq. Cards already written stay readable.

**3. Disclosure.** README section "Which AI reads what", and "Where your words go" under the form on the start page. Both quote Anthropic and link to the page. `tests/noBatchLive.test.ts` checks that nothing the site is built from calls the Batch API and that a live request goes to the Messages address.

**Anthropic says two things, and both are quoted.** Its [API documentation](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) says conversation content "is not retained by default". Its [help centre](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data) says API inputs and outputs are deleted "within 30 days", with exceptions. Quoting only the first could promise more than is true. Both were read on 2026-12-13.

**4. Going live.** Below.

**5. Checks.** Below.

## Going live, for Chinmay

1. In Anthropic's console, make a key for Rival Radar only and set a monthly spend limit.
2. In Vercel: the project, Settings, Environment Variables. Add `ANTHROPIC_API_KEY`, **Production only**, hidden after saving. Type the value yourself.
3. In the same list, `AI_PROVIDER` should be absent (or `anthropic`). `GROQ_API_KEY` and `ACCESS_CODE` stay. Leave `THINKING_PROVIDER` as it is.
4. Only if you want other numbers: `REPORTS_DAILY_CAP`, `BATTLECARDS_DAILY_CAP`.
5. Then the reviewer merges. If the key was added after the merge, deploy again.
6. Check: the start page shows "Where your words go"; a full report finishes and offers "Write battlecards"; Vercel's log has lines with `"provider":"anthropic"`.

**To switch Claude off:** set `AI_PROVIDER` to `groq` and deploy again.

## Daily caps for the Claude steps

| Claude step | Most in a day | Counted where |
|---|---|---|
| `page_facts`, `fact_support`, `lessons` | **No cap of their own.** They run inside a full report, and 4 full reports a day are started (`REPORTS_DAILY_CAP`) | When a report starts, not at these steps |
| `battlecards`, `white_space` | 4 sets a day (`BATTLECARDS_DAILY_CAP`), at most 18 requests each | At the battlecards step |

Also in force: the access code on every Claude step; 150,000 tokens for one report; for each visitor, in 10 minutes, 30 facts, 30 offer, 20 lessons and 30 battlecards requests.

**These are guards, not a money limit.** Each server counts in its own memory. Someone who holds the access code could call the facts or lessons step directly, without starting a report, and the daily number would not count it. The only hard limit is the spend limit in Anthropic's console.

**Likely cost of one full report:** roughly $0.10 to $0.20 for 5 to 8 competitors. This is worked out from the smoke test's 2 competitors, not measured on a whole report, and the offer's quote check was not in that test.

## Words to approve

**Since this was written:** on 2026-12-13 the reviewer approved rows 307 to 348 for the owner, at the owner's request. Rows 298 to 305 and the README wording are still DRAFT.

Rows 337 to 348 of `docs/WORDS-TO-APPROVE.md` (DRAFT): 337 is the battlecards help line, which now names Anthropic and replaces row 306; 338 to 348 are "Where your words go". Rows 341 and 344 are Anthropic's own words.

README, also DRAFT: the new section "Which AI reads what"; "Built with" names Claude; the two "Status and limits" lines on the daily numbers and on dropped claims. `docs/LIMITS.md`, `docs/HOW-IT-WORKS.md` and `docs/DEPLOY.md` were brought up to date.

## Not measured or not checked

- Lessons written by Haiku and checked by Sonnet were not measured as a pair.
- Sonnet on the facts steps was measured on 10 competitors through batches. The smoke test ran it inside the live routes on this computer; its speed on Vercel, and a whole report against the 150,000-token cap, are not measured.
- The site says nothing about how long Groq keeps what it is sent.
- `.env.local.example` was not opened (no `.env*` file is read). If it describes `AI_PROVIDER`, the description is from RR-39 and out of date.
- The public samples have no battlecards; that is still your decision from RR-39.

## Checks

- `npm run verify`: pass. Types, lint (0 warnings), 1653 unit tests in 95 files, build, bundle scan (180 files).
- `npm run e2e`: pass. 347 passed, 43 skipped (tests that run on one screen size only, or in one theme), 0 failed.

The browser tests run with an invented word in place of Claude's key, so that the button is on the page. No step can use it: each stops first at the empty Groq key.

## Phase B: result

Run once on 2026-12-13, after "go RR-40-B". All seven checks passed: every step answered on the model in the table, tags went to Groq, no battlecard line was without a verified quote, and both limits held.

| Step | Model | Requests | Tokens in | Tokens out | Cost |
|---|---|---|---|---|---|
| Facts and quote check, 2 competitors | Claude Sonnet 5.5 | 4 | 11,418 | 890 | $0.031736 |
| Lessons | Claude Haiku 5.5 | 1 | 4,977 | 1,260 | $0.001128 |
| Lesson check | Claude Sonnet 5.5 | 1 | 3,562 | 145 | $0.008574 |
| Battlecards (2) and openings (1) | Claude Haiku 5.5 | 3 | 5,383 | 1,174 | $0.001125 |
| Tags, 1 batch | Groq `openai/gpt-oss-120b` | 1 | 1,383 | 1,050 | $0 |
| **In all** | | **10 of 15** | **26,723** | **4,519** | **$0.042563 of $0.25** |

The dollars are worked out in code from the tokens and the price table, not read from a bill.

It gave: 10 claims kept and 1 dropped; 25 texts tagged; 9 lessons; 2 battlecards with 24 lines, none unverified; 3 openings. Claude answered each request in 1 to 8 seconds, from this computer.

This shows that the wiring works. It is too small to say anything about quality, and nobody rated what it wrote. Not in it: proposals, price history, offer features and their quote check, open roles, the verdict, and a run on Vercel.

## Phase B plan (as written before the run)

**The command:** `RR_SMOKE_GO=yes npm run eval -- smoke40`

One small full report on the saved US sample, through the site's own routes and step table: two competitors (Fireflies AI and Gong.io), from their saved pages and reviews; facts and the quote check; lessons and their check; battlecards and openings; one batch of tags, which should go to Groq.

| | |
|---|---|
| AI requests | About 10. Code refuses the 16th |
| Claude cost | Likely about $0.07. Code refuses a request that could pass $0.25 |
| Groq | Free plan, $0 |
| Passes when | Every step answers on the model in the table, no battlecard line is without a verified quote, and both limits hold |

It was rehearsed on the real sample with made-up answers and no network. `--dry` prints the estimate and sends nothing. Before you type "go": `ANTHROPIC_API_KEY` and `GROQ_API_KEY` are in `.env.local`, as in RR-39, and `AI_PROVIDER` is not set there to anything but `anthropic`.

GitHub: left to the reviewer.
