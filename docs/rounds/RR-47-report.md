# RR-47: every page checked

Branch `rr-47-axe`, from `rr-46-same-mistake`. No AI call was made (0 tokens), nothing was merged. No new words were added for visitors.

## Status

DONE.

## What was scanned

`e2e/rr47.e2e.ts` runs axe (WCAG 2 A and AA rules) in the browser, for light and dark, on the computer size (1280 by 800) and the phone size (390 by 844). It fails on any critical, serious or moderate finding, and on sideways scrolling.

Per theme and size, it scans:

- the home page, the plans page, the samples page, the start page and a page that does not exist;
- the page of a run that is not on this device;
- every one of the three samples in every view of a report;
- the proof window of each sample's first claim;
- on the phone, the menu open on the samples page, a sample and the plans page;
- a saved report opened from a file on the start page.

That is 46 scans per theme on the computer and 49 on the phone, 190 in all.

## Found and fixed

| Finding | Where | Fix |
|---|---|---|
| Moderate: page has no level-one heading | every view of a sample report except the brief | the line naming the startup, or the idea, is now a level-one heading on those views (`src/app/run/[id]/ReportView.tsx`) |
| Moderate: two landmarks with the same name | the brief, where a section and the scroller inside it were both named "brief-field" | the outer section is no longer named; the inner region keeps its name (`src/app/run/[id]/Brief.tsx`) |

- **Serious findings:** none. **Colour contrast:** none, in either theme.
- After the fixes, the sweep found nothing: desktop light and dark 0 findings, phone light and dark 0 findings.
- **The check used by other tests is stricter.** `accessible()` in `e2e/helpers.ts` now fails on moderate findings too (it failed only on serious before), and checks both themes. Browser tests that reach a run's states through it therefore check those states too.

## Checks

- `npm run verify`: tsc ok, lint 0 errors and 0 warnings, 98 test files and 1706 tests passed, build ok, bundle ok (180 files).
- `npm run e2e` (computer and phone): 367 passed, 43 skipped, 0 failed.

## Limits

- axe finds what a program can find. It does not judge whether a page reads well with a screen reader, and it does not read the focus order. Nobody used a screen reader on these pages.
- A state that needs several answers of a person (the middle of a run) is not in the sweep; it is only checked where another browser test passes through it with `accessible()`.
- The sample reports are the saved ones. A report of another idea has other words, and could have a finding the samples do not.

## For Chinmay

1. The level-one heading on non-brief views is the startup or idea line, in small muted text, not a big title. It is there for software that reads headings; it looks as before. If a visible title is wanted, that is a design choice.
