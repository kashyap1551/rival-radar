# Handoff: the owner's open steps

As of 2026-12-06, after RR-01. Pull request #1 (RR-00) is merged.

1. **Rate the Day 0 lessons before RR-05.** They are not needed before RR-02, RR-03 or RR-04. They are in [day0/DAY0-REPORT.md](../day0/DAY0-REPORT.md).
   - Under each market, mark every lesson of Set A and Set B as specific or generic. The bar is at least 7 of 10 specific in the set we keep.
   - Under each competitor list, answer: are at least 4 of the top 5 you would name here?
   - Do not open the `day0/raw/` folder before you finish: it records which model wrote which set.
   - A lesson can be specific and still wrong. Rate first, then read "Accuracy problems" in [the RR-00 report](rounds/RR-00-report.md).
   - Tell the reviewer your ratings.
2. **Judge the competitor lists of the RR-01 check.** [docs/evals/PROPOSE-1-results.md](evals/PROPOSE-1-results.md) lists the proposals that passed for each of the 3 ideas. Idea 3 has 5, idea 2 has 4 and idea 1 has 2, because the pass bar (at least 5) was missed for ideas 1 and 2. Say whether the names are ones you would expect. Then decide what to do about the missed bar: see question 1 in [the RR-01 report](rounds/RR-01-report.md).
3. **Vercel project and keys, with the reviewer, at RR-06.** Create the project from the repository and add `GROQ_API_KEY`, `ACCESS_CODE` (at least 24 characters) and, if wanted, `TAVILY_API_KEY`. The names are listed in `.env.local.example`.

The reviewer opens the pull request for RR-01: `gh` is not installed on this computer, and the builder only pushes the branch.

The Groq key is already in `.env.local` on this computer.
