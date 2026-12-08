# RR-15c — A fair count for bar 1: the saved Qwen lessons go through today's code checks

Written by the reviewer, 2026-12-08. Stay on `rr-15-thinking`. **No live AI call, no paid call.** Never read `.env*`. No new package. Commits by named files, messages starting "RR-15c", no `Co-Authored-By` trailer. Do not merge. Every sentence in this round file is approved.

**Done when:** each market's saved Qwen lessons are counted again through today's code checks with no AI call; THINKING-1.md and the dry run use those counts; both checks are green.

## Why
RR-15b's last note: the saved US run (1 lesson dropped) was made before the repeated-point check existed. Sonnet will face today's checks, so the line added in RR-15b would compare two different sets of checks.

## A. Records (DECISIONS, an RR-15c section)
1. The reviewer's answer to RR-15b's question, before any call: the saved Qwen lessons of each market are put through today's **code** checks, with no AI call. Their saved lesson-check answers (the AI check on Groq) are kept as they are. The counts that come out are the baseline of bar 1's dropped-lessons line.

## B. The count
1. A script (no network) reads each sample's saved Qwen lessons and runs today's code checks on them, the same functions the lessons step uses.
2. It prints, per market: shown and dropped before (as saved) and now (today's code checks), and which check dropped each one.
3. Write the new counts into THINKING-1.md under the RR-15b line, as "Baseline recounted on 2026-12-08 with today's code checks, before any call", and use them in the command's PASS or FAIL.
4. A test that the baseline is the recounted one; the dry run prints it.

## C. Finish
1. `npm run verify` and `npm run e2e`, exit statuses read; GitHub's checks on the pushed commit.
2. Add an "RR-15c" section to the end of `docs/rounds/RR-15-report.md`: the table of B.2 and the dry run.
3. Commit by named files, push `rr-15-thinking`. Do not merge.
