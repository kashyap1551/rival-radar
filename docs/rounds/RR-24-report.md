# RR-24 report: views instead of one long page, and the proof beside the claim

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** A report shows one view at a time, a click on a claim opens its proof beside the report, print still holds everything, and each radar dot opens a claim. Branch `rr-24-views`, built on `rr-23-approved`, not merged. No AI call, 0 tokens, $0. No package installed.

## Decide before merging

**1. The opening view is still long.** The round names the opening view as the headline, the three tiles, "What changed" and the battlecard summary. The brief's two pages (the price ladder, the market map, what to do) are also on the screen today, and no other view could hold them, so I left them under the summary. The result is about 4,100 px (5 screens) on a computer and about 7,600 to 7,900 px (9 screens) on a phone. If you want a shorter opening view, they can have a view of their own: one more view and one more menu word, DRAFT.

**2. The print is longer.** Part D says the print gives every claim with its words, so the claim lists are no longer cut to 5 and the market section is printed again. The US sample goes from 24 to 31 pages, the India sample from 23 to 28, the UK sample from 21 to 25. RR-16's page limits (28, 25, 25) failed, so I set them to 31, 28 and 25. What I did not change from RR-14b: a quote over 300 characters is cut on paper, and the lists that are not claims (the sources used, the open roles, the review examples) are still cut to 5. If "the full report" means those too, say so.

**3. The browser job's time limit is now 40 minutes** (was 25). It took 19 minutes 49 seconds in RR-22, and this round adds tests that open every claim of every sample. The new tests take about 4 minutes on this computer.

**4. One radar label changed.** The UK sample's dot said "Offer, left out", which names no claim. It now says "Main promise changed" (words already approved) and opens that change's proof. The India and US dots are as before. "Offer, left out" is removed from the wording.

**5. The recorded printed words were recorded again** (`e2e/printed-words.json`). The only words the print had lost were "more", "report" and "screen", from the "and N more in the report on screen" lines of the lists that now print whole. The check keeps working from the new record.

## What changed

- **Views (part B):**
  - `src/lib/report/views.ts` (new): the 11 views, and what an address means.
  - `src/app/address.ts` (new): the page follows the address with the browser's history. A change of view is one step, so Back returns to the view before.
  - The contents list is eight tabs at the top of the report. Each section ends with "Previous" and "Next".
  - The side menu, the tiles and every link of the old page go to a view. `#section-pricing`, `#battlecards`, `#lesson-…` and `#recheck` still work.
  - A change of view starts at the top, moves the focus to the view's heading and fades in for 160 ms. A visitor who asks for less motion gets no fade. The first view is simply there.
  - A visitor's own report and the samples use the same components.
- **The proof (part C):**
  - A claim's line is a link. It opens `EvidencePanel.tsx`: the competitor, the field, the claim, the words (before and after for a change), the day it was read, the source and "Open the source".
  - A computer (1024 px and wider) gets a 420 px panel on the right, and the report makes room for it. Under 1024 px the panel is the whole screen with "Back to the report" at its top.
  - The address becomes `#claim-{id}`. The panel closes by its button, Escape and Back, and the focus returns to the claim. Up and Down, and "Previous" and "Next" buttons, move along the list the claim was opened from. The open claim's line is marked.
- **Print (part D):** all eight sections, and every claim with its words and source under it. The screen's "Show the words it rests on" link is not printed.
- **The radar (part E):** each dot is a link to the sample and claim, with the panel open. The named link beside it is the one the keyboard and a screen reader reach, once.
- **Tests, with the old ones brought along:** `tests/views.test.ts` (new), `e2e/rr24.e2e.ts` (new), and `e2e/helpers.ts`, `intake`, `public`, `rr07`, `rr08`, `rr14`, `rr16`, `rr18` and `rr19` changed to go to a view before they look.

## The page, before and after

Measured on a local build, at 1280 by 800 and 390 by 844.

| Sample | One page, before (computer) | The opening view, after (computer) | The tallest view, after (computer) | Phone: before / opening / tallest | Printed pages, before / after |
|---|---|---|---|---|---|
| US meeting notes | 27,302 px (34 screens) | 4,192 px | 7,464 px (Customer voice) | 47,393 / 7,908 / 12,255 | 24 / 31 |
| India GST billing | 24,823 px (31 screens) | 4,092 px | 4,672 px (Customer voice) | 42,100 / 7,573 / 9,245 | 23 / 28 |
| UK bookkeeping | 21,997 px (27 screens) | 4,130 px | 4,130 px (The brief) | 39,031 / 7,613 / 8,946 | 21 / 25 |

## Checks

- `npm run verify`: exit 0, 80 files, **1,624 tests** (1,616 before the round), lint 0 warnings, bundle 170 files.
- `npm run e2e`: exit 0, **284 passed**, 30 skipped, in 17.7 minutes, run with `--timeout=90000` because this computer was busy with another project's build (load average 23). Nothing in the repository sets that limit.
- The core test: for **every claim of all three samples**, a click shows the panel's heading inside the viewport, on a computer (1280 by 800) and a phone (390 by 844). It covers each claim in the evidence, and every claim link in the brief, the battlecards and the changes. Every menu item, tile and section tab shows its view's heading, in view and in focus.
- The address and Back, an old `#section-pricing` link, a link to `#claim-…`, close by button, Escape and Back with the focus back on the claim, and Up and Down: in `e2e/rr24.e2e.ts`.
- Print: all eight sections, and every claim of every sample with its words and its source, counted against the data.
- Contrast: the accessibility scan runs on the first view, a section and the open panel, in light and dark, on both screens. Reduced motion: nothing is animated.
- The gate that every claim has its words and its source: `tests/views.test.ts` checks it for all three samples, and the report's own schema already refuses a claim without them.
- **Break checks, each seen red and then restored:**
  1. The panel no longer fixed on the screen (it lands at the foot of the page, the old problem): the core test failed on claim `c001`.
  2. A change of view no longer a step of its own (`replaceState` in place of `pushState`): the address test failed.
  3. The pricing section left out of the print: the print test failed on "pricing".
- GitHub: left to the reviewer.

## Commands you skipped

None.

## Live runs

None. 0 tokens, and no website was read. The measurements were made on a local server of this site.

## Screenshots

`screenshots/rr-24/` on this computer (the folder is git-ignored, as in earlier rounds): on a computer and a phone, light and dark, the opening view, the pricing view and the open panel (12 files).

## New wording (DRAFT, word for word)

| No. | Words |
|---|---|
| 284 | Close |
| 285 | Back to the report |
| 286 | Open the source |
| 287 | Up and Down move to the previous or next claim. |
| 288 | Previous (also "Previous: {section name}" under a section) |
| 289 | Next (also "Next: {section name}" under a section) |

The panel's field names ("Price", "Free plan", "Main promise" and so on) are the report's own approved words, with a capital letter. All six are in `docs/WORDS-TO-APPROVE.md`.

## The 4D lines

- **Measured:**
  - From "What changed" to a claim's proof: 1 click before, 1 click after.
  - The scroll: 7,019 to 16,014 px before (8,936 px in the US sample, 11,306 px in India's), 0 to 92 px after (the page makes room for the panel), 0 px on a phone.
  - The page: from 21,997 to 27,302 px (27 to 34 screens) to 4,100 px to 7,500 px (5 to 9 screens) in the longest view that a visitor opens first.
  - Tests: 1,624 unit and 284 browser; the new browser file runs 31 tests across the 2 screens.
- **Cut and why:** a view of its own for the brief's two pages (point 1); a shorter print of the claim-less lists, left as RR-14b made it (point 2); a modal panel on a computer (the round asks for the report to stay in view).
- **Left for Deploy:** the owner's look on a phone and a computer, light and dark; the six new sentences; point 1, whether the opening view is short enough.

## Closing

- **Out of scope:** what the brief asks the AI, how sources are read, prices, any paid call; the words of the sections themselves.
- **A failure that would surprise a junior engineer:** the print and the screen are one page with two stylesheets, so a view hidden for the screen is still in the page and in the print. Hiding a view with `display: none` for every medium would have printed nothing but the brief. The rule that hides a view is for the screen only, and the print test counts claims in the print so that it cannot go back. Also, a loaded computer can run a long browser test past its 30-second limit (it did in RR-23); that is the machine, not the page.
- **Did we solve the right problem?** For the click that jumped 8,000 px, yes: a claim's proof is on the screen at once, with the claim still in view, and Back undoes it. For "a visitor must not have to scroll and search" only in part: the opening view is 5 screens, and a long list such as the Customer voice of the US sample is 9. That is point 1 of the decisions.
