# RR-17 report: introductory offers, annual-billing savings, and an honest "leader" label

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** The seven wordings are caught, a saving for annual billing no longer hides a change of the monthly price, and "Leader" now says what it rests on. No sample file changed; three labels did. Branch `rr-17-offers`, not merged. No AI call, 0 tokens, $0. No package installed.

## Decide before merging

**1. A false price cut can still be shown.** A page that said "$12 per month" and later says "$10 per month billed annually" is kept as a cut from $12 to $10. The plan did not get cheaper: the page shows another way to pay.

- Without the word "save", this was so before this round too.
- With "(save 20%)" beside it, RR-16b refused it, and this round keeps it again.
- I did not fix it, as the round did not ask for a rule that compares how the two copies bill. **My suggestion:** leave the change out when only one of the two quotes says its price is billed annually.

**2. How "Leader" was decided, and what I added.**

> The AI of the lessons step names the role; it is told to judge by plan breadth, price and how much customers say.
> Code asked only for a real competitor, one of three role words and one cited entry of any kind, so one count could carry "leader".

So the rule did not "already need" two signals anywhere. I added that need: "Leader" is shown only when what it cites about that competitor is of two or more kinds (what customers say, open roles, published prices, listed features). App Store reviews and Hacker News comments are one kind. Audience and promise lines are not counted.

- If you meant that "Leader" should go everywhere, say so: only the US label (Gong.io) would change.
- Two kinds is still thin. Nothing compares Gong.io's reviews or features with another company's.
- I did not write "Most App Store reviews". The counts cannot show "most": at most 100 reviews are read for a competitor, and in the UK only Xero's app was found. The label says "Judged on … only" instead.

**3. The UK sample does not say that four changes were left out.** Your record 2 asks for that under "What could not be read". New reports now say it. I did not add the line to the sample, as the round names no such change (it would also turn "21 things could not be read" into 22). Say if you want it.

## What changed

- **Part A, records** (a0f6174): `docs/DECISIONS.md`, `docs/rounds/RR-17.md`.
- **Part B, introductory offers** (82578ac): `src/lib/history/judge.ts`. Four of the seven wordings were getting through: "for 3 months, then", "for your first 3 months", "Half price" and "First month free". The other three were already caught.
  - "£1.60 for 3 months, then £16" needs a price on both sides. So "₹750 for one month" stays a price, and "Free for 14 days, then $12" stays a trial.
- **Part C, annual billing** (217623f): `judge.ts`, `src/lib/report/assemble.ts`.
  - A saving is let through only when the words beside it name the billing: "with annual billing", "on annual plans", "when you pay yearly", "Billed annually (save …)".
  - Any other "save" is still a promotion. So is a saving over a few months, whatever billing stands before it.
  - A price change left out as a discount is now listed under "What could not be read" (record 2).
- **Part D, the label** (ed47746): `src/lib/report/players.ts` (new), `ReportView.tsx`, `markdown.ts`, `wording.ts`. The label is worked out when the report is shown, so saved and older reports get it too. The saved role is unchanged.

### What the discount rule still gets wrong

I ran these through it.

| Gets through as a plain price | Refused, though it may be a plain price |
|---|---|
| "$1 for your first 30 days" | "Save 20% annually", "Save 20% yearly" |
| "3 months free" | "Annual plans save 20%" |
| "£1.60 for 3 months, £16 after" | "Monthly Annually Save 20%" (a switch on the page) |
| "£16, first 3 months £1.60" | "20% off annual plans" |
| "Billed annually, save 50% today only" | |

The right column leaves a true change out, which record 2 prefers to a false one.

## Before and after

### Price changes, from saved data only

| Sample | Price change | Before this round | After | Why |
|---|---|---|---|---|
| US | none in the saved report | none | none | |
| India | none in the saved report | none | none | |
| UK | Xero Ignite, £1.60 to £16 | dropped (RR-16b) | dropped | older copy: "Usually £16 Now £1.60", "Save £43.20 over 3 months" |
| UK | Xero Grow, £3.30 to £33 | dropped | dropped | "Usually £33 Now £3.30", "Save £89.10 over 3 months" |
| UK | Xero Comprehensive, £4.70 to £47 | dropped | dropped | "Usually £47 Now £4.70", "Save £126.90 over 3 months" |
| UK | Xero Ultimate, £5.90 to £59 | dropped | dropped | "Usually £59 Now £5.90", "Save £159.30 over 3 months" |

No change comes back: none of the four older copies speaks of annual billing. The four were read from the UK file as it was before RR-16b. A saved report does not hold the changes refused while it was made, so no other change could come back. Nothing else moved.

### "Leader" labels

| Sample | Competitor | Before | After | What the role cites |
|---|---|---|---|---|
| US | Gong.io | Leader | Leader, judged on App Store reviews and listed features | audience, promise, an integrations feature, a count of reviews |
| India | TallyPrime | Leader | Judged on published prices only | audience, two plan prices |
| UK | Xero Accounting | Leader | Judged on App Store reviews only | one count of reviews |

Every other label is as before. The list of players is not printed, so the printed pages did not change.

## New wording (DRAFT)

Beside a competitor's name, where the AI called it the leader:

- "Leader, judged on {what}"
- "Judged on {what} only"
- {what} is one or more of: "App Store reviews", "Hacker News comments", "open roles", "published prices", "listed features"

Under "What could not be read", as "Price changes of {competitor}":

- "1 was left out: its words show a discount or an offer, so it cannot be told whether the usual price changed."
- "{n} were left out: their words show a discount or an offer, so it cannot be told whether the usual price changed."

## Checks

- `npm run verify`: exit 0, 75 files, **1,486 tests** (1,473 before), lint 0 warnings.
- `npm run e2e`: exit 0, **206 passed**, 26 skipped. The first run failed 4 (one test, in 4 screen settings): it expected "Leader" for an invented competitor whose role cites one plan price. I changed the expectation.
- GitHub's checks: **green on ed47746** (verify, and the browser tests in about 16 minutes of the 25 allowed). This report was committed after that run.
- Break checks, each seen red and then restored:
  1. The "for 3 months, then" pattern removed: 1 test failed.
  2. The annual-billing exception removed: 2 tests failed, one of them a real change from $10 to $12.
  3. "Leader" put back on one kind of thing: 3 tests failed.
- Two older expectations changed on purpose: "Save 20% with annual billing" is no longer in RR-16b's list of promotions, and the Markdown snapshot has the new label.

## Live runs

None. 0 tokens.

## Screenshots

`screenshots/rr-17/` on the builder's computer (git-ignored): the list of players in each sample, desktop and phone. The longest label wraps to two lines on a phone, and nothing scrolls sideways.

## Questions

The three points under "Decide before merging".

## The 4D lines

- **Measured:** 4 of the 7 wordings newly caught; 4 UK price changes still out, 0 back; 3 labels changed; 1,486 tests.
- **Cut and why:** "Most App Store reviews" (the counts cannot show it); other offer wordings (not in the round, and "months free" is often an annual saving); any change to what the AI is told (no AI call this round).
- **Left for Deploy:** the reviewer's merge and the three points; the owner's approval of the DRAFT words.

## Closing

- **Out of scope:** the thinking steps and their switch; new reading or data; a line chart; the "Challenger" and "Newcomer" labels.
- **A failure that would surprise a junior engineer:** my first browser run reported "exit code 0" with 4 tests failed. The command's last step wrote the code to a log, and that step succeeded.
- **Did we solve the right problem?** For these wordings and for "Leader", yes. But "Newcomer" has the same weakness and a worse one: no step reads how old a product is. In the UK sample KashFlow is "Newcomer", and nothing it cites says anything about age.
