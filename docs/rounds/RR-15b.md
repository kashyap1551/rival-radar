# RR-15b — The reviewer's answers to RR-15, and one line added to bar 1 before any call

Written by the reviewer, 2026-12-08. Stay on `rr-15-thinking`. **No live AI call, no paid call.** Never read `.env*`. No new package. Commits by named files, messages starting "RR-15b", no `Co-Authored-By` trailer. Do not merge. Every sentence in this round file is approved.

**Done when:** the answers are recorded, THINKING-1.md has the added line, the command reports what it needs, both checks are green and GitHub's checks pass.

## A. Records (DECISIONS, an RR-15b section, one dated line each)
1. The reviewer accepts RR-15, including the choices made where the round file left room (`max_tokens` and no `temperature`; low effort; the verdict's own route and limit).
2. Q1 (how bar 1 is read): yes, "every lesson" is every lesson the step shows. One line is added to bar 1, by the reviewer, before any call (part B): otherwise a model could pass by writing many lessons and having the checks drop the weak ones.
3. Q2 (longer time limits for the paid steps): keep them. After the owner's test, set them from the seconds it records, with 50% to spare.
4. Q3 (a 403 that is a moderation flag): leave it until it is seen once.

## B. Bar 1, one added line (`docs/evals/THINKING-1.md`)
1. Under "How bar 1 is read", add as the last point, word for word:
   - "Added by the reviewer on 2026-12-08, before any call: in each market, the lessons the checks drop may be at most one more than the saved Qwen run dropped for the same input."
2. The command (`npm run eval -- thinking1`) must print and write, for each market, how many lessons Sonnet's run showed and dropped, next to the saved Qwen run's counts, and PASS or FAIL for this line. If the saved samples do not record the dropped count, say so in the report and write the count as "not known", which fails the line.
3. Tests, and a break check: one more dropped lesson than allowed fails; turn the line off and see that test turn red; restore.
4. The dry run shows the new line in its plan.

## C. Finish
1. Run `npm run verify` and `npm run e2e`, read each exit status, and wait for GitHub's checks on the pushed commit.
2. Add a short "RR-15b" section to the end of `docs/rounds/RR-15-report.md`: what changed, the dry run, the checks. Fill in the GitHub line that RR-15 left open.
3. Commit by named files, push `rr-15-thinking`. Do not merge.
