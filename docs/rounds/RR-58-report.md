# RR-58 report: a quality sweep

Overnight queue of 16 December 2026, round 5 of 5. Branch `overnight-1216`. Written after the runs. No AI call, no key, no `.env` read.

## Result in one table

| Bar | Result |
|---|---|
| 1. Unit suite three times, 0 failures; one shuffled run | Met, and more: 3 normal runs, 3 shuffled runs (random seeds, and 424242): **107 files, 1,804 tests, 0 failed, every time.** `npm run verify` ran 3 times in this round (once each for RR-55, RR-56, RR-57) plus the final one below, all green: tsc OK, lint 0 warnings, build OK, bundle OK (180 files). |
| 2. Browser suite three full runs, failures found and fixed by cause, a last green run | Met without a fix being needed: **393 passed, 49 skipped, 0 failed in each of three runs** (26.7, 24.7 and 22.0 minutes). The 49 skipped tests are the ones that run on one screen size or in one theme only. No test was flaky, so nothing was changed. |
| 3. Accessibility: 0 serious or moderate findings in every run | Met. `e2e/rr47.e2e.ts` in each run: desktop light 46 scans, desktop dark 46, phone light 49, phone dark 49, **0 findings in all four, in all three runs.** It scans every page and every view of every sample, and a claim's proof. |
| 4. Every distinct source address tried once, counts given, gone ones listed | Met, with a note on the web archive (below). **325 addresses on 25 sites: 323 open (233 straight, 90 after a redirect); 2 refuse a program (403); 0 gone.** |
| 5. Test counts in the README and the case study written from these runs | Done: README "16 December 2026, 1,804 unit tests and 393 browser tests passed, in each of three runs"; case study the same (private). |
| 6. No AI; network only for the link script; verify green | Met. |

## The links, in detail

| Kind of address | Count | Result |
|---|---|---|
| Competitor pages, careers pages, a job board | 48 | 46 opened; 2 on `www.sage.com` answered 403 (`/de-de/` and `/en-sg/company/careers/`): the site refuses programs. Not gone. |
| App Store review pages | 89 | all opened (after a redirect to the store's own address) |
| Hacker News comments and search | 32 | all opened (one answered 503 on the first pass, 200 on a later one) |
| Web archive copies | 156 | all opened |
| All | 325 | 323 opened, 2 refused, 0 gone |

How the script got there, because the first pass was wrong and the way it was fixed matters:

1. **First pass, one request a second for each site** (the pace the site's own readers use): 182 addresses were refused with 429, "too many requests": all 156 archive copies and 26 App Store pages. That is the archive and the store telling the script to slow down, not a dead link.
2. **Second pass, only for those, 4 seconds apart:** the App Store pages opened. The archive still refused every request that was made with Node's own `fetch`, even 6 seconds apart and after a wait of a minute (found by trying one address with `curl`, same user agent: 200, while Node's fetch got 429 at the same time). **I do not know why.** The archive copies were then asked with `curl`, one every 4 seconds, with the project's user agent: 119 opened, 37 did not answer in 10 seconds.
3. **Third pass, 25 seconds' wait, only for those 38:** all opened.

Said plainly: the archive's refusal of one client and not another is not explained, the script was changed to use `curl` for the archive, the pace stayed polite (15 a minute), and no refusal was worked around by asking faster or more often. A page "opens" means: the address answered 200 to a request for its first byte. It does not mean the quoted line is still on the live page: the report says when the page was read, and the saved text is what the quote was found in. Nothing in the samples was edited.

`scripts/checkLinks.ts` is not a test and is not run by one (the rule is that tests never call the network).

## What I did not do

- **A run on a quiet machine.** The machine also ran the owner's other projects (load 8 to 10), so the browser times are slower than the 24 minutes of RR-51, and still all green.
- **No flaky test was found,** so nothing was fixed "by its cause". Three green runs do not prove there is none; they show none shows up at this load. RR-53's earlier failures (14 in one full run, under load) were its own tests and were fixed then; a run on `main` after the merge is the next check.
- **`npm run verify` was not run three times in a row at the end:** verify builds, and the browser runs build into the same folder, so they cannot run side by side. The unit suite, which is its slowest part, was run six times (three normal, three shuffled); tsc and lint are deterministic.

## Checks

`npm run verify` at the end of the round: tsc OK, lint 0 errors 0 warnings, 107 files, 1,804 tests passed, build OK, bundle OK (180 files).
