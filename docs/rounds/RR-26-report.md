# RR-26 report: the README and the case study draft catch up with today's product

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** Every sentence of the README is checked against the code, the records and the live site; the false ones are fixed. The top of the README now holds the live link, the demo link, a picture and the time to first value. Four pictures were taken from the local build with invented data. The case study draft in `private/` has today's changes of mind and the measured numbers. Branch `rr-26-readme`, built on `rr-25-qa-kit`, not merged. No AI call, no paid call, no package installed. `.env*` never read.

## Decide before merging

**1. RR-27 rewrites this README.** The next round asks for a README of 60 to 110 lines in a different style. This round's README is correct but long (about 85 lines with its pictures); RR-27 shortens it and moves the long parts into `docs/`. Merge RR-26 first if you want the false sentences fixed on `main` in the meantime.

**2. The pictures use the sample report, not the live site.** The round asks for the local build with invented data; the samples are saved reports of real public pages, as the README says, and the pictures show them as the site does. No picture holds anything private.

**3. The browser tests were not run again.** This round changes no page, so by `docs/AUTOPILOT.md` they were not needed. The last full run, at the end of RR-25 on the same pages, was 290 passed, 32 skipped, exit 0. `npm run verify` is OK (82 test files, 1,633 tests, the build and the bundle scan).

**4. `tests/readme.test.ts` had two statements that were no longer true** ("not deployed yet", and "About 4 full reports a day on the free plan"). I changed them to the new true ones instead of removing them, and put the new link and picture checks in a second file, `tests/readmeLinks.test.ts`.

## The false sentences, and what they say now

| Was | Why it was false | Now |
|---|---|---|
| "It is **not deployed yet**; the steps are in docs/DEPLOY.md." | The site has been live on Vercel since RR-14. | The live link and the demo link open the README. |
| "The last run of both was green: 1,045 unit tests and 92 browser tests." | Three rounds old. | "On 9 December 2026 ... 1,633 unit tests, and 290 browser tests passed (32 are skipped, because they run on one size only)". |
| "Each report has eight sections." | A report is now one view at a time, with the proof beside a claim (RR-24). | The views and the proof panel are described, and the print holding everything. |
| (said nothing about "Re-check now") | It has been live since RR-20. | One sentence: it reads the pages again and compares lines by code, with no AI. |
| "How a report is made" described only the full report | There is a free brief on 3 competitors, with its own day's number (10). | A paragraph says full report versus free brief. |
| "About 4 full reports a day on the free plan." | The free brief has its own 10 a day (RR-12). | "About 4 full reports and 10 free briefs a day on the free plan". |
| "Nothing has been timed on a live host yet." | Still true of the live host, but it hid the measured time. | "The live host has not been timed. The seconds above were measured on a local build, on one computer." |
| "Vercel's Hobby plan as the target host." | It is the host. | "as the host". |

Checked and true, and left as they were: the three samples and their dates, the seven steps of "How a report is made", the evals paragraph, tags 22 of 30, the Busy's price pages, the dropped-claims limit, "not found on the pages read", public pages only, the stack, the run commands, the case study waiting for approval, and the credits.

## The top of the README, now

One line of what it does (unchanged), then the live site, the demo, a picture, the time to first value (two clicks, 0.3 seconds, measured on 9 December 2026 against a local build) and the "Built with Claude Code" line.

## The pictures

`scripts/readmePictures.ts` (new; it serves the local build with every key empty, opens the pages with the network refused, and clicks the first claim of the view the way a visitor does) wrote four pictures to `docs/pictures/`:

| File | Shows | Size |
|---|---|---|
| `report-proof-computer-light.jpg` | The US sample's pricing view with a claim's proof open beside it, 1280 by 800, light | 117 KB |
| `report-proof-computer-dark.jpg` | The same, dark | 115 KB |
| `report-proof-phone-light.jpg` | The same proof on a phone, 390 by 500 at twice the size, light | 43 KB |
| `report-brief-phone-dark.jpg` | The opening view on a phone, dark | 120 KB |

All four are under 300 KB. The README names the first picture in the top of the page, and the other three after the sample table.

## The case study draft (`private/CASE-STUDY-DRAFT.md`, not committed)

Added: four decisions that changed (the click that did nothing, results shown in place, the test that clicks everything, the hunt for failures that say nothing), a "Measured" section (time to first value, dead clicks, small controls, test counts), and three new things for the owner to check at the top of the file. It stays in `private/` until the owner approves it in chat. This report does not quote it.

## Checks

- `npm run verify`: OK.
- `tests/readmeLinks.test.ts` (new): every relative link and picture of the README exists, every picture has alt text and is under 300 KB, and the live and demo links are the real ones.
- **Break check, seen red and restored:** the "docs/qa-kit/" link pointed at "docs/qa-kit-missing/": the test failed and named line 83. The README was restored from a copy and the test passes.
- A check of the live and demo links against the network was not made: the tests never call the network, and the round allows it only for the picture. The two addresses are the ones in `docs/HANDOFF.md` and `docs/DECISIONS.md`.
- GitHub: left to the reviewer.

## Commands you skipped

None.

## Live runs

None. No AI call, and no page of the live site was opened.

## New wording (DRAFT, word for word)

The README's new sentences, and the pictures' alt text:

- "**Live site:** https://rival-radar-olive.vercel.app. **Demo, no code and no sign-up:** https://rival-radar-olive.vercel.app/samples. Nothing can be bought, and no payment is taken."
- "**Time to first value:** two clicks from the home page to a sample report's headline and its numbers, 0.3 seconds on the builder's computer, measured on 9 December 2026 against a local build (no network between the page and the browser). Details in the RR-25 report."
- "Built with Claude Code as the builder and the owner as the product manager: every round's plan, report and decisions are in docs/rounds/ and docs/DECISIONS.md."
- "A report shows one view at a time (the brief, the battlecards, what changed, the market, positioning, pricing, the offer, how they sell, customer voice, lessons for you, and the sources). A click on a claim opens its quote, its page address and the date it was read beside the report, and the print holds everything. A report can be copied as Markdown, printed, or downloaded as JSON. A report you made can be checked again against the competitors' pages with "Re-check now", which reads them again and compares lines by code, with no AI."
- "A full report needs the owner's access code and covers 5 to 8 competitors. Without a code you get a free brief on 3 competitors, which reads fewer pages."
- "On 9 December 2026 the last runs of both were green: 1,633 unit tests, and 290 browser tests passed (32 are skipped, because they run on one size only). One browser test clicks every control a visitor can reach, on a computer and on a phone, and fails on a click that shows nothing."
- "About 4 full reports and 10 free briefs a day on the free plan. That is the free AI allowance, not the cost of a report, and the site says so when the day's number is reached."
- "The live host has not been timed. The seconds above were measured on a local build, on one computer."
- Alt text: "A claim's proof opened beside the pricing view of the sample report, on a computer"; "The same proof on a phone, in light"; "The opening view of a report on a phone, in dark"; "The same pricing view in dark, on a computer".

## The 4D lines

- **Measured:** 8 false or out-of-date statements found in the README (the table above).
- **Cut and why:** no picture of the live site (the round asks for the local build), no GIF, and no light/dark pair for the phone (a phone's dark and light look the same apart from colour, and the README is already long; RR-27 asks for one picture).
- **Left for Deploy:** the owner's approval of the README's new sentences and of the case study draft.

## Closing

**Out of scope:** product changes, prompts, and publishing the case study.

**A failure that would surprise a junior engineer:** I wrote the new link test over the file `tests/readme.test.ts`, which already held the README's older checks, and only the git status showed that the file had been "modified" and not "new". I restored it and put the new test in a second file. Look at `git status` for `M` before writing a file whose name is obvious.

**Did we solve the right problem?** The false sentences were the problem: a visitor who read "not deployed yet" would not click the live link. The new top fixes that. But the README is still long for a first page, which is what RR-27 is for.
