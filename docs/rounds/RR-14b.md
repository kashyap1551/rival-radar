# RR-14b — RR-14 closed: Inter loaded so the printed brief fits on every computer, the reviewer's answers, and a shorter printed appendix

Written by the reviewer, 2026-12-08. Stay on `rr-14-brief` (pull request #15). **No live AI call.** Never read `.env*`. No new package. Commits by named files, no `Co-Authored-By` trailer. Do not merge. Every sentence in this round file is approved; new sentences a user will see are DRAFT.

The owner starts it with `Do docs/rounds/RR-14b.md`, not `next`: RR-14's report says STOPPED until part A closes it.

**Done when:** every sheet of the brief and the battlecards leaves at least 24 px between its body and its footer in print, in every case, light and dark; both checks are green; the decisions below are recorded; and each sample prints in at most 20 pages, or the report says exactly why not.

## Why
GitHub's browser tests failed on pull request #15: "brief-1: 17 px do not fit", in the test "each page of the brief and the battlecards … fits one A4 page in print". On the owner's Mac it passes because Inter is installed there. The app names Inter in its font list but never loads it, so on Linux and Windows the browser uses a wider stand-in font and page 1 of the printed brief spills onto a second page. The test is right; the page is wrong.

## A. Records (DECISIONS, an RR-14b section, one dated line each)
1. The reviewer accepts RR-14's two stand-ins: the print checks on the invented eight-competitor report (C5), and the token estimate for the free brief's history (E6: about 4,500 instead of 20,358). The real figures are measured at the next live run.
2. GitHub's run found the print overflow above. The cause is the font that is named but not loaded.
3. The answers to RR-14's questions:
   - Q1, names: yes. A competitor whose address is a product page takes its name from that page's title first (part C).
   - Q2, App Store apps named by a brand alone: the rule stays, recorded as a known limit.
   - Q3, the ladder's sentence: yes, it becomes "No published entry price between {a} and {b} a year" (part D).
   - Q4, the printed file's length: the printed appendix is shortened (part E).
   - Q5, today's page as a third copy in the free brief: no. Other steps read today's page already, and the free brief's cap matters.

In `docs/rounds/RR-14-report.md`, change only the status line to: "**Status: CLOSED by the reviewer in RR-14b** (stand-ins accepted; see docs/DECISIONS.md). It was STOPPED for two checks that needed saved live runs." Nothing else in that report changes.

## B. Load Inter, and fit with room to spare
1. Load Inter with `next/font/google` in `src/app/layout.tsx`. It is part of Next.js, so no package is added; Pipefinch loads Inter the same way in `app/layout.tsx`. Put its CSS variable first in the font list in `src/app/globals.css`; the stand-in fonts after it stay.
2. Make the fit test demand room, not only no overlap. In `misfits` (`e2e/rr14.e2e.ts`), a sheet fails when fewer than 24 px separate the bottom of its body from the top of its footer. Print the smallest room found for each case in the report.
3. Make every sheet pass that rule in the three samples and the full fixture, light and dark. Cut words or rows before shrinking anything: no type smaller than it is today. Say in the report what was cut, sheet by sheet.
4. Careful lane: run the stricter test before part B.3 and check it fails as expected; then make it pass.

## C. A product page names the competitor
1. When a competitor's address has a path (a product page, not the home page), take the name from that page's `<title>`, before `og:site_name`. Use the same guard as today: the title's first part counts only when it holds the domain's name or matches the AI's name.
2. Tests on invented pages: a product page titled "Square Appointments | Booking software" gives "Square Appointments"; the home page of the same site, with `og:site_name` "Square", gives "Square". Then a break check: switch the order back and see a test turn red.

## D. The ladder's sentence
In `src/app/wording.ts`, `ladderGap` becomes "No published entry price between {a} and {b} a year" (DRAFT). Update the tests that quote it.

## E. A shorter printed appendix
1. Print only; the screen and the downloaded JSON stay as they are. In the printed appendix, each fact shows its source link and at most one quote of at most 300 characters. A list longer than 5 items shows 5 and then "and {n} more in the report on screen" (DRAFT).
2. Goal: each of the three samples prints in at most 20 pages. Report the page count of each sample before and after. If 20 cannot be reached without dropping a fact, stop at the plain cut above and give the count.

## F. Finish
1. `npm run verify` and `npm run e2e`, each exit status read directly.
2. `docs/rounds/RR-14b-report.md`: Status; Parts; Checks, with the smallest room per case from B.2 and the pages per sample before and after from E.2; New wording (DRAFT); Questions; the 4D lines; and the closing lines (out of scope, one failure that would surprise a junior engineer, predicted against actual, did we solve the right problem).
3. Commit by named files, messages starting "RR-14b". Push `rr-14-brief`; pull request #15 picks it up. Do not merge.
