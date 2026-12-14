# RR-17b report: billing changes, five more offers, honest "Challenger" and "Newcomer"

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** A change of billing near the price is left out, the five offer wordings are caught, the two labels say what they rest on, and the UK sample says what it left out. Branch `rr-17-offers`, not merged; it holds RR-17 and RR-17b. No AI call, 0 tokens, $0. No package installed.

## Decide before merging

**1. Billing is read only near the price.** The rule reads the two quotes, and up to 2 short notes just below the cited price ("billed annually", "per user per month"). "Billed annually" said anywhere else on a page (a switch or a heading above the plans, a footnote far below) is not read, so such a change can still show as a price cut. Reading further risks taking another plan's note for this one.

**2. A "Challenger" with two kinds shows the bare word.** I read "shown as is" that way. A leader in the same position reads "Leader, judged on …". If you meant "Challenger, judged on {what}", it is one line, and 4 sample labels change.

- Two kinds can be thin. QuickBooks is "Challenger" on a free trial (counted as "published prices", as for "Leader") and one listed feature.

**3. The line above the players is out of date.** It says "A role is the AI's reading of the evidence. It is shown only when it cites a claim or a counted number." One cited thing is no longer enough. I did not change approved words. DRAFT, if you want it: "A role is the AI's reading of the evidence. Where it rests on too little, the label says what it was judged on instead."

**4. One sentence in the UK sample says more than its counts (noticed, not changed).** "29 of the 50 recent App Store reviews tagged as negative, primarily citing bugs and ease-of-use issues." The 21 reviews about ease of use are of any tone, so the counts do not show that the negative ones cite it. The code checks the numbers of such a sentence, not its reading.

## What changed

- **Part A, records** (3bb494a): `docs/DECISIONS.md`, `docs/rounds/RR-17b.md`.
- **Part B, prices** (c7d6a09, c539f84): `src/lib/history/judge.ts`, `src/lib/history/types.ts`, `src/lib/report/assemble.ts`.
  - A price change is kept only when both sides are monthly, both annual, or neither says.
  - A yearly plan shown by the month on one side and by the year on the other is also left out ("$12 per month billed annually", then "$120 per year").
  - "Save 20% with annual billing" is about the other way to pay, so it does not make the price beside it annual. This keeps RR-17's part C.
  - "Today only", "this week only" and the like are offers, whatever billing stands beside them.
  - "N months free" is an offer, unless the words beside it name annual billing ("2 months free with annual billing"). "3 months free trial" is a trial.
- **Parts B3 and D, the samples** (c070061): `src/lib/samples/discounts.ts`, `public/samples/uk-mtd-bookkeeping.json`. The saved-report check now reads the billing rule and writes the "left out" line itself.
- **Part C, labels** (198f8f2): `src/lib/report/players.ts`, `src/app/wording.ts`, `e2e/intake.e2e.ts`.

### How the two labels are given (part C1)

**Challenger**

> The AI of the lessons step names the role; it is told to judge by plan breadth, price and how much customers say.
> Code asked only for a real competitor, a role word and one cited entry of any kind, so one count could carry it.

**Newcomer**

> The same AI step and the same demand of code; its instructions do not say what makes a product new.
> No step reads a launch or founding date, so nothing checks the age that the word claims.

So "Newcomer" is never shown. It reads "Judged on {what} only", or "Not enough evidence" when nothing cited counts.

### What the rules still get wrong

I ran these through them.

| Gets through | Left out, though it may be a true change |
|---|---|
| "£1.60 for 3 months (then £16)" | One copy says "per month" and the other says nothing |
| "£1.60 for 3 months, £16 from month 4" | A year's contract paid by the month |
| "£16. 3 months at £1.60" | A page that shows a monthly and a yearly price together |
| "$1 for 30 days", "Get 90 days free", "3 free months" | "Pay yearly, get 2 months free" |
| German billing words ("jährliche Abrechnung") | RR-17's right-hand column ("Save 20% annually" and so on) |

The right column leaves a change out, which RR-17's record 2 prefers to a false one.

## Before and after

### Per sample, from saved data only

| Sample | Price changes before | After | Other changes | "What could not be read" before | After |
|---|---|---|---|---|---|
| US | none | none | 5 kept, as before | 9 | 9 |
| India | none | none | 5 kept, as before | 15 | 15 |
| UK | none (4 Xero changes out since RR-16b) | none | 3 kept, as before | 21 | **22** |

The new UK line, as "Price changes of Xero Accounting": "4 were left out: their words show a discount or an offer, so it cannot be told whether the usual price changed." The 4 were counted from the saved run.

**The printed pages:** the UK sample prints the new line and stays at 21 pages. I printed it before and after: the only words that differ are the line's own. The US and India samples are unchanged (24 and 23 pages).

### Labels

| Sample | Competitor | Before this round | After |
|---|---|---|---|
| US | Gong.io | Leader, judged on App Store reviews and listed features | same |
| US | Chorus | Challenger | **Judged on App Store reviews only** |
| US | Fireflies AI | Challenger | same |
| US | Otter Business | Newcomer | **Judged on open roles and listed features only** |
| US | Avoma | Challenger | **Judged on published prices only** |
| India | ClearTax GST | Challenger | same |
| India | Zoho Books | Challenger | **Judged on App Store reviews only** |
| India | TallyPrime | Judged on published prices only | same |
| India | Busy GST | Challenger | **Judged on App Store reviews only** |
| India | myBillBook GST | Newcomer | **Judged on published prices only** |
| UK | QuickBooks Self-Employed | Challenger | same |
| UK | FreeAgent Accounting | Challenger | same |
| UK | Xero Accounting | Judged on App Store reviews only | same |
| UK | Sage Business Cloud Accounting | Not enough evidence | same |
| UK | KashFlow Accounting | Newcomer | **Judged on published prices only** |

Nothing else in the samples moved.

## New wording (DRAFT): all of RR-17 and RR-17b, for the owner

Beside a competitor's name:

1. "Leader, judged on {what}" (RR-17)
2. "Judged on {what} only" (RR-17; since RR-17b also where the AI said challenger or newcomer)
3. {what} is one or more of: "App Store reviews", "Hacker News comments", "open roles", "published prices", "listed features" (RR-17)

Under "What could not be read", as "Price changes of {competitor}" (RR-17):

4. "1 was left out: its words show a discount or an offer, so it cannot be told whether the usual price changed." (RR-17)
5. "{n} were left out: their words show a discount or an offer, so it cannot be told whether the usual price changed." (RR-17)
6. "1 was left out: its two copies do not name the same billing, so it cannot be told whether the price changed." (RR-17b)
7. "{n} were left out: the two copies of each do not name the same billing, so it cannot be told whether the price changed." (RR-17b)

On the run page, beside a change that was set aside:

8. "the two copies do not name the same billing, so it cannot be told whether the price changed" (RR-17b)

## Checks

- `npm run verify`: exit 0, 75 files, **1,501 tests** (1,486 before), lint 0 warnings.
- `npm run e2e`: exit 0, **206 passed**, 26 skipped.
- GitHub's checks: **green on c539f84** (verify, and the browser tests in about 14 minutes of the 25 allowed). This report was committed after that run.
- Break checks, each seen red and then restored:
  1. The billing comparison removed: 2 tests failed.
  2. The "for your first 30 days" pattern removed: 1 test failed.
  3. "Newcomer" put back (KashFlow among them): 3 tests failed.
- One older expectation changed on purpose: the Tally case from "Annual licence INR 9,000" to a one-month price was held back, and is now refused as a change of billing.

## Live runs

None. 0 tokens.

## Screenshots

`screenshots/rr-17b/` on the builder's computer (git-ignored): the list of players in each sample, desktop and phone. Nothing scrolls sideways.

## Questions

The four points under "Decide before merging".

## The 4D lines

- **Measured:** 5 of 5 offer wordings caught; 7 of 15 labels changed; 1 line added to the UK sample; 0 price changes moved; 1,501 tests.
- **Cut and why:** the wordings in the left column above (not in the round); reading billing words far from the price (they may belong to another plan); reading an age from a quote (no step is built to read one); any change to what the AI is told (no AI call this round).
- **Left for Deploy:** the reviewer's merge and the four points; the owner's approval of the DRAFT words.

## Closing

- **Out of scope:** the thinking steps and their switch; new reading or data; a line chart; the look.
- **A failure that would surprise a junior engineer:** my first billing rule passed its tests and still showed "$12 per month" to "$10 per month, 12-month commitment" as a price cut. It also read "annual accounts" in an accounting plan as yearly billing. Both were found by writing harder cases after the tests were green.
- **Did we solve the right problem?** For labels, yes. For prices, only in part: the rules read wordings one at a time, and the left column shows they will keep missing some. A surer way would be for the history step to record each price's period and billing as its own fields, checked against the quote. That is a change to what the AI is asked, so it needs a round with a live check.
