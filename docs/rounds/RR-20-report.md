# RR-20 report: "Re-check now", without AI

**Status: DONE.** A report the visitor made, full or free, has "Re-check now". It reads the home, product and pricing pages again and shows which lines changed since the report date. Code only: no AI call, 0 tokens, $0. No package installed. Branch `rr-20-recheck`, from `rr-19-operator`, not merged.

## Decide before merging

**1. It has never run against a real website.** The round allows no network call, so every page in the tests is invented. How much noise a real page gives is not known: a redesign will show many changed lines. Please try it on one real report before it reaches users.

**2. The daily cap and the access code guard the button, not the route.** The pages route was already open to anyone, with a limit of 60 requests in 10 minutes for each visitor. Someone who calls it directly can read pages again without being counted, and the server takes the browser's word for whether a report is full or free. No AI is involved, so the cost is page reads only. Closing this would mean changing how the route serves new reports too, which I did not do.

**3. A report opened from a saved file cannot be checked again.** The file holds the claims and quotes, not the full page text. Putting the text in would put copies of other companies' pages into every download. The page says why, in one sentence.

## What changed

- **Part A, records** (34774ef): `docs/DECISIONS.md`, `docs/rounds/RR-20.md`.
- **Part B, the re-check** (a9e893d):
  - The comparison: `src/lib/recheck/compare.ts`, `run.ts`, `status.ts`, `words.ts` (all new).
  - The route, the cap and access: `src/lib/facts/serve.ts`, `src/lib/intake/dailyCap.ts`, `deps.ts`, `serve.ts`, `src/lib/build/scan.ts`.
  - Saving and copies: `src/lib/report/types.ts`, `file.ts`, `markdown.ts`.
  - The browser: `src/lib/run/api.ts`, `runner.ts`; `src/app/run/[id]/RecheckControl.tsx` and `RecheckResults.tsx` (new), `RunView.tsx`, `ReportView.tsx`; `src/app/globals.css`, `src/app/wording.ts`.
  - Two small helpers moved so the browser can use them: `src/lib/facts/types.ts`, `pages.ts`, `src/lib/history/copies.ts`.
  - Tests: `tests/recheckNow.test.ts` and `tests/fixtures/report-v1.json` (new), `tests/bundleScan.test.ts`, `deploy.test.ts`, `report.test.ts`.
  - Documents: `docs/DEPLOY.md`, `docs/PRD.md`.
- **Part C, browser checks** (b36778e): `e2e/rr20.e2e.ts` (new), `e2e/intake.e2e.ts`.
- **Part D**: this report and `docs/HANDOFF.md`.

### How it decides what changed

- Lines are compared in the order of the page. Spacing, capitals and the style of quote marks do not count.
- A changed line with an amount of money, a plan word or a trial word (the history step's own filter) is shown with its old words, its new words, the address and both days. Other changed lines are only counted.
- A part of the page that only moved is no change, if it is two lines or more and does not start with an amount: a plan with its name and price, say. A price on its own that turns up elsewhere is shown, because it may now belong to another plan.
- A page that came from the web archive, or that is now at another address, is not compared, and the page says why.
- A page longer than 40,000 characters is compared in its first part only, and the page says so.

## Checks

- `npm run verify`: exit 0, 77 files, **1,603 tests** (1,577 before the round), lint 0 warnings.
- `npm run e2e`: exit 0, **249 passed**, 27 skipped.
- GitHub's checks: **green on b36778e** (verify, and the browser tests). This report was committed after that run.
- The gate: over each of the five fakes (no change, a changed price line, a changed line with no amount, a page that cannot be read, a page that robots.txt now refuses), every old line shown is a line of the saved text and every new line is a line of the text just read.
- A report file is now version 2. A version 1 file, written before this change, still opens.
- Break checks, each seen red and then restored:
  1. A new line that is not in the text read: 4 tests failed.
  2. The robots.txt check skipped: 1 test failed.
  3. The cap removed: 2 tests failed.
- Found and fixed before the push: my first version took any line that turned up elsewhere as "moved", so two plans that swapped prices read "No change". A test now holds that case.

## Live runs

None. 0 tokens, and no website was read.

## Screenshots

`screenshots/rr-20/` on the builder's computer (git-ignored): a re-check with changes and with none, the top of the report and the results, on a computer and a phone, light and dark.

## New wording (DRAFT), word for word

The button and what stands by it:

1. "Re-check now" (the name in the PRD)
2. "Reads the same pages again and shows which lines changed since the report. No AI is used."
3. "Reading the pages again: {done} of {total} competitors done."
4. "A report opened from a file cannot be checked again: the file does not hold the pages as they were read."
5. "Last checked on {date}."
6. "See what the re-check found"

What was found:

7. "Re-check of their pages"
8. "Checked on {date}. The changed lines are shown as they are written. What they mean is not said."
9. "Home page", "Product page", "Pricing page"
10. "No change since {date}" (named in the round file)
11. "Changed" (named in the round file)
12. "Before, read on {date}"
13. "Now, read on {date}"
14. "Not on the page then"
15. "Not on the page now"
16. "{n} other changed line holds no amount, plan word or trial word." / "{n} other changed lines hold no amount, plan word or trial word."
17. "No page of theirs was read for this report, so there is nothing to compare."
18. "This page is long, so only its first part was compared."

Why a page was not compared:

19. "It was not read now: {reason}."
20. "It was not read now: {reason}. A web archive copy is not compared."
21. "It was not read this time."
22. "It was not read now: it is found through the home page, which was not read."
23. "It is now at {address}, so it was not compared."
24. "It was not read for the report, so there is nothing to compare."

Refusals:

25. "Checking a full report again needs the access code."
26. "Today's re-checks are used up. Try again tomorrow, or open a sample report."
27. "This saved report is from another version ({n}). This page opens versions 1 to 2." (changed from "opens version 1")

"Access code" and "(web archive copy)" are words already on the site.

## Questions

1. Is point 2 acceptable, or should the pages route itself be closed or counted?
2. Should "Re-check now" wait for one live try (point 1) before this is merged?

## The 4D lines

- **Measured:** 5 fakes through the real route and reader on an invented network; 3 break checks; 1,603 tests; 249 browser tests; 0 tokens.
- **Cut and why:** any reading of what a change means (the round); a re-check of the samples (RR-21); re-checking from a file (point 3).
- **Left for Deploy:** one live re-check of a real report, on a phone and a computer; setting `RECHECKS_DAILY_CAP` in Vercel if 20 is not the number wanted.

## Closing

- **Out of scope:** any AI step in the re-check; the weekly scheduled re-check; "What changed this week"; a re-check of the samples.
- **A failure that would surprise a junior engineer:** type-check and all 1,601 tests passed, and the site still would not build. A view that shows a saved result had imported, through one small helper, the module that reads websites on the server, and Turbopack failed while building it for the browser. I did not find why it fails there. The helpers now live apart from it.
- **Did we solve the right problem?** For "did anything on their pages move since my report", yes, with no AI cost and nothing invented. It does not say whether a change matters. If real pages turn out noisy, the next step is a stricter filter on which lines are shown, not an AI summary.
