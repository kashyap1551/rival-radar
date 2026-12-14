# Customer voice check 2 (RR-05, part B9)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written before any live call. The market, the bars and the token cap below are fixed now and are not changed after the run. It follows [check 1](VOICE-1.md), where the US and India met all four bars and the UK met bars 1 to 3 and failed bar 4 (71.3% untagged) because the token cap of 50,000 was reached after 4 of its 13 groups. The reviewer decided (RR-05, answer 8) not to run the UK of check 1 again, and to run this check instead.

## What changed since check 1

1. **Only the newest texts are tagged** (RR-05, answer 3). Everything is still read, up to 100 reviews and 50 comments for a competitor. Only the newest 50 reviews and the newest 25 comments of a competitor are sent to the AI. The others are counted as read and as "not tagged"; they are not "untagged", because nothing went wrong with them. The view says "The newest {n} of {m} reviews were tagged." (DRAFT)
2. **One sentence is added to the tagging instructions** (RR-05, answer 2): a text that names no topic is "other". In check 1, 3 of the 12 tags read by hand were texts with no content tagged "ease of use". There is no instruction fingerprint in the code, so none was bumped.
3. **A group that came back short or unusable is asked once more** (RR-05, answer 9), for the missing texts only. Texts still missing after that stay untagged and are counted as untagged.
4. **Every AI call asks for a complete answer** (RR-05, answer 7): an answer that was cut off at the token limit is refused even when it still reads as JSON, and asked for again.

Everything else is as in [VOICE-1](VOICE-1.md): the app rule (rule 6), the reviews, the comments, the redaction, the tagging topics and the counting by code.

## The market

**UK**: the first five passing proposals of the Making Tax Digital idea of [PROPOSE-2](PROPOSE-2.md), as [FACTS-1](FACTS-1.md) and VOICE-1 took them (QuickBooks Online, Xero Accounting, FreeAgent, Sage Business Cloud Accounting, KashFlow Accounting), country GB.

The set is read from `day0/raw/` (never committed). The App Store and Hacker News are read live, at most one request a second to Hacker News and about 20 searches a minute to the App Store. No competitor's own website is read.

Free Groq account only. No other paid or metered service. Only `openai/gpt-oss-20b` may be used: the check gives the other two models no allowance, so a call to them would be refused.

## Pass bars

The same four bars, with the same words, as [VOICE-1](VOICE-1.md), for the UK:

1. **No wrongly matched app.** Judged by hand, from a table in the results file that shows, for every app that was used, the product's name, the app's name, its seller and how the seller matched. A market where no app was used is passed. The table also lists, for every refusal, the apps the search found and passed over.
2. **Topic counts for at least 3 competitors.** A competitor has topic counts when at least one of its sources has at least one topic counted.
3. **Every example quote is found in its text**, with the verifier's `containsQuote`. A market with no example quote cannot show it: "not tested", and it fails.
4. **At most 5% of the texts untagged.** Untagged means a text that was sent to the AI and got no tag: the AI left it out (also when asked again), the answer for its group could not be used (also when asked again), or the token cap was reached before its group was asked. **The rate is out of the texts that were to be tagged**: the texts read, less the older ones that are never sent (the "not tagged" ones of change 1). Texts the AI tagged as about something else are not untagged. A market where no text was to be tagged cannot show it: "not tested", and it fails.

A market that is not run because of the token cap counts as failed.

### What this check cannot show, written down now

- **Whether the tags are right.** The bars measure that every text is tagged and every quote is real, not that each topic label is correct. This check lists **30 tagged texts, chosen at random with a fixed seed**, each with its text, topics and tone, so that the reviewer can judge them by hand. **The builder does not judge them** and does not say how many look right.
- **That the new sentence made the tags better.** There is no check of the tags before the sentence on the same texts, so the 30 texts cannot show a change. Check 1 found 3 weak tags of 12 read by hand, on other texts.
- **That the apps are the right ones.** Rule 6 is as in check 1. In the UK, Sage, KashFlow and QuickBooks are expected to have no app that is clearly theirs, as in check 1.

## Also reported (not part of the bars)

1. **The apps used and the refusals**, with the apps the search passed over (see bar 1).
2. **For each competitor**: reviews and comments read, how many were tagged (the newest) and how many were left out as older, texts about the product, about something else and untagged, the topic counts, tokens, seconds.
3. **Every call to the AI**: competitor, source, texts, tokens, seconds, whether some texts were still missing after the second ask.
4. **Tokens** for `openai/gpt-oss-20b` in all, and **the time**.
5. **The 30 tagged texts**, as above. The seed is 20261206. The 30 are drawn, with a seeded shuffle, from every text that got a tag, in the order competitor, source, date. Each is cut at 300 characters at a word, with its date and address. The texts were redacted when they were read (links, addresses, long numbers and `@names` are taken out); no name of a writer is ever read.

## Token cap

**22,000 tokens in all**, every one of them on `openai/gpt-oss-20b`. The code refuses a call that would pass the cap (the largest size the call may have is set aside before it is sent), stops, and counts what it did not tag as untagged. Reading uses no tokens.

How the cap was chosen: in check 1 tagging cost 76 to 93 tokens a text. With the new limits a competitor has at most 50 reviews and 25 comments tagged, and in check 1 only Xero and FreeAgent had an app in the UK, so about 150 texts at most are sent: about 11,400 to 14,000 tokens, plus the second ask for texts left out. 22,000 leaves room for that. If the cap is reached it is a result of the cap, not of the code, and the bars are not changed.

## One run

One run (`npm run eval -- voice2`). A second run is made only if a fault in the code made the check fail, and the report then says which fault and shows both runs. The bars are not changed.

## Where the result goes

`docs/evals/VOICE-2-results.md`, written by the script: the bars, the apps, the counts, the calls, the tokens and the 30 texts. The full texts, tags and counts are saved under `day0/raw/voice-2.json` (never committed).
