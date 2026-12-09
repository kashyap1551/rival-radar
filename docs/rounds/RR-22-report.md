# RR-22 report: records, the words to approve, the case study draft

**Status: DONE, except C.1.** The README has no pictures, so there was nothing to remake. The records are written, `docs/WORDS-TO-APPROVE.md` lists the DRAFT sentences with a test behind it, and the case study draft is on this computer. Branch `rr-22-finish`, not merged. No AI call, 0 tokens, $0. No package installed.

## Decide before merging

**1. Merging this branch also merges "Re-check now".** The branch starts from `rr-20-recheck`, as the round said, so it holds RR-20's code. RR-20 waits for your one real test: do that first, then merge RR-20, then this. RR-21 is not in it.

**2. The README has no pictures, on any branch.** I remade none and added none. The only product picture the site uses is `public/home-brief.png`, which belongs to the home page and was last made in RR-19, with the Operator look. If you want pictures in the README, say which pages; their descriptions would be new DRAFT words.

**3. The README says things that are no longer true.** It says the site is not deployed, gives 1,045 unit tests and 92 browser tests, and says nothing has been timed on a live host. It is the first page a visitor to the repository reads. The round did not ask for it, so I did not change it.

**4. The list is 282 rows, far more than the four rounds the round names.** Words from most earlier rounds (RR-00 to RR-04, parts of RR-05 and RR-06, RR-07, RR-08, RR-11, RR-12, RR-14 and RR-15) were never recorded as approved, and "every sentence still DRAFT" takes them in.

| Rows | What |
|---|---|
| 1 to 59 | The home page, the top of a report and "Re-check now": all of RR-16's, RR-18's, RR-19's and RR-20's, and two older ones |
| 60 to 115 | The brief, the battlecards, the plans page and the start page |
| 116 to 181 | What someone who starts a report sees next: the steps, their progress lines and the confirm step |
| 182 to 282 | The detail lists, notes, reasons and errors |

If time is short, approve in that order.

**5. What I counted as approved.** The lists approved in RR-06, RR-07, RR-18 and RR-19, the two edits of RR-07, and sentences given in a round file that called them approved. Where a report listed a label as DRAFT, it is on the list even if a round file also names it. The footer with the owner's name (row 20) is listed: the record decides that the name stands there, not that the sentence is approved. Please correct me where an approval was given and not written down.

## What changed

- **Start:** `rr-22-finish` from `rr-20-recheck` with `origin/main` merged in (8ce9b20, no conflict). Git's own message for that merge does not start with "RR-22", because the round gave the command with `--no-edit`.
- **Part A, records** (d0782e9): `docs/DECISIONS.md`, `docs/rounds/RR-22.md`.
- **Part B, the words** (6c6b97e):
  - `docs/WORDS-TO-APPROVE.md`: each row has a number, the words, where they show and the round that added them.
  - `tests/wordsToApprove.test.ts` and `tests/helpers/visitorWords.ts`: they read the source files the site runs and take the text a visitor could read.
  - `tests/fixtures/words-in-code.json`: for each of the 1,000 pieces of text, its row (581), "approved" (269) or why no visitor reads it (150). A new or changed sentence has no entry, so the check fails.
- **Part C, the case study:** `private/CASE-STUDY-DRAFT.md`, not committed and not quoted here.
  - Added: the two changes of mind about the look, "Re-check now" without AI, and the weekly re-check built and then cut.
  - Corrected, because they had stopped being true: statements about the re-check not being built, nothing running on a live host, the test counts and the time a report takes. The sections touched are the block at the top, "The problem, and who it is for", "How a report is made", "How quality is kept", "Decisions that changed", "Known limits" and "What I would do next".
  - The block at the top has new items for the owner. The main one: the records do not say why the choice about the look changed, so the draft gives no reason.
  - It is a new file. The older `private/case-study.md` is unchanged beside it.
  - It does not tell the story of RR-14 to RR-18 (the brief, the discount rule).
- **Part E:** this report and `docs/HANDOFF.md`.

No page and no sentence on the site changed.

## Checks

- `npm run verify`: exit 0, 78 files, **1,609 tests** (1,603 before the round), lint 0 warnings, bundle 170 files.
- `npm run e2e`: exit 0, **249 passed**, 27 skipped.
- `git check-ignore private/CASE-STUDY-DRAFT.md`: the path is printed, so it is ignored.
- GitHub's checks: **green on 6c6b97e** (verify, and the browser tests). This report was committed after that run.
- The browser job on GitHub took **19 minutes 49 seconds** of its 25-minute limit.
- The new test was seen to fail: I added one unlisted sentence to the wording file, it named that sentence, and I removed it.

## Commands you skipped

None: no command needed the owner's approval.

Still on this computer: `docs/design/new-direction/`, untracked. The record says the owner deletes it, so I left it: `rm -rf docs/design/new-direction`.

## Live runs

None. 0 tokens, and no website was read. The only network use was git and reads of GitHub's public API for this repository.

## Screenshots

None new: no page changed.

## New wording

No new sentence on the site. The headings and the "Where it shows" column of `docs/WORDS-TO-APPROVE.md` are for the owner.

## Questions

1. Which README pictures did the round mean (point 2)?
2. Should the README's out-of-date lines be corrected (point 3)?
3. `docs/PRD.md` still describes the weekly re-check as something the product has. Should it say that it is cut for now?

## The 4D lines

- **Measured:** 1,000 pieces of text read from the code; 282 rows; 1 unlisted sentence caught by the new test; 1,609 tests; 249 browser tests; 0 tokens.
- **Cut and why:** the README pictures (there are none); marking anything approved (the owner's to do); RR-21 (the owner's decision).
- **Left for Deploy:** one real re-check, then the two merges in order; the owner's approval of the words and of the case study; a look at the live site on a phone and a computer.

## Closing

- **Out of scope:** any change to a page or to its words; the weekly re-check; the README's and the PRD's text.
- **A failure that would surprise a junior engineer:** my first sorting called a job board's reason, "it could not be read", approved. Those words stand inside a different, approved sentence about saved files, and a search for a piece of text cannot tell the two apart. It is on the list now. The same search would have passed any short new phrase that happens to sit inside an old one, so the test itself does not search approved text: it asks for an entry for each string in each file.
- **Did we solve the right problem?** The owner can now approve by number in one place, and a new sentence fails the check until it is accounted for. The exception is a single word in a code file outside the wording files, which is seen only under a comment that says DRAFT. But 282 rows is a lot to read in about 36 hours. If time runs out, rows 1 to 115 cover what someone who only looks around sees, and 116 to 181 add what someone who starts a brief sees.
