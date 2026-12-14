# RR-23 report: the owner's word approvals

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** The 282 approved rows are marked and off the list, and row 282 has its new sentence, with the detail in the server's log. One shortened sentence is DRAFT (row 283). Branch `rr-23-approved`, not merged. No AI call, 0 tokens, $0. No package installed.

## Decide before merging

**1. One new DRAFT sentence, row 283:** "The search service refused the key." It is the note under the competitor list. The approved sentence (row 181) ended "(check TAVILY_API_KEY)", which is developer text, so the new rule moved that part to the server's log. The owner has not seen the shortened sentence, so I did not mark it approved.

**2. Two approved messages still show text a visitor may not understand.** I left them as approved.
- Row 274 can include the AI provider's own error message. Account ids are masked, but the wording is the provider's, written for developers.
- The "busy" messages name the AI model.

The new rule names settings, files and "a model's name to change". Neither case is one of those. If you want them plain too, it is a small round and one approval.

**3. This branch is built on RR-22,** so merge `rr-22-finish` first, or merge this one and take both. RR-20 is already merged (pull request #21), so RR-22 report's first point is settled.

## What changed

- **A. Record:** two dated lines in `docs/DECISIONS.md`.
- **B.1, the approvals:** the DRAFT comments beside the approved sentences now say "Approved by the owner, 2026-12-09". The record in `tests/fixtures/words-in-code.json` says "approved" where it had a row number. The word list reader treats an "Approved by" comment like a DRAFT one, so single words under those comments stay covered.
- **B.1, the list:** `docs/WORDS-TO-APPROVE.md` now holds row 283 only. Numbers are never used twice, and a new row starts at 284. Its test checks that.
- **Row 282:** when the AI service refuses the site's key, or no longer has the model, the visitor sees "The AI service is not available right now. Try again later, or open a sample report." The page shows the link to the samples under it. The server writes one log line that says what to fix: the fault, the model, the status and the step to take. No key and no provider text goes in it.
- **The search service's refused key:** the same treatment (row 283).
- **B.2, words added by RR-22:** none. RR-22 added no sentence to the site, so nothing stays DRAFT on that account.
- **The test the round asked for,** `tests/visitorMessages.test.ts`: no text a visitor can see names an environment setting or a source file. Three files are left out because only the owner reads them: the access code's rule, the server's log and the settings reader.
- `vitest.config.mts` hides the two kinds of log line during tests.

## Checks

- `npm run verify`: exit 0, 79 files, **1,616 tests** (1,609 before the round), lint 0 warnings, bundle 170 files.
- `npm run e2e`: **not green as it stands on this computer.** The first run: 250 passed, 3 failed, 27 skipped, in 21.9 minutes. All three were the long "progress, confirm step and resume" test passing its 30-second limit, while another project was building on this computer.
  - Alone, that test passed on all four screens, in 17 to 26 seconds.
  - A second full run with the limit raised on the command line (`npm run e2e -- --timeout=90000`): exit 0, **253 passed**, 27 skipped. No test or setting in the repository was changed for it.
  - That test is close to its limit on a slow machine. If GitHub's run fails on it, give that one test more time.
- One browser test is new: the refused-service screen, on a computer and a phone, light and dark.
- GitHub: left to the reviewer.

## Commands you skipped

None.

`docs/design/new-direction/` is no longer on this computer, so that step in RR-22's report is done.

## Live runs

None. 0 tokens, and no website was read.

## Screenshots

None new. The only visible change is one sentence and the link under it, on a screen that the new browser test covers.

## New wording

- DRAFT, row 283: "The search service refused the key."
- Approved by the owner (row 282's change): "The AI service is not available right now. Try again later, or open a sample report."

## The 4D lines

- **Measured:** 282 rows approved and taken out; 1 row left; 3 messages that named a setting or a file are gone from what visitors see (2 from the AI service, 1 from the search service); 1,616 tests; 0 tokens.
- **Cut and why:** rewording the busy messages and the provider's error text (approved as they are).
- **Left for Deploy:** merge RR-22 and this round; the owner's word on row 283; after the next deploy, the owner reads the server's log if the page ever says the AI service is not available.

## Closing

- **Out of scope:** any other wording; the README's out-of-date lines (RR-22 report, point 3).
- **A failure that would surprise a junior engineer:** the developer text was not only in the place the round named. The search service's note had the same fault, inside a sentence that had just been approved. Only a test that reads every visitor sentence finds that kind.
- **Did we solve the right problem?** Yes for settings, files and model changes. A visitor can still meet a provider's own error words through row 274 (point 2).
