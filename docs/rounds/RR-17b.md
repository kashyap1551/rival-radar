# RR-17b — Finish RR-17: a change in how a plan bills is not a price cut, offers that still get through, honest "Challenger" and "Newcomer"

Written by the reviewer, 2026-12-08. **Stay on `rr-17-offers`** (RR-17 is not merged; both go in together). **No AI call and no network call.** No package installed. Never read `.env*`, never set `RR_OPENROUTER_GO` or `THINKING_PROVIDER`. Commit by named files, messages starting "RR-17b", no Co-Authored-By line. Push; do not merge. New sentences a user will see are DRAFT.

**Done when:** a page that only changes how a plan bills shows no price change; the five offer wordings RR-17's report found getting through are caught; "Challenger" and "Newcomer" say what they rest on, as "Leader" does; the UK sample says what it left out; the samples change only where this round says, each change listed; `npm run verify` and `npm run e2e` exit 0; GitHub's checks are green; the report is written.

## A. Records (one dated line each in `docs/DECISIONS.md`)

1. **The reviewer's answers to RR-17's three points:**
   1. Yes, leave a change out when the two copies bill differently (your suggestion, widened in part B).
   2. The "Leader" rule as built is accepted. "Most App Store reviews" was rightly not written: the counts cannot show "most". "Leader" stays where what it cites is of two or more kinds.
   3. Yes, the UK sample gets the line. A published sample follows record 2 as new reports do, even if "21 things could not be read" becomes 22.
2. **RR-17's new words stay DRAFT** until the owner approves them, with this round's.

## B. Prices (tests first)

1. **Billing that differs.** A price change is kept only when both copies name the same billing: both monthly, both billed annually or yearly, or neither says. Otherwise it is left out and listed under "What could not be read" (DRAFT words, in the style of RR-17's).
   - Tests, both directions and with `£`, `$`, `€`, `₹`:
     - "$12 per month" then "$10 per month billed annually": left out.
     - "$12 per month billed annually" then "$10 per month billed annually": kept.
     - "$12 per month" then "$10 per month": kept.
     - "€120 per year" then "€100 per year": kept.
     - "£12/mo" then "£10/mo, billed yearly": left out.
2. **Offers that still get through.** RR-17's report found these taken as plain prices. Each becomes a promotion, with a test:
   - "$1 for your first 30 days"
   - "3 months free"
   - "£1.60 for 3 months, £16 after"
   - "£16, first 3 months £1.60"
   - "Billed annually, save 50% today only"
   - Every case caught today stays caught. RR-17's right-hand column (refused, though it may be a plain price) stays refused: record 2 of RR-17.
3. **Apply to the three samples** from saved data only, as RR-16b did. **Before and after, per sample**, in a table. If anything moves beyond this part and part D, stop and say so.

## C. "Challenger" and "Newcomer"

1. Find how each label is given and what it rests on. Write it in the report in two lines each.
2. Use the same rule as "Leader":
   - "Challenger" is shown as is only when what it cites is of two or more kinds. Otherwise it reads "Judged on {what} only".
   - "Newcomer" claims an age. It is shown as is only when something cited speaks of age, such as a launch or founding date read from a source. If no step reads an age, it is never shown as is: it reads "Judged on {what} only".
3. Tests for each case. The samples' labels before and after go in the report (KashFlow in the UK sample among them).

## D. The UK sample

Add the line for its four left-out Xero price changes under "What could not be read", from saved data, in RR-17's words. Say whether the printed pages change.

## E. Checks
- Break checks (each seen red, then restored):
  1. Undo the billing comparison.
  2. Undo the "for your first 30 days" pattern.
  3. Put "Newcomer" back on KashFlow.
- `npm run verify` and `npm run e2e` exit 0. Push, then wait for GitHub's checks to pass.

## F. Report (`docs/rounds/RR-17b-report.md`) and handoff
- Decide before merging; what changed; the before-and-after tables; every DRAFT word of RR-17 and RR-17b in one list for the owner.
- **The 4D lines:** Measured, Cut and why, Left for Deploy.
- **Closing:** out of scope; a failure that would surprise a junior engineer; did we solve the right problem.
- Update `docs/HANDOFF.md`. The owner's paid test of the thinking steps (`thinking1`) is still open.

## Not in this round
The thinking steps and their switch; any new reading or data; a line chart; the look (a later round).
