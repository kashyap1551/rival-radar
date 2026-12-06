# Handoff: the owner's open steps

As of 2026-12-06, in RR-02. Pull requests #1 (RR-00) and #2 (RR-01) are merged.

1. **Rate the Day 0 lessons before RR-05.** They are not needed before RR-02, RR-03 or RR-04. They are in [day0/DAY0-REPORT.md](../day0/DAY0-REPORT.md).
   - Under each market, mark every lesson of Set A and Set B as specific or generic. The bar is at least 7 of 10 specific in the set we keep.
   - Under each competitor list, answer: are at least 4 of the top 5 you would name here?
   - Do not open the `day0/raw/` folder before you finish: it records which model wrote which set.
   - A lesson can be specific and still wrong. Rate first, then read "Accuracy problems" in [the RR-00 report](rounds/RR-00-report.md).
   - Tell the reviewer your ratings.
2. **Judge the competitor lists of the RR-01 check.** [docs/evals/PROPOSE-1-results.md](evals/PROPOSE-1-results.md) lists the proposals that passed for each of the 3 ideas. Idea 3 has 5, idea 2 has 4 and idea 1 has 2, because the pass bar (at least 5) was missed for ideas 1 and 2. Say whether the names are ones you would expect. Then decide what to do about the missed bar: see question 1 in [the RR-01 report](rounds/RR-01-report.md).
3. **Vercel project and keys, with the reviewer, at RR-06.** Create the project from the repository and add `GROQ_API_KEY`, `ACCESS_CODE` (at least 24 characters) and, if wanted, `TAVILY_API_KEY`. The names are listed in `.env.local.example`.

The reviewer opens the pull request for each round: `gh` is not installed on this computer, and the builder only pushes the branch.

The Groq key is already in `.env.local` on this computer.

## Known limits

Accepted by the reviewer on 2026-12-06 (RR-02, part A). Each stays until a round says otherwise.

- Competitors are found twice only by domain: two products on one domain (for example two Google apps) collapse into one.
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
