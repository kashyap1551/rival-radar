# Customer voice check 1 (RR-04, part D6)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written before any live call. The bars and the token cap below are fixed now and are not changed after the run.

## What is checked

The steps "Read reviews and comments" and "Tag reviews and comments" of RR-04, run for the competitors of three markets, as the live steps run them:

1. **The app.** For each competitor and each chosen country, the App Store is searched with the product's name. An app is taken only if its name holds the product's name as whole words (after lower-casing and removing marks) **and** its seller is the competitor: its web address or bundle id is on the competitor's domain, or its seller's name is the company's name (RR-04, rule 6; `matchApp` in `src/lib/sources/appstore.ts`). Otherwise the result is "no app that is clearly theirs was found". The report names every app that was used.
2. **The reviews.** Up to 100 reviews for a competitor, the newest first across the chosen countries, from Apple's public customer-reviews feed. Reviewers' names are never read. Links, addresses and long numbers are taken out of the text before it is saved.
3. **The comments.** Up to 50 Hacker News comments from the last two years that name the product or its domain, from the Algolia search API. Writers' names are never read.
4. **The tags.** `openai/gpt-oss-20b` tags each text with one to three topics (ease of use, price, bugs, speed, support, missing features, integrations, accuracy, other), a tone (positive, mixed, negative) and whether the text is about the product. One call for each group of 25 reviews or 15 comments. The AI never counts.
5. **The counts.** Code counts, with the same function (`countsOf`) that the browser step uses: texts read, texts about the product, texts about something else and texts with no tag; for each topic the number of texts, the number at 1 or 2 stars (App Store only) and two example quotes, each linked to its review page or comment and found again in the text by the verifier's own function.

The one place this differs from Day 0 is written down here: Day 0 took an app by the competitor's domain alone ("ClearPro" for ClearTax, "TallyIra" for Tally, "Accounting App - Zoho Books" for Zoho Invoice), read 30 comments, not 50, and had a topic "privacy" where there is now "accuracy".

## The markets

1. **US**: Day 0's five competitors (Fireflies.ai, Otter.ai, Gong, Chorus.ai, Avoma), country US.
2. **India**: Day 0's five competitors (ClearTax GST, Zoho Invoice, Tally.ERP 9, ProfitBooks, Busy Accounting Software), country IN.
3. **UK**: the first five passing proposals of the Making Tax Digital idea of [PROPOSE-2](PROPOSE-2.md), as [FACTS-1](FACTS-1.md) took them (QuickBooks Online, Xero Accounting, FreeAgent, Sage Business Cloud Accounting, KashFlow Accounting), country GB.

The sets are read from `day0/raw/` (never committed). The order is US, India, UK. The App Store and Hacker News are read live, at most one request a second to Hacker News and about 20 searches a minute to the App Store. No competitor's own website is read.

Free Groq account only. No other paid or metered service. Only `openai/gpt-oss-20b` may be used: the check gives the other two models no allowance, so a call to them would be refused.

## Pass bars, for each market

1. **No wrongly matched app.** Judged by hand, from a table in the results file that shows, for every app that was used, the product's name, the app's name, its seller and how the seller matched. An app is wrong when it is plainly another product (its name does not hold the product's name) or another company's. A market where no app was used shows "no app was used", and bar 1 is then passed: refusing is what the rule asks for. The table also lists, for every refusal, the apps the search found and passed over, so that a reader can see whether the rule was too strict.
2. **Topic counts for at least 3 competitors.** A competitor has topic counts when at least one of its sources (App Store reviews or Hacker News comments) has at least one topic counted.
3. **Every example quote is found in its text.** Each example quote is looked up in the saved text at the address it points to, with the verifier's `containsQuote`. All must be found. A market with no example quote cannot show it: "not tested", and it fails.
4. **At most 5% of the texts untagged.** Untagged means a text that got no tag: the AI left it out, the answer for its group could not be used, or the token cap was reached before its group was asked. Texts the AI tagged as about something else are not untagged. A market where no text was read cannot show it: "not tested", and it fails.

A market that is not run because of the token cap counts as failed.

### What this check cannot show, written down now

- **Whether the tags are right.** The bars measure that every text is tagged and every quote is real, not that each topic label is correct. A few tags are read by hand for the report and said to be a few, not a measure.
- **That the token cap is enough.** Day 0's saved sets hold 273 reviews and 63 comments for the US and 213 reviews and 25 comments for India. Tagging them cost 27,284 tokens (19 calls) and 17,468 tokens (14 calls): about 80 tokens a text. This check reads up to 50 comments, not 30, and the stricter app rule should leave India with far fewer reviews (only apps that hold the product's name), but the UK is unknown. The total could be anywhere from about 35,000 to above 60,000 tokens, against a cap of 50,000. If the cap is reached the code stops, every text not yet tagged is counted as untagged, and bar 4 fails for the market where it happened (the UK is last). That would be a result of the cap, not a fault in the code, and the bars are not changed.
- **A competitor with no app that is clearly theirs.** It has comments only, if any. With the stricter rule that may happen to competitors that the Day 0 run took an app for. That is the rule working; bar 2 may then fail for a market.

## Also reported (not part of the bars)

1. **The apps used and the refusals**, with the apps the search passed over (see bar 1).
2. **For each competitor**: reviews and comments read, texts about the product, about something else and untagged, the topic counts, tokens, seconds.
3. **Every call to the AI**: competitor, source, texts, tokens, seconds, whether its answer could be used.
4. **Tokens** for `openai/gpt-oss-20b` in all, and **the time** for each market.
5. **A few tags read by hand**, to say whether they look right (not a bar).

## Token cap

50,000 tokens in all, every one of them on `openai/gpt-oss-20b`. The code refuses a call that would pass the cap (the largest size the call may have is set aside before it is sent), stops, and counts what it did not tag as untagged. Reading uses no tokens.

## One run

One run (`npm run eval -- voice1`). A second run is made only if a fault in the code made the check fail, and the report then says which fault and shows both runs. The bars are not changed.

## Where the result goes

`docs/evals/VOICE-1-results.md`, written by the script: the bars, the apps, the counts, the calls and the tokens. It holds counts, names and addresses only: no review or comment text, no quote and no keys. The full texts, tags and counts are saved under `day0/raw/voice-1.json` (never committed).
