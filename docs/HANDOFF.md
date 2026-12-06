# Handoff: the owner's open steps

As of 2026-12-06, after RR-00.

1. **Rate the Day 0 lessons** in [day0/DAY0-REPORT.md](../day0/DAY0-REPORT.md).
   - Under each market, mark every lesson of Set A and Set B as specific or generic. The bar is at least 7 of 10 specific in the set we keep.
   - Under each competitor list, answer: are at least 4 of the top 5 you would name here?
   - Do not open the `day0/raw/` folder before you finish: it records which model wrote which set.
   - A lesson can be specific and still wrong. Rate first, then read "Accuracy problems" in [the round report](rounds/RR-00-report.md).
   - Tell the reviewer your ratings. RR-01 waits for them.
2. **Open the pull request, as a draft.** The GitHub command-line tool is not installed on this computer, so the builder could not open it. Go to https://github.com/kashyap1551/rival-radar/pull/new/rr-00-foundation, use the title "RR-00: Foundation and the Day 0 test", copy the "Summary" section of the round report into the body, and choose "Create draft pull request".
3. **Vercel project and keys, with the reviewer.** Create the project from the repository and add `GROQ_API_KEY`, `ACCESS_CODE` (at least 24 characters) and, if wanted, `TAVILY_API_KEY`. The names are listed in `.env.local.example`.

The Groq key is already in `.env.local` on this computer.
