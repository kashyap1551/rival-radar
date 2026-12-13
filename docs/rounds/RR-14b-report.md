# RR-14b report: Inter loaded, the reviewer's answers, and a shorter printed appendix

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** Every sheet keeps at least 24 px above its footer, both checks are green here and on GitHub, and the decisions are recorded. **The 20-page goal is not met:** the samples print in 33, 31 and 28 pages. Why is under Checks.

**Live runs: none.** No AI call, 0 tokens. No new package.

## Parts

| Part | Done | Commit | Main files |
|---|---|---|---|
| A. Records | Yes | 2457da6 | `docs/DECISIONS.md`, `docs/rounds/RR-14-report.md` (status line only), `docs/rounds/RR-14b.md` |
| B. Inter, and room to spare | Yes | 5969eaf | `src/app/layout.tsx`, `globals.css`, `e2e/rr14.e2e.ts` |
| C. A product page names the competitor | Yes | 196d3db | `src/lib/intake/siteName.ts`, `check.ts`, `tests/siteName.test.ts`, `tests/intake.test.ts` |
| D. The ladder's sentence | Yes | 7046436 | `src/app/wording.ts`, `tests/brief.test.ts` |
| E. A shorter printed appendix | Yes, the plain cut; goal of 20 pages not met | 04b02b7 | `src/app/run/[id]/PrintShort.tsx`, `ReportView.tsx`, `VoiceList.tsx`, `src/lib/brief/print.ts` |
| F. Finish | Yes | the commit with this report | this file |

## Checks

- `npm run verify`: exit 0. **1,235 tests** passed (1,225 before the round), types, lint, build and bundle scan OK.
- `npm run e2e`: exit 0. **160 passed, 20 skipped** (print checks run on the desktop size only).
- **GitHub**, on 04b02b7: `verify` and `e2e` passed.
- **Careful lane (B4):** the stricter test was run before anything was cut. It failed as a test of this rule should: "brief-2: -5 px of room, 24 are needed" on the UK sample, light and dark. The other 6 cases passed.
- **Break check (C2):** with the old order put back, 2 tests turned red; then restored.
- The fit test now also fails if the site's own Inter did not load, so it cannot measure another font by chance.

### Smallest room per case (B2)

Light and dark gave the same figures. Measured on the owner's Mac; GitHub passed the same rule, and its figures were not read.

| Case | Smallest room | Sheet | All sheets, in order (brief 1, brief 2, then battlecards) |
|---|---|---|---|
| US meeting notes | 51 px | brief 2 | 248, 51, 593, 625, 717 |
| India GST billing | 90 px | brief 2 | 281, 90, 648, 396, 754 |
| UK bookkeeping | 34 px | brief 2 | 244, 34, 445, 681, 781 |
| Full fixture | 51 px | brief 2 | 98, 51, 282, 291, 490, 601 |

### What was cut (B3), sheet by sheet

- **Brief page 2:** in print, a lesson's card now stops at 8 lines. Only one card on the four cases is longer: the UK sample's "Gap to take" loses its last 2 of 10 lines. The same lesson is whole on page 1 and in the appendix.
- **Brief page 1 and all battlecard pages:** nothing cut. With Inter loaded they already had room.
- No type is smaller.

### Pages in print (E2)

| Case | Before | After |
|---|---|---|
| US meeting notes | 43 | **33** |
| India GST billing | 40 | **31** |
| UK bookkeeping | 34 | **28** |
| Full fixture | 29 | 29 |

The appendix is set in the computer's own font, so these counts, taken on the owner's Mac, can differ by a few pages elsewhere.

**Why not 20.** 5 of the pages are the brief and the battlecards, so the appendix would have to fit 15. It holds 23 to 28. What the plain cut leaves: 5 competitors in each of five sections, 8 or 9 lessons, an offer grid of 31 to 38 rows (about 2.5 pages), and white space, because a competitor's block does not split across two pages (RR-14, C3).

Tried in a throwaway test, **none of it shipped** (US, India, UK):

| Further step | Pages | What it costs |
|---|---|---|
| Tighter spacing | 28, 25, 25 | Nothing is dropped |
| Tighter spacing and two columns | 26, 23, 21 | Nothing is dropped |
| Blocks may split, lessons repeat no quote, much tighter spacing | 21, 20, 19 | Gives up RR-14's C3; crowded |
| The same, and no offer grid or offer words | 17, 16, 15 | Drops facts |

So 20 was not reached for all three without dropping a fact, and the work stopped at the plain cut, as E2 says.

### How the plain cut was read

- **Not cut to 5:** the competitors in each section, the list of lessons, and the rows of the offer grid. Cutting them would drop a competitor, a lesson (which the brief links to) or the comparison itself.
- **Lists cut to 5:** changes, plans, price moves, offer words, open roles, voice topics, what a lesson rests on, pages read, what could not be read, and lessons not kept.
- **The brief's and battlecards' links:** the claims they link to are among the 5 printed (more than 5 if more are linked), so no link in the PDF leads nowhere. A test checks this.
- **A change over time** prints the later quote only, with both addresses.
- **A voice topic** prints its first example only.

## Screenshots

`screenshots/rr-14/` (not committed), written again by the tests, with the four printed files.

## New wording (DRAFT)

- "and {n} more in the report on screen"
- "No published entry price between {a} and {b} a year" (as given in D)

## Questions

1. **The 20 pages.** Keep 28 to 33, or allow one of the steps above? Suggestion: take tighter spacing, which drops nothing, and give up the goal of 20.
2. **"What could not be read" is now cut to 5 on paper.** It is the report saying where it falls short, and whole it is only 9 to 21 short lines in the samples. Suggestion: print it whole.
3. **"4D lines"** are not defined in this repository. They are read here as Delegation, Description, Discernment and Diligence. Is that what you meant?

## Choices made where the round file left room

- Inter is loaded with the "latin" and "latin-ext" letters (the rupee sign is in the second). The plain name "Inter" left the font list, since the variable names it.
- **The build now downloads Inter from Google.** A visitor's browser still asks no other host; but a build with no network and no cache would fail.
- For B1, the one line of Pipefinch's `app/layout.tsx` that loads Inter was read, outside this folder, because the round file points to it.
- A product page names a competitor only if its address has a path, is not the home page and is not the site's "not found" page. A name the user typed still stands.

## Known limits

- The name guard is as before: a product page title that begins "Why teams choose Acme" holds the domain's name, and would be taken as the name.
- App Store apps named by a brand alone are still dropped (your answer to RR-14's question 2).

## 4D

**Corrected by RR-15 (2026-12-08):** the reading below was wrong. 4D is the 4D AI PRD of the owner's capstone study (Discover, Design, Develop, Deploy), and the report's "4D lines" are three: Measured, Cut and why, Left for Deploy.

- **Delegation:** all of it was done by the builder; no subagent and no AI call by the product. Merging stays with the reviewer.
- **Description:** the round file was enough for A to D. For E it did not say which lists count; the reading is above.
- **Discernment:** loading the font alone was not enough under the stricter rule (UK page 2), and a plain cut of lists to 5 would have left links in the PDF with no target.
- **Diligence:** the stricter test was seen failing first, the name order was break-checked, and GitHub's own run was read because the fault only showed there.

## Closing

- **Out of scope, left alone:** setting the appendix in Inter, a new print layout for the appendix, and the next planned rounds.
- **One failure that would surprise a junior engineer:** a layout test passed on one computer and failed on another with the same code, because a font was named and never loaded. The one on the computer was not even the same as the one now served: with the served Inter, a page that had passed ran 5 px over.
- **Predicted against actual:** the fault was expected on page 1. With Inter loaded, page 1 has 98 px of room or more; the tight page is page 2. The appendix was hoped to fit 20 pages; it fits 28 to 33.
- **Did we solve the right problem?** For the failed check, yes: the same font is now used everywhere, with room to spare. For the long file, only partly: it is about a fifth shorter, and still mostly appendix.
