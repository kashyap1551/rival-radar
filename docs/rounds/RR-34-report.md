# RR-34 report: an approval sheet for the new words

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Branch `rr-34-approve-sheet`, started from `rr-33-calm-look` because RR-33 is not merged yet. Merge RR-33 first; this branch then shows only its own files.

## Status

Done. `npm run approve-sheet` writes `private/approve.html` (git-ignored), one self-contained file. It makes no request, reads no `.env*` file and calls no AI.

## Decide before merging

1. **Where the "sentence before and after" comes from.** The list in `docs/WORDS-TO-APPROVE.md` says in words where a sentence shows, but it does not say what stands next to it. The sheet takes the neighbours from the code: the string just before and just after it in the same source file, skipping strings no visitor reads and fragments of three letters or fewer. In `wording.ts` those are mostly the sentences of the same screen, but not always: "Close" is shown beside "Prices that changed", which is another screen's text. The sheet always prints the plain "Where it shows" line under each sentence, so a wrong neighbour cannot mislead. Say if you want the neighbours chosen by hand instead.
2. **The sheet is grouped by the headings of the word list**, not by page. This list has three headings. "Approve all {n} on this page" approves one heading's rows.
3. **The questions** come from the top block of `private/CASE-STUDY-SITE.md` (5 of them today). The sheet shows each question in bold with the "Changes:" line in grey, and an answer box. They sit at the end, after the sentences.

## How the owner opens it

`private/approve.html` (run `npm run approve-sheet` first; open the file in any browser).

## What it does

- Every row of the word list is a DRAFT row, because an approved row is taken out (RR-23). Today that is **15 rows** (283 to 297) in 3 parts, plus 5 questions.
- Each row: the sentence before in grey, the sentence in bold, the sentence after in grey, then its number, where it shows and the round that added it. Approve, Change (a box for the owner's own words; pressing the chosen button again takes it back).
- "Approve all {n} on this page" per part. It leaves a row that is marked Change alone.
- A bar fixed to the bottom: "{a} approved, {c} to change, {r} left", **Copy for the reviewer** and **Start over** (it asks first).
- The copied line, for example `RIVAL RADAR approved: 283-290, 292. Change: 291 "new words". Q1: yes, 3`. Numbers that follow each other run together. If a Change has no words yet, nothing is copied and the sheet says which number needs them. A question with no answer is left out.
- Ticks, words and answers are kept in the browser's local storage. A tick made for a sentence that has since changed is let go, and the sheet says how many. If the browser refuses to store, the sheet says so.
- Light and dark follow the computer. Buttons are 44 px high. On a phone the buttons share the row.

## Checks

- `npm run verify`: tsc OK, lint 0 warnings, 1539 tests passed in 85 files, build OK, bundle OK.
- `tests/approveSheet.test.ts` (14 tests): every DRAFT row is on the sheet once and nothing else is; a row taken out of the list is not on it, and no number up to 282 is; the neighbours; a row with no string in the code stops the sheet and names the row; the page asks for nothing outside itself (no link, image, import, url or address) and has one script; the buttons and the bar; the questions come last, each with a box; the questions are read from a document; the copied text for ranges, quotes, answers, a missing change, and out-of-order numbers; a saved tick is kept only for an unchanged sentence.
- `e2e/rr34.e2e.ts` (4 runs, desktop and phone): the file opened from disk; a tick, a change, "Approve all", an answer, a reload that keeps them, the copied line, Start over, no request outside the file; dark colours; no sideways scroll.
- I looked at the sheet in light and dark.
- Ran in this round: the new e2e file only. The full e2e was not re-run: no page of the site changed.

## Out of scope

- The site's own sheet reads built pages; this one reads the code and the saved record (`tests/fixtures/words-in-code.json`), because this product's words are strings in code and nothing is built or fetched.
- No way to write the owner's approvals back into the word list. The reviewer takes the pasted line and does that.
- The three-letter-neighbour rule and the fixed 170-character cut of a neighbour are plain choices, not measured.

## A failure that would surprise a junior engineer

The first version showed an empty grey box above the bar before anything was copied. The box has the `hidden` attribute, but a `display: block` rule in the sheet's own style beat it. The site's sheet has the same rule; I added `#out[hidden]{display:none}` here and did not touch that repo.

## Did we solve the right problem

Yes for the stated one: the owner approves in a sitting and sends one line. The weak point is the neighbouring sentences, which are the code's order and not always the screen's (decision 1). If he approves a row without needing the neighbours, nothing is lost.

## New wording

None for visitors. The sheet's own words are for the owner only and live in `scripts/approveSheet.ts`, which no visitor reads.

GitHub: left to the reviewer.
