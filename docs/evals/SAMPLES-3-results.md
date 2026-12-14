# The India and UK samples again, and VOICE-4: results (RR-08, part C)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written by `npm run sample -- results3` on 2026-12-07. The checks, the bars and the caps are in `docs/evals/SAMPLES-3.md`, written before any live call. The bars are those of [SAMPLES-1](SAMPLES-1.md); the results of that check are in [SAMPLES-1-results.md](SAMPLES-1-results.md). This file holds counts, names and the report's own words (each claim's quote is at most 300 characters and is in the report file). No page text, no keys, no raw run data.

## Summary

| Run | Mode | Tokens | Time | Bar 1 | Bar 2 | Bar 3 | Bar 4 | Bar 5 | State |
|---|---|---|---|---|---|---|---|---|---|
| GST billing for small shops (India) | full | 132,003 | 13 min 22 s | not tested | FAIL | pass | pass | not tested | not finished |
| Making Tax Digital bookkeeping (United Kingdom) | full | 22,703 | 5 min 23 s | not tested | FAIL | pass | pass | not tested | not finished |

## GST billing for small shops (India)

Idea: A GST billing and invoicing app for small shops and traders in India, with e-invoices, e-way bills and payment reminders on WhatsApp.

Mode: full report. Countries: IN. Competitors confirmed: ClearTax GST, Zoho Books, TallyPrime, Busy GST, myBillBook GST.

Earlier attempts, kept when the run was started again: 1 (82,158 tokens in all, which are not in the table below).

- Attempt 1: 82,158 tokens, 614 s, 14 proposals passed the checks. The earlier run, which made its report (its results are in the file of the check before this one).

**Not finished.** "Write the lessons" is failed: The AI step "lessons" failed: the answer was cut off before its end, also on the second try. The report is saved; the bars below are for what exists so far.

| Step | Status | Tokens | Seconds |
|---|---|---|---|
| Propose competitors | done | 801 | 49 |
| Confirm competitors | done | 0 | 0 |
| Read their pages | done | 0 | 23 |
| Read their history | done | 23,936 | 182 |
| Find the facts | done | 19,659 | 83 |
| Read reviews and comments | done | 0 | 31 |
| Tag reviews and comments | done | 13,513 | 72 |
| Find their offer | done | 18,382 | 94 |
| Find how they sell | done | 8,674 | 26 |
| Check the evidence | done | 0 | 0 |
| Write the lessons | failed | 47,038 | 241 |
| Put the report together | waiting | 0 | 0 |
| **All** | | **132,003** | **802** (13 min 22 s) |

Tokens by model:

- `openai/gpt-oss-120b`: 46,924 tokens in 30 calls.
- `qwen/qwen3.8-27b`: 29,578 tokens in 10 calls.
- `openai/gpt-oss-20b`: 8,463 tokens in 9 calls.
- Not in the lines above: 47,038 tokens of steps that failed or were refused. They record their tokens, not the model; the job of the step names it.

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 0 of 0 claims found again in the page the run kept; 0 more rest on a web archive copy that the run does not keep (shown claims: 0) | not tested |
| 2. At most 10% of claims dropped | 10 of 98 written by the AI (10.2%); refused by code alone: 6.1% | FAIL |
| 3. At most 150,000 tokens | 132,003 | pass |
| 4. At most 25 minutes | 13 min 22 s | pass |
| 5. The lessons check ran | the lessons step has not run | not tested |

What the checks took out of what the AI wrote:

| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |
|---|---|---|---|---|
| Facts | 37 | 5 | 3 | 0 |
| Changes over time | 6 | 1 | 0 | 0 |
| Features | 43 | 0 | 1 | 0 |
| Open roles | 12 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | |

## Making Tax Digital bookkeeping (United Kingdom)

Idea: Bookkeeping software for UK sole traders and small landlords that keeps digital records and sends quarterly updates to HMRC for Making Tax Digital for Income Tax.

Mode: full report. Countries: GB. Competitors confirmed: QuickBooks Self-Employed, FreeAgent Accounting, Xero Accounting, Sage Business Cloud Accounting, KashFlow Accounting.

Earlier attempts, kept when the run was started again: 1 (108,911 tokens in all, which are not in the table below).

- Attempt 1: 108,911 tokens, 802 s, 16 proposals passed the checks. The earlier run, which made its report (its results are in the file of the check before this one).

**Not finished.** "Read their history" is refused: Groq's limit for openai/gpt-oss-120b is used up for now (it asks to wait about 5 minutes). Stopped at "history changes for Sage Business Cloud Accounting, the home page copies of 2025-09-01 and 2025-11-01". Try again later. The report is saved; the bars below are for what exists so far.

| Step | Status | Tokens | Seconds |
|---|---|---|---|
| Propose competitors | done | 855 | 18 |
| Confirm competitors | done | 0 | 0 |
| Read their pages | done | 0 | 21 |
| Read their history | refused | 21,848 | 284 |
| Find the facts | waiting | 0 | 0 |
| Read reviews and comments | waiting | 0 | 0 |
| Tag reviews and comments | waiting | 0 | 0 |
| Find their offer | waiting | 0 | 0 |
| Find how they sell | waiting | 0 | 0 |
| Check the evidence | waiting | 0 | 0 |
| Write the lessons | waiting | 0 | 0 |
| Put the report together | waiting | 0 | 0 |
| **All** | | **22,703** | **323** (5 min 23 s) |

Tokens by model:

- `openai/gpt-oss-120b`: 22,703 tokens in 15 calls.

### The bars

| Bar | Measured | Result |
|---|---|---|
| 1. Every shown claim has a found quote | 0 of 0 claims found again in the page the run kept; 0 more rest on a web archive copy that the run does not keep (shown claims: 0) | not tested |
| 2. At most 10% of claims dropped | 1 of 8 written by the AI (12.5%); refused by code alone: 12.5% | FAIL |
| 3. At most 150,000 tokens | 22,703 | pass |
| 4. At most 25 minutes | 5 min 23 s | pass |
| 5. The lessons check ran | the lessons step has not run | not tested |

What the checks took out of what the AI wrote:

| Source | Written by the AI | Refused by code | Support check said no | Held back (a price change not yet counted) |
|---|---|---|---|---|
| Facts | 0 | 0 | 0 | 0 |
| Changes over time | 8 | 1 | 0 | 0 |
| Features | 0 | 0 | 0 | 0 |
| Open roles | 0 | 0 | 0 | 0 |
| Set aside when the evidence was checked again | | 0 | | |

## The lessons, for the reviewer to rate

The bar is **7 of 10 lessons specific** (a lesson is specific when it names a competitor or a number and says what to do about it), as in [LESSONS-1](LESSONS-1.md). The builder has not rated them. Each lesson cites claims or counted numbers by id; the report file holds the words they rest on.

| Report | # | Kind | Lesson | Cites | Specific? (reviewer: yes or no) |
|---|---|---|---|---|---|

## Lessons dropped for making the same point (RR-08, part B3)

A lesson is dropped when every id it cites is also cited by another lesson of the same kind; of two lessons that cite the same ids the later one goes. The drop is counted with the lessons that the checks dropped.

| Report | Written by the AI | Kept | Dropped by the checks | Of them, for making the same point |
|---|---|---|---|---|
| GST billing for small shops (India) | 0 | 0 | 0 | 0 |
| Making Tax Digital bookkeeping (United Kingdom) | 0 | 0 | 0 | 0 |

## Which model tagged each report

From the tokens that the tags step recorded for each model.

| Report | Model of the tags | Tokens of the tags step |
|---|---|---|
| GST billing for small shops (India) | `openai/gpt-oss-120b` (13,513) | 13,513 |
| Making Tax Digital bookkeeping (United Kingdom) | none recorded | 0 |

## The tagging model: what it costs, and whether the larger one fits

Counted before any call (no AI): what the tags step sends for the texts of each saved full report, with the instructions of RR-07 and with the new sentence, beside the tokens that the saved run measured for that step. The counts are the client's own estimate (about 4 characters a token) of the words sent and of the words of the answer that the saved tags make, so they are a floor: the thinking that the model does before it answers is counted by Groq and cannot be counted here. What the thinking costs on the larger model is what VOICE-4 measures (live) against VOICE-3 on the same 30 texts.

### Meeting notes for sales teams (United States)

Counted, no AI call: 169 texts of 5 competitors, sent in 11 requests.

| | Tokens |
|---|---|
| The words sent, with the instructions of RR-07 (the estimate of the client, about 4 characters a token) | 13,589 |
| The words sent, with the new sentence of RR-08 (the same estimate) | 13,842 (+253) |
| The words of the answers that the saved tags make (a floor: no thinking) | 3,464 |
| **Counted, sent and answered, no thinking** | **17,306** |
| Measured by the saved run for the tags step (`openai/gpt-oss-20b`) | 17,647 |
| The difference: thinking, and the estimate's own error | 341 |

### GST billing for small shops (India)

Counted, no AI call: 98 texts of 4 competitors, sent in 8 requests.

| | Tokens |
|---|---|
| The words sent, with the instructions of RR-07 (the estimate of the client, about 4 characters a token) | 7,743 |
| The words sent, with the new sentence of RR-08 (the same estimate) | 7,927 (+184) |
| The words of the answers that the saved tags make (a floor: no thinking) | 2,010 |
| **Counted, sent and answered, no thinking** | **9,937** |
| Measured by the saved run for the tags step (`openai/gpt-oss-20b`) | 9,802 |
| The difference: thinking, and the estimate's own error | -135 |

### Making Tax Digital bookkeeping (United Kingdom)

Counted, no AI call: 112 texts of 4 competitors, sent in 8 requests.

| | Tokens |
|---|---|
| The words sent, with the instructions of RR-07 (the estimate of the client, about 4 characters a token) | 8,437 |
| The words sent, with the new sentence of RR-08 (the same estimate) | 8,621 (+184) |
| The words of the answers that the saved tags make (a floor: no thinking) | 2,352 |
| **Counted, sent and answered, no thinking** | **10,973** |
| Measured by the saved run for the tags step (`openai/gpt-oss-20b`) | 10,411 |
| The difference: thinking, and the estimate's own error | -562 |

### The rule, and what it says

The rule was written in `docs/evals/SAMPLES-3.md` before any call: the larger model fits when VOICE-4 tagged all 30 texts without stopping and within its cap of 20,000 tokens, and each of the three full reports, with its tags step scaled by VOICE-4's tokens over VOICE-3's, stays within the report's cap of 150,000 tokens.

VOICE-3 (`openai/gpt-oss-20b`): 6,398 tokens. VOICE-4 (`openai/gpt-oss-120b`): 6,474 tokens. The ratio is 1.01.

| Report | Tokens in its run | Of them, the tags step | The tags step, scaled | The report, projected | Cap | Within it |
|---|---|---|---|---|---|---|
| Meeting notes for sales teams (United States) | 90,143 | 17,647 | 17,857 | 90,353 | 150,000 | yes |
| GST billing for small shops (India) | 82,158 | 9,802 | 9,918 | 82,274 | 150,000 | yes |
| Making Tax Digital bookkeeping (United Kingdom) | 108,911 | 10,411 | 10,535 | 109,035 | 150,000 | yes |

**The larger model fits.** The runs made with `openai/gpt-oss-120b` for the tags are listed under "Which model tagged each report"; a run that stopped before its tags step is not in that list.

## VOICE-4: the 30 texts, tagged with RR-08 part B1

The same 30 texts as VOICE-3 and SAMPLES-1, tagged by the step's own code on `openai/gpt-oss-120b`, with the sentence "If the text names a topic, give that topic, even when the text is mostly praise." added to the instructions of RR-07. The bar, for the reviewer: at least 24 right and at most 1 wrong (VOICE-3 was 19 right, 9 weak, 2 wrong; SAMPLES-1 16, 11, 3). **Judged by the reviewer, 2026-12-07** (RR-09, part A): **22 right, 7 weak, 1 wrong. FAIL** (the bar is 24 right and at most 1 wrong; VOICE-3 was 19, 9 and 2; SAMPLES-1 16, 11 and 3). The weak ones: 3 misses the support it names (weeks without an answer); 7 names more features and that it is free, and is tagged "other"; 14 misses the missing tutorial; 21 judges nothing about the product, but is tagged "about the product"; 23 complains about how hard the product is to use, and the price it names is another company's; 26 says adding a bill is "quick and easy" and is tagged "other"; 29 is a privacy complaint, tagged "bugs". The wrong one: 13 (about another company altogether, tagged "about the product" and "positive"). **The reviewer's decision:** the tags stay on `openai/gpt-oss-120b` with the sentence of RR-08 (better than VOICE-3: 22 right against 19, 1 wrong against 2, for the same tokens), and there are no more tag rounds: the 30 texts are the test set, and more changes to the instructions tuned to them would make the score look better than the tags are. The tags are a known limit (22 of 30 right). The builder has not judged them.

30 of 30 texts got a tag; 11 differ from their VOICE-3 tags and 17 from their SAMPLES-1 tags (topics, tone or "about the product"). Time: 61 s.

| # | Competitor | Text | SAMPLES-1 tags | VOICE-3 tags | Judged in VOICE-3 | Tags now | Reviewer (right, weak or wrong) |
|---|---|---|---|---|---|---|---|
| 1 | FreeAgent | Website is much better It’s a reasonable app but misses key details that are easily viewed on the website, such as, Salary. There is no apparent “my money” section. If there is, it’s not readily accessible. | missing features; negative; about the product | missing features; mixed; about the product | right | missing features; mixed; about the product | right |
| 2 | Xero Accounting | Great App! Fantastic App to use for MTD. Very helpful customer services. Easy to follow webinars. Very informative and clear to follow and use. | support; positive; about the product | other; positive; about the product | weak | ease of use, support; positive; about the product | right |
| 3 | Otter Business | And out of nowhere, after posting this comment, Otter.ai now has responded after ghosting me for 3,5 weeks. They are no longer quoting the CCPA, but now are misinterpreting the GDPR and claim that every user is their own little GDPR data controller island and they're merely a "hosting platform". | other, support; negative; about the product | other; negative; about the product | weak | other; negative; about the product | weak |
| 4 | Xero Accounting | Update means doesn’t update! Last weeks update has stopped bank fees on the app. Despite going back in on laptop and re linking it still doesn’t work. Useless | bugs; negative; about the product | bugs; negative; about the product | right | bugs; negative; about the product | right |
| 5 | Fireflies AI | This App is Amazing Is a game changer app | ease of use; positive; about the product | other; positive; about the product | right | other; positive; about the product | right |
| 6 | Chorus | Forced reroute to app with limited features Chorus now won’t allow me to log into the site via mobile browser. It is forcing me to use the app, I am continuously rerouted no matter how I try to log in. The app has limited features and I cannot complete the urgent task I’m trying to do - in this case | other, support; negative; about the product | ease of use; negative; about the product | weak | missing features; negative; about the product | right |
| 7 | FreeAgent | Early days but excellent compared to previous Accountant changed hands and recommended getting a Mettle account and FreeAgent which is free with the account. So much better and many more feature than my previous cash flow software. | missing features, price; positive; about the product | other; positive; about the product | weak | other; positive; about the product | weak |
| 8 | Fireflies AI | Keep charging after cancel It’s ridiculous how they keep charging you after you cancel, even after making the cancellation process already difficult. It should be one click. | price; negative; about the product | price; negative; about the product | right | price; negative; about the product | right |
| 9 | Chorus | Crashes and gets stuck constantly When using the app to simply play videos it gets stuck 99% of the time. It freezes or crashes completely. It makes you wonder if they test this or based on the other comments even care at all. | bugs, speed; negative; about the product | bugs, speed; negative; about the product | right | bugs; negative; about the product | right |
| 10 | Zoho Books | Good Professional Billing app Overall experience is good free version only gives you most of the features no ads love it. | price; positive; about the product | price; positive; about the product | right | price; positive; about the product | right |
| 11 | Zoho Books | Excellent App! Humne haal hi mein apne e-commerce business ke liye Zoho Books use karna shuru kiya hai aur hum iske features se kaafi impress hain. Iska UI bahut clean aur easy to use hai, jisse bookkeeping kaafi simple ho gayi hai. Already loving it! Highly recommended. | ease of use; positive; about the product | ease of use; positive; about the product | right | ease of use; positive; about the product | right |
| 12 | Fireflies AI | Duo app need updating They need to update the duo app then this will be a five star. Love using their software and can’t wait for the hardware to come out. Take the time to fully leverage the duo please. Not just a simple port. | missing features; mixed; about the product | missing features; mixed; about the product | right | missing features; mixed; about the product | right |
| 13 | FreeAgent | They really stuffed it up pretty good. They had it all: Lines of dependable PC hardware, an excellent operating system that was much more advanced than what people were used to, and they were even selling a cost-competitive CPU (the 6x86) with their branding soon-enough. But even with a properly-big | other; mixed; not about the product | speed; positive; about the product | wrong | other; positive; about the product | wrong |
| 14 | Fireflies AI | No Tutorial I wish there was a good tutorial that came with the subscription, it’s really a shot in the dark knowing if it’s working correctly or not. Would also like to have video of both people in the zoom call, unfortunately it’s only the person that’s doing the talking is being videoed. | support; mixed; about the product | missing features; mixed; about the product | weak | missing features; mixed; about the product | weak |
| 15 | Xero Accounting | Easy to use for a limited company I use it remotely for quoting, invoicing and purchasing and I find it very very easy to use! Highly recommend above the other apps for accounting | ease of use; positive; about the product | ease of use; positive; about the product | right | ease of use; positive; about the product | right |
| 16 | Zoho Books | Excellent Before using zoho, I am doing invoice and quote, dc etc. in ms excel it is very different to tracking. Once started in zoho my account tracking is very very easier thanks for Mr. Founder. And finally in my lifetime once I want to meet Dr. Sridhar Vembu sir 🙏🙏 | ease of use; positive; about the product | ease of use; positive; about the product | right | ease of use; positive; about the product | right |
| 17 | Xero Accounting | Why have I waited almost 20 years Wish I’d done it sooner, haves so much time and stress | ease of use; positive; about the product | other; positive; about the product | right | other; positive; about the product | right |
| 18 | Fireflies AI | Nailed it! I have only one issue… I am the risk manager for a hospital and to be able to use this app for work meetings I need to know that recordings and summaries are not stored on your servers, and that the app is compliant with the HIPAA standard, otherwise I would be committing a crime every | missing features; positive; about the product | other; mixed; about the product | right | other; mixed; about the product | right |
| 19 | Zoho Books | No update of 12 percent slab Please do this | missing features; mixed; about the product | price; negative; about the product | wrong | missing features; negative; about the product | right |
| 20 | Fireflies AI | The Best Best AI notetaking app I’ve used, and I believe I’ve tried most of the top contenders. Huge asset. | ease of use; positive; about the product | other; positive; about the product | right | other; positive; about the product | right |
| 21 | FreeAgent | Thanks for the recommendation, will take a look at Starling Bank and FreeAgent. | other; positive; about the product | other; mixed; not about the product | right | other; positive; about the product | weak |
| 22 | Fireflies AI | Amazing App This app really is an assistant that does it all, you have to try it!!! | ease of use; positive; about the product | other; positive; about the product | right | other; positive; about the product | right |
| 23 | QuickBooks Online | I started with mercury recently and absolutely love it. The Books stuff seems to be OK, which is a huuuuge improvement over QuickBooks Online which is now an unwieldy pile of crap that nobody should use. As of Jan 1 Mercury says they will start charging $30/month, which is cheaper than other | speed; negative; about the product | ease of use; negative; about the product | right | price; negative; about the product | weak |
| 24 | Zoho Books | PGM India It is working very well. Our company has used this software for five years. | other; positive; about the product | ease of use; positive; about the product | weak | other; positive; about the product | right |
| 25 | Fireflies AI | LOVE THIS APP I'm using this app to transcribe some very long courses I'm taking. The app summarized things PERFECTLY and concisely. This app is everything I needed and more. Highly recommend! | accuracy; positive; about the product | other; positive; about the product | weak | accuracy; positive; about the product | right |
| 26 | FreeAgent | It just gets better and better! When our accountant suggested changing to FreeAgent I thought, no, not another half baked bookkeeping programme! I could not have been more wrong! This does everything I need and now, with the app, adding a copy of a bill is so quick and easy. It was quite time | other; positive; about the product | other; positive; about the product | weak | other; positive; about the product | weak |
| 27 | Fireflies AI | Best Meeting Notes and Video Summaries! I have tested multiple AI note taking platforms in the past 6 months and this is hands down the BEST one I have found. Multiple integrations with meetings on the TIER 1 platforms make the integration seamless. And the response from my colleagues and our | integrations; positive; about the product | other; positive; about the product | weak | integrations; positive; about the product | right |
| 28 | Xero Accounting | Easy to use This app is very user friendly, even for a novice. | ease of use; positive; about the product | ease of use; positive; about the product | right | ease of use; positive; about the product | right |
| 29 | Otter Business | I remember being on sensitive zoom calls and seeing Otter.ai join. Had to track down which person was using it, and even they were clueless as to how it got there, and the client kept rejoining despite the user trying to stop it. I've never used this service so I don't know if the user was being | other, support; negative; about the product | other; negative; about the product | right | bugs; negative; about the product | weak |
| 30 | QuickBooks Online | I'm building something similar. One area I see being a massive problem is separating 'brands' and 'products', especially with companies that do a really poor job of delineating between their different brands over time. For example 'Quickbooks', 'Quickbooks Online', 'Intuit Quickbooks' all show up | other; mixed; about the product | other; mixed; not about the product | right | other; mixed; not about the product | right |

VOICE-4 used 6,474 of 20,000 tokens, all on `openai/gpt-oss-120b`.
