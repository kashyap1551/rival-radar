# RR-46: same mistake elsewhere

Branch `rr-46-same-mistake`, from `rr-45-price-fit`. No AI call was made (0 tokens), nothing was merged.

## Status

DONE.

## What was looked for, and how

`npx tsx scripts/sameMistake.ts` reads every published sample with the saved run that made it, by code, with no network and no AI. It looks for:

- a price, fact, change or feature from another of the company's product lines;
- a price in another currency than the report's country;
- a price shown for another period than its words give.

The same list was also read through by eye, which found the items under "Seen, and left as it is".

## Found and fixed

| Sample | Claim | What it was | Now |
|---|---|---|---|
| India | c005, ClearTax GST, how it sells | "self-serve options like Self ITR Filing", from the income tax page | left out; how ClearTax sells is "unknown" |
| UK | c004, QuickBooks Self-Employed, headline change | the headline of intuit.com, the whole company's home page | left out, with the summary sentence that rested on it |
| UK | the pricing page of QuickBooks Self-Employed | accountants.intuit.com, tax software for accountants. No price was taken from it | new reports do not use such a page |

- **The cause for facts:** RR-45 asked only of prices whether the page was for the product. The rule now covers every fact, change and feature, for a product that is one named line of its company (`src/lib/facts/fit.ts`).
- **The cause for the pricing page:** it was taken from the home page's "pricing" link, whatever that led to (`src/lib/facts/pages.ts`). The pages step now sends the product's name, so this works for new readings and re-checks.
- **The US sample:** nothing from another product line.
- **Other currency:** none in any sample.
- **Another period:** none. Two prices rest on the page around their quote: KashFlow's £13.50 and £27.50 a month. The saved page puts "Monthly" above them.

## Seen, and left as it is (for Chinmay)

1. **Chorus, Hacker News.** Two of its three counted comments are about another product named Chorus (a storage tool). They are in the saved file and do not show on screen. A new report refuses them.
2. **Busy GST's entry price** is "Basic ₹11,000", and the quote says "for Non-GST Business". In a report about GST billing that is misleading.
3. **Zoho Books' audience** is read from zoho.com's German page. It is about Zoho Books.
4. **Open roles** are the whole company's (ClearTax's three include Tax), since a company has one careers page.
5. **One Zoho comment** counted under Zoho Books praises Zoho Invoice.

## Limits

- A product named only by its company can still take in another line's facts: there is no word to tell them apart.
- A quote that uses one of the product's common words ("self") would count as naming it.

## Checks

- `npm run verify`: passed. Types, lint (0 errors, 0 warnings), 1,706 tests in 98 files, build, bundle check.
- `npm run e2e`: 361 passed, 43 skipped, 2 failed. Both failures were the recorded printed words of the India and UK samples, which lost the two claims above. Both were recorded again (the US record is unchanged), and that test file then passed on both sizes (26 passed, 6 skipped). The full run was not repeated after that.
- New tests: `tests/otherLine.test.ts`. One count in `tests/discounts.test.ts` changed (the UK sample has one more "could not be read" line), and two expectations in `tests/priceFit.test.ts`, where RR-45 had expected ClearTax's filing line to stay.

## Pictures

`showcase/desktop-hero.png` (now "17 could not be read") and `showcase/phone.png` were made again. The other README pictures showed no change in what they say. `showcase/mockup.jpg` is hand made and still says "15 could not be read".

## Live runs

None. 0 tokens.

## New wording (DRAFT, rows 371 to 374 of `docs/WORDS-TO-APPROVE.md`)

- "neither its page nor its words name this product"
- "1 was left out: neither its page nor its words name this product." and "{n} were left out: neither their page nor their words name this product."
- "{count} {words} this product." (the same sentence, as the code puts it together)
- "pricing page: the one the site links to does not name this product, so it is not used."
