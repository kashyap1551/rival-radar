# RR-15 report: Sonnet 5.5 on OpenRouter behind a switch and a test, the brief's one-line verdict, and one log line per AI call

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** Parts A to F are built and both checks are green. The switch is off: the site stays on Groq until the owner runs the test and its bars pass. **Nothing here has been tried against OpenRouter.**

**Live runs: none.** No AI call, 0 tokens, $0. No key and no `.env*` file was read. No new package.

## Parts

| Part | Done | Commit | Main files |
|---|---|---|---|
| A. Records | Yes | 2b005df | `docs/DECISIONS.md`, `docs/rounds/RR-14b-report.md` (one line), `docs/rounds/RR-15.md` |
| B. OpenRouter as a second provider | Yes | a489775 | `src/lib/ai/models.ts`, `providers.ts`, `setting.ts`, `groq.ts`, `src/lib/intake/serve.ts`, `src/lib/report/serve.ts`, `tests/openrouter.test.ts` |
| C. The one-line verdict | Yes | 7468f36 | `src/lib/brief/verdict.ts`, `serve.ts`, `src/app/api/run/verdict/route.ts`, `src/lib/run/executors.ts`, `src/app/run/[id]/Brief.tsx`, `tests/verdict.test.ts` |
| D. The test, written first | Yes; not run | f01c2f3, then 874d2f1 | `docs/evals/THINKING-1.md`, `src/lib/eval/thinking.ts`, `scripts/eval.ts`, `tests/evalThinking.test.ts` |
| E. One log line per AI call | Yes | 00b46f1 | `src/lib/ai/log.ts`, `groq.ts`, `tests/aiLog.test.ts` |
| F. "What could not be read" prints whole | Yes | 7eae644 | `src/app/run/[id]/ReportView.tsx`, `e2e/rr14.e2e.ts` |
| G. Finish | Yes | the commit with this report | `docs/DEPLOY.md`, `tests/deploy.test.ts`, `docs/HANDOFF.md`, this file |

For F, the list is cut in `ReportView.tsx`, not in `src/lib/brief/print.ts` as the round file says, so the change is there.

## Checks

- `npm run verify`: exit 0. **1,303 tests** in 71 files (1,235 before the round), types, lint, build and bundle scan (171 files) OK.
- `npm run e2e`: exit 0. **180 passed, 20 skipped** (160 passed, 20 skipped before the round).
- **GitHub** (filled in by RR-15c), commit 4128af9: `verify` passed and **`e2e` failed**. The cause and the fix are in the RR-15c section at the end.

### Break checks (each seen red, then restored)

| Part | What was broken | Tests that turned red |
|---|---|---|
| B | `include_reasoning` sent to OpenRouter | 2 |
| B | `free_brief` added to the thinking jobs | 3 |
| C | The number check turned off | 4 |
| E | A field outside the list (`idea`) added to the log line | 1 |

### Pages in print (F)

| Case | Before | After |
|---|---|---|
| US meeting notes | 33 | 33 |
| India GST billing | 31 | 32 |
| UK bookkeeping | 28 | 29 |
| Full fixture | 29 | 29 |

Every sheet keeps at least 24 px of room. Without a verdict line the smallest room is 51, 90, 34 and 51 px (all on page 2 of the brief). With a 30-word verdict line, page 1 of the brief has 179, 212, 176 and 29 px.

## The dry run's output

`npm run eval -- thinking1 --dry`, exit 0:

```

> rival-radar@0.1.0 eval
> tsx --env-file-if-exists=.env.local scripts/eval.ts thinking1 --dry

Thinking check 1, dry run: nothing is sent and no key is needed. The check is docs/evals/THINKING-1.md.
Model: anthropic/claude-sonnet-5.5 on OpenRouter. The lesson check stays on Groq's free plan.
Cases: 3 lessons, 4 proposals, 3 verdicts.
Lesson inputs the same as the published samples: L1 yes (92 claims and counted numbers), L2 yes (96 claims and counted numbers), L3 yes (77 claims and counted numbers).

Case | tokens in (guess) | most tokens out for one ask | most asks
L1 | 4368 | 5500 | 2
L2 | 4370 | 5500 | 2
L3 | 4198 | 5500 | 2
P1 | 1176 | 4400 | 2
P2 | 1172 | 4400 | 2
P3 | 1178 | 4400 | 2
P4 | 1172 | 4400 | 2
V1 | 1014 | 2800 | 2
V2 | 954 | 2800 | 2
V3 | 1059 | 2800 | 2

Token estimate, one ask for each case: about 20661 in and 17900 out (the answer sizes are guesses).
Dollar estimate: about $0.22. If every answer used its whole limit: $0.47 for one ask each, $0.93 if every second ask were made too.
The cap is $1.00 and holds whatever happens: a request that could pass it is not sent. Spent so far: $0.0000.
Tokens used: 0
```

## Which job runs where

| Job | Full report, setting left out (`groq`) | Full report, `openrouter` | Free brief, either setting (all as `free_brief`) |
|---|---|---|---|
| `competitor_proposals` | gpt-oss-120b | **Sonnet 5.5** | gpt-oss-120b |
| `page_facts` | qwen3.8-27b | qwen3.8-27b | gpt-oss-120b |
| `history_changes` | gpt-oss-120b | gpt-oss-120b | gpt-oss-120b |
| `tagging` | gpt-oss-120b | gpt-oss-120b | not run |
| `fact_support` (the lesson check too) | gpt-oss-20b | gpt-oss-20b | gpt-oss-120b |
| `offer_features` | qwen3.8-27b | qwen3.8-27b | not run |
| `open_roles` | gpt-oss-120b | gpt-oss-120b | not run |
| `lessons` | qwen3.8-27b | **Sonnet 5.5** | gpt-oss-120b |
| `market_summary` (no call of its own: it comes in the lessons' answer) | qwen3.8-27b | **Sonnet 5.5** | gpt-oss-120b |
| `brief_verdict` (new) | qwen3.8-27b | **Sonnet 5.5** | gpt-oss-120b |

Sonnet 5.5 is `anthropic/claude-sonnet-5.5` on OpenRouter. Every other model is on Groq's free plan.

## New wording (DRAFT)

Written by the builder, apart from the first four, which the round file gives:

- "The AI for this step is not set up."
- "The AI credits for this site are used up for now. Try again later."
- "In one line"
- "Written by AI from the lines below and checked against them."
- "Writing the one-line verdict"
- "No one-line verdict passed the check, so the brief has none."
- "The report is put together. No one-line verdict: {why}"
- The existing messages about a failed AI step now name OpenRouter where it is the provider: "The AI step "{step}" failed: OpenRouter could not be reached.", "... OpenRouter answered {status}.", "... OpenRouter answered with an error.", "... ran out of time before OpenRouter answered.", and "OpenRouter is busy for anthropic/claude-sonnet-5.5 (it asks to wait {time}). Stopped at "{step}". Try again later."

The verdict's instruction to the model is also new; no user sees it (`src/lib/brief/verdict.ts`).

## Questions

1. **Bar 1, before the owner runs the test.** "Every lesson passes the step's own code checks and its lesson check" is read in THINKING-1.md as: every lesson the step shows. A lesson the checks drop is not shown; how many were dropped is reported. Is that what you meant? It cannot be changed after a call.
2. **Longer time limits for the paid steps** (DECISIONS, RR-15 part B): the lessons route may run 300 seconds and the proposals route 120, on OpenRouter only. Keep them? Suggestion: yes, and set them from the seconds the test records.
3. **A 403 can also be a moderation flag**, and the user then reads that the credits are used up. Suggestion: leave it until it is seen once.

## Choices made where the round file left room

- The request to OpenRouter sends `max_tokens` (the docs call it deprecated) and no `temperature`, because neither Zero Data Retention endpoint of the model lists the other two. With "only providers that support every parameter", sending them would route nowhere.
- The model cannot be asked not to think, so it is asked for low effort, with 2,000 tokens of room above each step's answer limit.
- The name check on the verdict: a capitalised word, or one that looks like a domain, must be in the brief's lines or in a short list of plain words.
- The verdict has its own route, with its own limit of 20 requests in 10 minutes.
- If the verdict step fails for any reason, the report is still saved and the step says why there is no line.
- The log writes one line for each request sent, so a retry has a line of its own.

## Known limits

- **Not proven live:** the request's body, the Zero Data Retention route, the time limits and the cost. The first live call shows them.
- Zero Data Retention routing can still use "Safety Retention" endpoints if the OpenRouter account allows them. Keep that account setting off.
- The name check is a guess by its shape: an invented name written in small letters would pass it.
- The published samples have no verdict line; one would need a live call.
- A free brief close to its token cap gets no verdict line.
- `npm run sample` follows `THINKING_PROVIDER` if it is set on the computer that runs it.
- The README names Groq only, which is true while the setting is `groq`.

## 4D

- **Measured:** 1,303 unit tests and the browser tests above; pages in print and the room on each sheet; the dry run's estimate of about $0.22 for the whole test, and $0.93 at the very most. Not measured: anything a live call would show.
- **Cut and why:** no verdict for the published samples (it needs a live call, and the builder makes none). No separate call for the market summary (it already comes with the lessons, and the prompts were not to change). No dashboard for the log lines (one line a call is what was asked).
- **Left for Deploy:** a "This is wrong" link for reports; reading the log lines after the switch.

## Closing

- **Out of scope, left alone:** the new look and the print styles (RR-16), the weekly re-check, and moving any reading or extracting step off Groq.
- **One failure that would surprise a junior engineer:** adding a log line broke a test about resuming a stopped run. The line waited for an asynchronous hash, and that small wait changed the order in which parallel requests were sent. The hash is now made at once, and the old test passes unchanged.
- **Predicted against actual:** the verdict line was expected to fit on page 1 of the brief. On the fullest report a 30-word line ran 16 px over, and the line's heading and note had to share one row in print.
- **Did we solve the right problem?** The switch, the privacy settings, the money rules and the verdict's check are built. Whether Sonnet writes better lessons than Qwen is the real question, and it is still open until the owner runs the test.

## For the owner, one step at a time

1. On OpenRouter, make a new key for Rival Radar only, and give it a credit limit.
2. In the same account, leave "Safety Retention" endpoints off.
3. Put the key in `.env.local` yourself, on a new line that starts with `OPENROUTER_API_KEY=`. Do not paste it into any chat.
4. In the project folder, run `RR_OPENROUTER_GO=yes npm run eval -- thinking1`. It stops before it could pass $1.00.
5. Tell the reviewer it has run. The reviewer rates the lessons without knowing which model wrote which, and adds the result.
6. Only if every bar passes: add `OPENROUTER_API_KEY` and `THINKING_PROVIDER` in Vercel as [docs/DEPLOY.md](../DEPLOY.md), section 2, says, and deploy again.

## RR-15b

Written in RR-15c from RR-15b's commits (8c1c806, 5953824): RR-15b ended without adding this section.

- **What changed:** the reviewer's answers are in DECISIONS. Bar 1 in THINKING-1.md has the reviewer's added line on dropped lessons. The command prints and writes Sonnet's and the saved Qwen run's counts, with PASS or FAIL.
- **Dry run:** its baseline is replaced by RR-15c's, so only that one is shown below.
- **Checks:** `npm run verify` exit 0, 1,306 tests; `npm run e2e` exit 0, 180 passed (both from the commit message). A break check was seen red. No AI call.
- **GitHub,** commit 5953824: `verify` passed and **`e2e` failed**.

## RR-15c

**Status: DONE.** Bar 1's baseline is now the saved Qwen lessons under today's code checks. **Question 1 below needs an answer before any live call.** No AI call, 0 tokens, $0. No test call has ever been made: there is no state file and no results file.

### The recount

| Market | As saved: shown, dropped | Today's code checks: shown, dropped | What dropped each one | Sonnet may drop at most |
|---|---|---|---|---|
| US (L1) | 9, 1 | **8, 2** | 1: the lesson check (AI, as saved). 1: the repeated-point check (code, today), lesson l3 | 3 |
| India (L2) | 8, 2 | **8, 2** | 1: the number check (code, as saved: "250"). 1: the lesson check (AI, as saved) | 3 |
| UK (L3) | 8, 2 | **8, 2** | 2: the lesson check (AI, as saved) | 3 |

- The shown lessons went through `judgeLessons` and `dropRepeats`, the functions the lessons step uses. The script is the command's dry run, which sends nothing.
- A lesson already dropped was saved with its words and reason only, with no kind and no cited ids, so it could not be checked again. It stays dropped. By their words these are price and pitch lessons, and no market shows a lesson of the same kind as one it dropped, so none of them could have made a shown lesson a repeat.

### The dry run

`npm run eval -- thinking1 --dry`, exit 0:

```
> rival-radar@0.1.0 eval
> tsx --env-file-if-exists=.env.local scripts/eval.ts thinking1 --dry

Thinking check 1, dry run: nothing is sent and no key is needed. The check is docs/evals/THINKING-1.md.
Model: anthropic/claude-sonnet-5.5 on OpenRouter. The lesson check stays on Groq's free plan.
Cases: 3 lessons, 4 proposals, 3 verdicts.
Lesson inputs the same as the published samples: L1 yes (92 claims and counted numbers), L2 yes (96 claims and counted numbers), L3 yes (77 claims and counted numbers).
Bar 1, dropped lessons: in each market the checks may drop at most 1 more than the saved Qwen lessons lose.
Baseline: the saved Qwen lessons under today's code checks. No AI call; the lesson check's answers are the saved ones.
  L1: as saved 9 shown, 1 dropped; today 8 shown, 2 dropped; Sonnet may drop at most 3.
    dropped as saved: the entries it cites do not state it (the second check)
    dropped today (l3): it makes the same point as another lesson: every entry it cites is also cited by another lesson of the same kind
  L2: as saved 8 shown, 2 dropped; today 8 shown, 2 dropped; Sonnet may drop at most 3.
    dropped as saved: the number 250 is not written in any entry it cites
    dropped as saved: the entries it cites do not state it (the second check)
  L3: as saved 8 shown, 2 dropped; today 8 shown, 2 dropped; Sonnet may drop at most 3.
    dropped as saved: the entries it cites do not state it (the second check)
    dropped as saved: the entries it cites do not state it (the second check)

Case | tokens in (guess) | most tokens out for one ask | most asks
L1 | 4368 | 5500 | 2
L2 | 4370 | 5500 | 2
L3 | 4198 | 5500 | 2
P1 | 1176 | 4400 | 2
P2 | 1172 | 4400 | 2
P3 | 1178 | 4400 | 2
P4 | 1172 | 4400 | 2
V1 | 1014 | 2800 | 2
V2 | 954 | 2800 | 2
V3 | 1059 | 2800 | 2

Token estimate, one ask for each case: about 20661 in and 17900 out (the answer sizes are guesses).
Dollar estimate: about $0.22. If every answer used its whole limit: $0.47 for one ask each, $0.93 if every second ask were made too.
The cap is $1.00 and holds whatever happens: a request that could pass it is not sent. Spent so far: $0.0000.
Tokens used: 0
```

### GitHub's `e2e` was failing since RR-15

- **Cause:** with the longest allowed verdict line, page 1 of the printed brief of the full fixture had 13 px of room on GitHub's computer, where the test needs 24 (29 px on the builder's computer). The page still fitted; the room to spare was too small.
- **Fix:** on a page that holds a verdict line, and in print only, the gap between blocks is 2.5 mm instead of 3.5 mm (`src/app/globals.css`). That room is now 48 px on the builder's computer. The test's limit was not changed.
- **To find it:** on GitHub, a failed browser test is now also written as a note on the run (`playwright.config.ts`), which can be read without signing in.
- Neither change was asked for by the round file; both were needed for its check on GitHub.

### Checks

- `npm run verify`: exit 0, **1,309 tests** in 71 files, types, lint, build and bundle scan (171 files) OK.
- `npm run e2e`: exit 0, **180 passed, 20 skipped**.
- **Break check:** with the baseline set back to the saved counts, 2 tests turned red; restored.
- **GitHub,** commit 9786861: `verify` passed, `e2e` passed (180 passed, 20 skipped).
- The `e2e` job has taken about 13 minutes of its 15-minute limit.

### Files

`src/lib/eval/thinking.ts`, `src/lib/report/lessons.ts` (one function pulled out, so that the recount reads the evidence as the step does; no change in behaviour), `tests/evalThinking.test.ts`, `docs/evals/THINKING-1.md`, `docs/DECISIONS.md`, `src/app/globals.css`, `playwright.config.ts`.

No new wording that a user will see.

### Questions

1. **The other half of bar 1 still counts l3.** "No more than 1 fewer specific lessons than the saved Qwen lessons" uses the blind rating, and the US sheet holds all 9 saved lessons, including l3, which today's checks drop. If l3 is rated specific, Sonnet is held to a count that includes a repeat. Suggestion: rate the sheet as it is, then leave l3 out of the saved count (the key names it). It has to be decided before any call.
