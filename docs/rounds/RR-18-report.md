# RR-18 report: the new look, and RR-17b's two label points

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** The home page and a report follow the approved mockups, in light and dark, on a computer and a phone. Both label points are built in the owner's words. Branch `rr-18-look`, not merged. No AI call, 0 tokens, $0. No package installed.

## Decide before merging

**1. A newer design folder appeared during the round.** `docs/design/new-direction/` arrived while the checks were running. Its note describes "depth, glow and glass" as a layer on top of this round's structure. This round's file does not mention it, so I did not build it or commit it. Merging this round fits that note. Whether the owner should look at the live site before or after that layer is yours to say.

**2. The home page is dark in both themes and has no switch.** The site mockup is dark only. Light, Dark and System apply to every other page.

**3. "Reviewers like" is not there.** The report counts the tone of reviews and the topics each one names. It does not count what happy reviews praise. The summary has two columns instead: "App Store reviews" (the tone) and "Most named in 1 and 2 star reviews".

**4. I have not seen Pipefinch.** It is outside this folder. The fold on a phone is a menu button that opens the sidebar, and the theme switch sits at the foot of the sidebar. Please compare both with Pipefinch.

## What changed

- **Part A, records** (b8dbc56): `docs/DECISIONS.md`, `docs/rounds/RR-18.md`.
- **Part B, labels** (297ae5f): `src/app/wording.ts`, `src/lib/report/players.ts`, `src/lib/report/assemble.ts` (comments), `tests/players.test.ts`.
- **Part C, the look** (6f24c31):
  - Tokens and layout: `src/app/globals.css`, `src/app/styles.ts`, `src/app/icons.tsx`.
  - Light, Dark, System: `src/app/theme.ts`, `src/app/ThemeSwitch.tsx`, `src/app/layout.tsx`.
  - The sidebar: `src/app/Frame.tsx`, `src/app/reportNav.ts`.
  - The report: `Answer.tsx`, `Summary.tsx` (new), `ReportView.tsx` and `Brief.tsx` (in `src/app/run/[id]/`), `RunView.tsx`, `SampleView.tsx`, `src/lib/brief/screen.ts`. Most changed lines of `ReportView.tsx` and `RunView.tsx` are indentation.
  - The home page: `src/app/page.tsx`, `scripts/heroPicture.ts`, `public/home-brief.png`.
  - Tests: `tests/screen.test.ts`, `tests/tokens.test.ts`, `e2e/rr16.e2e.ts`, `e2e/rr18.e2e.ts` (new).

### The four sample labels (part B)

| Sample | Competitor | Before | After |
|---|---|---|---|
| US | Fireflies AI | Challenger | Challenger, judged on App Store reviews and published prices |
| India | ClearTax GST | Challenger | Challenger, judged on open roles and published prices |
| UK | QuickBooks Self-Employed | Challenger | Challenger, judged on published prices and listed features |
| UK | FreeAgent Accounting | Challenger | Challenger, judged on published prices and listed features |

### What the top of a report now shows

| Sample | Competitors | Sources | Reviews | Could not be read |
|---|---|---|---|---|
| US | 5 | 82 | 173 | 9 |
| India | 5 | 73 | 197 | 15 |
| UK | 5 | 66 | 100 | 22 |

Every figure is counted by code from the saved report. The browser test counts each one again on its own and compares.

### The price line chart

Left out. No competitor in any sample has prices at three dates. A test says so, and will fail if a sample ever does.

### The printed report

Its layout and page count did not change: 24 (US), 23 (India), 21 (UK). The print pictures taken before and after part C are identical byte for byte, in a light and a dark system.

## Left out of the mockups, and why

| Left out | Why |
|---|---|
| Search box | Nothing to search with |
| Avatar, notifications bell, "Account" heading | No accounts |
| "Fast setup" card | No such page |
| "Open battlecards", "All changes" | The battlecards are in the sidebar; the card already lists every change |
| "Download the brief" | "Print or save as PDF" does this, and is the one filled button |
| "Privacy", "How it works" | No such pages |
| Price line chart | No data (above) |
| "Since October", "+12 new", "up from €11" | No data: no earlier report to compare with, and only the entry price is kept |
| "Reviewers like" column | Not counted (point 3) |
| The mockup's line on summaries written by AI | Replaced with a line that is true of these columns |
| Home: the sentence in a pill, the floating "Price rise found" card | No approved words for the first; no sample has a price rise for the second |

## Where I chose to differ

- **The darker control border is one token, used everywhere in light**, not only for controls on the grey canvas. Two border colours for one kind of control would look like a mistake.
- **No white panel around the page.** The app mockups put the cards straight on the grey canvas. The design folder's notes speak of "one surface panel"; I followed the pictures.
- **Three number cards, not four.** "Could not be read" is a small label on the sources card.
- **The sidebar says "The brief"**, the report's existing words. The "Battlecards" button and the links at the top of a report moved into the sidebar.
- **The detail below the summary stays in a narrower column.** It is long text, and wide lines are hard to read.
- **Wide tables stack on a phone** (the offer grid and "The field at a glance"), so nothing scrolls sideways. This ends the limit RR-16 left open.
- **The home picture is cropped on a phone**, so its words can still be read.
- **Quiet buttons use the plain border**, as in the mockups.

## New wording (DRAFT), word for word

The sidebar of a report:

1. "Theme" (read out by a screen reader)
2. "Every claim has a source"
3. "Open a claim to see the words it rests on, the page and the day it was read."

"Light", "Dark" and "System" are named in the round file.

The number cards:

4. "price change" / "price changes"
5. "competitor" / "competitors"
6. "source" / "sources"
7. "review" / "reviews"
8. "App Store reviews read"
9. "{n} could not be read"

The battlecard summary:

10. "Battlecard summary"
11. "Their words are quoted from their pages. Reviews are tagged by AI and counted by code."
12. "How they describe themselves"
13. "Most named in 1 and 2 star reviews"
14. "{topics}: {n}" and "{topics}: {n} each" (for example "Support and missing features: 6 each")
15. "Of {n} tagged review" / "Of {n} tagged reviews"
16. "No App Store reviews were counted" (read out by a screen reader for a dash)

These replace RR-16's DRAFT card words ("price changes found", "competitors compared", "sources read", "things could not be read"), which are gone. RR-16's other DRAFT words are still waiting.

## Checks

- `npm run verify`: exit 0, 75 files, **1,512 tests** (1,501 before the round), lint 0 warnings.
- `npm run e2e`: exit 0, **221 passed**, 27 skipped.
- GitHub's checks: **green on 6f24c31** (verify, and the browser tests in about 13 minutes of the 25 allowed). This report was committed after that run.
- Contrast: the light control border reaches 3.11 to 1 on the canvas. The tests check it, and the text and accent pairs, in light and dark.
- At 375 px nothing scrolls sideways on the home page, the start, plans and samples pages, the three samples and the "not found" page, with every quote and fold open.
- Break checks, each seen red and then restored:
  1. `#8a919e` put back as the control border: 2 tests failed (2.88 to 1).
  2. "80" typed into the sources card: the number test failed on all 3 samples.
  3. The bare word "Challenger" put back: 2 tests failed.

## Live runs

None. 0 tokens.

## Screenshots

`screenshots/rr-18/` on the builder's computer (git-ignored): the home page and each sample, 1440 by 1000 and 375, light and dark, with a full-length picture of each. The home page's light and dark pictures are identical (point 2).

## Questions

The four points under "Decide before merging".

## The 4D lines

- **Measured:** 4 sample labels changed; 12 card figures checked against a second count; 3.11 to 1 on the canvas; 24, 23 and 21 printed pages, unchanged; 1,512 tests; 221 browser tests.
- **Cut and why:** everything in the "Left out" table (no page or data behind it); the new design folder (not in this round).
- **Left for Deploy:** the owner's look on the live site, on a phone and a computer; the owner's approval of the DRAFT words.

## Closing

- **Out of scope:** what the AI is asked; any new reading or data; the thinking steps and their switch.
- **A failure that would surprise a junior engineer:** I made the home picture again, and the page still showed the old one. The image cache answered by the file's name, which had not changed. The picture is now imported, so its address changes with its contents.
- **Did we solve the right problem?** For the look, yes, as far as the data goes. The mockups show more than a report knows: trends over time and what people like. Those need new data, not new design.
