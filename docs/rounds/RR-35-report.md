# RR-35 report: three small polish items after the calm look

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Branch `rr-35-polish`, from `main` after RR-33 was merged (PR #29, `cc8d45a`). RR-34 (PR #30) was merged while this round ran; its merge was brought into this branch (one conflict, in `docs/HANDOFF.md`, settled by hand).

## Status

Done: the three items are fixed, each with a test. `npm run verify` and `npm run e2e` both pass (see "Checks").

## Decide before merging

1. **Item 1: a scrolling line, not a "Sections" menu.** Why: all eleven parts stay visible in their order and one press away, there is nothing to open and close, and the part shown keeps its orange bar. A menu would hide eight of eleven parts behind a button and need open, close, focus and Escape handling for a gain of one line of height. The cost: at 1280 px the last two names ("7. Lessons for you", "8. Sources and limits") start off screen; the fade at the right edge says so, and when the page is one of them the line scrolls to show it. The scroll bar is the thin kind, so a mouse without a wheel can still drag it. Say if you would still prefer the menu.
2. **Item 3: what "underlined only on hover" means on a phone.** A phone has no hover, so there every quote keeps its dotted line. Without that, nothing on a phone says a quote opens (QA kit pattern 9, "looks clickable, isn't", the other way round: "is clickable, does not look it"). On a computer: the first quote of each card and each table row is dotted; every other quote is underlined (solid) when the pointer is on it or the keyboard focus is on it. "22 sources" and "More" links, which are not quotes, keep their underline.
3. **Item 2: the capitals of short names.** "crm integration" is shown "CRM integration", not "Crm integration". A short list of 25 words (crm, api, sso, ai, sdk, pdf ...) is written in capitals; any other word is left alone. A name that already has a capital ("Zoom integration") only has its first letter raised. The list is `ACRONYMS` in `src/lib/brief/featureLabel.ts`: add to it when a report shows a short name in lower case.

## What changed

- **Item 1.** `ScrollingTabs.tsx` (new, a small client component) wraps the list. The list is one line that scrolls (`overflow-x: auto`, names do not wrap); a straight fade of 2 rem shows at the left edge only when there is more to the left and at the right edge only when there is more to the right; when the page changes, the part shown is scrolled to the middle of the line. The only mask in the style sheet is this fade (`tests/calm.test.ts` allows `mask-image` with a `linear-gradient` and nothing else).
- **Item 2.** One function, `featureLabel` (`src/lib/brief/featureLabel.ts`), used in the battlecards, the offer grid (the row name and the spoken label of a cell) and the name the evidence panel gives a feature's claim. The stored name is unchanged, so no sample file was touched and the print-word record still holds (the record is now compared without case: `crm` and `CRM` are one word).
- **Item 3.** A quote's link is the `Source` of `Brief.tsx`, now `b-claim`; the first of a card or row has `b-lead` (`firstOnly()` hands that out once, in the order the links stand on the page). In the brief the cards, the table rows and the first name of each list count; in the battlecards each card. A link that stands alone in a cell or a line is still 40 px high to press (`td > a.b-claim`, `li > a`, `dd > a` in the coarse-pointer block).

Screenshots, 1280 by 800, light, before and after, in `docs/pictures/rr-35/` (`before-*.jpg`, `after-*.jpg`): the menu on the brief and on a late part, the battlecards (with the CRM chip), the offer grid and the brief's table.

## Checks

- Tests added: `tests/featureLabel.test.ts` (4) and `e2e/rr35.e2e.ts` (5 tests, desktop and phone: one line and where the fade is; "CRM integration" shown and "crm integration" kept in the file; first quote dotted and the others not, with the pointer, the keyboard and Enter opening the proof; a phone keeps the dotted line on every quote; the brief's table rows and cards have at most one). Each was run three times with no flake after waiting for the page to draw.
- Tests changed because the page changed on purpose: `tests/calm.test.ts` (the fade's mask), `e2e/rr16.e2e.ts` (words compared without case), `e2e/rr18.e2e.ts` (the list of parts is allowed to scroll sideways), `e2e/intake.e2e.ts` (a row name found without case), `e2e/sweepKit.ts` (the new class).
- A first full run had 10 failures, all from these changes and all fixed in the tests as above, except one real fault in the page: the quote links in table cells had lost their 40 px press height (fixed in `globals.css`).
- Final: `npm run verify` OK (tsc, lint 0 warnings, 1529 tests in 85 files, build, bundle). `npm run e2e`: 337 passed, 43 skipped (tests that belong to the other screen size, and the screenshot files), 0 failed, 13 minutes.

## Out of scope

- The sentence a claim is stored with ("Lists crm integration: ...") is the report's own text in its saved file and is not changed; only the feature's name is shown in sentence case.
- Other lower-case words that a page reads from a site (a plan name, a heading) are as written by the site.
- No change to the home page, the print, or any wording.

## A failure that would surprise a junior engineer

Making the quote links plain text on a phone's screen would have been a one-line change that passed every test, because no test used a pointer that cannot hover. The e2e project "phone" has `hasTouch`, which makes `hover: none` true, so the dotted line stays there and a test (`on a screen that cannot point...`) says so.

Also: `npx prettier` was run once to look at a file's formatting and it fetched itself from the network (prettier is not a dependency of this repository). Nothing was installed into the repository; no code or data of the site was sent anywhere. It was not used again.

## Did we solve the right problem

Yes for what the screenshots showed: the menu is one line, no lower-case chip, and the brief and the battlecards no longer read as a page of underlined text. What I could not judge from screenshots is how the fade and the scroll feel on a trackpad and on a phone; try both before merging.

## New wording

None. (`featureLabel` changes the case of a stored name, not the words.)

GitHub: left to the reviewer.
