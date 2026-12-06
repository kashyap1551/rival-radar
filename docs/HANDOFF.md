# Handoff: the owner's open steps

As of 2026-12-06, RR-02 is built and pushed on `rr-02-facts`; the reviewer opens and merges its pull request. Pull requests #1 (RR-00) and #2 (RR-01) are merged.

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
- RR-02: the facts route trusts the page text that the browser sends it. A user can only change their own report with it; the quotes in that report are checked against the text they sent.
- RR-02: the pages route and the facts route are limited for each visitor (60 and 30 requests in 10 minutes), counted in each server's memory like the check route, so on Vercel the limit is not exact.
- RR-02: when the free AI allowance runs out for a minute, the browser waits up to 90 seconds, at most 5 times for one competitor, and then stops the step as "Stopped for now"; "Try again" carries on from the competitors already done.
- RR-02: the history step is still not built, so the facts are of today's pages only.
- RR-02: App Store candidates are the 15 most rated, so large apps that are not competitors can appear after the AI's names (see question 1 of the RR-02 report).
- RR-02: a plan claim is refused when the plan's name is not in its quote. That stopped prices put on the wrong plan (6 in the live facts check) but also lost at least 7 right ones, because a span of more than 300 characters is cut to the line that holds the numbers, which often lacks the plan's name (see question 2 of the RR-02 report). Until a round changes that, some real prices are missing from a report.
- RR-02: pages are read from the competitor's own domain, whatever the user's country. In the facts check the UK idea read the US pages of QuickBooks and Xero (prices in dollars). Country pages come with a later round, if wanted.
- RR-02: on the free Groq account the facts step took 66 to 193 seconds for 5 competitors, and 6 of 14 Qwen calls took 53 to 64 seconds. The live route stops an AI call after 30 seconds, so a slow answer (as opposed to a wait that Groq asks for) fails the step with "Try again" (see question 6 of the RR-02 report). The step is estimated at 120 seconds for a full report.
