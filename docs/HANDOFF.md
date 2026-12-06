# Handoff: the owner's open steps

As of 2026-12-06, RR-04 is built and pushed on `rr-04-voice`; the reviewer opens and merges its pull request. Pull requests #1 to #4 (RR-00 to RR-03) are merged.

1. **Rate the Day 0 lessons before RR-05.** They are not needed before RR-02, RR-03 or RR-04. They are in [day0/DAY0-REPORT.md](../day0/DAY0-REPORT.md).
   - Under each market, mark every lesson of Set A and Set B as specific or generic. The bar is at least 7 of 10 specific in the set we keep.
   - Under each competitor list, answer: are at least 4 of the top 5 you would name here?
   - Do not open the `day0/raw/` folder before you finish: it records which model wrote which set.
   - A lesson can be specific and still wrong. Rate first, then read "Accuracy problems" in [the RR-00 report](rounds/RR-00-report.md).
   - Tell the reviewer your ratings.
2. **Judge the competitor lists of the RR-01 check.** [docs/evals/PROPOSE-1-results.md](evals/PROPOSE-1-results.md) lists the proposals that passed for each of the 3 ideas. Idea 3 has 5, idea 2 has 4 and idea 1 has 2, because the pass bar (at least 5) was missed for ideas 1 and 2. Say whether the names are ones you would expect. Then decide what to do about the missed bar: see question 1 in [the RR-01 report](rounds/RR-01-report.md).
3. **The RR-02 competitor lists are judged** (done by the reviewer for the owner, 2026-12-06; [docs/evals/PROPOSE-2-results-3.md](evals/PROPOSE-2-results-3.md)). Idea 1 (US): yes; Clearbit is now part of HubSpot, so an "acquired or renamed" note would help in a later round. Idea 2 (India): yes, but "Paytm Splitwise" looks like an invented product name, because Paytm's own feature is not called that. Idea 3 (UK): yes. Idea 4 (India GST): yes by the bar; the top 5 still lean to accounting software, and Vyapar and myBillBook passed lower down. The relevance order added in RR-03 should help, and the next propose check must look at it.
4. **Vercel project and keys, with the reviewer, at RR-06.** Create the project from the repository and add `GROQ_API_KEY`, `ACCESS_CODE` (at least 24 characters) and, if wanted, `TAVILY_API_KEY`. The names are listed in `.env.local.example`.

The reviewer opens the pull request for each round: `gh` is not installed on this computer, and the builder only pushes the branch.

The Groq key is already in `.env.local` on this computer.

## Known limits

Accepted by the reviewer on 2026-12-06 (RR-02, part A). Each stays until a round says otherwise.

- Competitors are matched only by domain: two products on one domain (for example two Google apps) collapse into one.
- A competitor added by domain uses its home page as the product page, and its company name is guessed from the page title.
- A page that answers 403 ("the site turned our reader away") passes the check, with a note that its archived copy will be tried. A robots.txt refusal and a page that is not a web page fail.
- Two tabs on the same report can both run a step: the lock works inside one tab only.
- The limit of 1 request a second for each site is not shared between requests, because each request builds its own reader.
- "Try again later" is a message plus a "Try again" button; it does not wait for you.
- The time estimate is the sum of the step estimates (850 seconds for a full report, 235 for the free brief); the estimates for steps not built yet are guesses.
- The note "page served in {language}" shows only in the Day 0 limits, not on a confirm card.
- A port in a typed domain is dropped, not refused (`example.com:8080` becomes `example.com`), because only ports 80 and 443 are used.
- The free brief asks the AI for 5 competitors, so that 3 are likely to pass the checks.
- "Based on third-party documentation" is not used by any code yet, because "Sources and limits" is not built.
- RR-02, RR-03: the pages, facts and history routes are limited for each visitor (60, 30 and 30 requests in 10 minutes), counted in each server's memory like the check route, so on Vercel the limit is not exact. The history limit was not set by the reviewer.
- RR-02: when the free AI allowance runs out for a minute, the browser waits up to 90 seconds, at most 5 times for one competitor, and then stops the step as "Stopped for now"; "Try again" carries on from the competitors already done.
- RR-03: the facts and history routes each handle one competitor and may run up to 300 seconds, the most that Vercel allows a function on the Hobby plan. A competitor that needs longer fails with "Try again". On the free Groq account most of that time is spent waiting for the per-minute allowance, not for slow answers.
- RR-03: the plan rule shows that a plan's name and its price stand together in one run of at most 300 characters. It does not show that they belong together. In the facts check 2 it refused all 6 prices on the wrong plan, but it also refused 3 claims in the US and 3 in India (11.1% and 12.5%, the bar is 10%); the 3 in India were correct refusals. The AI sometimes cites the price line without the plan's name above it, so some right prices are still missing from a report.
- RR-03: the pages follow the first country only, and the country page is tested on fixtures only: no live check has read a country page. A note says when the page read is not the one for the country. (Accepted by the reviewer, RR-04.)
- RR-03: a report stored before RR-03 has pages without a signature. "Find the facts" refuses them with "Read the pages again" and nothing reads them again by itself: start a new report.
- RR-03: the history archive reads wait up to 25 seconds, with one more try after 3 seconds, while the pages route waits 8 seconds and does not try again. History reads one copy for each quarter over two years, for the home page and the pricing page only.
- RR-03: a history change must show something quotable on both sides, so a plan that only appeared or only disappeared is not reported. A price counts only when the new price stands in 2 copies in a row (or in one copy and the page today) and the old price stands in the copy before it; a price that only the page today shows is held back, not counted.
- RR-03: in the history check 1, the US market missed bars 2 and 3 (all 5 changes the AI gave were refused by code and none was kept) and India met all four bars, but only 1 change was kept (Busy's audience, SMBs to MSMEs). No price change was counted or held back for any competitor in the live run, so Rule 5 is tested on fixtures only, and the Tally bar passed because the AI gave no change for Tally. A competitor shown as "No change" means the AI named no change in the lines it was shown (at most 2,000 tokens of changed lines), not that the pages are the same.
- RR-04: in the history check 2, India met all four bars and the US met three: bar 2 failed at 1 refusal of 7 changes (14.3%, the bar is 10%; the refusal was a price change whose plan name was not in its quote). One real price change was counted (Otter, Business plan, $20.00 to $19.99 a user a month, home page, 2025-09-01 to 2025-12-01) and two were held back by Rule 5 (Tally, ₹285 to ₹750 and ₹300 to ₹2,250); Rule 5 is therefore no longer tested on fixtures only. History asks about at most 4 pairs of copies for a competitor (one call each), so a competitor with more pairs with changed prices or plans has the others left out; the note on the competitor says how many.
- RR-04: the support check (`openai/gpt-oss-20b`) now has room for its thinking (600 tokens and 25 for each claim, at most 1,500) and refuses an answer that was cut off even when it still reads as JSON. After the fix no claim was left without an answer (7 of 51 before). The other steps (facts, history, proposals, tags) still accept a cut-off answer that happens to read; only the support check refuses it.
- RR-04: an App Store app is taken only if its name holds the product's name as whole words and its seller is the competitor. In VOICE-1 this refused Day 0's three wrong matches (ClearPro, TallyIra, Zoho Books), and also three apps that look like the competitor's own under another name (Busy, Sage Accounting, KashFlow Go), so those competitors have no reviews.
- RR-04: the tagging instructions do not say that a text naming no topic is "other", so a review with no content ("Amazing Great App") is often tagged "ease of use" and the count for that topic is probably too high. A group of texts whose answer cannot be used after the one retry stays untagged and is counted as untagged; nothing asks again by itself.
- RR-04: tagging costs about 80 to 95 tokens a text on `openai/gpt-oss-20b` (VOICE-1: US 347 texts, 32,426 tokens; India 128 texts, 9,750). A competitor with 100 reviews and 50 comments costs 10,000 to 14,000 tokens, so a full report of 8 competitors with all their reviews can pass the 150,000-token cap with the other steps: the tags step then stops as "cap" and the texts not tagged are counted as untagged. The VOICE-1 cap (50,000 for three markets) was too small: the UK was left 71% untagged.
