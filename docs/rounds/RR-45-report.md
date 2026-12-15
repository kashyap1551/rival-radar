# RR-45: a price that belongs to the idea

Branch `rr-45-price-fit`, from `main` after pull request #36. No AI call was made (0 tokens), no access code was typed, nothing was merged.

## Result

DONE. A price is now kept only when its page or its plan's name names the product the report is about. The India sample no longer shows ClearTax's income tax filing prices. The live site keeps showing them until this branch is merged and deployed.

## Why the wrong prices were kept

Seen in the saved run of the India sample:

1. ClearTax GST's check said "Product page not found; the home page is used."
2. The home page of cleartax.in sells income tax filing.
3. The pricing page was closed to our reader by robots.txt, so the home page was the only page read.
4. The facts step was given the name "ClearTax GST" and asked for every published plan. Neither the product nor the founder's idea is in what it is told.
5. Every code rule passed truthfully: the number, the plan's name and the quote are all on the page. No rule asked whether the price was for that product.

## The rule (`src/lib/facts/fit.ts`)

- A price is a plan, a free plan or free trial that states an amount, or a price that moved.
- "Its page" is the page's address, title and description. The whole text is not used: ClearTax's filing page has "GST" in its menu.
- The words looked for are the product's own ("GST" in "ClearTax GST"). When the name has no word of its own ("Avoma"), or only one naming a kind of software ("FreeAgent Accounting"), the words of the founder's idea are used too.
- The company's name and domain never count.
- For a product named only by its company, the company's own pricing page counts.
- A price left out is counted, and Sources and limits says why.

It runs in the facts step and on history's price changes. Saved reports are rebuilt by `scripts/priceFit.ts` from their saved pages, with no network and no AI; the script stops if removing a price would leave something resting on it.

## Every price that changed

**India, GST billing: 4 left out, all ClearTax GST, all from `https://cleartax.in/`.**

| Claim | Plan | Price | Now |
|---|---|---|---|
| c001 | Basic | ₹2,499 | left out |
| c002 | Premium | ₹3,799 | left out |
| c003 | Business Income > 50 L | ₹5,999 | left out |
| c004 | Year-Round Peace of mind | ₹14,999 | left out |

Unchanged in India: Zoho Books (₹0), TallyPrime (₹750, ₹2,250), Busy (₹11,000, ₹22,000) and myBillBook (₹291 a month, ₹333 and ₹570).

**US, meeting notes: none.** Fireflies ($0, $10, $18, $39) and Avoma ($39) stay.

**UK, bookkeeping: none.** FreeAgent (£0.00) and KashFlow (£13.50, £27.50, £97 and £178 a year) stay.

No sample holds a price change, so none was judged.

What else changed in the India sample: claims set aside 10 to 14; things that could not be read 15 to 16 ("Prices of ClearTax GST"); ClearTax GST is now "Judged on open roles only" (it was also called a challenger); and pricing says "Not found on the pages read: a price for this product". The market map shows ClearTax's price as not found.

## Checks

- `npm run verify`: passed. Types, lint (0 errors, 0 warnings), 1,692 tests in 97 files, build, bundle check.
- `npm run e2e`: passed. 363 passed, 43 skipped, 0 failed.
- The first browser run failed 13 tests. One was the India sample's recorded words, as expected (recorded again, India only). Twelve showed a real fault in the first version of the rule: a product named only by its company lost every price. The rule about the company's own pricing page fixed them; no test was changed for them.
- One expected line in `tests/players.test.ts` changed, for ClearTax's new role.
- New tests in `tests/priceFit.test.ts`, built from the ClearTax case.

## RR-44's live check, finished

Read only: every `/api/` address was blocked. Live site: https://rival-radar-olive.vercel.app, still on `main`.

**Links.** All 96 different addresses answered 200. None is broken.

- 43 answered on the first pass. The other 53 were web archive copies refused with 429 (too many requests). The refusals came from how the checking script asked: the same addresses asked with `curl`, one every few seconds, all answered 200.
- Three lead on to another address: two App Store pages add the app's name, and the archive's copy of tallysolutions.com of 7 December 2024 now leads to its copy of 12 December 2024.

**In-page links.** 264 targets on three pages of the India sample, all present.

**README on GitHub** (as merged, before this round): the repository page and its five pictures answered 200 with the right type, and each picture is byte for byte the one on `main`.

## Pictures

Made again from a local build with no keys, because the India sample changed: `showcase/desktop-hero.png` (now "16 could not be read"), `showcase/desktop-new.png`, `showcase/phone.png` and `rr-42/market-map-light.jpg`. `battlecard-light.jpg` and `proof.png` showed no change worth keeping and were left as they were.

## New wording (DRAFT, rows 366 to 370 of `docs/WORDS-TO-APPROVE.md`)

- "neither its page nor its plan's name says it is for this product"
- "1 was left out: neither its page nor its plan's name says it is for this product." and "{n} were left out: neither their page nor their plan's name says they are for this product."
- "Prices of {competitor}"
- "a price for this product"
- "{count} {words} for this product." (the same sentence, as the code puts it together)

## Limits and questions

1. **One ClearTax claim from the same page is still shown.** c005, under how it sells ("self-serve options like Self ITR Filing"), is about income tax filing. A price rule does not cover it. Should a home page that does not name the product stop being used as the product page, or should the rule cover every fact? Neither was done.
2. A real price can be left out when its page's address, title, description and plan's name use none of the words looked for.
3. A wrong price can still get in when a company with several lines is listed under one bare name and its pricing page is about another line, or when the idea's words are broad.
4. A free plan or trial that states no amount is not judged.
5. The facts step is still told only the company's name. A report whose facts were found before this change is not judged again.
6. `showcase/mockup.jpg` is hand made and was not made again. It shows no wrong price, but its screens still say "15 could not be read".
7. The run figures in the README are from the original runs and are unchanged.

GitHub: left to the reviewer. `rr-44-live-check` need not be merged: its report is copied onto this branch.
