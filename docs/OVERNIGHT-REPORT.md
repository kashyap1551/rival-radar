# Overnight report, 15 December 2026

Four rounds were queued. All four are done and pushed. Nothing was merged, no branch was deleted, no force-push was made, no paid AI call was made (every script printed "Tokens used: 0"), no `.env*` file was read, and the access code was not typed. The Mac went to sleep at about 03:15 and the work was picked up again; nothing was lost.

## The rounds

| Round | Done? | Branch and last commit | Report |
|---|---|---|---|
| RR-45, a price that belongs to the idea (and the rest of RR-44's live check) | Done | `rr-45-price-fit`, f3f98aa | [RR-45-report.md](rounds/RR-45-report.md) |
| RR-46, same mistake elsewhere | Done | `rr-46-same-mistake`, ab1d0ca | [RR-46-report.md](rounds/RR-46-report.md) |
| RR-47, every page checked | Done | `rr-47-axe`, 9c53fac | [RR-47-report.md](rounds/RR-47-report.md) |
| RR-48, how it works, drawn | Done, but the chart was not drawn by a renderer | `rr-48-diagram`, cebe7d2 | [RR-48-report.md](rounds/RR-48-report.md) |

Each branch was made from the one before it. **Merge them in order**: 45, 46, 47, 48. `rr-44-live-check` need not be merged; its report is on the RR-45 branch.

## What each one found

- **RR-45.** ClearTax GST's four prices came from cleartax.in's income tax filing page. A price is now kept only when its page or plan name names the product. India's sample lost those four prices. All 96 links of the India sample answer 200 in the end (53 archive copies needed a second try by another route; 3 redirect). The README and its 5 pictures are on GitHub.
- **RR-46.** The same mistake, checked in every saved sample by code. India lost one claim (ClearTax's "how it sells", read from the income tax page); UK lost one (a QuickBooks headline change read from intuit.com's home page) and the summary sentence that rested on it; US none. No wrong currency, no yearly price shown as monthly. The rule now covers every fact, change and feature of a product that is one named line of its company, and a pricing page that another host's link leads to is not used if it does not name the product.
- **RR-47.** Axe found no serious finding and no colour-contrast finding on any page or sample view, in light or dark, on a computer or phone. It found two moderate kinds, both fixed: no level-one heading on every view of a report except the brief, and two landmarks of one name on the brief. 190 scans now find nothing. The check shared by other browser tests now fails on moderate findings too.
- **RR-48.** A chart of how a report is made, in the README, with 11 AI steps (each marked Claude or Groq) and the code checks after them.

## Checks at the end

- RR-45: 1692 tests, e2e 363 passed, 43 skipped, 0 failed.
- RR-46: 1706 tests; e2e 361 passed, 2 failed (the printed-words record, expected and re-recorded; those two files were then run again and passed, but the whole suite was not run again after that).
- RR-47: 1706 tests; e2e 367 passed, 43 skipped, 0 failed.
- RR-48: 1706 tests; only the README changed, so e2e was not run again.

## What Chinmay must decide or do

1. **Look at the chart in the README on GitHub** (RR-48). It was only read by a script, not drawn: the one try to draw it from the web in a browser was refused, and no other way was tried. If it shows an error box, tell the builder. Also: the README is now exactly 120 lines, the most its test allows, so the chart is in 9 long lines. A longer README needs the owner's test changed.
2. **Words waiting:** rows 366 to 374 of [WORDS-TO-APPROVE.md](WORDS-TO-APPROVE.md) (RR-45 and RR-46). No new row from RR-47 or RR-48. The README sentence and chart labels of RR-48 are DRAFT in its report.
3. **The "builder's overnight choices"** are listed in [DECISIONS.md](DECISIONS.md) under "Overnight run", RR-46, RR-47 and RR-48. The ones that matter most:
   - the rule for "named line" (RR-46) does not protect a product named only by its company ("Gong", "Xero Accounting");
   - Busy GST's "Basic ₹11,000 for Non-GST Business" is still shown as its entry price;
   - Hacker News comments in the saved samples were not recounted: two of Chorus's three counted comments are about another product called Chorus (hidden on screen, in the file);
   - the level-one heading RR-47 added is the small startup line, not a big visible title.
4. **Seen and left:** KashFlow's two monthly prices have no period in their quotes (the page says "Monthly"); Zoho Books' audience is read from a German page; open roles are the whole company's; one Zoho Invoice comment is counted under Zoho Books; accountants.intuit.com is still listed among the UK sample's sources (as a record, no price taken); `mockup.jpg` in the README pictures is hand-made and still says "15 could not be read" (the sample now says 17).
5. **The live site shows the old data** (ClearTax's prices, and the other two claims) until the reviewer, an AI, merges and the site is deployed.
6. Not done by this run, and still open from before: the owner's paid test of the thinking steps, and the case study approval (see [HANDOFF.md](HANDOFF.md)).
