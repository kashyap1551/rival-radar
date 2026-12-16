# RR-53: the rest of the walk

Branch `rr-53-walk2`, from `origin/main` (RR-51 and RR-52 are merged there, #40). No AI call was made, no paid service was used, nothing was merged, no access code was typed. Only a local copy of the site was read, with its keys left empty.

## Status

| Step | State |
|---|---|
| Fix the remaining severity 2 and 3 entries of the RR-51 walk | Done for all six that were severity 2 (6, 7, 8, 10, 11, 14). There was no severity 3 left. Entry 10 is only partly cured: see below. |
| Read by eye what RR-51 did not (positioning, "Market on one page", the phone and dark copies) | Done. 15 new entries, numbered 22 to 36. 6 fixed (3 of severity 2, 3 of severity 1), 9 left or recorded. |
| Tests for each fix | Yes: `tests/rr53.test.ts` and `e2e/rr53.e2e.ts`, plus two updated checks. |
| Verify | Green: tsc, lint (0 warnings), 1,743 unit tests, build, bundle. |
| Browser tests (`npm run e2e`) | Green in two parts, because the machine was busy (see Checks): 440 tests (418 before, 22 new); the full run, then a rerun of what failed. |
| Screenshots, before and after | `docs/rounds/RR-53-shots/` (public sample pages only). |

## New wording (DRAFT, for the owner)

Rows 381 to 386 of `docs/WORDS-TO-APPROVE.md`. Three of them replace a wording that was already approved, so the owner should read them again.

| Row | Words | Replaces |
|---|---|---|
| 381 | Between 20 and 600 characters. For example: an app that turns sales calls into meeting notes and follow-up emails. | "Between 20 and 600 characters." (approved) |
| 382 | New report | "New brief" (approved) |
| 383 | Price map | "Market map" (approved) |
| 384 | Open the review / Open the comment / Open the app's reviews | the web address that was printed in their place (the address is now the link's title, and on paper it is still printed) |
| 385 | No audience, promise or change was found on the pages read. | three headings that each said "Not found" |
| 386 | Nothing was found on the pages read about how customers buy, a free trial or a demo. | three headings that each said "Not found" |

The sentence that says what a reading is (`readingHelp`) is not new: it moved, and its words are the same. The words record (`tests/fixtures/words-in-code.json`) and the printed words (`e2e/printed-words.json`, re-recorded) are updated.

## What was fixed

Entries 6 to 14 keep the numbers of [the RR-51 report](RR-51-report.md). New entries start at 22, because RR-51 ended at 21. Severity is Nielsen's 0 to 4, rated by the builder (Claude); the reviewer (an AI) has not seen the ratings.

| # | View | Issue | Heuristic | Severity | What was done | Screenshots |
|---|---|---|---|---|---|---|
| 6 | Side menu, start page | "New brief" in the menu, "Start a report" as the page's title. | H4 | 2 | The menu and the header's button say "New report". "Brief" is kept for the free product ("Start a free brief") and for the brief view. The access-code box says "Start a full report", which is the paid product's name in Plans, and the button "Find competitors" says what it does. | `06-07-start-before.png`, `06-07-start-after.png` |
| 7 | Start | The idea box had no example. | H10, H6 | 2 | An example is given under the box. It was built in RR-51 and taken out to keep five fixes; it is back (the commit before was `67139ae`). A test checks that the example would itself be accepted (20 to 600 characters). | the same two |
| 8 | Tabs | Some tabs numbered, some not; "Market map" read as the same thing as "1. Market on one page". | H4, H2 | 2 | The map is called "Price map" (it draws each price against who it is for). A thin line before "1." shows where the numbered sections begin. | `08-tabs-after.png` (before: `RR-51-shots/08-tabs-battlecards.png`) |
| 10 | Customer voice | About 6,800 px long, with a full web address after every quote. | H8, H7 | 2 | Each link now says what it opens ("Open the review", "Open the comment", "Open the app's reviews"); the address is the link's title (shown when the pointer rests on it), and on paper the address is printed as before. **This does not halve the view, as the entry hoped:** the computer view is 6,833 px before and 6,393 px after (6 percent less), the phone view 11,814 px before and 10,390 px after (12 percent less). What is left is the counted evidence: up to two quotes for each topic. A "Show more" would hide it by default; I left that to the owner. | `10-voice-before.png`, `10-voice-after.png` |
| 11 | Offer | The last column was cut off at 1280 px (the table was 916 px in a 894 px box on the US sample, 1,030 px on India's and 1,292 px on the UK's). | H1, H4 | 2 | The table is as wide as its box and the names may wrap. It fits on all three samples, with nothing to scroll. It still scrolls inside its box if a name cannot be broken. | `11-offer-before.png`, `11-offer-after.png` |
| 14 | Everywhere | The chips "Reading" were explained only by a sentence at the foot of each view. | H10, H6 | 2 | The sentence now stands under the heading of a part that has a mark, so that it is read before the first mark, and it is gone from the foot. A part without a mark does not show it. No new words. | `14-reading-help-after.png` |

### New entries from the read by eye, and fixed

| # | View | Issue | Heuristic | Severity | What was done | Screenshots |
|---|---|---|---|---|---|---|
| 22 | Positioning | A competitor with nothing (Chorus in the US sample) had three headings that each said "Not found on the pages read", then three sentences that said it again. The same fault as the pricing ladder (RR-51, entry 4). | H8 | 2 | One line (row 385); the sentences that say what was looked for stay under it. A competitor with anything, such as Otter Business with a promise and no audience, keeps all its headings. | `22-positioning-before.png`, `22-positioning-after.png` |
| 23 | How they sell | The same, with "How customers buy", "Free trial" and "Demo" (Chorus, Fireflies AI, phone and computer). This is RR-51's entry 19, which I had rated 1; I now rate it 2 because it is on three views. | H8 | 2 | One line (row 386) when all three are empty; the open roles stay under it. | `23-selling-phone-before.png`, `23-selling-phone-after.png` |
| 24 | Offer | A dash stood at the top of its cell and "Listed" in the middle of it, so a row looked uneven; on a phone the competitor's name sat above its "Listed". | H4, H8 | 2 | Every cell is centred in its row, on the computer and on the phone. | `11-offer-after.png`, `11-offer-phone-before.png`, `11-offer-phone-after.png` |
| 25 | Market on one page (phone) | A label that wrapped to two lines ("Leader, judged on App Store reviews and listed features") was drawn as an oval. | H8 | 1 | The label's corner is half a line, not "full": one line is still a pill, two lines are a rounded box. | `25-chips-phone-before.png`, `25-chips-phone-after.png` |
| 26 | Positioning, changes | A change's sentence had no full stop before "Seen on 23 March 2025, then on 30 May 2025." (the AI had not written one). | H4 | 1 | Code now ends the sentence before it adds the dates. Three sentences in the US sample, each stored in two places (6 places), were corrected by hand with a full stop, as in RR-50. (The commit's message says 4 sentences; it is 3, in 6 places.) | `26-changes-phone-before.png`, `26-changes-phone-after.png` |
| 27 | Customer voice, Markdown | "sold by Gong.io Ltd.." and "Acme Inc..": a seller's name that ends in a full stop got a second one. | H4 | 1 | One stop. Two Markdown snapshots were updated (they held the double stop). | `10-voice-after.png` |

### New entries, left as they are (listed, not fixed)

| # | View | Issue | Heuristic | Severity | Screenshot |
|---|---|---|---|---|---|
| 28 | Positioning | No sentence says what the view is, while Offer, How they sell and Lessons have one. | H10 | 1 | `22-positioning-after.png` |
| 29 | Offer (phone) | The list is 8,100 px long: five lines for every feature, most of them dashes. A better list would show only who lists a feature. That changes what the view shows, so I left it for a decision. | H8 | 2 | `11-offer-phone-after.png` |
| 30 | Market on one page | Each player's card is tall, with empty space under "It rests on". | H8 | 1 | `30-market-desktop.png` |
| 31 | Market, Positioning, Changes | Three kinds of quote marks in the AI's sentences ('single', "straight", "curly"). The AI wrote them; code does not change what it wrote. | H4 | 1 | `30-market-desktop.png` |
| 32 | Price map (phone) | Two empty groups ("For small ones: No competitor here.", "For large organisations: ...") and a dotted circle for "not on the scale" with no label. | H8, H6 | 1 | `32-map-phone.png` |
| 33 | Customer voice | "A 3-star App Store review that mentions other." reads oddly when the topic is the catch-all "Other". | H2 | 1 | `10-voice-after.png` |
| 34 | Sources (phone) | A flat list of about 100 archive links (as RR-51 entry 13); the model names under "Tokens used" are still there. | H8, H2 | 1 | `13-sources-phone.png` |
| 35 | Dark copies, phone and computer | **No fault found** in the dark copies that were read (positioning, market, battlecards, offer, map, how they sell, lessons, changes on a phone; positioning on a computer): text and cards read as in light. | none | 0 | `35-battlecards-phone-dark.png` |
| 36 | Phone, all views | The tab list scrolls sideways and its last name is cut ("Sources and l..."); the line before the sections adds a little to its length. As RR-51 entry 9. | H1 | 1 | `08-tabs-after.png` |

### Still left from RR-51 (not severity 2 or 3)

Entries 9, 12, 13, 16, 17, 18, 20 (severity 1) and 15 and 21 (no fault) are as the RR-51 report has them. Entry 19 is now entry 23.

## What I did and did not read by eye

Read: Positioning and "Market on one page" on a computer (light) and on a phone (dark); on a phone in dark: battlecards, changes, price map, offer, how they sell and lessons; on a phone in light: sources; on a computer in dark: positioning. Looked at after the fixes: the start page, the tab strip, voice, offer, pricing, positioning, how they sell, market and changes. **Not read by eye:** the voice, brief, sources and lessons views on a computer in dark, and the phone and dark copies of the three other samples (India and UK). Their contrast and structure are scanned by axe (RR-47), and `npm run e2e` runs the axe sweeps again, but nobody has read them as a visitor.

## Checks

- `npm run verify`: tsc OK, lint 0 errors 0 warnings, 102 files 1,743 tests passed (1,737 before), build OK, bundle OK (180 files).
- `npm run e2e`, the full run, on a machine that was also running the browser tests of four other projects (load average about 17): 377 passed, 49 skipped, 14 failed, in 52.5 minutes. The 14 failures: 12 were in `e2e/intake.e2e.ts` and were mine. Three checks there looked for a voice link by its address, expected three headings for a competitor with nothing found about how it sells, and read a link's address from its stored text, which now holds the short words. They were changed to follow the new behaviour: the voice link is found by its address and its title is checked; Splitly's selling is one line; and "a printed link shows its address" now reads the words that go on paper (the ones marked `print:hidden` are left out). The other 2 were two `e2e/rr41.e2e.ts` tests that timed out at 30 s under that load; they passed alone before.
- Then `npx playwright test e2e/intake.e2e.ts e2e/rr41.e2e.ts e2e/rr53.e2e.ts --timeout=120000`: 97 passed, 5 skipped, 0 failed (9.0 minutes). The longer timeout is because of the busy machine: one long intake test took 45 to 52 s with the other projects running and 22 to 27 s when the machine was quieter. A full run on a quiet machine has not been done after the test changes; RR-58 repeats every suite.
- New unit tests (`tests/rr53.test.ts`): the example idea is a valid idea; the names for starting; no two parts begin with the same word; the line about the app ends in one stop; a change's sentence ends in a stop, in the code and in the saved samples.
- New browser tests (`e2e/rr53.e2e.ts`): the example is shown; the menu leads to a page with the same word; the line before the numbered sections and the name "Price map"; voice links name what they open, carry the address as the title, show no address, and print it; the offer grid fits on all three samples and its cells are level (computer), and level on a phone; the sentence about readings stands before the first mark and only where there is one; one line for nothing under Positioning and How they sell; no oval label on a phone. Two checks changed: `e2e/intake.e2e.ts` (Splitly's selling is one line) and the three that name the side menu's first place (`rr16`, `rr18`, `rr33`).
- Words: `tests/wordsToApprove.test.ts` passes with rows 381 to 386.
- No test calls the network or the AI.

## For the owner and the reviewer

- Rows 381 to 386 are DRAFT. Rows 381, 382 and 383 change wordings that the owner had approved.
- Entry 10 was not cured as the walk hoped (6 and 12 percent shorter). If the owner wants the view halved, the choice is a "Show more" per competitor, which hides counted examples until pressed. I did not choose it.
- Entry 29 (the offer list on a phone) needs a choice about what the view should show.
- The three sample sentences that were edited by hand (entry 26) go live when this branch is merged; `npm run smoke:live` will then need to be run once more, as after RR-50.
- The reviewer is an AI. It has not seen these ratings; they are the builder's.
- Not done, by the rules: nothing merged, nothing pushed to `main`.
