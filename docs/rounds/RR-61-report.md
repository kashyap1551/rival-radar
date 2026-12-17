# RR-61: report

Branch `rr-61-sharp`, from `main` at `32cae2c` (after #42). No paid call, no key read, no `.env` read, nothing merged. The re-run of the sample is prepared and **not run**.

**Status: DONE, with two findings that differ from the reviewer's critique** (part a did not reproduce; part b was already refused by an older rule in new runs). Both are explained below. The words that are new are marked DRAFT (rows 388 and 389); the footer and the access-code sentence are approved by the reviewer (an AI), at the owner's request, 16 Dec 2026.

## What the reviewer doubted, and what was found

| | Doubt | What was found | What was done |
|---|---|---|---|
| a | The map puts Fireflies AI under "For large organisations" | **Does not reproduce on the published sample.** The saved US report, on the live site and from the code, puts Fireflies AI under "Both sizes, or no size named", and no one is under "For large organisations". The rule that places a competitor read the AI's sentence about its audience (`claim.text`), not the competitor's own words (`claim.quote`). A paraphrase that kept only "large-scale enterprises" would have put Fireflies under large. The word list also holds the bare word "scale". | The quote decides (`levelOfClaim`, `src/lib/brief/profile.ts`). "All sizes", "every size" and "companies of any size" mean both. The sentence is read only when the quote names no size. Test with the quote "Teams of all sizes, including individuals, small teams" and a sentence that says only "large-scale enterprises". |
| b | Two of three "Gap to take" lessons are the same Gong mobile point | **True of the published file, and an older rule already refuses it in a new run.** The two lessons cite n017 to n019 and n017 to n018; since RR-08 `dropRepeats` drops the second. The US sample was made on 6 December, before that rule, and was never made again. | Added a second rule: the same competitor and the same topic of its reviews, on other texts (`dropRepeatedPoints`). It is conservative, so that it does not drop a different point: see below. New reason (DRAFT row 388). |
| c | Otter Business pricing "Not found", though Otter publishes prices | **Ours.** The page was read, and robots.txt allows it (`Allow: /`). The reader replaced Otter's pricing page by the page "meant for the United States" (RR-03). That page is drawn in the browser by a script: 492 KB of HTML and 189 characters of text, which are its title and description. All three Otter pages saved in the sample are those same 189 characters. The page the site serves without `/us/` is ordinary HTML with 10,481 characters of text and prices. | A country page that holds no text is no longer taken in place of a page that has some (`hasNoBody`, `src/lib/sources/website.ts`; `forCountry`, `src/lib/facts/pages.ts`). A page that still holds nothing but its title and description says so in one line (DRAFT row 389). The published sample is **not** changed: its facts need the AI, which the re-run does. |
| d | "What changed" leads with trivial wording swaps | True. The list was newest first, whatever the kind. | Ranked by code: price, plans, free plan or free trial, who it is for, headline; a change that only moves the same words about comes last. Newest first inside a kind. The same order leads the brief's card and its headline sentence. |

### a. The price map

Before and after, the three published samples' groups are identical (checked by code, and kept by a test):

| Sample | Small | Both sizes or none named | Large | Not found |
|---|---|---|---|---|
| US | none | Fireflies AI, Avoma, Gong.io | none | Chorus, Otter Business |
| India | myBillBook GST, TallyPrime, Busy GST | Zoho Books | none | ClearTax GST |
| UK | KashFlow, QuickBooks Self-Employed, FreeAgent, Xero | none | none | Sage |

I could not find a version of the site that shows the critique. It may have been read from an earlier run. The fix still stands, because the rule could produce it.

### b. Lessons that repeat a point

`pointOf` reads each cited entry as a point: the competitor and the topic of a review or comment ("Gong.io|missing features"), or the entry itself for anything else. A lesson is refused when each of its points is made by another lesson of the same kind on at least as many entries. The first version, which covered a lesson by topic alone, wrongly refused a UK lesson about Xero's bank reconciliation (it cited two bug reviews; the covering lesson cited one bug review beside other entries). The "at least as many entries" condition fixes that, and the test keeps it fixed.

Run on the saved lessons of the three samples: the US sample's second Gong lesson is refused by the older rule; the new rule refuses none; India and UK lose nothing. The reason is shown in "Sources and limits" with the other dropped lessons.

### c. Otter, and also Chorus

The re-run finds Otter's facts again. Chorus is a different case that this round does not fix: its saved pages are 14 to 50 characters. `chorus.ai` now serves a 500-byte page that sends the reader on to ZoomInfo (a `meta refresh`), so there is nothing on it to read. The reader does not follow such a redirect, and following it would read another company's site, so nothing was changed. The new one-line note ("almost no text could be read from it, so nothing on it could be quoted") will say it on the page after a re-run; the note names no cause, because the cause differs (a script, or a redirect).

### d. What changed, US sample

Before: Avoma audience, Gong headline, Avoma headline ("advanced functionalities" to "advanced value"), Avoma free plan, Avoma trial. After: Avoma free plan ("now includes viewers instead of listeners"), Avoma trial, Avoma audience, Gong headline, Avoma headline last. India: plan name, free plan, trial, audience, headline. UK: two headlines. The brief's "What changed" card for the US sample now shows Avoma's free plan instead of Avoma's audience.

## The re-run (prepared, not run)

For the owner to type. It never runs by itself, and a test shows that it is capped:

```
npm run eval -- rerun61 --dry
```
sends nothing, reads nothing from the Internet, and prints the plan. Today it says: pages read again for Chorus and Otter Business; about 6 AI requests (at most 30); Claude about $0.08, at most **$0.60**. It also compares what the code alone makes of the saved US run with the published sample (same map, same changes, same prices).

```
RR_RERUN_GO=yes npm run eval -- rerun61
```
after the owner has typed "go RR-61". It reads Otter's and Chorus's pages again with the reader as it now is, asks Claude Sonnet 5.5 for their facts and checks (only for a competitor whose pages are then better), asks Claude Haiku 5.5 for the lessons and Sonnet 5.5 to check them, puts the report together, and writes it to `.cache/rerun61/us-meeting-notes.json` (git ignores it). Code refuses the next request that could pass $0.60 or 30 requests. It prints the tokens and dollars of every request and the groups, order and lessons before and after. **It publishes nothing.**

**Why the US sample only, and not all three.** The fixes that need the AI again are (b) and (c). No India or UK lesson is refused by the new rule and neither has a thin page. Putting those two reports together again from their saved runs would also bring back what RR-45 and RR-46 took out of the published files (four ClearTax GST prices, four Xero price changes): the dry run shows India's prices and UK's changes differ from the published ones. The fixes (a) and (d) are code on the report as it is shown, so all three samples have them already.

What the re-run does not make again: history, offer, how they sell, reviews and tags, battlecards. Otter's offer and selling rows will still rest on its saved (empty) pages.

## The footer, and the access code

- Every page ends with "Built by Chinmay Kashyap · Read the case study", the last words a link to https://chinmaykashyap.com/work/rival-radar/case-study. The home page has it in its own footer (it replaces "Rival Radar is a portfolio project by Chinmay Ramesh Kashyap"); every other page, the 404 page and the last error page have it under their content. It is not printed. Screenshots (desktop and phone) were looked at.
- "With the owner's access code" is now "With the access code (it is on Chinmay's CV, or ask at contact@chinmaykashyap.com)", on the home page and the start page.
- **The email address contact@chinmaykashyap.com is now in a public repository and on the live site**, as the brief asks.

## Checks

| Check | Result |
|---|---|
| `npm run verify` | tsc OK; lint 0 errors, 0 warnings; 111 files, 1,838 tests passed; build OK; bundle OK (180 files) |
| `npm run e2e` | 411 passed, 49 skipped on purpose, 2 failed; both looked at in RR-61b below |
| Words test | passes; rows 388 and 389 DRAFT, nothing else waiting |
| Pass bars | see the table below |

## Pass bars

| # | Bar | Result |
|---|---|---|
| 1 | Cause of (a) named; the rule follows the competitor's words; a test with the quote; no other competitor moves | Met, with the finding above (the critique does not reproduce; the cause is the rule's reading of the AI's sentence). `tests/audienceLevel.test.ts` (7 tests), groups unchanged in all three samples. |
| 2 | A repeat of a competitor's point is refused, with a reason; test with the two Gong lessons; others kept | Met. `tests/lessonPoints.test.ts` (10 tests), one integration test in `tests/lessons.test.ts`. Row 388. |
| 3 | Cause of (c) found by reading the saved run and the page; fixed if ours | Met. Ours; fixed for the reader; the published page is changed only by the re-run. `tests/pagesDrawnByScript.test.ts` (4 tests; one fails without the fix). One read of Otter's and Chorus's public pages, as the program reads them. |
| 4 | "What changed" ranked by code, with a test; samples not rewritten | Met. `tests/screen.test.ts` (5 new tests), `e2e/rr61.e2e.ts`. No sample file changed: the order is a rule of the view. |
| 5 | A re-run for the owner, dry run shown, not run | Met, narrowed to the US sample, and why. `tests/rerun61.test.ts` (7 tests). |
| 6 | Footer on every page; access-code sentence replaced; words test passes | Met. `e2e/rr61.e2e.ts`: six pages, desktop and phone, once each. |
| 7 | verify and e2e green; axe finds nothing new | verify green. e2e: 2 failed in the full run, settled in RR-61b below; the axe sweep passed. |
| 8 | No attribution line; noreply email; nothing from `private/`; no `.env`; no AI call | Met. |

## New wording

| Row | Words | Status |
|---|---|---|
| 388 | "it makes the same point as another lesson: it is about the same competitor and the same topic of reviews or comments as a lesson of the same kind that stands" | DRAFT |
| 389 | "{page}: almost no text could be read from it, so nothing on it could be quoted." | DRAFT |
| (footer) | "Built by Chinmay Kashyap · Read the case study" | approved by the reviewer (an AI), at the owner's request, 16 Dec 2026 |
| (access code) | "With the access code (it is on Chinmay's CV, or ask at contact@chinmaykashyap.com) you get a full report on 5 to 8 competitors ..." (two places) | approved by the reviewer (an AI), at the owner's request, 16 Dec 2026 |

## Questions for the reviewer

1. The critique of (a) could not be reproduced. If it was read from a screen, which view and which date?
2. Should the published US sample's second Gong lesson be removed by code now (as RR-46 did for other samples), without waiting for the re-run? The rule is tested on it.
3. Chorus's pages are redirect stubs. Do you want the reader to follow a `meta refresh` to another company's site? I did not.

## RR-61b: the two e2e failures (17 December 2026)

Decided by the reviewer (an AI), at the owner's request.

**1. The printed US report (`e2e/rr16.e2e.ts:51`).** I opened the published `us-meeting-notes` in print layout (the test's own method) and counted every word on paper, before and after, from the recorded baseline. The words that are no longer printed are exactly the sentence of Avoma's audience change (c046): *The description of who uses Avoma changed from "small and large organizations" to "large and small next generation modern organizations". Seen on 15 March 2025, then on 24 June 2025.* The words that are printed now and were not are exactly the sentence of Avoma's free plan change (c043), which "What changed" leads with since part d: *The free tier now includes viewers instead of listeners. Seen on 23 March 2025, then on 30 May 2025.* Checked by code: the lost words equal the words of c046 minus the words of c043, and the gained words equal c043 minus c046, with nothing left over on either side. **Nothing else is missing.** India and UK print the same words as before. Cause: the card shows one change, and a different one comes first now. The audience change is still in the report, in the Avoma entry and in "What changed" in full.

**2. Re-recorded.** `e2e/printed-words.json` holds the new words of the US sample; India and UK are unchanged. Recorded as approved by the reviewer (an AI), at the owner's request, 17 Dec 2026 (note at the top of `e2e/rr16.e2e.ts`). All 16 tests of `e2e/rr16.e2e.ts` on desktop pass.

**3. `e2e/intake.e2e.ts:384`, phone, dark.** Run alone, once: **passed** (11.4 s). In the full run it timed out at 30 s after 37.7 s, with the machine busy for 26 minutes. It is the same test that passed in light mode; I treat the failure as load, not a fault, but I ran it once, so this is not proof.

**4. Rows 388 and 389 of `docs/WORDS-TO-APPROVE.md`, word for word, for the reviewer to approve** (both DRAFT):

- Row 388, words: "it makes the same point as another lesson: it is about the same competitor and the same topic of reviews or comments as a lesson of the same kind that stands". Where shown: "Sources and limits, in the list of lessons that were not kept, after the lesson's own words: the reason when two lessons are about the same competitor and the same topic of its reviews or comments, though they cite other texts. The older reason ("every entry it cites is also cited by another lesson") is unchanged."
- Row 389, words: "{page}: almost no text could be read from it, so nothing on it could be quoted." Where shown: "Sources and limits, "What could not be read", under "Pages of {competitor}", when a page was read and held nothing but its title and description: a page that a script draws in the browser, or one that only sends the reader on to another address. {page} is "home page", "product page" or "pricing page"."

## RR-61c: rows 388 and 389 approved (17 December 2026)

By the reviewer (an AI, not the owner), at the owner's request. Row 388 was reworded to "it repeats a lesson that was kept: same competitor, same topic of reviews or comments"; row 389 is approved as written. The words quoted for row 388 above are the draft that the reviewer replaced. See `docs/DECISIONS.md`.
