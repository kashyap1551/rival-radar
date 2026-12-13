# RR-31 report: what the reviewer found walking the live site

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** All five findings are fixed, each with a browser test that failed before the change (the exception is noted under finding 5), and the unit test that was asked for. Branch `rr-31-reviewer-walk`, built on `main` at the merge of RR-29 (`f1c7cb5`), not merged. No AI call, no paid call, no network (only git), no package installed. `.env*` never read.

**RR-30 was not done.** The round file asks for it first, but the owner stopped it by hand on 2026-12-09, in the middle of its measuring step, and told me to go on to `NEXT.md`. So this round starts from `main`, not from RR-30's branch, and nothing of RR-30 is in this branch. What I had found is under "RR-30" at the end of this report.

## Decide before merging

1. **The word is "report".** Finding 4 asks me to pick brief or report. I picked **report** for a sample, because the samples are finished full reports, the list's title already said so, and "brief" is the name of the free product (and of a report's first view, "The brief"). Say if you wanted "brief" instead; it is six lines to change (listed under finding 4).
2. **A report's own heading "Pages, copies and reviews read" is unchanged.** It heads the list of sources at the foot of a report, and its "reviews" are the lists of reviews. It is "the report's own words", approved, and also printed in the Markdown. The card above it now says exactly what it counts. If you want that heading to say "review lists", it is one string (`REPORT_VIEW.usedTitle`) and the Markdown follows.
3. **The home page's picture was made again** (`public/home-brief.png`, 531 KB, was 572 KB). It is a screenshot of the sample, so it had the old "Sample briefs" menu and the old card label baked into it. I made it again with `scripts/heroPicture.ts` from this branch's build, with no network. Look at it once: it now shows "Sample reports" in the menu, "74 pages and copies, 8 lists of reviews or comments" under the 82 sources, and the sentence about a "reading" under the battlecard summary.
4. **A new sentence is shown to every visitor of a sample:** the "reading" sentence now also stands in the battlecard summary (finding 5). It is not new wording (it is the approved `readingHelp`), but it is new on that page, and it lengthens the note by one sentence.
5. **The new sentences are DRAFT** and listed as rows 291 to 297 of `docs/WORDS-TO-APPROVE.md`.

## Finding 1: numbers that disagree on one screen

- **What each number counts** (the three samples, counted again from the saved files):

| Sample | Pages, as the strip counted them | "sources" card | "reviews" card |
|---|---|---|---|
| US | 74 pages | 82 = 74 pages and copies + 8 lists | 173 App Store reviews |
| India | 68 | 73 = 68 + 5 | 197 |
| UK | 62 | 66 = 62 + 4 | 100 |

  - The strip above the home page's picture counted the **pages** in the list a report calls "used": a page as it is, an earlier copy of one, a careers page.
  - The "sources" card counted **every entry** of that list. A list also holds one entry for the App Store reviews of each country and one for the Hacker News comments. A list is one source and holds many reviews. That is why 173 reviews can sit beside 82 sources: they are not parts of each other, they are things inside the lists.
  - The "reviews" card counted the App Store reviews read, which are inside those lists.
- **Before:** strip "74 pages read"; card "82 sources" with the line "Pages, copies and reviews read"; card "173 reviews" with the line "App Store reviews read". The middle line made the reader add reviews to pages.
- **After:**
  - The strip says "74 pages and copies read" (`HOME_LOOK.pagesRead`), in the card's own unit.
  - The card says "82 sources" and, under it, "74 pages and copies, 8 lists of reviews or comments" (`ANSWER_VIEW.madeOf`). The two numbers always add up to the figure.
  - The reviews card is as it was.
  - The sentence is made from the counts by `sourceCountsOf` (`src/lib/report/sourceKinds.ts`); an entry that no step words would be counted as "other", never dropped, so that the label cannot be wrong.
- **Tests:**
  - **Unit** (`tests/screen.test.ts`, 4 new tests): for each sample, `pages + lists + other` is the figure, `other` is 0, the strip's pages are the card's pages, the label contains exactly those numbers, the reviews are more than the lists (which is why the two cards are labelled apart), and an entry with unknown words is counted as "other".
  - **Browser** (`e2e/rr31.e2e.ts`): the card of each sample shows the figure, the label made from its counts and not the old line, the reviews card shows its own label, and the strip on the home page says the same pages and copies. Both sizes.

## Finding 2: the picture looks clickable and is not

- **Before:** a picture of a report with a sidebar and a print button that did nothing. QA-kit pattern 9.
- **After:** the whole picture is one link to `/samples/us-meeting-notes` (`a.op-shot-link`), with an amber label on it, always visible, "Open this sample report", 44 px high, a pointer cursor, a hover lift and a focus outline. The bar above the picture keeps its own link, separate (not nested). The picture is no longer a picture of controls: whatever is pressed, the report opens.
- **Test:** the browser test finds one link, checks its address, its label inside the viewport, a label at least 44 px high, the pointer cursor, no serious accessibility issue, and that pressing a third of the way across the picture opens the report. Both sizes.

## Finding 3: the row of source types looks like tabs

- **Before:** "Reads", then seven boxed cells with a line between each.
- **After:** a line of text with a dot between the items ("Home pages · Product pages · …"), wrapping as words do, with no box, no border and no cell. The dot is decoration and is not read out (`content: "·" / ""`). On a phone it wraps under the word "Reads", where the cells were two columns.
- **Test:** no item has a border or a background, the cursor is the plain one, the list is a wrapping row and no item is as tall as a cell was. Both sizes.
- **Cost:** none to a visitor's words. Only the look changed, and the home page has its own colours, so it needed no change to the other pages.

## Finding 4: three names for one thing

The word is **report** for a sample. Every change, with the row of `docs/WORDS-TO-APPROVE.md`:

| Where | Before | After | Row |
|---|---|---|---|
| The menu (`FRAME.samples`) | Sample briefs | Sample reports (already approved: it is the list's title) | none |
| The bar above the home page's picture | Sample brief | Sample report | 292 |
| The picture's alt text | A sample brief: its one-line answer, a row of numbers and a list of what changed. | A sample report: its one-line answer, a row of numbers and a list of what changed. | 291 |
| The button of each sample | Read this sample | Read this sample report | 294 |
| The strip above the picture | {n} pages read | {n} pages and copies read | 295 |
| The label on the picture | (none) | Open this sample report | 293 |

- **Left as they are, on purpose:** "New brief" (the action that starts a free brief or a full report), "Start a free brief", "Free brief" (the product's name), and "The brief" (a report's first view). "Read a sample report" (home page, plans) and "All sample reports" were already right.
- **Test:** five pages (home, samples, plans, start, a sample) have no "sample brief" and no "Read this sample" without "report", in their text or their alt and aria-label text. The menu is the list's title, and the button and the bar say what the constants say. Both sizes.
- **I did not rename anything in the AI's own sentences or in a saved report.** A saved sample's text is data.

## Finding 5: an unexplained "READING" chip

- **Before:** a "Reading" chip under Avoma in the battlecard summary (and beside a promise), and no word of what it means in that table. The report says what a reading is elsewhere, further down.
- **After:** when the table shows at least one chip, the note above it ends with the report's own sentence, "A reading is a fact whose words only partly state it: read it with care." It is an approved sentence (`REPORT_VIEW.readingHelp`), so it is not new wording. When the table shows no chip it is not there. The US sample has one chip, and the India and UK samples have none.
- **Test:** the browser test counts the chips by code for each sample and checks that the sentence stands in the table exactly when there is at least one. For the two samples with no chip the test also passes against the old code, so it shows nothing there. It does fail for the US sample.

## Checks

- `npm run verify`: tsc OK, lint OK 0 errors 0 warnings, test OK **83 files, 1640 passed** (4 new), 0 skipped, build OK, bundle OK 176 files, verify OK.
- `npm run e2e`: **322 passed, 32 skipped** (the one-size-only tests), 16.2 minutes. 20 of the passed are the new `e2e/rr31.e2e.ts` (10 tests on each size). The dead-click sweep passes with the new picture link, and the polish and accessibility checks pass on every page.
- **Break check:** I put the old code back (`src/` and the unit test, with the new browser test unchanged) and ran the new browser test on a computer: **8 of 10 failed, 2 passed**. The two that passed are the India and UK samples' "Reading" test, which has nothing to explain there. One caveat: the old code has no `HOME_LOOK.openSample` and no `made`, so a few of the 8 fail because a constant is missing and not because of the page. The page itself (no link on the picture, boxed cells, "Sample briefs" in the menu) is what the tests find by looking at it. I could not run the old build in a separate folder: the command that does it was refused, and I did not work around it.
- GitHub: left to the reviewer.

## Commands you skipped

The separate folder for the old build (a `git worktree add`, followed by a `rm -rf` of its folder) was refused, so the break check above was made in place, by setting `src/` aside and back.

## Live runs

None. No tokens used on any model. No network.

## Screenshots

The only picture is the home page's own, `public/home-brief.png`, which is committed (it is the page's picture).

## New wording (DRAFT)

- **Visible:**
  - "Sample report" (the bar above the picture)
  - "Open this sample report" (the label on the picture)
  - "Read this sample report" (the button of each sample)
  - "{n} pages and copies read" and "{n} page or copy read" (the strip above the picture)
  - "{n} pages and copies, {n} lists of reviews or comments, {n} other" (under the "sources" figure of a report, in parts: it shows only the parts that are more than 0, and "other" is not shown on any of the three samples)
- **Heard from a screen reader:** "A sample report: its one-line answer, a row of numbers and a list of what changed." (the picture's alt text).
- Rows 291 to 297 of `docs/WORDS-TO-APPROVE.md`. The six old strings are removed from the record.

## Questions

1. "Report" or "brief" (decision 1)?
2. Should the report's sources heading say "review lists" (decision 2)?
3. The picture is now a link on a computer and a phone. On a phone only the part of the picture that is shown can be pressed, which is the part a visitor sees. Is that what you want?

## RR-30: what I found before it was stopped

This is for the next round that does RR-30. Nothing is committed. The measuring script (`scripts/measureLoad.ts`, with an `npm run measure`) and one experiment are in a git stash on this computer: `git stash list` shows "RR-30 unfinished".

- **Local production build, RR-29's slow phone (1.6 Mbit/s, 150 ms, processor 4 times slower), 5 runs, middle result.** It matches the live numbers: the home page is the same 2.5 s and 4.3 s.

| | Home | Samples list | A sample report |
|---|---|---|---|
| Headline seen, until the load event | 2.5 s | 2.2 s | 2.5 s |
| First paint | 0.84 s | 0.80 s | 0.78 s |
| Largest paint | 1.42 s | 0.80 s | 0.78 s |
| Longest task on the processor | 60 ms | 67 ms | 74 ms |
| Sent | 510 KB | 443 KB | 460 KB |

- **The cause is bytes, not the processor.** At 1.6 Mbit/s a page takes about 5 seconds for each megabyte, and the home page sends 510 KB: fonts 185 KB, scripts 233 KB (160 KB at the start and 73 KB for the pages it prefetches), the picture 51 KB, the stylesheet 13 KB, the page 8 KB, 20 KB of prefetches. Nothing runs long (60 ms is the longest task) and one file, the stylesheet (13 KB), blocks the first paint.
- **What a real phone adds:** a phone has 2 or 3 times the pixels, and the home page's picture then costs **169 KB, not 51 KB** (it asks for the 3840 px size).
- **Experiments on the home page** (the fixes must keep every word and picture):
  - Without the two preloaded "latin-ext" fonts (55 KB, which only the rupee sign on the India sample needs): the load is 0.27 s earlier and the whole path 0.32 s.
  - Without the picture: 0.23 s and 0.27 s.
  - Loading the picture lazily changes nothing (it is within Chrome's look-ahead of the first screen on a phone).
  - I did not finish testing a low fetch priority for the picture.
- **Not done, with the cost:** the fonts need a change in how they are loaded (`next/font/local`, with the font files kept in the repository) to preload the Latin set only: about 1 to 2 hours, 55 KB. The Mono font alone is 85 KB (a variable font, all four weights are used, so a static set would be larger). The goal of 1.5 s and 3 s is **out of reach without changing what a visitor sees**: React and the router are about 125 KB of the 233 KB, and the fonts and picture are about 235 KB more.

## Closing

**Out of scope:** the word "brief" in the product's own names (the free brief, "New brief"), the saved samples' text, the report's printed layout, and RR-30.

**A failure that would surprise a junior engineer:** two numbers that were both right and still wrong together. 82 sources and 173 reviews are both true, and a reader adds them up anyway, because the label said "reviews" under the sources. The fix was to say what the figure is made of and to test that the parts add up, not to change a number.

**Did we solve the right problem?** The reviewer's problem was "a visitor who walks the live site by hand feels small doubts": numbers that do not match, a picture that does not press, a row that looks like tabs. Each of the five is something a visitor would have felt in the first minute, and each now has a test that a later change cannot undo without notice. What I did not check is how it reads to a new visitor. The labels are mine and DRAFT.
