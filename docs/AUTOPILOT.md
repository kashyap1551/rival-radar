# Autopilot: how rounds run with the least owner time

The reviewer is an AI model: Claude (Anthropic), working as the owner's reviewer in a separate chat.

Written by the reviewer, 2026-12-06, on the owner's request: build fast, few interruptions, no cut in quality or testing.

## The loop
1. The reviewer writes round files into `docs/rounds/` (RR-00, RR-01, ...).
2. The owner types one word to the builder: **next**.
3. The builder runs the round below, alone, start to finish.
4. The builder pushes the branch and writes the round report. The reviewer opens the pull request (`gh` is not installed).
5. The owner tells the reviewer "done" (or the reviewer checks). The reviewer reads the report, the diff and the checks, does the live check in the browser, merges, and writes the next round.

The owner no longer copies transcripts. The round report in the repository replaces them.

## What "next" means for the builder
1. `git switch main` and `git pull --ff-only`.
2. Pick the round: the lowest-numbered `docs/rounds/RR-xx.md` that has no `RR-xx-report.md` on main, or whose report on its branch says `STOPPED`. For a stopped round, switch to its branch and do only the unfinished parts.
3. New round: `git switch -c rr-xx-<short-name>`. The new round file is given and uncommitted; `git status` may show only it.
4. Do the parts in order. After each part, run `npm run verify`, and also `npm run e2e` if any page changed. If a check fails, fix it, at most 2 attempts per part. Then commit that part by named files, with a message starting "RR-xx".
5. At the end, run both checks once more. Push the branch. The reviewer opens the pull request (`gh` is not installed).
6. Write `docs/rounds/RR-xx-report.md`, commit it and push it. It must contain:
   - **Status:** DONE or STOPPED, with the reason
   - **Parts:** each part done, with the files changed
   - **Checks:** both commands, with test counts
   - **Live runs:** tokens used for each model, and the time taken
   - **Screenshots:** where they are saved (not committed)
   - **New wording:** every new sentence a user will see, marked DRAFT
   - **Questions:** anything the reviewer must decide
7. **Chain:** if the round file says `Chain: RR-yy`, every check is green and no OWNER step is open, go straight on to RR-yy on the same branch and in the same pull request, and add its report. Never chain more than 2 rounds.

## Stop, report STOPPED, push the branch and stop when
- a check is still red after 2 fixes
- a part is marked OWNER (something only the owner can do, such as adding a key)
- a live AI run would go over the round's token cap
- a step needs anything outside this folder, or any secret except through `process.env` at run time
- something in the round file is unclear or contradicts the PRD

## Never
- read, print or copy `.env*` files or any key
- push to `main` (the one exception is the first commit in RR-00), force-push, or rewrite history
- merge a pull request
- call the network or the AI in unit or end-to-end tests
- spend money, or make live AI calls outside the `day0`, `sample` and `eval` scripts
- commit real personal data, full copies of other companies' web pages, or raw run data (keep it under gitignored folders)
- use any email in commits except 257561071+kashyap1551@users.noreply.github.com
