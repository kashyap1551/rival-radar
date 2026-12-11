# RR-39: Claude + battlecards (Phase A)

## Status

Phase A is built. **No paid AI call has been made and no live call of any kind: 0 tokens, $0.** Phase B waits for "go RR-39-B".

The AI stays Groq until `AI_PROVIDER` is set to `anthropic`.

**Before merging:** merging puts a "Write battlecards" button on full reports on the live site. It needs the access code and asks Groq. **No real model has answered its questions yet**, only stand-ins. To hold it back until Phase B has been read, set `BATTLECARDS_DAILY_CAP` to `0` (the button then says the day's number is used up).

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
- The full browser run was made before the Phase B script was added. That script is no part of the site's pages; `npm run verify` was run after it.

## Live runs

None. 0 tokens.

## Screenshots

`screenshots/rr-39/desktop-written.png` and `phone-written.png` (not committed). They show invented companies, and the suggestions in them are stand-in text, not an AI's.

## New wording (DRAFT)

Rows 298 to 336 of `docs/WORDS-TO-APPROVE.md`: 298 to 303 are what a visitor reads when a Claude step stops, 304 to 336 are the battlecards.

## Phase B plan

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

## Questions

1. Should the three public samples get battlecards after Phase B?
2. "This is wrong" notes stay in the reader's browser, so you never see them. Do you want them sent to you? That needs somewhere to keep them and a line telling visitors.
3. If you switch to Claude, saved pages and review texts go to Anthropic. The README and any text that names Groq would need to say so. Should the next round do that before the switch?

GitHub: left to the reviewer.
