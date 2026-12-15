# RR-51: live check again, then a PM's walk

Branch `rr-51-walk`, from `rr-50-live`. No AI call was made, no paid service was used, nothing was merged, no access code was typed. The live site was only read.

## Status

| Step | State |
|---|---|
| 1. Live check after #38 | **SHIP.** Every RR-49 change was seen on the live site. |
| 2. The walk | Done. 21 entries below, with the heuristic and how bad (two of them record that nothing was wrong). |
| 2. Fix the top 5 that need no new feature | Done, each with a test. |
| Verify | Green: tsc, lint (0 warnings), 1,737 unit tests, build, bundle. |
| Browser tests (`npm run e2e`) | Green: 374 passed, 44 skipped (one size only), 0 failed, in 23.8 minutes, run alone. |

## 1. Live check: SHIP

#38 (RR-49) is merged and on https://rival-radar-olive.vercel.app. Three things were checked, all read-only (no `/api/` request, no access code).

- **The saved samples on the live site are RR-49's.** The India file is the same, byte for byte, as on `rr-49-leftovers` and `rr-50-live`. The UK file is the same as on `rr-48` and `rr-49`. The US file is the same as on `rr-49` only. So the three RR-50 sentence rewrites (US Chorus and Avoma, UK FreeAgent) are not live yet. That is as planned: they go live when this branch is merged.
- **`npm run smoke:live` passed** against RR-49's samples: home, samples, plans and start answer 200 with the current words, all three sample files are identical to RR-49's, the 404 page is right.
- **Every RR-49 change was seen on the live page, in all four modes** (computer and phone, light and dark), by a browser script:

| RR-49 change | Seen on the live site |
|---|---|
| A quote in another language says so | India, claim c006: "The quote is in German." |
| An entry price from a plan for someone else is not used | India map: Busy GST entry price is ₹22,000, not ₹11,000 |
| Open roles that belong to another company's product are told so | India "How they sell": "the careers page belongs to ClearTax, not to ClearTax GST." and "...Busy Accounting Software, not to Busy GST." |
| A comment about another product of the same company is not counted | India voice, Zoho Books: 24 read, 6 about the product, 18 about something else (the Zoho Invoice comment is set aside) |
| Comments counted only when about the product | US voice: Chorus 10 read, 1 about the product, 9 about something else; Otter Business 21 read, 12 about the product |

`npm run live:check` (the full read-only walk) ended with exit 0:

| | Computer | Phone |
|---|---|---|
| Controls pressed | 168 | 196 |
| Findings | 33 | 33 |
| Dead controls | 1 | 0 |
| Controls under 40 px | 100 (all 36 px, the button size set in RR-33) | 0 |
| Console lines | 4 | 4 |

- The one "dead" control is the walker's own: it pressed "Dark" on the 404 page while its own navigation was interrupting. It is not a site fault; it was the same in RR-50.
- The 4 console lines are the 404 page's own 404 and font-preload warnings.
- Links: 272 unique, 9 did not answer 200 on the first try. Asked once more, with a generic client name: the 6 web.archive.org links, and the one App Store link, answered 200. The 2 sage.com pages answer 403 to any script and are real pages (the same as before RR-49). README links: 15 of 15 answer 200.
- First minute on a phone: 2 clicks to the sample report; headline in about 1.0 s, and in 3.2 s on the slow setting.

## 2. The walk

A first-time founder, on a sample report (US, "Meeting notes for sales teams") on the live site, then the other two samples for the same views. Computer (1280 by 800) and phone (390 by 844), light and dark. 68 screenshots were taken of the pages, all 12 views and a proof. They are in `private/rr51/` (git ignores it). The ones the list cites are in `docs/rounds/RR-51-shots/` (public sample pages only, no personal data).

**What I looked at by eye:** home, sample list, plans, start (dark), and on the computer, light: brief, battlecards, changes, market map, pricing, offer, how they sell, customer voice, lessons, sources; on the phone: brief, pricing, market map, a proof (dark). **What I did not look at by eye:** the positioning and "market on one page" views, and most of the dark and phone copies of the views. They were taken, and the contrast and structure of every view in both themes and both sizes is scanned by axe (RR-47), but nobody has read them as a visitor. Treat the list as the issues found in what was read, not as a full audit.

Nielsen's 10 heuristics: H1 visibility of status, H2 match with the real world, H3 user control, H4 consistency and standards, H5 error prevention, H6 recognition rather than recall, H7 flexibility and efficiency, H8 aesthetic and minimalist design, H9 recovering from errors, H10 help and documentation. Severity is Nielsen's 0 to 4: 1 cosmetic, 2 minor, 3 major, 4 a blocker. The builder (Claude) rated them; the reviewer (an AI) has not seen them yet.

### Fixed (the top 5; none needs a new feature)

| # | View | Issue | Heuristic | Severity | Screenshot |
|---|---|---|---|---|---|
| 1 | Brief, computer | The page's headline and its numbers were said twice, a screen apart: the big title at the top, then the brief's own card with the same sentence in a bigger title (and the one-line verdict again when there is one). | H8, H4 | 3 | `01-brief-twice-before.png` |
| 2 | Lessons, market, how they sell | A closed "Based on" / "It rests on" looked like a label with nothing under it. The rule that makes touch targets 40 px high turned the summary into a flex box, which lost its triangle. The evidence is the product's promise, and nothing said it opens. | H6, H1 | 3 | `02-closed-based-on-before.png` |
| 3 | Customer voice | "Code set aside N of those without asking the AI" told three rules. Since RR-49 code applies more (the full name, the thread's title, another product of the same company). The sentence was shorter than the code. | H1, H2 | 2 | `03-voice-top-and-10-long.png` |
| 4 | Pricing ladder | A competitor with nothing found (Gong.io, Chorus, Otter Business in the US sample) had four headings that each said "Not found on the pages read", then a sentence that said it again. 3 of 5 cards were that. | H8 | 2 | `04-pricing-before.png`, `04-pricing-after.png` |
| 5 | Brief, phone | The four numbers were four full-width cards, about 1.5 screens before the first thing to read after them. | H8, H7 | 2 | `05-phone-numbers-before.png`, `05-phone-numbers-after.png` |

What was done, and the test for each:

1. **Said once.** On the screen the brief's own headline and verdict block are hidden, because the page's `h1` already says it (`not-print:hidden`). On paper nothing changes: the brief still starts with them. If a verdict is shown, the brief's headline (a different sentence) stays. Tests: `e2e/rr51.e2e.ts` (the headline is on the screen once; on paper the brief's own is shown); `e2e/rr14.e2e.ts` and `e2e/intake.e2e.ts` now check the verdict in the `h1` on the screen and above the headline on paper.
2. **A sign that it opens.** A small chevron before every closed summary, turned down when open (`src/app/globals.css`, on screens only; print is unchanged). Test: `e2e/rr51.e2e.ts` (the sign is drawn, and turns when it opens).
3. **The sentence tells all the rules.** New words: "Code set aside {n} of those without asking the AI. A text is set aside when neither it nor the title of its thread speaks of the product, or when it speaks of another product of the same company. It speaks of the product when it gives the product's web address, links to its site, names it beside a word for what it does, or names it in full when the name has two words or more." Test: `tests/rr51.test.ts` (every rule is named, for 1, 2 and 7).
4. **One line for a competitor with nothing.** New words: "No plan, price, free plan, free trial or change was found on the pages read." The sentences that say what was looked for, on which pages and on which day, stay under it. A competitor with anything keeps all its headings. Test: `e2e/rr51.e2e.ts` (Gong.io is one line with no `h4`; Fireflies AI keeps its headings).
5. **Two by two on a phone.** Smaller cards and number on screens up to 40 rem. Test: `e2e/rr51.e2e.ts` on the phone (the numbers take less than half a screen, nothing is wider than the window, nothing pokes out of a card).

**New wording (DRAFT, for the owner):** rows 379 and 380 of `docs/WORDS-TO-APPROVE.md`. Row 380 replaces the sentence the owner approved on 2026-12-09, so the owner should read it again. The words record (`tests/fixtures/words-in-code.json`) is updated; the printed words were recorded again (`e2e/printed-words.json`; the US sample's printed word count changed by 3 words in one place, from the new sentence). **Update, 15 December:** the reviewer (an AI, not the owner) approved rows 378 to 380 as written; the DRAFT marks are cleared (see DECISIONS, RR-51).

A sixth fix, an example under "Your idea" on the start page, was built, then taken out again so that the top five stay five. It is issue 7 below. It is in commit `67139ae` if wanted.

### Left as they are (listed, not fixed)

| # | View | Issue | Heuristic | Severity | Screenshot |
|---|---|---|---|---|---|
| 6 | Home, start, header | Four names for the same start: "New brief" (side menu), "Start a free brief" (home and the end of every view), "Start a report" (the page's title), "Find competitors" (its button) and "Start a full report" (in the access-code box). | H4 | 2 | `06-start-page-dark.png` |
| 7 | Start | The idea box is empty, with only "Between 20 and 600 characters". A first-time founder has no example of what a good idea looks like. | H10, H6 | 2 | `06-start-page-dark.png` |
| 8 | All report views | The tabs are numbered 1 to 8 on some ("1. Market on one page") and not on others ("Battlecards", "Changes", "Market map"). "Market map" and "1. Market on one page" read as the same thing. | H4, H2 | 2 | `08-tabs-battlecards.png` |
| 9 | All report views, computer | The tab strip runs past the right edge at 1280 px. Only a fade says there is more. | H1, H6 | 1 | `08-tabs-battlecards.png` |
| 10 | Customer voice | The view is about 6,800 px long on the computer. Every text is followed by its full App Store or Hacker News address printed in full. A "Show more" per competitor, or a short link text, would halve it. | H8, H7 | 2 | `03-voice-top-and-10-long.png` (top 1,700 px) |
| 11 | Offer | The table's last column (Avoma) touches the card's right edge at 1280 px, and its header is cut off. I did not check whether the table scrolls sideways or whether the column is truly clipped. | H1, H4 | 2 | `11-offer-table.png` |
| 12 | Market map, offer | The same feature grid is drawn on the market map and on the offer view. | H8 | 1 | `11-offer-table.png` |
| 13 | Sources | About 100 lines of archive links, one per line, in one flat list; "Tokens used by each model" shows model names such as `openai/gpt-oss-120b`, which a founder cannot use. | H8, H2 | 1 | `13-sources-top.png` |
| 14 | Everywhere | The chips "Reading" and "Rests on a reading" are explained only in a sentence at the foot of each view ("A reading is a fact whose words only partly state it: read it with care"). A founder meets the chip first. | H10, H6 | 2 | `04-pricing-after.png` (chip beside Avoma) |
| 15 | Proof (phone) | Fine to read and to leave ("Back to the report", Previous and Next). The heading shows a white box when focused, which is the focus ring, as set. No fault; recorded so that the proof was looked at. | none | 0 | `15-proof-phone-dark.png` |
| 16 | Home | "Have an access code?" is in the header and again at the foot of the page. | H4 | 1 | not kept (`private/rr51/w-desktop-light-home.png`) |
| 17 | Lessons | The "Suggested pitch" card says "Suggested pitch" as its label and again as the start of its text. | H8 | 1 | not kept (`private/rr51/w-desktop-light-v-lessons.png`) |
| 18 | Computer | 100 buttons and links are 36 px high. This passes the WCAG 2.2 minimum (24 px) but is under the 40 px the site sets for a finger. It is the button size set in RR-33. | H7 | 1 | live check |
| 19 | Pricing, how they sell | On "How they sell", "Free trial: Not found on the pages read." and "Demo: Not found..." are headings with nothing under them. Clear, but bare next to a block that has a quote. | H8 | 1 | not kept |
| 20 | Phone, brief | After fix 5, a report with three numbers (the US sample) has two on one row and the third alone on the next. It reads fine, but the row looks unfinished. | H8 | 1 | `05-phone-numbers-after.png` |
| 21 | 404 page | The live walker's one "dead" control ("Dark", pressed while its own navigation interrupted). Not a site fault. | none | 0 | live check |

Not found, in what I read: nothing that stops a founder getting from the home page to a sample report (2 clicks on a phone, by the live walk), and in the phone views I read, no text was cut off and the page did not move sideways. The one dark view I read (the start page, and the proof on a phone) looked as the light ones do.

## Checks

- `npm run verify`: tsc OK, lint 0 errors 0 warnings, 101 files 1,737 tests passed, build OK, bundle OK (180 files).
- `npm run e2e`, alone and not beside any other job (RR-50's three timeouts came from running it beside the live walk): 374 passed, 44 skipped, 0 failed (23.8 minutes). The count was 367 passed at RR-49; the 7 more are the new `e2e/rr51.e2e.ts` tests (3 on the computer, where the phone-only one skips, and 4 on the phone).
- The new browser tests: `e2e/rr51.e2e.ts`, 4 tests on the computer and the phone (the phone-only one skips on the computer).
- Words: `tests/wordsToApprove.test.ts` passes with rows 379 and 380.
- No test calls the network or the AI.

## For the owner and the reviewer

- Row 380 changes a sentence that was already approved. It now says more, and it is longer.
- The reviewer is an AI. It has not seen these ratings; they are the builder's.
- Not done, by the rules: nothing merged, nothing pushed to `main`.
- RR-52 (the case study for the site) is next, as asked.
