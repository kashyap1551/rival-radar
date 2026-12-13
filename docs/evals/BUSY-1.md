# Busy's prices: where the plan's name stands (RR-09, part C)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Read from the saved India run of RR-08 (`.cache/samples/in-gst-billing.json`) only. **No AI call, no network, 0 tokens.** Counts and layout only: no page text beyond what an earlier results file already quotes (the one quote in this file, "Billing, Accounting & Complete GST ₹16,500", is in `docs/rounds/RR-08-report.md`). The counts come from `npm run sample -- plan-layout` (`src/lib/samples/layout.ts`, with tests on an invented page), which can be run again at any time.

## The question

SAMPLES-3's India bar 2 missed by a hair (10 of 98, 10.2%, against 10%). Four of the 10 drops are "the plan's name is not in the quote": three of Busy's prices and one myBillBook price change. RR-08 B2 lets the facts step accept a plan's name that stands as a heading up to 3 lines above the price, with no amount and no other plan's name or price between. Why did that rule not stand for these four?

## What the saved pages show

| Competitor | Where refused | Plan, as the AI named it | Quote at lines of the page | Where the plan's name stands |
|---|---|---|---|---|
| Busy GST | facts | Smart | 126-127 of 456 | on 12 lines of the page; **nearest above: 73 lines up**, with 1 other amount between it and the quote; nearest below: 102 lines down. The line directly above the quote has 8 characters and no amount |
| Busy GST | facts | Mobile Accounting (non-GST) | 206-207 of 456 | on **1 line** of the page, **153 lines above** the quote, with 3 other amounts between. The line directly above the quote has 5 characters and no amount |
| Busy GST | facts | Mobile Accounting (complete GST) | 230-231 of 456 | the same single line, **177 lines above** the quote, with 4 other amounts between. The line directly above the quote has 5 characters and no amount |
| myBillBook GST | history (the new price) | the older side says "basic plan"; the new side names none | 28 of 184 | the new price stands **alone on its own 11-character line**; the line above it has 5 characters and an amount, and the word "plan" is on none of the three lines above it (it stands on 12 lines of the page, the nearest 6 lines up, with 3 other amounts between) |

The Busy pricing page has 456 lines, 14 of which hold an amount of money. In each of the three Busy prices the quote is two lines: a line that says what the price covers, then the price on a line of its own. Directly above them stands a short line of 5 to 8 characters that is not the plan's name as the AI gave it and is not the name of either plan that was kept for Busy. The names the AI used ("Smart", "Mobile Accounting") stand far away, in other parts of the page, with other prices in between. Both "Mobile Accounting" prices point at the same single line of the page, 153 and 177 lines up: one name cannot be the heading of two different prices.

## The reading

**The heading rule does not stand for these four because the page does not put the name near the price**, not because the rule is too strict. The name is 73, 153 and 177 lines away with other prices in between (Busy), or not near it at all (myBillBook). That is the layout the rule exists to refuse: a name and a price that appear on the same page but are not shown together (FACTS-1: 6 wrong-plan prices, none of which is kept now).

## The decision (the builder's, written in the report for the reviewer)

**Known limit; the plan rule is not changed.** The round says to change the rule only if one rule fixes these drops *and* a test on all three saved reports shows it removes them and adds no new drop elsewhere. No such rule is built, because none that fixes these four is a rule about where a name stands:

- *Widen the distance, or accept the name anywhere on the page:* it would take the name 73 to 177 lines away with other prices between, and the same single line for two different prices. That is the wrong-plan price of FACTS-1 coming back.
- *Take the nearest short line above the price as the plan's name:* it fixes nothing, because it renames the claim (the page's short label would replace the AI's "Smart" or "Mobile Accounting"); a rule that rewrites a claim is not a plan rule.

So the four drops are right refusals under accuracy rule 2 ("a plan the claim names must appear in its quote"), and the 10.2% of India's bar 2 stays as measured. It is written in `docs/HANDOFF.md` under the known limits.

## What this cannot show

- **Whether "Smart" and "Mobile Accounting" are Busy's real plan names.** They may be; the page does not show them with their prices.
- **That another site would lay its prices out in the same way.** Only Busy's pricing page and myBillBook's were read, from the saved copies.
- **The effect of B2 on the other sites.** It is measured by the runs, not by this file.
