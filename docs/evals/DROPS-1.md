# DROPS-1: why the UK and India samples drop claims (RR-11, part B)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written by `npm run sample -- drops1` on 2026-12-07, from the saved runs only (`.cache/samples/`, git-ignored): **no AI call, no network, 0 tokens.** Counts and layout only: no page text and no claim sentence is copied here. A drop's id is the report, the step (F facts, H changes over time, O features, R open roles) and its number in the order of the competitors confirmed. Bar 2 of [SAMPLES-1](SAMPLES-1.md) is that at most 10% of the claims the AI wrote are dropped by our checks; a dropped claim is never shown.

## The rule for changing a rule, written before any change

From the round file of RR-11, part B2: **change a rule only when one change removes at least 3 drops AND a test on all saved full reports (US, UK, India, old and new) shows it adds no wrong fact back (FACTS-1's wrong-plan prices stay refused). Otherwise record each cause as a known limit.**

## In numbers

| Report | Written by the AI | Dropped | Refused by a rule of the code | Support check said no | Lines not found | Share | Bar 2 |
|---|---|---|---|---|---|---|---|
| GST billing for small shops (India) (newest run) | 98 | 10 | 4 | 4 | 2 | 10.2% | FAIL |
| Making Tax Digital bookkeeping (United Kingdom) (newest run) | 70 | 11 | 8 | 3 | 0 | 15.7% | FAIL |

| Cause | GST billing for small shops (India) | Making Tax Digital bookkeeping (United Kingdom) |
|---|---|---|
| The support check said the quote does not state the claim | 4: in-F1, in-F2, in-F3, in-O1 | 3: uk-F1, uk-O1, uk-F9 |
| The lines the AI named are not on one page | 2: in-F4, in-F8 | 0 |
| The plan's name that the AI gave is on the page but far from the price; a heading stands directly above the price | 3: in-F5, in-F6, in-F7 | 0 |
| A price change whose new price stands alone on its line, with no plan named | 1: in-H1 | 0 |
| A change whose two quotes do not show a change | 0 | 1: uk-H1 |
| The plan's name is a billing period or a word that the page repeats; an amount stands directly above the price | 0 | 2: uk-F2, uk-F3 |
| The plan's name that the AI gave is on no line of the page; a heading stands directly above the price | 0 | 4: uk-F4, uk-F5, uk-F6, uk-F7 |
| The quote is too short to prove the claim | 0 | 1: uk-F8 |

## Every drop of GST billing for small shops (India)

| Id | Competitor | Step | Cause | Rule that refused it, in words | Layout, in counts |
|---|---|---|---|---|---|
| in-F1 | ClearTax GST | Facts | the support check said no | the quote does not state it | claim 95 characters, quote 96 characters |
| in-F2 | ClearTax GST | Facts | the support check said no | the quote does not state it | claim 74 characters, quote 96 characters |
| in-F3 | Zoho Books | Facts | the support check said no | the quote does not state it | claim 59 characters, quote 19 characters |
| in-F4 | TallyPrime | Facts | lines not found | the lines it named are not on the pages | its first and last line are not on one page (the line numbers the AI gave are saved only in runs made since RR-12, so this run does not say which of the two ways it failed) |
| in-O1 | TallyPrime | Features | the support check said no | the quote does not state it | claim 101 characters, quote 18 characters |
| in-F5 | Busy GST | Facts | refused by the code | the plan's name is not in the quote | the AI's name is on 12 lines of 456, the nearest 73 up with 1 amount between; the line directly above the quote has 8 characters and no amount; a heading directly above: yes |
| in-F6 | Busy GST | Facts | refused by the code | the plan's name is not in the quote | the AI's name is on 1 line of 456, the nearest 153 up with 3 amounts between; the line directly above the quote has 5 characters and no amount; a heading directly above: yes |
| in-F7 | Busy GST | Facts | refused by the code | the plan's name is not in the quote | the AI's name is on 1 line of 456, the nearest 177 up with 4 amounts between; the line directly above the quote has 5 characters and no amount; a heading directly above: yes |
| in-F8 | myBillBook GST | Facts | lines not found | the lines it named are not on the pages | its first and last line are not on one page (the line numbers the AI gave are saved only in runs made since RR-12, so this run does not say which of the two ways it failed) |
| in-H1 | myBillBook GST | Changes over time | refused by the code | the plan's name is not in the quote | the AI's name is on 12 lines of 184, the nearest 6 up with 3 amounts between; the line directly above the quote has 5 characters and an amount; a heading directly above: no |

## Every drop of Making Tax Digital bookkeeping (United Kingdom)

| Id | Competitor | Step | Cause | Rule that refused it, in words | Layout, in counts |
|---|---|---|---|---|---|
| uk-F1 | QuickBooks Self-Employed | Facts | the support check said no | the quote does not state it | claim 74 characters, quote 28 characters |
| uk-H1 | QuickBooks Self-Employed | Changes over time | refused by the code | the two quotes do not show a change | the two quotes are 18 and 14 characters, and both stand on the saved page as it was read today: yes |
| uk-F2 | FreeAgent Accounting | Facts | refused by the code | the plan's name is not in the quote | the AI's name is on 46 lines of 845, the nearest 5 up with 4 amounts between; the line directly above the quote has 24 characters and an amount; a heading directly above: no |
| uk-F3 | FreeAgent Accounting | Facts | refused by the code | the plan's name is not in the quote | the AI's name is on 19 lines of 845, the nearest 5 up with 4 amounts between; the line directly above the quote has 24 characters and an amount; a heading directly above: no |
| uk-F4 | Xero Accounting | Facts | refused by the code | the plan's name is not in the quote | the AI's name is on no line of the page; the line directly above the quote has 4 characters and no amount; a heading directly above: yes |
| uk-F5 | Xero Accounting | Facts | refused by the code | the plan's name is not in the quote | the AI's name is on no line of the page; the line directly above the quote has 13 characters and no amount; a heading directly above: yes |
| uk-F6 | Xero Accounting | Facts | refused by the code | the plan's name is not in the quote | the AI's name is on no line of the page; the line directly above the quote has 8 characters and no amount; a heading directly above: yes |
| uk-F7 | Xero Accounting | Facts | refused by the code | the plan's name is not in the quote | the AI's name is on no line of the page; the line directly above the quote has 6 characters and no amount; a heading directly above: yes |
| uk-F8 | Xero Accounting | Facts | refused by the code | the quote is too short to prove it | claim 82 characters, quote 7 characters |
| uk-O1 | Xero Accounting | Features | the support check said no | the quote does not state it | claim 78 characters, quote 37 characters |
| uk-F9 | KashFlow Accounting | Facts | the support check said no | the quote does not state it | claim 65 characters, quote 35 characters |

## The causes, one by one

| Cause | Drops | The builder's reading | What is done |
|---|---|---|---|
| The support check said the quote does not state the claim | 7: in-F1, in-F2, in-F3, in-O1, uk-F1, uk-O1, uk-F9 | Right to refuse, read pair by pair. In each of the seven the builder read the claim and its quote in the saved run: the quote states less than the claim says (half of "self-serve and talk to sales", a trial but not "no card", one plan's allowance for "depending on the plan", a page title or a few words for a sentence of adjectives). This is a reading of seven pairs, not a test. | Known limit. A rule cannot change an AI's "no" without showing claims whose quote does not state them. |
| The lines the AI named are not on one page | 2: in-F4, in-F8 | Both are the same kind of claim ("both self-serve and talk to sales"). The line numbers the AI gave were not saved for a refused claim in these runs (they are, since RR-12), so which of the two ways it failed (a line past the pages, or two lines on two pages) is not known. | Known limit, two drops. A claim rests on one quote from one page, so a claim that needs two pages cannot be shown as it is. |
| The plan's name that the AI gave is on the page but far from the price; a heading stands directly above the price | 3: in-F5, in-F6, in-F7 | Right to refuse. These are three of the six wrong-plan prices of FACTS-1 (BUSY-1 has the layout): the AI's name is on the page, 73 to 177 lines away with other prices between, and the page's own name for the price stands directly above it. | Known limit (BUSY-1). Stays refused. |
| A price change whose new price stands alone on its line, with no plan named | 1: in-H1 | Right to refuse. The new price stands alone on its line, with an amount above it, and the word "plan" is on none of the three lines above it. | Known limit (BUSY-1). Stays refused. |
| A change whose two quotes do not show a change | 1: uk-H1 | Right to refuse when both quotes stand on the page as it is today (the layout says so in its row): the two "audiences" are two labels of one page, not a change from one to the other. | Known limit, one drop. |
| The plan's name is a billing period or a word that the page repeats; an amount stands directly above the price | 2: uk-F2, uk-F3 | Right to refuse as a plan claim. The claim's "plan" is a billing period (monthly, annual) of one plan, and the quote names no plan. The page sets that price by business type and billing period. | Known limit. Two drops of one page's layout; no rule is built for it. |
| The plan's name that the AI gave is on no line of the page; a heading stands directly above the price | 4: uk-F4, uk-F5, uk-F6, uk-F7 | Right to refuse. The page gives each of these prices its own name, one word on a line of its own directly above the price; the AI wrote other names, which are on no line of the page. A claim with the wrong plan's name is the fault FACTS-1 found. | Known limit. The only change that fixes it writes the name itself (see below) and is not built. |
| The quote is too short to prove the claim | 1: uk-F8 | Right to refuse. The AI cited a button's three words as the proof of a claim about self-serve plans and a trial. | Known limit, one drop. |

## The decision

**No rule is changed.** Every cause above is recorded as a known limit (`docs/HANDOFF.md`). The one change that removes three or more drops is tested in the next section; it fails the second half of the rule.

Read together: of the 21 drops, 7 are a wrong plan's name (the check refusing the fault FACTS-1 found), 7 are the support check finding that a quote states less than its claim, and the other 7 are each a layout that no rule fits (a billing period named as a plan, a price change with no plan named, claims whose lines are not on one page, a quote that is too short, and a "change" that is two labels of one page). Bar 2 counts all of them against the report, so it counts the AI's mistakes that our checks catch as well as rules that might be too strict. Whether it should count them apart is the reviewer's question; the bar was not changed.

## The one change that could remove three or more drops, tested on all saved full reports

The only change that removes three or more drops in the new UK and India reports is the one that **writes the plan's name itself**: when the plan's name that the AI gave is not near the price, take the heading directly above the price as the plan's name (a heading is a line of at most 60 characters with no amount in it; it is left out when a price stands directly above that heading, which is the layout where a name follows its price). The rules of RR-04 to RR-08 never do this: they accept a name only when the AI gave it and the page shows it near the price. The change is **not built**; it is measured here, so that the reviewer can decide.

| Report | Plan drops | Where the change would stand | Of those, FACTS-1's wrong-plan prices | Dropped now | Dropped if it were built | Share now | Share if built |
|---|---|---|---|---|---|---|---|
| Meeting notes for sales teams (United States) (first run, SAMPLES-1) | 5 | 2 | 0 | 9 of 60 | 7 of 60 | 15.0% | 11.7% |
| Meeting notes for sales teams (United States) (newest run) | 5 | 3 | 0 | 8 of 67 | 5 of 67 | 11.9% | 7.5% |
| GST billing for small shops (India) (first run, SAMPLES-1) | 1 | 1 | 1 | 3 of 77 | 2 of 77 | 3.9% | 2.6% |
| GST billing for small shops (India) (newest run) | 4 | 3 | 3 | 10 of 98 | 7 of 98 | 10.2% | 7.1% |
| Making Tax Digital bookkeeping (United Kingdom) (first run, SAMPLES-1) | 12 | 3 | 0 | 17 of 86 | 14 of 86 | 19.8% | 16.3% |
| Making Tax Digital bookkeeping (United Kingdom) (newest run) | 6 | 4 | 0 | 11 of 70 | 7 of 70 | 15.7% | 10.0% |

Across the 6 saved full reports the change would stand on 16 drops. **4 of them are prices that FACTS-1 refused because they sat on the wrong plan (3 distinct prices of its six)** (docs/evals/FACTS-2-results.md, "The 6 prices on the wrong plan that FACTS-1 rightly refused"): the change would show them again, under the page's own name for the plan instead of the AI's. The rule above says those prices stay refused, so the second half of the rule fails and **no rule is changed**. The first half holds for the new reports (it would stand on at least 3 drops in the UK and in India), so this is a choice for the reviewer and not a fault of the test.

## Bar 2, before and after, for every saved full report

No rule was changed, so the bar after is the bar before. The last two columns show what the change above would have given, and are not a result.

| Report | Written | Dropped before | Share before | Bar before | Dropped after | Share after | Bar after | Share if the change above were built |
|---|---|---|---|---|---|---|---|---|
| Meeting notes for sales teams (United States) (first run, SAMPLES-1) | 60 | 9 | 15.0% | FAIL | 9 | 15.0% | FAIL | 11.7% |
| Meeting notes for sales teams (United States) (newest run) | 67 | 8 | 11.9% | FAIL | 8 | 11.9% | FAIL | 7.5% |
| GST billing for small shops (India) (first run, SAMPLES-1) | 77 | 3 | 3.9% | pass | 3 | 3.9% | pass | 2.6% |
| GST billing for small shops (India) (newest run) | 98 | 10 | 10.2% | FAIL | 10 | 10.2% | FAIL | 7.1% |
| Making Tax Digital bookkeeping (United Kingdom) (first run, SAMPLES-1) | 86 | 17 | 19.8% | FAIL | 17 | 19.8% | FAIL | 16.3% |
| Making Tax Digital bookkeeping (United Kingdom) (newest run) | 70 | 11 | 15.7% | FAIL | 11 | 15.7% | FAIL | 10.0% |

## Bar 2 as two numbers, for every saved full report (RR-12)

From RR-12 on, bar 2 is reported as two numbers, so that a rule that is too strict is not hidden by one that is right: the claims **refused by the plan rules** (the plan a claim names is not in its quote, or a plan claim names none; the same two reasons in the facts step and in the history step), and **every other drop** (the other rules of the code, the support check's "no", and claims set aside when the evidence was checked again). The bar is the share of all of them and has not changed.

| Report | Written | Refused by the plan rules | Share | Every other drop | Share | All dropped | Share | Bar 2 |
|---|---|---|---|---|---|---|---|---|
| Meeting notes for sales teams (United States) (first run, SAMPLES-1) | 60 | 5 | 8.3% | 4 | 6.7% | 9 | 15.0% | FAIL |
| Meeting notes for sales teams (United States) (newest run) | 67 | 5 | 7.5% | 3 | 4.5% | 8 | 11.9% | FAIL |
| GST billing for small shops (India) (first run, SAMPLES-1) | 77 | 1 | 1.3% | 2 | 2.6% | 3 | 3.9% | pass |
| GST billing for small shops (India) (newest run) | 98 | 4 | 4.1% | 6 | 6.1% | 10 | 10.2% | FAIL |
| Making Tax Digital bookkeeping (United Kingdom) (first run, SAMPLES-1) | 86 | 12 | 14.0% | 5 | 5.8% | 17 | 19.8% | FAIL |
| Making Tax Digital bookkeeping (United Kingdom) (newest run) | 70 | 6 | 8.6% | 5 | 7.1% | 11 | 15.7% | FAIL |

For the new UK and India reports, the plan rules refused 10 of the 21 drops listed above. The reading of "The causes, one by one" is that 7 of them are a wrong plan's name (the fault FACTS-1 found, rightly refused); the other 3 are layouts that no rule fits (a billing period named as a plan, a price change whose new price stands alone on its line), which the same two reasons refuse too. The count by code is the first number; the reading is the builder's.

## What this cannot show

- **Whether the change would be right on the other saved reports.** The test counts FACTS-1's six prices by code. For the rest it cannot tell, without reading the page, whether the heading above a price is that price's plan. The builder read the pages around the four Xero quotes (the UK's uk-F4 to uk-F7): in each the heading is the page's own name for that price. The other drops the change would touch (the US reports' Avoma claims, the SAMPLES-1 UK report's Xero claims) were not read.
- **The first runs.** The rows marked "first run, SAMPLES-1" were made before the fixes of RR-07 to RR-09, so they are not what the code does today; they are shown because the round asks for old and new.
- **The two claims whose lines were not found.** The lines the AI named were not saved for a refused claim in these runs, which were made before RR-12; since RR-12 they are saved on the record (`cited`), so a later check can tell a line past the pages from two lines on two pages.
- **Why the support check said no, beyond a reading.** It is an AI's answer on a small model; the seven pairs were read by the builder, not tested.
