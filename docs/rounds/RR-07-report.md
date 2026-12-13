# RR-07 report: the plan rule in history, lessons that say what to do, sharper tags, and the US sample again

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status:** DONE for parts A, B1 to B5, C and D. Everything is built, tested and pushed on `rr-07-fixes`; it is not merged. **One live bar was missed again, and the bars were not changed after the runs:** bar 2 of SAMPLES-1 (at most 10% of claims dropped) for the US sample, 8 of 67 (11.9%; SAMPLES-1 was 15.0%). Every other bar of the US sample and of the free brief was met. Two things are for the reviewer to rate and are blank on purpose: VOICE-3's 30 tagged texts and the new US lessons. The OWNER step (the Vercel project and keys, HANDOFF item 4) is still open and is not part of this round.

- **The free brief now makes its 5 minutes:** 3 min 59 s (SAMPLES-1: 5 min 26 s), 27,583 tokens of 30,000, bars 1 and 2 pass (1 of 11 dropped, 9.1%), and only `openai/gpt-oss-120b` was used. Reading the history took 95 seconds (it was 187), from one archive copy for each half-year.
- **The plan rule (B1) helps where the plan's name is a heading above the price, and does not where it is not.** Re-checked on the saved runs with no AI (post hoc, the rule was written after the results): the UK would have 6 of its 9 refused changes stand (bar 2 from 17 of 86 to 11 of 86, still above 10%); the US would have 0 of 3. The new US run agrees: the same 3 Avoma price changes were refused again, because the older quote of each Avoma change is one sentence that names all three plans with their prices ("Avoma's Starter plan costs $19/user/mo, the Plus plan costs $49/user/mo ...") and the newer quote is the bare price ("$29"), so no heading stands above a price. 5 of the 8 US drops are Avoma's plans (3 changes, and 2 facts refused by the facts step's own plan rule, which this round did not change). Question 1.
- **The lessons say what to do.** The 4 US lessons built on reviews (1, 2, 3 and 8) each name what customers complain about and give one product decision ("Build a mobile experience that reliably plays recordings without crashing"); lessons 1, 2, 3 and 8 cite a text picked by code, and 18 such texts are in the report as entries marked "Picked by code" (DRAFT). The reviewer rates them: the column is blank. The lessons check said "yes" to 8 of 10, "partly" to 1 and "no" to 1 (SAMPLES-1: yes 0, partly 9, no 1).
- **Gong is among the competitors this time** (not a bar): Gong.io, Chorus, Fireflies AI, Otter Business, Avoma. In SAMPLES-1 the home-page check lost Gong to the slow network. I cannot say how much the second try (B5) did, because the run does not record it.
- **VOICE-3:** 6,398 of 20,000 tokens, 30 of 30 texts tagged, 20 of the 30 differ from their SAMPLES-1 tags. The bar (24 right, at most 1 wrong) is the reviewer's to judge.
- **Checks:** `npm run verify` green (947 tests in 51 files; RR-06: 920 in 48); `npm run e2e` green (84 browser tests; RR-06: 76).

## Parts

| Part | Done | Commits | Files |
|---|---|---|---|
| A. Records | Yes. The merge hash of #7, the reviewer's ratings of the SAMPLES-1 lessons (free brief 6 of 7, US 5 of 9, India 6 of 6, UK 5 of 7) and tagged texts (16 right, 11 weak, 3 wrong), RR-06's wording approved with its two edits ("See the plans", the plans page's first sentence), the answers to RR-06's questions: each a dated line in DECISIONS, the ratings in `SAMPLES-1-results.md` (a hand-rated file: `npm run sample -- results` must never overwrite it) | 5298855 | `docs/DECISIONS.md`, `docs/HANDOFF.md`, `docs/evals/SAMPLES-1-results.md`, `src/app/wording.ts`, `src/app/page.tsx` |
| B1. The plan rule in history | Yes. A price change stands when the plan's name is in the quote, or is a heading (a line of at most 60 characters with no amount in it) at most 3 non-blank lines above the price, with no other plan's heading and no other price between them; the quote runs from the heading to the price. A line that is exactly another plan's name (the names the AI gave for the pair's other changes, and a list of common plan names) is a stop. Tests: a heading above stands; a name 4 lines up is refused; another plan's price in between is refused; and more (no amount in a name line, "For teams" is not a heading, a non-price change is untouched) | 0e16b43 | `src/lib/history/judge.ts`, `src/lib/history/find.ts`, `src/lib/facts/rules.ts`, `tests/history.test.ts`, `tests/historyRun.test.ts` |
| B2. Lessons that say what to do | Yes. The only-one count is no longer in the lessons' evidence (the grid keeps its mark). For each counted topic with at least 5 texts, the 2 most recent texts about the product (cut at 200 characters, at a word) are added as entries with `n###` ids, after the counts, so the ids of the counts do not change. The lessons' instructions have the new sentence (a lesson built on reviews or comments names what they complain about, citing a text, and gives one product decision). The report file has an optional `example` field; the page and the Markdown export mark such an entry "Picked by code"; the lessons check is told what such an entry is | 0e16b43 | `src/lib/report/evidence.ts`, `assemble.ts`, `lessons.ts`, `lessonCheck.ts`, `types.ts`, `file.ts`, `markdown.ts`, `src/app/run/[id]/ReportView.tsx`, `src/app/wording.ts`, `tests/exampleTexts.test.ts`, `tests/offerReport.test.ts` |
| B3. Sharper tags | Yes. The four sentences, as the round file wrote them, in the tagging instructions | 0e16b43 | `src/lib/day0/prompts.ts`, `tests/voiceCaps.test.ts` |
| B4. A brief reads fewer copies | Yes. One archive copy for each half-year in a free brief (`BRIEF_COPY_INTERVAL_MONTHS = 6`); a full report keeps one for each quarter. The step estimates are set from the measured times: **800 seconds for a full report and 290 for a free brief** (were 950 and 235) | 0e16b43, 20ca9c2 | `src/lib/history/copies.ts`, `src/lib/history/serve.ts`, `src/lib/run/steps.ts`, `tests/runner.test.ts`, `tests/historyRun.test.ts` |
| B5. The home-page check asks twice | Yes. After "no answer within 10 seconds" (and nothing else), for everyone, the check waits 5 seconds and asks once more. A robots.txt timeout that is remembered for the origin is forgotten first, so the second try really asks the site again (a test fails without that) | 0e16b43 | `src/lib/intake/check.ts`, `propose.ts`, `serve.ts`, `src/lib/sources/website.ts`, `tests/intake.test.ts` |
| C. Live | Yes. `docs/evals/SAMPLES-2.md` (the checks, bars and caps) was committed before any live call; then the 30 texts were kept, the plan rule was re-checked on the saved runs, VOICE-3 was run, the US sample was made again, the free brief was made again, and `SAMPLES-2-results.md` was written. The new US report replaces `public/samples/us-meeting-notes.json`; the old run is kept as an earlier attempt. The UK sample was not run again | c57bc22, d36d94b, 20ca9c2 | `docs/evals/SAMPLES-2.md`, `docs/evals/SAMPLES-2-results.md`, `public/samples/us-meeting-notes.json`, `scripts/sample.ts`, `src/lib/samples/{recheck,voice3,results,stats}.ts`, `tests/{recheck,voice3,samplesStats}.test.ts` |
| D. Finish | verify and e2e green, screenshots taken, PRD, HANDOFF and DECISIONS brought up to date, branch pushed, not merged | the commit with this report | `docs/PRD.md`, `docs/HANDOFF.md`, `docs/DECISIONS.md`, `e2e/rr07.e2e.ts`, this report |

Not cut: nothing from the cut order (the free brief's live run, then B5) was cut.

One slip, fixed in the open: after part C's code was committed (c57bc22), `npm run verify` had printed a failing test (the results-file test still expected the old wording of the earlier-attempts line) and the commit went ahead anyway, because I piped the output to `tail`. No live call had been made. The test was fixed in d36d94b, before the first live call, and `verify` was green (exit 0 checked) before and after every live step.

## Checks

- `npm run verify`: tsc OK; lint OK, 0 errors, 0 warnings; **947 tests in 51 files passed**; build OK.
- `npm run e2e`: **84 browser tests passed** (desktop 1280 and phone 390, light and dark): the 76 of RR-06, and 8 new ones (`e2e/rr07.e2e.ts`): the new US sample opens as served, every id its lessons cite is in the file, a lesson cites a picked text, "Picked by code" and "Counted by code" both show, no serious accessibility issue and no sideways scroll; the home and plans pages carry the approved wording. No request to a step route or another host.
- Tests never call the network or the AI. Live calls were made only by `npm run sample` (the re-check read the web archive and called no AI).

## Live runs

All on the free Groq account. No search key was used. No other paid or metered service. The runs ran on this computer, in one process, with the step routes' own code (none went through Vercel). The checks, the bars and the caps are in `docs/evals/SAMPLES-2.md`, committed before the first call (c57bc22). Results, with each step's tokens and seconds beside SAMPLES-1's: `docs/evals/SAMPLES-2-results.md`.

### Tokens by model

| Run | `qwen/qwen3.8-27b` | `openai/gpt-oss-120b` | `openai/gpt-oss-20b` | Total | Cap | Time |
|---|---|---|---|---|---|---|
| The plan rule re-checked (post hoc; web archive only) | 0 | 0 | 0 | 0 | | |
| VOICE-3 (30 texts tagged again) | 0 | 0 | 6,398 | **6,398** | 20,000 | 5 s |
| US sample again (meeting notes for sales teams) | 37,595 | 26,119 | 26,429 | **90,143** | 150,000 | 10 min 21 s |
| Free brief again (US idea) | 0 | 27,583 | 0 | **27,583** | 30,000 | 3 min 59 s |
| **All** | 37,595 | 53,702 | 32,827 | **124,124** | | |

No allowance ran out, so nothing was STOPPED by one. The free brief used only `openai/gpt-oss-120b` (checked by code in the results). The US run's 10 min 21 s equals SAMPLES-1's by chance (the steps differ: 621 seconds in both).

### The bars

| Run | 1. Found quotes | 2. At most 10% dropped | 3. Tokens | 4. Time | 5. Lessons check ran |
|---|---|---|---|---|---|
| US again | PASS (53 of 53) | **FAIL, 8 of 67 (11.9%)** (SAMPLES-1: 15.0%) | PASS (90,143) | PASS (10 min 21 s) | PASS (yes 8, partly 1, no 1) |
| Free brief again | PASS (8 of 8) | PASS, 1 of 11 (9.1%) | PASS (27,583) | PASS (3 min 59 s; SAMPLES-1: 5 min 26 s) | n/a |
| VOICE-3 | | | PASS (6,398 of 20,000) | | The reviewer judges the 30 texts: bar 24 right, at most 1 wrong. Not judged by me |

- **Bar 2 (US).** What was dropped, by step: facts 3 of 20 (2 refused by the plan rule of the facts step, 1 by the support check), changes 3 of 8 (all Avoma, "the plan's name is not in the quote"), features 2 of 38 (the number rule: "over 100 languages" and "SOC 2 Type II" are not in the quotes), open roles 0 of 1. Refused by code alone: 10.4%. Had those 5 stood it would be 3 of 67 (4.5%), but the bar was fixed before the run and I report it as it is.
- **The plan rule re-checked on the saved runs (post hoc, rule written after the results):** US 0 of 3 would now stand (bar 2 stays 9 of 60); UK 6 of 9 would stand, one of them held back by Rule 5 (a price seen in one copy is not counted yet), so bar 2 would go from 17 of 86 (19.8%) to 11 of 86 (12.8%), still above 10%. It is an estimate: each refused change was rebuilt from its saved quotes and its two copies read again from the archive, and the plan was taken to be the heading above the price whose words are in the change's own sentence. A change that could not be rebuilt would count as still dropped; none was in that case. The new US run is the real figure for one market.
- **The free brief.** History 95 s (SAMPLES-1: 187 s), facts 101 s (92 s), lessons 5 s. The AI wrote 2 changes (SAMPLES-1: 3); one run each cannot say whether the fewer copies cost a change. Its lessons: 6 kept, 5 dropped by the checks (the lessons are not in bar 2); the reviewer rates the 6.
- **The US run's lessons (for the reviewer, not rated by me):** 9 lessons, 4 of them built on reviews, all 4 citing picked texts. Two of the lessons (2 and 3) say nearly the same thing about Gong's mobile commenting; and lesson 8 says "12 of 19 reviews tagged as bugs" for Chorus, which is the count shown in the report.
- **Gong** is among the competitors (not a bar). The competitors are still the first 5 proposals that pass the checks, in the order the list gives them; nothing was chosen by hand. Loop Notes+, an App Store find that SAMPLES-1 had, is not in this run.
- **The earlier US attempts** are kept in the results: attempt 1 (792 tokens, stopped for the slow network) and attempt 2 (the SAMPLES-1 report, 78,383 tokens). Their tokens are not in the table above.
- Bars were not changed after any result. Each run was made once.

## Screenshots

Saved in `screenshots/rr-07/` (not committed; the folder is ignored). Each is taken on desktop (1280) and phone (390), in light and dark, so 4 files each:

- `sample-us-*`: the new US sample, as the site serves it, with every part of the report open.
- `sample-us-picked-*`: the same page scrolled to the first "Picked by code" entry (Chorus: a recent 1-star review about bugs), beside the "Counted by code" entries.
- `home-*`, `plans-*`: the home page and the plans page with the approved wording.

## New wording (DRAFT)

Every sentence below is new in this round and is DRAFT until the owner approves it. RR-06's sentences are approved (A4), and so are the two edits ("See the plans", "These plans and prices are planned. Nothing can be bought yet, and no payment is taken."), which are not repeated. The AI's instructions (the new lessons sentence and the four tagging sentences) are not words a user sees; they are written as in the round file.

- **Picked by code**: the badge on an entry that is a recent review or comment picked by code as an example of a counted topic (`REPORT_VIEW.picked` in `src/app/wording.ts`). It stands where "Counted by code" stands for a count, and says that the entry is not a count. In the Markdown export it is the lower-case label "picked by code".
- **The entry itself**, built by code (`src/lib/report/evidence.ts`): "{competitor}: a recent {n}-star App Store review about {topic}, {date}: "{the text, cut at 200 characters}"", or "{competitor}: a recent Hacker News comment about {topic}, {date}: "{...}"".

## Questions

1. **Bar 2 failed again for the US (8 of 67, 11.9%).** 5 of the 8 drops are Avoma's plans: the older quote of each Avoma change names all three plans in one sentence and the newer quote is the bare price, so no heading stands above a price (B1 cannot help); and the facts step has its own "plan's name is in the quote" rule, which B1 did not touch and which refused 2 Avoma facts. Do you want (a) the same heading rule in the facts step (the 2 facts), (b) a rule for a sentence that names several plans with their prices (the 3 changes; riskier, because the quote would have to hold the plan's name and the price in one place), or (c) neither, and the bar read as it is? Had those 5 stood, the run would be at 4.5%. I did not change anything after the run.
2. **The layout where a plan's name follows its price** ("$19 / Startup / $29 / Organization") cannot be told from the stacked layout by code, so it is refused. A fix would need the AI to point at the heading, which costs tokens. Whether this layout explains the 3 UK changes that stay refused in the re-check (Sage's change, which is not a price change by the rule, and KashFlow's two annual prices) I have not checked. Accept the limit?
3. **Two limits I set in B1 that the round file did not give:** a heading is at most 60 characters with no amount in it, and "another plan's heading" is a line that is exactly that plan's name (so that "For teams" in a sentence is not one). Both are in `src/lib/history/judge.ts` (`HEADING_CHARS`, `NAME_LINES_UP`). They were set before the runs and not changed after. Are they right?
4. **Picked texts reuse the `n###` ids** and an optional `example: true` in the saved report file (older files are unaffected: they have no such field, and their counts keep their ids because the picked entries come last). One consequence: the "only one competitor lists it" count is gone from the lessons' evidence, so a full report that is running in a browser across a deploy of this change could see its ids shift when the lessons step is repeated. I judged that acceptable, because the lessons step is the last step with the model. Is it?
5. **The evidence given to the lessons is limited to 12,000 characters**, and a few picked entries can be cut in a large report (I saw it when I tried the saved UK data, with no AI call). The US report kept all 18. Raise the limit (more tokens for each report), or accept?
6. **The India and UK samples were made before B2 and B3** and are not run again. The home page offers all three as "Three finished reports", so a reader can see lessons written the old way next to the new US ones. Should they be re-run in a later round (about 82,000 and 109,000 tokens, about 10 and 13 minutes each), or left?
7. **For the reviewer: two tables in `SAMPLES-2-results.md` are blank on purpose.** The 15 lessons of the US report and the free brief (bar: 7 of 10 specific), and the 30 re-tagged texts (VOICE-3: right, weak or wrong; bar 24 and at most 1 wrong). I have not rated either.
8. **The old plan for RR-07 (re-check now, the weekly re-check, "What changed this week") is not built.** The PRD's table says so; the next round file is the reviewer's to write. The cut-order's first item (the weekly scheduled re-check) is still the first to cut.
9. **Step estimates and Vercel.** The estimates (800 and 290 seconds) are measured on this computer, in one process. Nothing has been timed on Vercel; that is the OWNER step (HANDOFF item 4).
