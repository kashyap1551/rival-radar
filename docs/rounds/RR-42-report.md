# RR-42: README for the new version

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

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

## New wording: approved

The new README sections "What is new" and "How the models were chosen", the two changed bullets under "Status and limits", and the two pictures' descriptions. They are not pages of the site, so they have no rows in `docs/WORDS-TO-APPROVE.md`. The reviewer (an AI model) approved them on 2026-12-14. This is the reviewer's approval, not the owner's own reading.

## Questions, answered by Chinmay on 2026-12-13

1. **The reviewer is an AI model**, Claude, working in a separate chat; it rated blind. The README now says so where it gives the ratings, with a line under "Status and limits" that they may favour Claude and that no human rated them.
2. **The top picture was taken again**: same sample, theme and view, in a taller window, so that the row of tabs with "Market map" and the opened claim are both in it.

For the first answer, also changed:

- `docs/evals/CLAUDE-1-results.md`: its first lines and the heading "Rated by hand, blind", which was wrong.
- `docs/QUALITY.md`: it said that "a person" rates the lessons and the tags. An AI does, except the owner's rating of the US lessons of Day 0.
- `docs/LIMITS.md`: the tag score says who rated it.
- Every round report, eval file and the Day 0 report that mentions the reviewer says at its top what the reviewer is (64 files). Their old sentences are as they were, except "rated by you" in RR-09 and "your ratings" in RR-12, which meant the AI reviewer.
- `docs/AUTOPILOT.md` and `docs/DECISIONS.md`. The round files (the instructions) are unchanged.

GitHub: left to the reviewer.
