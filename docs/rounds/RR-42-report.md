# RR-42: README for the new version

## Status

DONE. The top of `README.md` now says what is new: the market map, battlecards, complaints nobody answers and Claude per step, with the numbers from CLAUDE-1 and the RR-40 smoke test and their limits. Nothing is merged and no pull request was opened.

## Parts

1. **README top.** "What is new" and "How the models were chosen", under the live link and the top picture. Two bullets of "Status and limits" were brought up to date, because they would have contradicted the new top.
2. **Two pictures**, in `docs/pictures/rr-42/`, light theme, from the India sample. `scripts/readmePictures.ts` takes them; `npx tsx scripts/readmePictures.ts rr-42` makes only these.

## What is and is not checked about the live site

Read on 13 December 2026, two public pages, no AI: the start page shows "Where your words go", and a report's page is told to offer "Write battlecards", which happens only when that step is on Claude and the key is set. **No report was run there**, so the README says that a full report on Claude has not been timed or measured on the live host.

The market map is on this branch and reaches the site with the merge.

## The battlecard picture

The public samples have no Claude-written battlecards. The picture shows a card put together by code, and the README says so.

## Checks

- `npm run verify`: pass. Types, lint (0 warnings), 1675 unit tests in 96 files, build, bundle scan (180 files).
- `npm run e2e`: not run again. No page or site code changed in this round; the last run, in RR-41, was 363 passed, 43 skipped, 0 failed.

## Live runs

None. No AI call, no cost.

## New wording (DRAFT)

The new README sections "What is new" and "How the models were chosen", the two changed bullets under "Status and limits", and the two pictures' descriptions. They are not pages of the site, so they have no rows in `docs/WORDS-TO-APPROVE.md`.

## Questions

1. **Who is "the reviewer" to a reader?** The README says the blind ratings were given by "the project's reviewer, not by me", as CLAUDE-1's results record it. If the reviewer is an AI model, the README should say so, since it rated Claude's own answers.
2. **The top picture** (the pricing view with a proof open) was taken before the market map, so its row of tabs has no "Market map". Take it again?

GitHub: left to the reviewer.
