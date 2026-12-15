# RR-49: the five things left as they were

Branch `rr-49-leftovers`, from `rr-48-diagram`. No AI call was made (0 tokens: `scripts/leftovers.ts` prints "Tokens used: 0"), nothing was merged.

## Status

DONE. Each item has a code rule and tests (`tests/leftovers.test.ts`, 21 tests). The saved samples were counted again by code from their saved runs; running the script again changes nothing.

## The five items

| # | The cause | The rule | What changed in the samples |
|---|---|---|---|
| 1 | Chorus: the samples were made before RR-14's rule, so comments about another product with the same name were counted (a storage tool, "Chorus and SlateDB"). | `src/lib/voice/about.ts`: a comment counts when it names the product's address, links to its site, names it beside a word of the idea, names it in full when the name has two words or more ("Zoho Books"), or stands in a thread whose title is about the product. | US: Chorus 3 comments counted down to 1 (the two storage-tool comments); Otter Business 13 down to 12 (a pasted help text about Google's Gemini that names Otter far down). Their counted sentences were written again. India and UK: none. |
| 2 | Busy GST's cheapest plan is "Basic ... for Non-GST Business ₹11,000". | `src/lib/brief/money.ts`: a plan whose own quote says "for non-" or "not for" is not an entry price; the next plan is, or "not found". | India: Busy GST's entry price on the market map and the brief is now ₹22,000 (Enterprise, period not stated), off the scale. The Basic plan stays in the prices view, as a true plan. Nothing in the file changed: entry prices are drawn on the screen. |
| 3 | Zoho Books' audience was read from zoho.com's German page, and nothing said so. | New optional `quoteLanguage` on a claim, set by code from the page's saved language; shown under the quote ("The quote is in German."), in the proof window and in the Markdown copy. | India: claim c006 (Zoho Books, who it is for), in each place it is shown. |
| 4 | Open roles are the company's, since a company has one careers page. | `src/lib/report/assemble.ts`: when roles were counted and the product is one named line of its company, a note says so. | India: ClearTax GST (3 roles) and Busy GST (9 roles). Otter Business's one role is not noted: Otter Business is Otter's own product. |
| 5 | A Zoho Invoice comment was counted under Zoho Books. | `src/lib/facts/fit.ts` `namesAnotherLine`: the company's name followed by a word that is not a common one and not this product's own names another product, and a comment that names another product and not this one is not about this one, links or not. | India: Zoho Books comments counted 7 down to 6 ("Zoho invoice is a good one"). |

Every comment set aside is listed by `npx tsx scripts/leftovers.ts`. All five changed comments were read by eye and are right.

## Why not more

The rule of item 1 was tried on every comment of the three samples first. A strict version (name beside a word of the idea) would have dropped real comments about Zoho Books, Xero and Gong, so the full-name rule was added; with it, only the three comments above change.

## Limits

- **Links and thread titles were never saved** (a link in a person's words may carry their name), so for the saved samples: a comment holding "[link removed]" is kept, since the link may be what named the product, and the thread rule cannot rescue a comment there. New reports use both.
- **The rule is blind to a product named only by its company.** "Gong" in "Gong.io" is written without ".io" and counted through the domain or a link; a one-word name like "Chorus" still needs a word of the idea beside it.
- **Item 5 is for a named line only.** It looks for the company's first word followed by another word. "Zoho support" (a comment about the company's help) is also treated as another product when it does not say "Zoho Books".
- **Item 2 reads the plan's own quote only.** It stops at "for non-" and "not for". "Free for nonprofits" is also skipped as an entry price, as a plan for another kind of customer.
- "1 Hacker News comments ... were tagged (only 1 text)" keeps the old fixed wording of the sentence; it was not made singular.
- A new optional field on a claim is an eighth beside the PRD's seven (docs/DECISIONS.md); old saved reports open as before.

## Checks

- `npm run verify`: tsc, lint (0 errors, 0 warnings), 99 test files and 1727 tests, build and bundle all passed.
- `npm run e2e`: 367 passed, 43 skipped, 0 failed (computer and phone).
- Printed words recorded again for the India and US samples (UK unchanged).
- README pictures: made again with the showcase script. `desktop-new.png` (the market map) and `proof.png` changed; their sentences still hold ("two prices on the scale and three beside it"). `mockup.jpg` is hand-made and was not touched.

## New wording (DRAFT, rows 375 to 377 of `docs/WORDS-TO-APPROVE.md`)

- 375: the counted sentence without its "By topic" part, when no topic is counted (fewer than 5 Hacker News comments).
- 376: "The quote is in {language}."
- 377: "These open roles are the whole company's: the careers page belongs to {company}, not to {product}."

## For Chinmay

1. Read rows 375 to 377.
2. The live site shows the old numbers until the reviewer (an AI) merges the stacked branches in order: 45, 46, 47, 48, 49.
