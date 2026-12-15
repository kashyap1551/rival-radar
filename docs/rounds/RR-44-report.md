# RR-44: read-only check of the live site, after pull request #36

Branch `rr-44-live-check`. **Stopped before it was finished**, because the session was closing. Read only: no AI, no access code, and every `/api/` address was blocked (none was called).

## Seen on https://rival-radar-olive.vercel.app (14 December 2026)

The samples page and the India sample's brief, battlecards and market map, at 1280 by 800 and 390 by 844:

- All eight pages answered 200. No console error or warning, no failed request, and no in-page link without its target (claim links were tried by pressing, below).
- On both sizes: the samples page opened the India sample; the Battlecards and Market map tabs worked from the brief; a claim's link on the brief, battlecards and map opened its proof. On the phone the menu opened.
- The pages have no picture elements, so there was no picture to be broken.
- The first claim on the battlecards is ClearTax's "Basic plan ₹2,499", which looks like an income tax filing price, not GST billing (see `SHOWCASE-1-report.md`). It is on the live site.

## Not done

- The 96 different links found on these pages were **not opened**, so no broken or working link is claimed.
- The README and its pictures on GitHub were not checked after the merge.
- The screenshots were not looked at.
- It is not confirmed that Vercel finished a new deployment for this merge. The merge changed no page or sample data.

GitHub: left to the reviewer.

## Finished in RR-45 (15 December 2026)

The links and the README on GitHub were checked in the next round; see [RR-45-report.md](RR-45-report.md), "RR-44's live check, finished". The ClearTax price is fixed there too. The screenshots from this round were still not looked at.
