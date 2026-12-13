# RR-39: Claude + battlecards

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

## Status

Phase A and Phase B are done. The run was finished on 2026-12-13 and scored with the reviewer's blind ratings. Claude cost $0.1847 of the $4 cap. Nothing is merged, and no model or setting has been changed.

The AI stays Groq until `AI_PROVIDER` is set to `anthropic`.

**Before merging:** merging puts a "Write battlecards" button on full reports on the live site. It needs the access code and asks Groq, **whose cards were rated useful only 6 times of 12**. To hold it back, set `BATTLECARDS_DAILY_CAP` to `0` (the button then says the day's number is used up).

## Phase B: results

Full table and reasons: [docs/evals/CLAUDE-1-results.md](../evals/CLAUDE-1-results.md). **The ratings are the reviewer's, not the owner's.**

| Bar | Groq now | Haiku 5.5 | Sonnet 5.5 |
|---|---|---|---|
| Tags right, of 30 (24) | 26, pass | 23, miss | 27, pass |
| Dropped claims (at most 10%) | 17.9%, miss | 15.9%, miss | 6.5%, pass |
| Lessons specific, of 10 (7) | 5, miss | 9, pass | 10, pass |
| Cards without a verified quote (0) | 0, pass | 0, pass | 0, pass |
| Openings on fewer than 3 complaints (0) | 0, pass | 0, pass | 0, pass |
| Useful battlecards and openings, of 12 (no bar) | 6 | 12 | 11 |

**Recommended:** Sonnet 5.5 for page facts and the quote check; Haiku 5.5 for lessons, battlecards and openings; tagging stays on Groq; every step not measured stays as it is. The model table today would send page facts and tagging to Haiku, which missed both, so **do not switch `AI_PROVIDER` before the table is changed**.

These are small samples. The tag rating here is not the one behind the published "22 of 30", and that line is unchanged.

Batches `msgbatch_01FPZJoY1rTHNJyGMGkAh6Kb` and `msgbatch_01VqzUfYP9zXeGuHMeeHaPiz` were read on 2026-12-11; none is running.

What changed in the run itself before it was sent: all battlecard questions now go in the first batch (they were asked one after another, which would have meant a dozen batches in a row), batch ids are logged, the wait ends after 10 minutes, and each answer shape is first tried once with a tiny question (14 questions, $0.0017, all accepted).

## Parts

**1. Claude beside Groq.** All three model roles can run on Claude. `AI_PROVIDER=anthropic` picks it; left out, it is Groq. Every AI step has one entry in `src/lib/ai/models.ts`. Without `ANTHROPIC_API_KEY` a Claude step stops with "The AI for this step is not set up." and does not fall back. A free brief never goes to Claude. Every call has a token limit, a prompt of 100,000 tokens or more is not sent, "too busy" answers (429, 529) are waited out, at most 2 requests to Claude are out at once, and each call writes one log line with step, prompt version, model, tokens, cost and time.
Files: `src/lib/ai/{models,providers,groq,log,setting,anthropic,anthropicSdk,shapes}.ts`, the `serve.ts` of each step, `package.json` (`@anthropic-ai/sdk`).

**2. Battlecards.** On a full report made in the browser, "Write battlecards" makes one card for each competitor: what they say, what they charge, what unhappy reviewers complain about (counted by code), where the idea can win, and answers to likely objections. Code writes every line from claims the report already holds and looks for each quote again in the saved page or review; a line whose quote is not found is left out, and the card says how many were. The AI only writes the suggestions, and code drops one that cites nothing, has a number its evidence does not have, or holds an address. Each card and gap has "This is wrong"; the note is saved in the reader's browser.
Files: `src/lib/battlecards/`, `src/app/api/run/battlecards/route.ts`, `src/app/run/[id]/{BattlecardsControl,Playcards,WrongNote,ReportView,RunView}.tsx`, `src/app/globals.css`, `src/lib/intake/{dailyCap,rateLimit,deps,serve}.ts`, `src/lib/report/{types,file}.ts`, `src/lib/run/api.ts`, `docs/DEPLOY.md`.

**3. Complaints nobody answers ("white space").** Code adds up each complaint topic across the competitors and passes on only topics with 3 or more reviews of 1 or 2 stars. The AI says which of them no competitor's own words answer. The counts shown are code's.

**4. Pass bars, cut order and the PR/FAQ paragraph** were written before any real run: `docs/evals/CLAUDE-1.md`, `docs/PRFAQ.md`. Nothing was cut.

**5. The Phase B run**, written and tested on stand-ins: `npm run eval -- claude1` (`src/lib/eval/{claude1,claudeBatch}.ts`, `scripts/eval.ts`).

## Checks

- `npm run verify`: pass. Types, lint (0 warnings), 1638 unit tests in 92 files, build, bundle scan (180 files).
- `npm run e2e`: 346 passed, 43 skipped (tests that run on one screen size only, or in one theme), 1 failed. The failure was the desktop click sweep (`rr25`), where one click on a sample report ran past its 5 seconds while other checks were running on the same computer. Run again on its own, it passed (146 clicks).
- New: `e2e/rr39.e2e.ts` writes battlecards on desktop and phone with the AI's route stood in for, `tests/battlecards.test.ts`, `tests/battlecardsServe.test.ts`, `tests/claude.test.ts`, `tests/shapes.test.ts`, `tests/claude1.test.ts`.
- The full browser run was made before the Phase B script was added and changed. That script is no part of the site's pages; `npm run verify` was run again after the last change (1638 tests, pass).

## Live runs

Phase A: none. Phase B, `npm run eval -- claude1`, on 2026-12-11:

| Model | Answers | Tokens in | Tokens out |
|---|---|---|---|
| claude-haiku-5-5 | 65 | 111,106 | 15,234 |
| claude-sonnet-5-5 | 53 | 106,103 | 13,667 |
| openai/gpt-oss-120b (Groq) | 8 calls | 4,495 | 1,929 |
| qwen/qwen3.8-27b (Groq) | 11 calls | 25,323 | 3,673 |
| openai/gpt-oss-20b (Groq) | 16 calls | 7,804 | 4,265 |

The last run, on 2026-12-13, used on Groq: qwen/qwen3.8-27b 15 calls, 23,241 in, 6,591 out; openai/gpt-oss-20b 2 calls, 4,323 in, 1,055 out. It asked Claude nothing new.

Claude cost $0.1847. Groq's free plan cost $0.

## Screenshots

`screenshots/rr-39/desktop-written.png` and `phone-written.png` (not committed). They show invented companies, and the suggestions in them are stand-in text, not an AI's.

## New wording (DRAFT)

Rows 298 to 336 of `docs/WORDS-TO-APPROVE.md`: 298 to 303 are what a visitor reads when a Claude step stops, 304 to 336 are the battlecards.

## Phase B plan (as written before the run)

**Before you type "go":** add `ANTHROPIC_API_KEY` to `.env.local` yourself, and set a spend limit for it in Anthropic's console.

**The command:** `RR_CLAUDE_GO=yes npm run eval -- claude1`

The same questions go to Groq's current models, Claude Haiku 5.5 and Claude Sonnet 5.5, using the site's own step code:

| What | Asked about | Bar |
|---|---|---|
| Tags | The same 30 saved texts as before | At least 24 of 30 right (today 22) |
| Dropped claims | The saved pages of 10 competitors (US and India samples) | At most 10%, counted by code |
| Quote checks | The saved claims and quotes of those 10 | Disagreements rated by you |
| Lessons | The US and India evidence, 5 rated from each | At least 7 of 10 specific |
| Battlecards and openings | The US and India samples | 0 lines without a verified quote, every opening on 3 or more complaints (both counted by code); useful or not, rated by you |

**Estimated cost** (from `npm run eval -- claude1 --dry`, which sends nothing): about 41 questions for each model and 55,000 input tokens, before follow-up questions.

| Model | Likely | At most |
|---|---|---|
| Claude Haiku 5.5 | $0.01 | $0.02 |
| Claude Sonnet 5.5 | $0.74 | $1.70 |
| Groq | $0 | $0 |
| **In all** | **$0.75** | **$1.72** |

It is an estimate, not a quote. The run itself stops before spend passes $4: nothing is sent whose worst case would not fit.

Claude is asked through Message Batches at half price, which usually takes under an hour. Every answer is kept on disk, so a run that stops is carried on by the same command without paying twice. Groq's free allowance is counted by the minute and the day; if it runs out, the same command the next day finishes the rest.

**What you get:** `docs/evals/CLAUDE-1-results.md` with what code counted and the exact cost, and four rating sheets in `.cache/claude1/` that show answers as A, B and C. The key is a separate file, to open after rating. After your ratings, a model is recommended for each role. Neither the live model nor the default of `AI_PROVIDER` changes without your ok.

## Questions, answered by the owner on 2026-12-11

1. Public samples get battlecards only if Phase B passes its bars; decided after the results.
2. "This is wrong" notes stay in the reader's browser. Nothing is sent.
3. The README and the site must say that pages and reviews go to Anthropic before any switch. **Drafted for the owner** in `private/RR-39-anthropic-wording.md`; nothing of it is in the repository or on the site.

## Waiting for the owner

1. Change the model table as recommended?
2. The bars are passed by the recommended models: should the public samples get battlecards?
3. Approve the Anthropic wording in `private/RR-39-anthropic-wording.md`, before any switch.

GitHub: left to the reviewer.
