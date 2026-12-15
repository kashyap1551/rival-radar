# RR-50: live after the merge, and small words

Branch `rr-50-live`, from `rr-49-leftovers`. No AI call was made, no paid service was used, nothing was merged, no access code was typed.

## Status

| Step | State |
|---|---|
| 1. Count words | Done |
| 2. Live check, SHIP or not | **NOT SHIP, because #38 (RR-49) is not on the live site yet.** The check that could be made now is below. Run it again after the deploy. |
| 3. Rows 366 to 377 | Recorded as approved by the reviewer (an AI), not the owner, from your brief. See the note below. |
| 4. Case study | Done, in `private/CASE-STUDY-DRAFT.md` (not committed: git ignores `private/`) |

## 1. Count words

One rule in code, `src/lib/text/count.ts`: `count(n, noun)` ("1 comment", "2 comments", "0 comments"), `noun(n, noun)` (the word alone) and `agree(n, one, many)` (was or were). It replaced the four copies of a local helper, and the sentences that had the plural written in.

Written right now, each tested for 0, 1 and 2 (`tests/countWords.test.ts`):
- "1 Hacker News comment about the product was tagged" (and App Store reviews);
- "1 of 4 competitors shows a free plan" and "a free trial" (the noun follows the total, the verb follows the first number);
- "1 of 1 competitor offers a free plan", "sells through a sales call", "offers a free trial";
- "The newest 1 of 5 comments was tagged";
- "Reading the pages again: 0 of 1 competitor done", "Writing battlecards: ..." and "Read the pages of 1 of 1 competitor";
- "1 review with 1 or 2 stars mentions bugs" (the battlecards' open complaints);
- "The AI named 1 competitor, not 3";
- "1 of the 1 App Store review about bugs gave 1 or 2 stars".

The saved samples had three such sentences, which were written again from their own numbers by code: the US sample's Chorus line and Avoma's free trial line, and the UK sample's FreeAgent free plan line. A test now fails if a sample holds a counted sentence that is wrong for one.

Not changed, on purpose: sentences about a count that cannot be one (the AI gave more than the limit of features, claims or roles) and the Day 0 and eval reports, which are written for the builder.

**New wording, DRAFT, row 378 of `docs/WORDS-TO-APPROVE.md`:** the same sentences as before, now right for one. Row 375's sentence (the counted voice line) is also right for one now; it was approved with the others below.

## 2. The live check

The live site (https://rival-radar-olive.vercel.app) was read with plain GET requests and the read-only walk (`npm run smoke:live`, `npm run live:check`). Every request to `/api/` was refused by the browser, so nothing could start work.

**The site is at the RR-48 level.** Its three sample files match, byte for byte, the ones on `rr-48-diagram` (the US and India files differ from `rr-49-leftovers`; the UK file is the same in both). So #38 is not merged, or not deployed. **None of the five RR-49 changes can be seen yet**: the Chorus count, Busy GST's entry price, the German quote note, the company-wide roles note and the Zoho Invoice comment. I did not wait for it.

What the walk found on the live site as it is now:
- Computer (1280 by 800): 168 controls pressed, 0 findings. Five controls on "a page that is not there" were reported dead; each was the walk's own page change being interrupted ("Navigation to about:blank is interrupted"), not a click that did nothing. 100 controls are 36 pixels high, the usual size of a button on a computer.
- Phone (390 by 844): 196 controls pressed, 0 findings, 0 dead, 0 small.
- Links: 274 addresses, 266 answered 200. The other 8: six archive copies answered 429 (too many requests at once) and answered 200 when asked again by hand; **two sage.com pages (the German home page and the Singapore careers page) answer 403 to a script, and I could not open them by hand.** They are in the UK sample's sources. They answered 200 in RR-45's link check; the site now turns scripts away.
- The README: 15 links, all 200.
- Light and dark: the walk presses the theme buttons but does not scan each sample in both themes; RR-47's scan (both themes, 190 views) did that, on the build.

**To finish this step:** after the reviewer merges #38 and Vercel deploys, run `npm run smoke:live` (it must pass: the live samples must equal `public/samples` of the merged main) and `npm run live:check`, then look at the five changes on the live pages. This branch's samples differ again from #38's (the three counted sentences), so the smoke check needs the merge of this branch too, or it fails by design.

## 3. Rows 366 to 377

Recorded in `docs/DECISIONS.md` (RR-50) as approved by the reviewer, an AI, not the owner, 15 December, as your brief says. **I did not see the reviewer's own message; the record rests on your brief.** The rows are taken out of `docs/WORDS-TO-APPROVE.md`, and marked approved in `tests/fixtures/words-in-code.json`. The owner has not read them.

## 4. The case study

A section of about 500 words was added to `private/CASE-STUDY-DRAFT.md`, before "Known limits": the ClearTax prices that were true word for word and still wrong, why every check passed, the fix, the thirteen tests that failed and how, the scan for the same mistake (two more found, none in the US sample, no wrong currency or period), and what is still not protected. It also says that the saved samples could only be judged from the text that was saved. It does not say when the fix reached the live site; add that when it has. A note was added for you at the top of the draft; its test counts (1,609 and 1,633 unit tests, 249 and 290 browser tests) are older than the section's date, and the figures now are 1,736 unit tests and 367 browser tests. This file is not committed and no report quotes it.

## Checks

- `npm run verify`: passed (tsc, lint with 0 warnings, 100 test files and 1,736 tests, build, bundle).
- `npm run e2e`: 364 passed, 43 skipped, **3 failed** on the first run, because I ran the live walk at the same time and the computer was slow: the run took 44 minutes against 26. Those three (the report page's progress test on a computer in dark and on a phone in light, and the frame test on a phone in light) passed when run again alone, on both sizes and both themes (8 passed). The rest of the suite was not run a second time.
- Printed words were recorded again for the UK sample only.

## For Chinmay

1. Tell the reviewer to merge in order: 45, 46, 47, 48, 49 (#38), then this branch; then ask for the live check again.
2. Read row 378, and the case study section.
3. Two sage.com pages answer 403 to a script: open them once by hand.
