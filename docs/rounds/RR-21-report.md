# RR-21 report: "What changed this week" for the samples, from a weekly run without AI

**Status: DONE.** A GitHub Action, weekly and by hand, reads the pages of the three samples' competitors again, compares them by code and commits `public/samples/changes.json`. Each sample page shows "What changed this week" from that file. No AI call, 0 tokens, $0. No website was read. No package installed. The Action was not triggered. Branch `rr-21-weekly`, from `rr-20-recheck`, not merged.

## Decide before merging

**1. The Action will publish lines from other companies' pages into the public repository, with nobody reading them first.** The first week has nothing to compare with, so the file must keep something of each page. I kept as little as the comparison needs:

- A line with an amount, a plan word or a trial word, as written: at most 60 on a page, each at most 300 characters.
- A line that holds a link, an email address, a long number or an @name is never kept as written.
- Every other line, only as a 10-character fingerprint. No page can be rebuilt from the file.

A person's name written beside a price (in a customer's praise, say) would not be caught. Old lines stay in the git history. This is more of other sites' words than the samples' quotes. Keeping only fingerprints would avoid it, and then "What changed" could not show the old line.

**2. Merging starts the schedule, and the Action pushes straight to `main`.** `main` has no protection (read from GitHub's public API on 2026-12-08), so the push will go through. These commits are not reviewed, and GitHub does not start the checks for a push made by an Action. Vercel will deploy each one. If you want a pull request instead, the workflow needs one more permission, which the round did not allow.

**3. `npm run weekly` is a new script that reads real websites.** `CLAUDE.md` names `day0`, `sample` and `eval` as the only live calls. It uses no AI and no key, and tests and the usual checks never run it. I did not edit `CLAUDE.md`: please say whether to add it there.

**4. It has never run on a real website or on GitHub.** All pages in the tests are invented. The first run only records what is there, so the first changes can appear from the second run. How noisy real pages are is not known.

## What changed

- **Part A, records** (af2c0f3): `docs/DECISIONS.md`, `docs/rounds/RR-21.md`.
- **Parts B and C** (19638ce):
  - The run: `src/lib/weekly/run.ts`, `watch.ts`, `types.ts`, `samples.ts`, `scripts/weekly.ts` (all new), `package.json`.
  - The Action: `.github/workflows/weekly.yml` (new).
  - The file: `public/samples/changes.json` (new, holding no run yet).
  - The sample pages: `src/app/samples/[id]/WeeklyChanges.tsx` (new), `SampleView.tsx`; `src/app/run/[id]/ReportView.tsx`, `RecheckResults.tsx`; `src/app/wording.ts`; `src/lib/report/file.ts`.
  - Tests: `tests/weekly.test.ts`, `e2e/rr21.e2e.ts` (both new). `README.md`: one line for the new command.
- **Part D** (10c4e9e): one more test in `tests/weekly.test.ts`, and `e2e/rr16.e2e.ts`. Then this report, `docs/HANDOFF.md`, `docs/PRD.md`.

The samples themselves are unchanged. The section is on the screen only, so the printed reports are as they were.

## The schedule

- Every Monday at 05:17 UTC, and by hand from GitHub's Actions page ("weekly", "Run workflow").
- Its one permission is `contents: write`. It is given no secret.
- Before committing, it fails if anything but `public/samples/changes.json` has changed. It commits only that file, only when it changed. The file holds the date of the run, so in practice that is every week.

### How a week works

- Pages are read with the same reader as a report: robots.txt, public addresses only, one request a second to a site, 48 seconds for a competitor. The web archive is not used.
- A page that cannot be read says why, and keeps last week's record, so it is compared with its last reading that worked.
- If no page of any competitor can be read, the run fails and writes nothing.
- A page that has moved to another address is not compared that week.

## Checks

- `npm run verify`: exit 0, 78 files, **1,631 tests** (1,603 before the round), lint 0 warnings.
- `npm run e2e`: exit 0, **265 passed**, 27 skipped.
- GitHub's checks: **green on 10c4e9e** (verify, and the browser tests). This report was committed after that run. **The browser run took 21 minutes 41 seconds of its 25-minute limit**: a slower runner or a few more tests will cancel it, so the limit in `ci.yml` should be raised or the run split in a coming round.
- The gate: over six fakes (no change, a changed price line, a changed line with no amount, lines gone and new, a page that cannot be read, a page robots.txt refuses), every old line in the file was on the page before and every new line is on the page now. The page shows only lines that are in the file.
- Break checks, each seen red and then restored:
  1. The workflow writing another file: `git add -A` in place of the one file (1 test failed); the guard letting any sample file through (1 failed).
  2. A line that is not in `changes.json`: the page adding a word to a shown line (1 failed); the run altering a line as it writes it (6 failed).
  3. The schema broken: the committed file at another version (1 failed); the rule for a compared page's dates removed (1 failed).
- The first full browser run failed 12 tests, one cause: an RR-16 check looked for the heading "What changed" loosely, and now found "What changed this week" too. The check now asks for the exact name. The second run passed.

## Live runs

None. 0 tokens. The only network calls were reads of GitHub's public API for this repository.

## Screenshots

`screenshots/rr-21/` on the builder's computer (git-ignored): a week with changes and a week with none, the top of the page and the section, on a computer and a phone, light and dark.

## New wording (DRAFT), word for word

On the sample pages:

1. "What changed this week" (named in the round file)
2. "Once a week their pages are read again and compared by code, without AI. Changed lines are shown as they are written. The report itself stays as it was made."
3. "Opening the last check"
4. "The weekly check could not be opened. The report on this page is not affected."
5. "No weekly check has run yet."
6. "Last run on {date}."
7. "No change this week" (named in the round file)
8. "This is its first reading. It is compared from the next run."
9. "It was not read now: it could not be read." (only if the reader itself fails)

The rest of the section (the page names, "Changed", "Before, read on {date}", why a page was not read) is the wording of "Re-check now" in the RR-20 report.

## Questions

1. Is point 1 acceptable? If not, should the file keep fingerprints only?
2. The sample's banner still says "It is not updated." It is true of the report, but it stands above a section that is updated. Should it say "The report is not updated."?
3. The page now has "What changed" (from the report's history) and, below it, "What changed this week". Are the two names clear enough?
4. The plans page lists "What changed this week" under Radar, a planned paid plan. The samples now show it for free. Is that right, as a demonstration?

## The 4D lines

- **Measured:** 6 fakes through the real reader on an invented network; 6 changes made for the 3 break checks; 1,631 tests; 265 browser tests; 0 tokens. Not measured: the size of the file after a real run (my estimate is 100 to 300 KB, loaded with each sample page).
- **Cut and why:** any AI reading of a change (the round); the web archive as a fallback (a live page against an archived one is not a week's change); the section in print (the printed report is the report as made).
- **Left for Deploy:** the first run by hand after the merge, then a look at the file and the three sample pages; then a week of scheduled runs, to see the first real changes and how much noise they hold.

## Closing

- **Out of scope:** any AI step; changing the samples; re-checking visitors' reports on a schedule.
- **A failure that would surprise a junior engineer:** storing this week's page the same way as last week's and comparing the two looks right and is not. With only the first 60 price lines kept as written, a line that moved up into the first 60 would change from a fingerprint to words, and be reported as new though it never changed. This week's lines are matched to last week's fingerprints first, and a test holds it.
- **Did we solve the right problem?** PRD item 7 is built, and it costs nothing to run. Whether it is worth showing depends on real pages: if most weeks bring noise (rotating offers, counters), the next step is a stricter rule on which lines are shown.
