# RR-16b — The end of a discount is not a price rise

Written by the reviewer, 2026-12-08. Stay on `rr-16-new-look`. **No AI call and no network call.** No package installed. Never read `.env*`, never set `RR_OPENROUTER_GO` or `THINKING_PROVIDER`. Commit by named files, messages starting "RR-16b", no Co-Authored-By line. Push; do not merge. New sentences a user will see are DRAFT.

**Done when:** the discount rule catches "Save £43.20" and "Usually £16 Now £1.60"; the UK sample no longer shows the four false price rises; no true change in any sample is lost; both checks are green on the pushed commit; the report section is written.

## Why this round

RR-16's report, point 1: the UK sample opens with a filled card, "4 price changes found", and all four are the end of an introductory discount. The rule that refuses a discounted price (`PROMOTION` in `src/lib/history/judge.ts`) misses an amount with decimals after "Save", and has no pattern for "Usually … Now …". The answer-first page makes this claim the loudest thing on the page, so it must be right before the merge.

## A. Records (one dated line each in `docs/DECISIONS.md`)

1. **The reviewer accepts RR-16** with its choices in point 3: "Print or save as PDF" as the one filled button; the focus ring in Rival Radar's orange; the answer as the report's headline; the home page's approved words kept, without the mockup's pill sentence and floating card; the appendix at 10.5 pt and 10.1 pt; the browser job's limit at 25 minutes (its real cause unknown, as the report says).
2. **No line chart** (point 2): accepted. A chart would need the report to keep a dated series of prices.
3. **Point 1 is fixed in this round,** before the merge.

## B. The rule (tests first)

1. Tests with the exact texts from the UK sample: "Ignite Usually £16 Now £1.60 GBP per month Save £43.20 over 3 months" is a promotion; "Ignite £16 GBP per month" is not. Add the same for Grow, Comprehensive and Ultimate, and cases with `$`, `€` and `₹`, with and without decimals and thousands separators.
2. Fix `PROMOTION` so an amount after "Save" may have decimals and separators, and add "was/usually … now …" with a price on each side. Keep every case the rule catches today (its existing tests stay green).
3. **A price whose older copy speaks of a promotion is not a price change.** If the code today checks only the newer copy, say so, and check both.

## C. The samples (by code, from saved data only)

1. Apply the fixed rule to the three published samples (`public/samples/`) from their saved copies, with no network and no AI. If the code cannot do that from saved data alone, stop and say what it would need.
2. **Before and after, per sample:** each price change and each other change, kept or dropped, in a table in the report. Only the four UK changes, and any other true discount, may go. If anything else changes, stop and say so.
3. The UK report's number cards follow (the filled card is then "competitors compared", as RR-16 built). Check the printed pages still meet RR-16's limits and that `e2e/printed-words.json` changes only by the dropped changes' words; say which.
4. The home picture comes from the US sample: remake it only if the US sample changes.

## D. Checks
- Break check: undo the "Save" fix and show the UK test fail.
- `npm run verify` and `npm run e2e` exit 0. Push, then wait for GitHub's checks to pass on the pushed commit.

## E. Report
Add an "RR-16b" section to `docs/rounds/RR-16-report.md`: what changed, the before-and-after table, the 4D lines, and the closing lines. Update `docs/HANDOFF.md`.

## Not in this round
A line chart; any other change to reading or data.
