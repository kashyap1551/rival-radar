# RR-55 report: product or company?

Overnight queue of 16 December 2026, round 2 of 5. Branch `overnight-1216`. Written after the work.

## What was built

A price whose product is named only by its company ("Gong", "Avoma", "ClearTax") may be for any product of that company. When the company's pages name two or more products, and the page a price comes from (address, title, description) or the plan's name does not name the product, the pricing row carries `severalProducts: true` and the pricing view, the Markdown export and the print say, beside the price: "May cover several products: the page does not say which of the company's products these prices are for." The price stays. Code, not AI; nothing was read or asked again.

- Rule: `namedByCompany`, `productsNamed`, `sellsSeveral`, `mayCoverSeveral` in `src/lib/facts/fit.ts`.
- Report: `PricingRow.severalProducts` (types, saved-file schema; optional, so older files open as before), set in `assembleReport`.
- Words: `REPORT_VIEW.severalProducts` is **DRAFT, row 387** of `docs/WORDS-TO-APPROVE.md` (one sentence, shown in the view, the Markdown and the print).
- Saved reports: `src/lib/samples/severalProducts.ts` and `scripts/severalProducts.ts` (a dry run; `--write` rewrites).

## Two faults found while testing

1. The first version of the brand match consumed the brand word, so "Acme\nAcme Engage" lost "Acme Engage". It now looks ahead, and only words on one line count.
2. Menus and footers made a single-product company look like several ("Gong Academy", "Xero Central", "Avoma Bot"). A list of site words (academy, community, careers, central, help, partner, api and so on) is now left out. It is a list, so it can miss one; the effect of a miss is a mark on a price, which the reader can see and weigh.

## Pass bars

| # | Bar | Result |
|---|---|---|
| 1 | Marks: brand-named product, company naming two products, page not naming the product | Met. `tests/severalProducts.test.ts` (14 tests, ClearTax-style fixtures with invented pages). |
| 2 | Does not mark: one product; a named line ("ClearTax GST"); a page or plan naming the product | Met, same file. |
| 3 | `severalProducts` set or absent; older reports unchanged | Met. Assembly, saved file and read back, older file still opens. |
| 4 | Shown beside the price, in Markdown and print; DRAFT row | Met. e2e `e2e/rr55.e2e.ts` (desktop and phone); Markdown test. Print uses the same paragraph, which has no screen-only class. |
| 5 | Three samples put through the rule; listed; rewritten only if every mark is agreeable | Met by finding nothing to mark (below). No sample was rewritten. |
| 6 | No AI, no network; verify green; pricing e2e green | Met. verify: tsc OK, lint 0 warnings, 105 files, 1,774 tests, build, bundle. e2e `rr24`, `rr51`, `rr55`: 40 passed, 4 skipped. |

## The three samples (dry run from the saved runs, 0 tokens)

| Sample | Prices judged | Marked |
|---|---|---|
| US meeting notes | 6 (Fireflies AI 4, Avoma 2) | 0 |
| India GST billing | 8 | 0 |
| UK MTD bookkeeping | 5 | 0 |

Why none. In the India and UK samples every competitor's name has a word of its own ("ClearTax GST", "Zoho Books", "TallyPrime", "Xero Accounting"), so those are RR-45's case, and RR-45 already judged them. In the US sample, Gong's and Avoma's names are their company's. Avoma's pages name several things (Copilot, Bot), but its pricing page speaks of recording and transcription, which are words of the idea, so the page names the product. Fireflies' pages name one product. Gong keeps no price.

So the rule changes no published sample. The marks would show on a new report for a company like Gong whose pricing page says only "Plans".

## What this does not do

- It does not decide which product a price is for. It says the page does not.
- Product names are found from the page's own words after the brand. A company whose products have lower-case or non-Latin names would not be seen as selling several, and its prices would not be marked (the old behaviour).
- The live pages are not re-read; this is judged on what the run saved.

## Words (DRAFT)

Row 387: "May cover several products: the page does not say which of the company's products these prices are for."
