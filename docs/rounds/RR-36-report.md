# RR-36 report: the owner's approvals and answers

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Branch `rr-36-approvals`, from `main` (after RR-34 was merged; RR-35 is not merged and is not in this branch).

## Status

Done. Every DRAFT row is approved, the case study has the answers applied, the sheet shows 0 left, `npm run verify` exits 0.

## Decide before merging

1. **The case-study sentences are not quoted in this report.** The round asks for each changed sentence, before and after, in the report, but the project's rule (`CLAUDE.md`) says a report never quotes a document from `private/`, and this repository is public. I followed the rule: the list, with each sentence before and after, is in `private/RR-36-case-study-changes.md` (git-ignored, on this computer). Below is what changed by kind and place, without the words. Say if you want the sentences in the report after all.
2. **These approvals are the reviewer's, made at the owner's request** (the round says he asked at 16:22 and will read everything later). They are recorded as such in `docs/DECISIONS.md` and in the intro of `docs/WORDS-TO-APPROVE.md`, not as the owner's own.

## Words

- 15 rows were DRAFT: 283 to 297. All approved on 2026-12-09, "approved by the reviewer for the owner, at his request", with the words of each written in `docs/DECISIONS.md` (the approved list). The README, as it is on main, is recorded as approved in the same line.
- `docs/WORDS-TO-APPROVE.md` now holds no row; its intro says the next new sentence takes number 298.
- `tests/fixtures/words-in-code.json`: the 18 strings that pointed at rows 283 to 297 now say "approved". `tests/wordsToApprove.test.ts` now requires that no row up to 297 comes back.
- The approval sheet's tests no longer depend on the real list having rows: `tests/approveSheet.test.ts` and `e2e/rr34.e2e.ts` use invented rows (a new test checks that the real list gives an empty sheet that says "No sentence is waiting for approval."). `scripts/approveSheet.ts` now reads questions only from a document that has a top block (a rule `---`); before, with the owner's block gone, it would have shown the case study's own numbered lines as questions.
- `private/approve.html` was regenerated: 0 sentences, 0 questions, "0 approved, 0 to change, 0 left".

## Case study (`private/CASE-STUDY-SITE.md`, stays in `private/`, not committed)

- The owner-only block of five questions is removed; the file starts at its title.
- Body: 841 words before, **840 after**; six headings before and after (one was renamed).
- Answers 1, 2, 3 and 5 needed no change in the text (the honest "no research" sentence, the unrun founders' test, the "I", and the sample-reports demo link were already as answered).
- Answer 4: one sentence removed (how it was built). No tool is named for the building anywhere in the text.
- Answer 6: four sentences changed so that what is not built is the next version's work: one in the limits paragraph (what the pages do not show), one in the list of cuts (payments), the heading "What I would do next", now "The next version", and the sentence that says the founders' test has not been run.
- Left alone, and out of date: the counts of unit and browser tests in "How I know it works" are those of RR-32; the suite is bigger now (1,540 unit tests; 337 browser tests passed at RR-35).

## Checks

`npm run verify`: tsc OK, lint 0 warnings, 1540 tests in 85 files, build OK, bundle OK. `e2e/rr34.e2e.ts` re-run: 4 passed. The rest of the e2e suite was not re-run: no page of the site changed.

## Out of scope

No change to any page, any word a visitor reads, or any style. The case study is not on the site yet.

## A failure that would surprise a junior engineer

Approving every row made three of the sheet's own tests fail for a reason that has nothing to do with approval: they had been written against the real list and assumed it holds rows. A word list that is empty is the goal state of the process, so a test must not need it to be full.

## Did we solve the right problem

Yes: nothing is waiting, and the case study is ready for the owner to read. The weak point is decision 1 above: the report is less useful to the reviewer without the sentences, and the full list is one file away on this computer.

## New wording

None for visitors.


## RR-37: main brought in

RR-35 was merged (pull request #31) and the pull request for this round (#32) conflicted with main in `docs/DECISIONS.md` and `docs/HANDOFF.md`. `origin/main` was merged into this branch (RR-37): both files keep both sides, RR-35's entries then RR-36's, with the "where it stands" and "next step" lines of the handoff brought up to date. No other file and no product word changed. `npm run verify` exits 0.

GitHub: left to the reviewer.
