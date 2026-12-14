# Sample reports and the free brief, again: results (RR-07, part C)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written by `npm run sample -- results2` on 2026-12-07. The checks, the bars and the caps are in `docs/evals/SAMPLES-2.md`, written before any live call. The bars are those of [SAMPLES-1](SAMPLES-1.md); the results of that check are in [SAMPLES-1-results.md](SAMPLES-1-results.md). This file holds counts, names and the report's own words (each claim's quote is at most 300 characters and is in the report file). No page text, no keys, no raw run data.

## Summary

| Run | Mode | Tokens | Time | Bar 1 | Bar 2 | Bar 3 | Bar 4 | Bar 5 | State |
|---|---|---|---|---|---|---|---|---|---|
| Free brief: Meeting notes for sales teams (United States) | brief | 27,583 | 3 min 59 s | pass | pass | pass | pass | n/a | report made |
| Meeting notes for sales teams (United States) | full | 90,143 | 10 min 21 s | pass | FAIL | pass | pass | pass | report made |

## Free brief: Meeting notes for sales teams (United States)

Idea: An app that records sales calls and meetings, writes the notes and action items, and sends them to the CRM, for small sales teams in the United States.

Mode: free brief. Countries: US. Competitors confirmed: Gong.io, Chorus, Fireflies AI.

Earlier attempts, kept when the run was started again: 1 (25,702 tokens in all, which are not in the table below).

- Attempt 1: 25,702 tokens, 326 s, 10 proposals passed the checks. The earlier run, which made its report (its results are in the file of the check before this one).

| Step | Status | Tokens | Seconds |
|---|---|---|---|
| Propose competitors | done | 662 | 19 |
| Confirm competitors | done | 0 | 0 |
| Read their pages | done | 0 | 19 |
| Read their history | done | 11,892 | 95 |
| Find the facts | done | 8,499 | 101 |
| Read reviews and comments | skipped | 0 | 0 |
| Tag reviews and comments | skipped | 0 | 0 |
| Find their offer | skipped | 0 | 0 |
| Find how they sell | skipped | 0 | 0 |
| Check the evidence | done | 0 | 0 |
| Write the lessons | done | 6,530 | 5 |
| Put the report together | done | 0 | 0 |
| **All** | | **27,583** | **239** (3 min 59 s) |

Tokens by model:

- `openai/gpt-oss-120b`: 27,583 tokens in 17 calls.

Only `openai/gpt-oss-120b` may appear for the free brief: pass.

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 8 of 8 claims found again in the page the run kept; 2 more rest on a web archive copy that the run does not keep (shown claims: 10) | pass |
| 2. At most 10% of claims dropped | 1 of 11 written by the AI (9.1%); refused by code alone: 0.0% | pass |
| 3. At most 30,000 tokens | 27,583 | pass |
| 4. At most 5 minutes | 3 min 59 s | pass |


What the checks took out of what the AI wrote:

| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |
|---|---|---|---|---|
| Facts | 9 | 0 | 1 | 0 |
| Changes over time | 2 | 0 | 0 | 0 |
| Features | 0 | 0 | 0 | 0 |
| Open roles | 0 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | |

## Meeting notes for sales teams (United States)

Idea: An app that records sales calls and meetings, writes the notes and action items, and sends them to the CRM, for small sales teams in the United States.

Mode: full report. Countries: US. Competitors confirmed: Gong.io, Chorus, Fireflies AI, Otter Business, Avoma.

Earlier attempts, kept when the run was started again: 2 (79,175 tokens in all, which are not in the table below).

- Attempt 1: 792 tokens, 42 s, 0 proposals passed the checks. Stopped at "Confirm competitors" needs_you: too few proposals passed the checks. Why the others did not pass: no answer within 10 seconds (7), the site could not be reached (1).
- Attempt 2: 78,383 tokens, 621 s, 5 proposals passed the checks. The earlier run, which made its report (its results are in the file of the check before this one).

| Step | Status | Tokens | Seconds |
|---|---|---|---|
| Propose competitors | done | 774 | 20 |
| Confirm competitors | done | 0 | 0 |
| Read their pages | done | 0 | 35 |
| Read their history | done | 19,016 | 196 |
| Find the facts | done | 15,763 | 64 |
| Read reviews and comments | done | 0 | 40 |
| Tag reviews and comments | done | 17,647 | 107 |
| Find their offer | done | 15,189 | 47 |
| Find how they sell | done | 6,329 | 32 |
| Check the evidence | done | 0 | 0 |
| Write the lessons | done | 15,425 | 80 |
| Put the report together | done | 0 | 0 |
| **All** | | **90,143** | **621** (10 min 21 s) |

Tokens by model:

- `qwen/qwen3.8-27b`: 37,595 tokens in 12 calls.
- `openai/gpt-oss-20b`: 26,429 tokens in 20 calls.
- `openai/gpt-oss-120b`: 26,119 tokens in 17 calls.

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 53 of 53 claims found again in the page the run kept; 5 more rest on a web archive copy that the run does not keep (shown claims: 58) | pass |
| 2. At most 10% of claims dropped | 8 of 67 written by the AI (11.9%); refused by code alone: 10.4% | FAIL |
| 3. At most 150,000 tokens | 90,143 | pass |
| 4. At most 25 minutes | 10 min 21 s | pass |
| 5. The lessons check ran | yes 8, partly 1, no 1, not answered 0 | pass |

What the checks took out of what the AI wrote:

| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |
|---|---|---|---|---|
| Facts | 20 | 2 | 1 | 0 |
| Changes over time | 8 | 3 | 0 | 0 |
| Features | 38 | 2 | 0 | 0 |
| Open roles | 1 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | |

## The lessons, for the reviewer to rate

The bar is **7 of 10 lessons specific** (a lesson is specific when it names a competitor or a number and says what to do about it), as in [LESSONS-1](LESSONS-1.md). **Rated by the reviewer, 2026-12-07** (RR-08, part A): free brief **5 of 6, PASS** (no: 1, "no competitor", none named); US **7 of 9, PASS** (SAMPLES-1: 5 of 9; no: 8, "prioritize stability" is generic even with its count, and 9, the pitch names no competitor or number). Flags, not failures: US lessons 2 and 3 are the same complaint twice; US lesson 5 calls CRM sync "a key differentiator" although both competitors it cites list it. **The picked texts worked:** US lessons 1 to 3 now say what customers complain about. Each lesson cites claims or counted numbers by id; the report file holds the words they rest on. **This file holds the reviewer's ratings by hand: `npm run sample -- results2` writes it from the saved runs and would erase them, so it must not be run again over this file.**

| Report | # | Kind | Lesson | Cites | Specific? (reviewer: yes or no) |
|---|---|---|---|---|---|
| Free brief: Meeting notes for sales teams (United States) | 1 | gap | No competitor highlights direct CRM integration in its core messaging, creating an opening to market that capability. | c001, c004 | no (no competitor is named) |
| Free brief: Meeting notes for sales teams (United States) | 2 | copy | Adopt a headline like "The #1 AI Assistant For Your Meetings," which Fireflies switched to in June 2026. | c010, c009 | yes |
| Free brief: Meeting notes for sales teams (United States) | 3 | copy | Emphasize a Revenue AI benefit similar to Gong's "Revenue AI to help your entire GTM organization win." | c002, c001 | yes |
| Free brief: Meeting notes for sales teams (United States) | 4 | copy | Promote real-time transcription and summarization, a claim Fireflies makes about its AI teammate. | c004, c009 | yes |
| Free brief: Meeting notes for sales teams (United States) | 5 | avoid | Do not require prospects to book a demo before purchase, as Gong forces a demo step. | c003, c001 | yes |
| Free brief: Meeting notes for sales teams (United States) | 6 | avoid | Avoid annual-only contracts like Fireflies' Enterprise plan, which may deter small teams that prefer monthly billing. | c008, c006 | yes |
| Meeting notes for sales teams (United States) | 1 | gap | Chorus users complain that the mobile app crashes constantly and fails to load videos, citing reviews that describe it as getting stuck 99% of the time. Build a mobile experience that reliably plays recordings without crashing. | n004, n023, n025 | yes |
| Meeting notes for sales teams (United States) | 2 | gap | Gong users report that the mobile app lacks basic functionality like copy-paste and commenting on calls, which works on desktop. Ensure core note-taking and annotation features work identically on mobile and desktop. | n017, n018, n019 | yes (same complaint as 3) |
| Meeting notes for sales teams (United States) | 3 | gap | Gong users note missing features like the inability to add comments on calls in the mobile app. Include robust mobile commenting and annotation capabilities to meet user expectations for on-the-go review. | n017, n018 | yes (same complaint as 2) |
| Meeting notes for sales teams (United States) | 4 | copy | Fireflies AI offers a free plan at $0 and a Pro plan at $10 per seat per month, making it accessible for small teams. Adopt a similar low-entry price point to attract small US sales teams away from enterprise-only tools. | c016, c017, c014 | yes |
| Meeting notes for sales teams (United States) | 5 | copy | Avoma and Fireflies AI both emphasize automatic CRM data entry and note-taking as core features. Highlight automatic CRM sync as a primary benefit, as it is a key differentiator for sales teams. | c050, c027, c012 | yes (flag: both competitors it cites list CRM sync, so it is not a differentiator) |
| Meeting notes for sales teams (United States) | 6 | copy | Fireflies AI and Avoma both offer free trials or free plans to attract users. Provide a free trial or free tier to allow small teams to test the product without commitment. | c016, c041, n015 | yes |
| Meeting notes for sales teams (United States) | 7 | avoid | Gong uses a talk-to-sales motion requiring a demo or form for a proposal, which may deter small teams. Offer self-service sign-up to lower the barrier to entry for small sales teams. | c003, c042 | yes |
| Meeting notes for sales teams (United States) | 8 | avoid | Chorus reviews frequently mention bugs and speed issues, with 12 of 19 reviews tagged as bugs. Prioritize stability and performance to avoid the negative reputation Chorus has in the mobile space. | n004, n005, n023 | no ('prioritize stability' is generic, even with its count) |
| Meeting notes for sales teams (United States) | 9 | pitch (reading) | Suggested pitch: 'The AI sales copilot that records calls, writes notes, and updates your CRM automatically, built for small teams.' | c038, c015, c027 | no (the pitch names no competitor or number) |

## Compared with SAMPLES-1

The same ideas, made again. Pages, prices, the web archive and the network change from day to day, so the proposals and the competitors can differ: the bars are compared, not the reports. The seconds are the time each step ran for, as the script measured it.

### Free brief: Meeting notes for sales teams (United States)

Competitors confirmed in SAMPLES-1: Gong.io, Chorus, Fireflies AI. Now: Gong.io, Chorus, Fireflies AI.

| Step | Tokens, SAMPLES-1 | Tokens, now | Seconds, SAMPLES-1 | Seconds, now |
|---|---|---|---|---|
| Propose competitors | 684 | 662 | 20 | 19 |
| Confirm competitors | 0 | 0 | 0 | 0 |
| Read their pages | 0 | 0 | 23 | 19 |
| Read their history | 11,865 | 11,892 | 187 | 95 |
| Find the facts | 8,732 | 8,499 | 92 | 101 |
| Read reviews and comments | 0 | 0 | 0 | 0 |
| Tag reviews and comments | 0 | 0 | 0 | 0 |
| Find their offer | 0 | 0 | 0 | 0 |
| Find how they sell | 0 | 0 | 0 | 0 |
| Check the evidence | 0 | 0 | 0 | 0 |
| Write the lessons | 4,421 | 6,530 | 4 | 5 |
| Put the report together | 0 | 0 | 0 | 0 |
| **All** | **25,702** | **27,583** | **326** (5 min 26 s) | **239** (3 min 59 s) |

| Bar | SAMPLES-1 | Now |
|---|---|---|
| 1. Every shown claim has a found quote | 8 of 8 found again; 3 on archive copies (pass) | 8 of 8 found again; 2 on archive copies (pass) |
| 2. At most 10% of claims dropped | 1 of 12 (8.3%); refused by code alone 0.0% (pass) | 1 of 11 (9.1%); refused by code alone 0.0% (pass) |
| 3. At most 30,000 tokens | 25,702 (pass) | 27,583 (pass) |
| 4. At most 5 minutes | 5 min 26 s (FAIL) | 3 min 59 s (pass) |

| Dropped, by source | Written, SAMPLES-1 | Dropped, SAMPLES-1 | Written, now | Dropped, now |
|---|---|---|---|---|
| Facts | 9 | 1 | 9 | 1 |
| Changes over time | 3 | 0 | 2 | 0 |
| Features | 0 | 0 | 0 | 0 |
| Open roles | 0 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | 0 |

### Meeting notes for sales teams (United States)

Competitors confirmed in SAMPLES-1: Chorus, Fireflies AI, Otter Business, Avoma, Loop Notes+. Now: Gong.io, Chorus, Fireflies AI, Otter Business, Avoma.

Not a bar, reported: Gong is among the competitors: in SAMPLES-1 no, now yes. The competitors are still the first proposals that pass the checks, in the order the list gives them; nothing is chosen by hand.

| Step | Tokens, SAMPLES-1 | Tokens, now | Seconds, SAMPLES-1 | Seconds, now |
|---|---|---|---|---|
| Propose competitors | 802 | 774 | 53 | 20 |
| Confirm competitors | 0 | 0 | 0 | 0 |
| Read their pages | 0 | 0 | 24 | 35 |
| Read their history | 13,779 | 19,016 | 161 | 196 |
| Find the facts | 14,093 | 15,763 | 54 | 64 |
| Read reviews and comments | 0 | 0 | 42 | 40 |
| Tag reviews and comments | 12,428 | 17,647 | 63 | 107 |
| Find their offer | 11,944 | 15,189 | 67 | 47 |
| Find how they sell | 4,191 | 6,329 | 30 | 32 |
| Check the evidence | 0 | 0 | 0 | 0 |
| Write the lessons | 21,146 | 15,425 | 127 | 80 |
| Put the report together | 0 | 0 | 0 | 0 |
| **All** | **78,383** | **90,143** | **621** (10 min 21 s) | **621** (10 min 21 s) |

| Bar | SAMPLES-1 | Now |
|---|---|---|
| 1. Every shown claim has a found quote | 46 of 46 found again; 4 on archive copies (pass) | 53 of 53 found again; 5 on archive copies (pass) |
| 2. At most 10% of claims dropped | 9 of 60 (15.0%); refused by code alone 11.7% (FAIL) | 8 of 67 (11.9%); refused by code alone 10.4% (FAIL) |
| 3. At most 150,000 tokens | 78,383 (pass) | 90,143 (pass) |
| 4. At most 25 minutes | 10 min 21 s (pass) | 10 min 21 s (pass) |
| 5. The lessons check ran | yes 0, partly 9, no 1 (pass) | yes 8, partly 1, no 1 (pass) |

| Dropped, by source | Written, SAMPLES-1 | Dropped, SAMPLES-1 | Written, now | Dropped, now |
|---|---|---|---|---|
| Facts | 21 | 4 | 20 | 3 |
| Changes over time | 7 | 3 | 8 | 3 |
| Features | 31 | 2 | 38 | 2 |
| Open roles | 1 | 0 | 1 | 0 |
| Set aside when the evidence was checked again | | 0 | | 0 |

## VOICE-3: the 30 texts of SAMPLES-1, tagged again

The same 30 texts (the table of [SAMPLES-1-results.md](SAMPLES-1-results.md)), tagged again by the step's own code with the four sentences of RR-07, part B3. The bar, for the reviewer: at least 24 right and at most 1 wrong. **Judged by the reviewer, 2026-12-07** (RR-08, part A): **19 right, 9 weak, 2 wrong. FAIL** (SAMPLES-1 was 16, 11 and 3; VOICE-2 was 21, 7 and 2). The weak ones: 2 and 3 drop the support they name; 6 misses the limited features; 7 misses that it is free with the account; 14 misses the tutorial; 24 says "ease of use", which the text does not name; 25 drops the accuracy it names; 26 misses "quick and easy"; 27 drops the integrations it names. The wrong ones: 13 (a comment about PC hardware, now tagged "speed" and "about the product"; it was right before) and 19 (a request for a tax-slab update, tagged price and negative on a 5-star review). **The pattern:** the small model applies the new "other" sentence too widely and drops topics that the text does name. The builder has not judged them.

30 of 30 texts got a tag; 20 of them differ from their SAMPLES-1 tags (topics, tone or "about the product"). Time: 5 s.

| # | Competitor | Text | SAMPLES-1 tags | Judged in SAMPLES-1 | Tags now | Reviewer (right, weak or wrong) |
|---|---|---|---|---|---|---|
| 1 | FreeAgent | Website is much better It’s a reasonable app but misses key details that are easily viewed on the website, such as, Salary. There is no apparent “my money” section. If there is, it’s not readily accessible. | missing features; negative; about the product | right | missing features; mixed; about the product | right |
| 2 | Xero Accounting | Great App! Fantastic App to use for MTD. Very helpful customer services. Easy to follow webinars. Very informative and clear to follow and use. | support; positive; about the product | weak | other; positive; about the product | weak (drops the support it names) |
| 3 | Otter Business | And out of nowhere, after posting this comment, Otter.ai now has responded after ghosting me for 3,5 weeks. They are no longer quoting the CCPA, but now are misinterpreting the GDPR and claim that every user is their own little GDPR data controller island and they're merely a "hosting platform". | other, support; negative; about the product | right | other; negative; about the product | weak (drops the support it names) |
| 4 | Xero Accounting | Update means doesn’t update! Last weeks update has stopped bank fees on the app. Despite going back in on laptop and re linking it still doesn’t work. Useless | bugs; negative; about the product | right | bugs; negative; about the product | right |
| 5 | Fireflies AI | This App is Amazing Is a game changer app | ease of use; positive; about the product | weak | other; positive; about the product | right |
| 6 | Chorus | Forced reroute to app with limited features Chorus now won’t allow me to log into the site via mobile browser. It is forcing me to use the app, I am continuously rerouted no matter how I try to log in. The app has limited features and I cannot complete the urgent task I’m trying to do - in this case | other, support; negative; about the product | wrong | ease of use; negative; about the product | weak (misses the limited features) |
| 7 | FreeAgent | Early days but excellent compared to previous Accountant changed hands and recommended getting a Mettle account and FreeAgent which is free with the account. So much better and many more feature than my previous cash flow software. | missing features, price; positive; about the product | weak | other; positive; about the product | weak (misses that it is free with the account) |
| 8 | Fireflies AI | Keep charging after cancel It’s ridiculous how they keep charging you after you cancel, even after making the cancellation process already difficult. It should be one click. | price; negative; about the product | right | price; negative; about the product | right |
| 9 | Chorus | Crashes and gets stuck constantly When using the app to simply play videos it gets stuck 99% of the time. It freezes or crashes completely. It makes you wonder if they test this or based on the other comments even care at all. | bugs, speed; negative; about the product | right | bugs, speed; negative; about the product | right |
| 10 | Zoho Books | Good Professional Billing app Overall experience is good free version only gives you most of the features no ads love it. | price; positive; about the product | right | price; positive; about the product | right |
| 11 | Zoho Books | Excellent App! Humne haal hi mein apne e-commerce business ke liye Zoho Books use karna shuru kiya hai aur hum iske features se kaafi impress hain. Iska UI bahut clean aur easy to use hai, jisse bookkeeping kaafi simple ho gayi hai. Already loving it! Highly recommended. | ease of use; positive; about the product | right | ease of use; positive; about the product | right |
| 12 | Fireflies AI | Duo app need updating They need to update the duo app then this will be a five star. Love using their software and can’t wait for the hardware to come out. Take the time to fully leverage the duo please. Not just a simple port. | missing features; mixed; about the product | right | missing features; mixed; about the product | right |
| 13 | FreeAgent | They really stuffed it up pretty good. They had it all: Lines of dependable PC hardware, an excellent operating system that was much more advanced than what people were used to, and they were even selling a cost-competitive CPU (the 6x86) with their branding soon-enough. But even with a properly-big | other; mixed; not about the product | right | speed; positive; about the product | wrong (a comment about PC hardware, now 'speed' and 'about the product'; it was right before) |
| 14 | Fireflies AI | No Tutorial I wish there was a good tutorial that came with the subscription, it’s really a shot in the dark knowing if it’s working correctly or not. Would also like to have video of both people in the zoom call, unfortunately it’s only the person that’s doing the talking is being videoed. | support; mixed; about the product | weak | missing features; mixed; about the product | weak (misses the tutorial) |
| 15 | Xero Accounting | Easy to use for a limited company I use it remotely for quoting, invoicing and purchasing and I find it very very easy to use! Highly recommend above the other apps for accounting | ease of use; positive; about the product | right | ease of use; positive; about the product | right |
| 16 | Zoho Books | Excellent Before using zoho, I am doing invoice and quote, dc etc. in ms excel it is very different to tracking. Once started in zoho my account tracking is very very easier thanks for Mr. Founder. And finally in my lifetime once I want to meet Dr. Sridhar Vembu sir 🙏🙏 | ease of use; positive; about the product | right | ease of use; positive; about the product | right |
| 17 | Xero Accounting | Why have I waited almost 20 years Wish I’d done it sooner, haves so much time and stress | ease of use; positive; about the product | weak | other; positive; about the product | right |
| 18 | Fireflies AI | Nailed it! I have only one issue… I am the risk manager for a hospital and to be able to use this app for work meetings I need to know that recordings and summaries are not stored on your servers, and that the app is compliant with the HIPAA standard, otherwise I would be committing a crime every | missing features; positive; about the product | weak | other; mixed; about the product | right |
| 19 | Zoho Books | No update of 12 percent slab Please do this | missing features; mixed; about the product | right | price; negative; about the product | wrong (a request for a tax-slab update, tagged price and negative on a 5-star review) |
| 20 | Fireflies AI | The Best Best AI notetaking app I’ve used, and I believe I’ve tried most of the top contenders. Huge asset. | ease of use; positive; about the product | weak | other; positive; about the product | right |
| 21 | FreeAgent | Thanks for the recommendation, will take a look at Starling Bank and FreeAgent. | other; positive; about the product | weak | other; mixed; not about the product | right |
| 22 | Fireflies AI | Amazing App This app really is an assistant that does it all, you have to try it!!! | ease of use; positive; about the product | weak | other; positive; about the product | right |
| 23 | QuickBooks Online | I started with mercury recently and absolutely love it. The Books stuff seems to be OK, which is a huuuuge improvement over QuickBooks Online which is now an unwieldy pile of crap that nobody should use. As of Jan 1 Mercury says they will start charging $30/month, which is cheaper than other | speed; negative; about the product | wrong | ease of use; negative; about the product | right |
| 24 | Zoho Books | PGM India It is working very well. Our company has used this software for five years. | other; positive; about the product | right | ease of use; positive; about the product | weak ('ease of use' is not named in the text) |
| 25 | Fireflies AI | LOVE THIS APP I'm using this app to transcribe some very long courses I'm taking. The app summarized things PERFECTLY and concisely. This app is everything I needed and more. Highly recommend! | accuracy; positive; about the product | right | other; positive; about the product | weak (drops the accuracy it names) |
| 26 | FreeAgent | It just gets better and better! When our accountant suggested changing to FreeAgent I thought, no, not another half baked bookkeeping programme! I could not have been more wrong! This does everything I need and now, with the app, adding a copy of a bill is so quick and easy. It was quite time | other; positive; about the product | weak | other; positive; about the product | weak (misses 'quick and easy') |
| 27 | Fireflies AI | Best Meeting Notes and Video Summaries! I have tested multiple AI note taking platforms in the past 6 months and this is hands down the BEST one I have found. Multiple integrations with meetings on the TIER 1 platforms make the integration seamless. And the response from my colleagues and our | integrations; positive; about the product | right | other; positive; about the product | weak (drops the integrations it names) |
| 28 | Xero Accounting | Easy to use This app is very user friendly, even for a novice. | ease of use; positive; about the product | right | ease of use; positive; about the product | right |
| 29 | Otter Business | I remember being on sensitive zoom calls and seeing Otter.ai join. Had to track down which person was using it, and even they were clueless as to how it got there, and the client kept rejoining despite the user trying to stop it. I've never used this service so I don't know if the user was being | other, support; negative; about the product | weak | other; negative; about the product | right |
| 30 | QuickBooks Online | I'm building something similar. One area I see being a massive problem is separating 'brands' and 'products', especially with companies that do a really poor job of delineating between their different brands over time. For example 'Quickbooks', 'Quickbooks Online', 'Intuit Quickbooks' all show up | other; mixed; about the product | wrong | other; mixed; not about the product | right |

VOICE-3 used 6,398 of 20,000 tokens, all on `openai/gpt-oss-20b`.

## The plan rule re-checked on the saved runs (post hoc, rule written after the results)

The rule of RR-07, part B1 (a price change may stand when the plan's name is a heading at most 3 lines above the price, with no other plan's name or price between them) was written after the results of SAMPLES-1. The saved runs do not keep the lines that the AI pointed at or the text of the archive copies, so each change that was refused for "the plan's name is not in the quote" was rebuilt: its two copies were read again from the web archive (no AI, no tokens), its two saved quotes were found again in them, the plan was taken to be the heading above the price whose words are in the change's own sentence, and the change was judged again with every other rule as it was. A change that cannot be rebuilt is counted as still dropped. These numbers are an estimate of what the rule does on the same changes, not a new run; the US sample is run again in this round for the real figure.

| Sample | Refused for the plan's name | Would now stand | Still refused | Not re-checked | Bar 2 in SAMPLES-1 | Bar 2 now (post hoc) |
|---|---|---|---|---|---|---|
| Meeting notes for sales teams (United States) | 3 | 0 | 3 | 0 | 9 of 60 (15.0%) | 9 of 60 (15.0%), would still fail |
| Making Tax Digital bookkeeping (United Kingdom) | 9 | 6 | 3 | 0 | 17 of 86 (19.8%) | 11 of 86 (12.8%), would still fail |

### Meeting notes for sales teams (United States)

| Competitor | Page | Copies | The change | Plan taken | Now | Why |
|---|---|---|---|---|---|---|
| Avoma | pricing | 2024-12-12 and 2025-03-23 | The Starter plan price increased from $19 to $29 per user per month. | none | still refused | no plan name stands as a heading within 3 lines above the price |
| Avoma | pricing | 2024-12-12 and 2025-03-23 | The Plus plan price increased from $49 to $69 per user per month. | none | still refused | no plan name stands as a heading within 3 lines above the price |
| Avoma | pricing | 2024-12-12 and 2025-03-23 | The Business plan price increased from $79 to $99 per user per month. | none | still refused | no plan name stands as a heading within 3 lines above the price |

### Making Tax Digital bookkeeping (United Kingdom)

| Competitor | Page | Copies | The change | Plan taken | Now | Why |
|---|---|---|---|---|---|---|
| Sage Business Cloud Accounting | home | 2024-12-02 and 2025-03-15 | The price increased from 6 € to 6,50 € per month per employee. | none | still refused | not a price change, so the rule for a plan's name above a price does not apply |
| KashFlow Accounting | pricing | 2025-02-11 and 2025-06-30 | Starter monthly price increased from £11.50 to £12.50 | Starter | would stand | all the rules of the code |
| KashFlow Accounting | pricing | 2025-02-11 and 2025-06-30 | Business monthly price increased from £23.50 to £25.50 | Business | would stand | all the rules of the code |
| KashFlow Accounting | pricing | 2025-02-11 and 2025-06-30 | Business + Payroll monthly price increased from £31.50 to £34.00 | Business + Payroll | would stand | all the rules of the code |
| KashFlow Accounting | pricing | 2025-02-11 and 2025-06-30 | Starter annual price increased from £75/year to £90/year | none | still refused | no plan name stands as a heading within 3 lines above the price |
| KashFlow Accounting | home | 2025-03-03 and 2025-06-08 | Starter monthly price increased from £11.50 to £12.50. | Starter | would stand | all the rules of the code |
| KashFlow Accounting | home | 2025-03-03 and 2025-06-08 | Business monthly price increased from £23.50 to £25.50. | Business | would stand | all the rules of the code |
| KashFlow Accounting | home | 2025-03-03 and 2025-06-08 | Business + Payroll monthly price increased from £31.50 to £34.00. | Business + Payroll | would stand, held back by Rule 5 (not counted yet) | The new price is seen in one copy only, so it is not counted as a change yet. |
| KashFlow Accounting | home | 2025-03-03 and 2025-06-08 | Business annual price increased from £155/year to £165/year. | none | still refused | no plan name stands as a heading within 3 lines above the price |
