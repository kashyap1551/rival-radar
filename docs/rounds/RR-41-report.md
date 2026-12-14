# RR-41: Market map

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

## Status

DONE. A full report and the three public samples have a "Market map" view. It is drawn by code from claims already in the report: no AI, no network. Nothing is merged and no pull request was opened.

`main` did not hold RR-40 when the round began. It was merged while the code was being read, so the branch was fast-forwarded to it before anything was changed.

## What is on the page

- **Price and who it is for.** One price scale across (a year, log), with the competitors grouped down the page by who they say they are for. Each competitor is one line with its name, its price and its audience, both linked to their quotes.
- **A price that is not on the scale** stands in a column beside it and says why: not found, period not stated, or another currency. Nothing is guessed or converted.
- **Feature grid.** Feature by competitor. A filled mark opens the quote; a half-filled one is a reading; a ring is "not found on the pages read". A competitor whose pages gave no feature at all shows a dash down its column, not a column of "not found".
- **The pages read for each competitor**, with what could not be read.

**One place differs from the brief's wording.** "Every point and cell links to the quote it came from": where nothing was found there is no quote, so that point or cell leads to the list of pages read.

A free brief has no map. The map is on the screen only, not in print or the PDF.

## What the samples can show

| Sample | Prices on the scale | Off the scale | Audience not found | Features | A column with nothing to compare |
|---|---|---|---|---|---|
| US, meeting notes | 2 of 5 | 3 not found | 2 | 35 | Chorus |
| India, GST billing | 2 of 5 | 2 with no period, 1 not found | 1 | 38 | ClearTax GST |
| UK, bookkeeping | 1 of 5 | 4 not found | 1 | 31 | Sage |

The charts are thin because the samples' saved pages gave few prices. The samples were not read again.

## Parts

1. **Chart and grid.** Drawing rules in `src/lib/map/map.ts`, the view in `src/app/run/[id]/MarketMap.tsx`, its tab in `ReportView.tsx`, `views.ts` and `RunView.tsx`, styles in `globals.css`.
2. **Links to quotes.** A claim opens in the same proof panel as everywhere else.
3. **Samples.** They use the same view, so no sample file changed.
4. **Phone, light and dark, tests.** `tests/map.test.ts` (the drawing rules, and every link of the drawn map on all three samples) and `e2e/rr41.e2e.ts` (each sample on both sizes and both themes, and 8 competitors on a phone).
5. **Words.** Rows 349 to 365, approved since.

Also changed:

- `ScrollingTabs.tsx` (a comment) and 1 px at the end of the tab list: with one more tab, the last one stopped a fraction of a pixel short of fully in view.
- `e2e/rr16.e2e.ts` and `e2e/rr18.e2e.ts` expect the new tab.
- `e2e/sweepKit.ts`: the click sweep now clicks each competitor's "pages read" target once per page, not once for every empty cell. It is also used by the live check.
- `docs/DECISIONS.md` and `docs/HOW-IT-WORKS.md`.

## Checks

- `npm run verify`: pass. Types, lint (0 warnings), 1675 unit tests in 96 files, build, bundle scan (180 files).
- `npm run e2e`: pass. 363 passed, 43 skipped (tests that run on one screen size only, or in one theme), 0 failed.

## Live runs

None. No AI call, no tokens, no cost. There is no Phase B.

## Screenshots

In `screenshots/rr-41/` on this computer (not committed): each sample on a computer and a phone, in light and dark, and `eight-competitors-phone.png`, which uses three invented names.

## New wording: approved

On 2026-12-13 the reviewer approved rows 349 to 365 for the owner, at the owner's request (with rows 298 to 305 of RR-39), and they are taken out of `docs/WORDS-TO-APPROVE.md`. Row 351 was reworded first; the table shows the approved words. This is the reviewer's approval, not the owner's own reading. The rest of the view uses sentences already approved.

| No. | Words |
|---|---|
| 349 | Market map |
| 350 | Price and who it is for |
| 351 | Grouped by the company size each one names in who it is for. Code reads those words; it does not measure anything. |
| 352 | Both sizes, or no size named |
| 353 | Who it is for was not found |
| 354 | No competitor here. |
| 355 | Not on the scale |
| 356 | No price for a month or a year was found, so there is no scale. |
| 357 | Price not found |
| 358 | {price}, in another currency |
| 359 | Feature grid |
| 360 | A filled mark opens the quote. Any other mark opens the list of pages read. Features are looked for on the product and pricing pages, and on the home page where no product page was read. |
| 361 | Found on the pages read |
| 362 | No feature could be kept from its pages |
| 363 | No page was read |
| 364 | Not found does not mean that the product lacks the feature. The same feature may be named differently on another site, and then has a row of its own. |
| 365 | The pages read for each competitor |

## Questions

1. **There are now two "market maps".** The brief already has a panel called "The market map" (how you buy against who it is for). Rename one, or keep both?
2. **The brief's price ladder says "Price on request"** for every competitor whose price was not found. That says more than the pages show: the India sample lists Zoho Books there, and its report holds a claim of a free plan at ₹0. Change it to "Price not found"? Not changed here, as the words are approved.
3. **Is a grouped dot plot what you meant by a positioning chart?** A scatter with names beside the dots would not stay readable on a phone with 8 competitors.
4. **The grid repeats most of section 4, Offer**, with marks in place of "Listed". Keep both?
5. **Feature names show "Gst" and "Pos"** ("Gst compliance", "Pos billing"), in section 4 too. Add GST and POS to the short names written in capitals?

GitHub: left to the reviewer.
