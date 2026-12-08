# RR-16 report: the new look, and the tighter printed brief

**Status: DONE.** Every page uses the Product Family look, in light and dark, on a computer and a phone. The three samples print in 24, 23 and 22 pages. Branch `rr-16-new-look`, not merged. No AI call, 0 tokens, $0. No package installed.

## Decide before merging

**1. The UK sample shows four "price increases" that are the end of a discount, and the new page puts them first. I recommend fixing this before the merge.**

- The older copy (9 December 2024) reads "Ignite Usually £16 Now £1.60 GBP per month Save £43.20 over 3 months". The newer one (4 March 2025) reads "Ignite £16 GBP per month". The report says "Ignite price increased from £1.60 to £16." Grow, Comprehensive and Ultimate are the same case.
- Cause: the rule that refuses a discounted price (`PROMOTION` in `src/lib/history/judge.ts`) ends with a word boundary. "Save £4" is caught; "Save £43.20" is not. I ran both.
- The old page showed these too, further down. The new page opens the UK sample with a filled card, "4 price changes found", and four large price cards.
- Not fixed here: the round allows no change to data or reading. A fix needs the rule changed and the four changes taken out of the published sample.

**2. No line chart was built.** A report's price change holds only a before and an after, and no plan name of its own, so there is no series to draw. The changes show as cards ("£1.60 → £16", the page and the date read), as part B.3 allows. A chart would need the report to keep more data.

**3. Choices I made where the round left room.** Say if any is wrong.

- The one filled button on a report is "Print or save as PDF". No "Download the brief" button exists, and this one prints the whole report.
- The focus ring is Rival Radar's orange, not the token file's `focus-ring`, which is the family default blue.
- A report page's headline is now the answer (the verdict line, or the brief's first line). The startup's name stands under it.
- The home page keeps its approved words, in the header too ("Sample briefs", "Plans", "Have an access code?", "New brief"). The mockup's pill sentence and floating card are not built.
- To reach the page limits, the printed appendix is half a point smaller (11 to 10.5 pt, small print 10.5 to 10.1 pt), and a competitor's card may now run on to the next page. Each claim and quote stays whole. The brief and battlecard pages keep their type.
- I raised GitHub's time limit for the browser job from 15 to 25 minutes (`.github/workflows/ci.yml`, 126ba19). The next run took 13, so the cancelled one was probably on a slow machine; I could not read its log. The commit message puts it down to the new tests, which is more than the times show.

## What changed

**Part A, records** (c71b170): `docs/DECISIONS.md`, `docs/design/`, `docs/rounds/RR-16.md`.

**Part B, the look** (f08d5fd):

- Tokens, components, the frame, the home page: `src/app/globals.css`, `styles.ts`, `icons.tsx`, `Frame.tsx`, `layout.tsx`, `icon.svg`.
- The report, answer first: `run/[id]/Answer.tsx` (new), `src/lib/brief/screen.ts` (new, counts and picks only), `ReportView.tsx`, `RunView.tsx`, `samples/[id]/SampleView.tsx`.
- Home: `page.tsx`, `HomeActions.tsx`, `public/home-brief.png`, made by `scripts/heroPicture.ts` from the saved US sample (`npm run build && npx tsx scripts/heroPicture.ts`).
- Other pages, cards and buttons only: Start, Plans, the samples list, the error and not-found pages, and the lists on a running report.
- The footer colour on printed pages: `src/lib/brief/print.ts`.

**Part C, print** (c172129): `src/app/globals.css`. Most of the saving is in the offer grid. Its feature column was as narrow as a "Listed" cell, so each row stood about 100 px tall. Wider, the India grid went from 3,818 px to 1,533 px.

**Found in the pictures and fixed** (same commit): the home picture now reaches the number cards on a 1280 × 800 screen; on a phone the "Only …" pill of the offer grid wraps, so a competitor's column is on screen.

### Token mapping

Old names are kept where that saved churn. Values are light / dark.

| Old name | Old value | Now | New value |
|---|---|---|---|
| `--paper` | #f6f7f9 / #0e1014 | `--canvas` | #f3f4f6 / #0a0b0d |
| `--ink` | #111827 / #e8eaf0 | `--ink` | #111318 / #eceef2 |
| `--muted` | #4b5563 / #a3abba | `--ink-secondary` | #4b5160 / #adb2bf |
| `--surface` | #ffffff / #171a21 | `--surface` (cards: `--surface-raised`) | #ffffff / #111216 (cards #ffffff / #17181d) |
| `--line` | #6b7280 / #6f7a8f | `--border-control` | #8a919e / #6b7280 |
| `--edge` | #d1d5db / #2b313c | `--border` | #dfe2e7 / #2b2e35 |
| `--accent` | #1d4ed8 / #8ab4ff | `--accent-radar` | #c2410c / #fb923c |
| `--accent-ink` | #ffffff / #0b1020 | `--on-accent-radar` | #ffffff / #1f0d02 |
| `--danger` | #b91c1c / #ff9b9b | `--danger` | #b91c1c / #f87171 |
| the brief's `--b-*` colours | its own blues and greys, with a lavender glow | the family tokens | glow removed |

### Numbers at the top of a report

At most four, counted by code from the report. The first is filled with the accent: price changes if there are any, else competitors. A count of nothing is left out.

| Sample | Cards |
|---|---|
| US | 5 competitors compared, 82 sources read, 173 App Store reviews read, 9 things could not be read |
| India | 5 competitors compared, 73 sources read, 197 App Store reviews read, 15 things could not be read |
| UK | 4 price changes found, 66 sources read, 100 App Store reviews read, 21 things could not be read |

### Printed pages

| Sample | Before | After | Limit |
|---|---|---|---|
| US | 33 | **24** | 28 |
| India | 32 | **23** | 25 |
| UK | 29 | **22** | 25 |

Every word printed before is still printed: `e2e/printed-words.json` was recorded from the untouched pages, and a test compares. "What could not be read" prints whole. The tightest brief page is the UK's second, with 34 px spare (24 needed).

## Checks

- `npm run verify`: exit 0, 73 files, **1,463 tests** (1,309 before; 154 new), lint 0 warnings.
- `npm run e2e`: exit 0, **206 passed**, 26 skipped.
- GitHub's checks: **green on 126ba19** (verify, and the browser tests: 206 passed, 26 skipped, no retry needed, 13 minutes). The first run, on c172129, was cancelled at the browser job's 15-minute limit.
- Contrast: `tests/tokens.test.ts` holds the tokens to the design file and checks text at 4.5:1 and borders, focus rings and icons at 3:1, in light (also print) and dark. The accessibility check passes in light and dark.
- Break checks, each seen red and then restored:
  1. The old blue accent put back: 2 tests failed in `tests/tokens.test.ts`.
  2. One printed line hidden (the introduction of "Lessons for you"): the word test failed on all three samples.
  3. About 12 mm taken from the verdict line's room: the fixture's first page fell to 21 px and its test failed, in light and dark.

Browser tests that changed with the look: a report's headline, the home headline and background, and the plans page, which now has the frame's menu button. The print test for links now asks that a screen-only link's address is written out further down.

**Not checked:** I could not look at the appendix page by page, because nothing here draws a PDF page without installing a package. I checked its page count and its words, and looked at it in print mode at the paper's width. Page breaks have not been seen by eye.

## Live runs

None. 0 tokens.

## Screenshots

`screenshots/rr-16/before/` and `after/` on the builder's computer (git-ignored): home, Start, a sample brief, Plans, the samples list and not-found, on desktop and phone, light and dark; the first two printed pages of the US sample; each sample's PDF.

## New wording (DRAFT)

At the top of a report:

- "price change found" / "price changes found"
- "competitor compared" / "competitors compared"
- "source read" / "sources read"
- "App Store review read" / "App Store reviews read"
- "thing could not be read" / "things could not be read"
- "Prices that changed"

Read only by a screen reader:

- "A sample brief: its one-line answer, a row of numbers and a list of what changed." (the home picture)
- "Parts of this report", "The report in numbers", "to" (between an old and a new price)
- "Site" and "Main" (names of the two lists of links), "Menu" (the phone's menu button)

## The 4D lines

- **Measured:** printed pages 33, 32 and 29 down to 24, 23 and 22, with no printed word lost; 1,463 tests; contrast and accessibility in both themes.
- **Cut and why:** the line chart (no series in the data); the mockup's floating card (optional) and pill sentence (not approved words); mockup places that are parts of a report ("Changes", "Sources") are links at the report's head, not pages.
- **Left for Deploy:** the reviewer's merge; the owner's approval of the DRAFT words; the owner's look at the live site on a phone and a computer, and one printed sample read through.

## Closing

- **Out of scope:** new features, data or reading; the thinking steps and their switch; a theme switch; the discount rule of item 1. The offer grid still scrolls sideways on a phone.
- **A failure that would surprise a junior engineer:** my first "before" page counts were 25, 24 and 22, which would have met the limits with no work. The script had set the browser to screen styles before making the PDF, so it printed the screen. The true counts were 33, 32 and 29.
- **Did we solve the right problem?** For the look and the page count, yes. But an answer-first page makes each claim louder, so a wrong one costs more than it did. Item 1 is that case.
