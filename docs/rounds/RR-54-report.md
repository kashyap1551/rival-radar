# RR-54: a fresh tag test set: report

Branch `overnight-1216`. No AI call, no key, no tokens. Nothing was tuned: the tag step, its instructions and its models are untouched (`git diff` of the round under `src/lib/voice`, `src/lib/ai` and `src/lib/day0/prompts.ts` is empty).

## Pass bars

| # | Bar | Result |
|---|---|---|
| 1 | 40 texts, 20 of each source | **Pass.** 20 App Store reviews and 20 Hacker News comments. |
| 2 | None used before, no product from an earlier set | **Pass.** 1,133 numbers (every number of 7 digits or more in the saved samples, `day0/` and `docs/evals/`, which is more than the review and comment ids, on purpose) and 20 product names were excluded; 1 text was refused as used before. The 12 products are in no sample: Todoist, Trello, Asana, Calendly, Evernote, Notion, Miro, Slack, Airtable, Basecamp, Linear, Superhuman. |
| 3 | At least 8 products, none more than 6 texts | **Pass.** 12 products, 1 or 2 texts of each source (3 to 4 in all). |
| 4 | 40 to 600 characters, redacted | **Pass.** 1,705 texts were read; 432 were refused (too long 345, too short 72, a copy 14, used before 1). Every kept text went through `redact`. |
| 5 | The sheet shows what the step is shown (product's name, a review's stars) and no model tag, source name or date; shuffled | **Pass,** by test and by looking at the file. The first draft of this bar said "no product"; it was corrected before any code (see the round file). |
| 6 | Works with no server and no network, light and dark, phone and computer, keyboard | **Pass.** Opened by script on a computer (light) and a phone (dark): 40 cards, all answered, the file saved with the person's name, no sideways scroll, 0 requests outside the file. Controls are native radio buttons and check boxes with labels. |
| 7 | Nothing in the tag step changes | **Pass.** |
| 8 | `private/` is not committed | **Pass.** `git check-ignore` lists the three files; `git ls-files private` is empty. |
| 9 | `npm run verify` green | See the end of the night: it was run after this round's commit; the figure is in `docs/MORNING.md`. |
| 10 | No AI call and no key; the two feeds read once with the site's own clients | **Pass.** Hosts called: `hn.algolia.com` and `itunes.apple.com`. Two products had a feed problem (Slack's App Store search was unavailable; a few Hacker News searches timed out), which gave fewer texts for them; the set was still full. |

## What was made

- `private/tag-test-2.json`, `private/tag-labels-2.html` (the sheet) and `private/tag-labels-2.key.json` (the key). Not committed.
- Code, all tested with invented data (`tests/tagTestSet.test.ts`, 14 tests): `src/lib/tagtest/pick.ts` (the picking rule), `sheet.ts` (the sheet), `agree.ts` (agreement and kappa), `scripts/collectTagTest.ts` (read the feeds once), `scripts/agreeTagLabels.ts` (count the agreement of two label files).

## Choices made without the owner

- The owner's note of 2026-12-07 said there would be no more tag rounds. This round was asked for by the owner's queue of 16 December, so it was done; it changes nothing in the step.
- The sheet shows the product's name and a review's stars, because the tag step is shown both, and the question "is it about this product" cannot be answered without the name. It shows no source name, date or tag.
- The collection script reads two public feeds with no key. The rule "live calls only in day0, sample and eval" is about the site's own work and its tests; the owner's queue asked for the texts, so this one read was made, once, and is listed above.

What the owner must do is in `docs/MORNING.md`.
