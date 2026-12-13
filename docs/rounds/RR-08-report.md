# RR-08 report: tags on the larger model, the plan rule in the facts step, one lesson for each complaint, the India and UK samples again, and the deploy checklist

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: STOPPED, in part C only.** Parts A, B1, B2, B3, D and the finish are built, tested and pushed on `rr-08-tags`; nothing is merged. The two sample runs of part C did not make their reports, and each stopped for a reason that is not a bug in this round's three changes:

- **India** went through every step up to "Check the evidence" and then **"Write the lessons" failed** (`qwen/qwen3.8-27b`: the answer was not valid JSON, or was cut off, 6 asks in 3 runs of the command). It stands at 132,003 of 150,000 tokens, so a fourth run of the command (about 16,000 tokens) would have come to about 148,000 and was not made.
- **UK** stopped at "Read their history" because **the day's allowance of `openai/gpt-oss-120b` was used up** (Groq asked for about 5, 3 and 5 minutes; three runs of the command, the last after a longer wait, made one call more than the first). The rule of SAMPLES-3 is to stop cleanly and never switch model, so it stopped. To go on, when the allowance is back (it refills a little at a time; I could not tell when it will be enough): `npm run sample -- uk-mtd-bookkeeping`.

Because neither run finished, **`public/samples/in-gst-billing.json` and `public/samples/uk-mtd-bookkeeping.json` are not replaced** (they are still the RR-06 files, as SAMPLES-3 says), and **part B3 (one lesson for each complaint) has not been seen in any live report**: it is tested on fixtures only. What the live checks did show:

- **VOICE-4 ran:** 30 of 30 texts tagged on `openai/gpt-oss-120b` with the new sentence, 6,474 of 20,000 tokens (VOICE-3 on the small model: 6,398). 11 texts differ from their VOICE-3 tags and 17 from their SAMPLES-1 tags. **The reviewer's column is blank**; the bar is 24 right and at most 1 wrong (VOICE-3 was 19, 9 weak, 2 wrong).
- **The rule for the larger tagging model says it fits** (written before any call, not changed after): VOICE-4 tagged 30 of 30 within its cap, and each of the three saved full reports stays within 150,000 tokens with its tags step scaled by 1.01 (US 90,353; India 82,274; UK 109,035). So `MODEL_FOR_JOB.tagging` stays `openai/gpt-oss-120b`. The India run then tagged 129 of 129 texts on it for 13,513 tokens. The rule did not cover the day's allowance, which SAMPLES-3 says is only reported: it is what stopped the UK run (see question 3).
- **India bar 2 missed by a hair:** 10 of 98 claims written by the AI were dropped (10.2%; SAMPLES-1: 3.9%). Four of the 10 are "the plan's name is not in the quote": three of Busy's prices (for example "The Smart plan costs ₹16,500" with the quote "Billing, Accounting & Complete GST ₹16,500") and one myBillBook price change. I did not look at Busy's page layout, so I cannot say why B2's heading rule did not stand for them. The other six: 2 "lines not found" (a Tally fact and a myBillBook fact about how they sell), and 4 "support check said no" (2 ClearTax facts about its income-tax page, 1 Zoho fact about a sign-up button, 1 feature).
- **The cost of tagging was counted with no AI call** (before any live run): the new sentence adds 184 to 253 tokens to the words sent for a report; the counted floor and the measured tokens of the saved tags steps differ by 562 tokens or less for each of the three reports (341, -135 and -562).

## Parts

| Part | Done | Commits | Files |
|---|---|---|---|
| A. Records | Yes. The merge hash of #8 (`65e61a0d9dee4ed47e5abac1b2e8fe30d0c7ecc4`), the reviewer's ratings of the SAMPLES-2 lessons (free brief 5 of 6, US 7 of 9, both PASS) and of VOICE-3 (19 right, 9 weak, 2 wrong: FAIL), and the answers to RR-07's questions 1 to 9 | 4903206 | `docs/DECISIONS.md`, `docs/evals/SAMPLES-2-results.md` |
| B1. Tags on the larger model | Yes. One line in `src/lib/ai/models.ts` (`tagging: MODELS.gptOss120b`); the sentence "If the text names a topic, give that topic, even when the text is mostly praise." in the tagging instructions; a counting-only measure of the tags step's cost (`npm run sample -- count-tags`, no AI); `eval` and the tests read the model from `MODEL_FOR_JOB.tagging`; the sample script will not write a results file over one that holds the reviewer's ratings (`--force` overrides) | 7c2edbd, fb29744 | `src/lib/ai/models.ts`, `src/lib/day0/prompts.ts`, `src/lib/voice/tag.ts`, `src/lib/samples/tagcost.ts`, `src/lib/samples/voice4.ts`, `src/lib/samples/samples3.ts`, `scripts/sample.ts`, `scripts/eval.ts`, tests |
| B2. The facts step's plan rule | Yes. The heading rule of history (the plan's name up to 3 lines above the price, at most 60 characters, no amount, no other plan's name or price between) moves to `src/lib/facts/rules.ts` and the facts step uses it; the quote runs unbroken from the heading to the cited line; the layout guard of RR-04 stays; history re-exports the rule. One old test ("says more than the plan's name") was replaced on purpose, because it expected the exact-name rule | 69008df | `src/lib/facts/rules.ts`, `src/lib/history/judge.ts`, `tests/facts.test.ts` |
| B3. One lesson for each complaint | Yes, on fixtures. A lesson whose cited ids are all cited by another lesson of the same kind is dropped and counted (of two with the same ids, the later one); the instruction "A feature that two or more competitors list is table stakes, not a differentiator." is added. **Not seen live** (no lessons step finished) | f45ef5c | `src/lib/report/lessons.ts`, `tests/lessons.test.ts` |
| C. Live | **Partly.** Done: `docs/evals/SAMPLES-3.md` (checks, bars, rule, caps) committed before any call; the cost of tagging counted; VOICE-4; the rule applied. **Not done:** the India and UK samples (stopped, see Status). `docs/evals/SAMPLES-3-results.md` is written from what exists; a step that failed is shown with its tokens, and the by-model list says how many tokens it cannot give to a model | 392fbea, 6f80d27, 6cd839e, f686212 | `docs/evals/SAMPLES-3.md`, `docs/evals/SAMPLES-3-results.md`, `src/lib/samples/results.ts`, `src/lib/samples/samples3.ts`, `tests/samplesStats.test.ts`, `docs/DECISIONS.md`, `docs/HANDOFF.md` |
| D. `docs/DEPLOY.md` | Yes. The owner's checklist for Vercel's Hobby plan: the project from the repository, the three variable names (`GROQ_API_KEY`, `ACCESS_CODE`, `TAVILY_API_KEY`; names only), the route time limits against 300 seconds, the region, the Node version, and the checks after the first deploy; Vercel's pages are quoted with links and the date, and what could not be confirmed is marked. A test keeps its table of time limits equal to the routes' | 4cdf0ac | `docs/DEPLOY.md`, `tests/deploy.test.ts` |
| E. Finish | Yes: verify and e2e green, screenshots taken, PRD, HANDOFF and DECISIONS brought up to date, branch pushed, not merged | fb29744, 6cd839e, the commit with this report | `docs/PRD.md`, `docs/HANDOFF.md`, `docs/DECISIONS.md`, `e2e/rr08.e2e.ts`, this report |

Cut order: nothing was cut (D and B3 are done). The two samples that the round says never to cut were attempted and stopped.

## Checks

- `npm run verify`: tsc OK; lint OK, 0 errors, 0 warnings; **985 tests in 53 files passed** (RR-07: 947 in 51); build OK. Exit status 0, read directly (not through a pipe).
- `npm run e2e`: **92 browser tests passed** (desktop 1280 and phone 390, light and dark; RR-07: 84). The 8 new ones are in `e2e/rr08.e2e.ts`: the published India and UK samples open as served, every id a lesson cites is in the file, and a report made after B3 was committed (2026-12-07T01:09:19Z) holds no lesson that `dropRepeats` would drop. **Both samples are still the RR-06 files, so the last check does not run on them yet** (the check is ready for the files that a finished run writes). Exit status 0, read directly.
- Tests never call the network or the AI. Live calls were made only by `npm run sample`, and each run printed its tokens.

## Live runs

All on the free Groq account, on this computer, in one process, with the step routes' own code (none went through Vercel). No search key was used. Nothing else paid or metered. The checks, bars, rule and caps are in `docs/evals/SAMPLES-3.md`, committed (392fbea) before the first call, and were not changed after.

### Tokens by model

| Run | `qwen/qwen3.8-27b` | `openai/gpt-oss-120b` | `openai/gpt-oss-20b` | Total | Cap | Time |
|---|---|---|---|---|---|---|
| The cost of tagging, counted (no AI) | 0 | 0 | 0 | 0 | | |
| VOICE-4 (30 texts, tags on the larger model) | 0 | 6,474 | 0 | **6,474** | 20,000 | 61 s |
| India again, stopped at the lessons (3 runs of the command) | 76,616 | 46,924 | 8,463 | **132,003** | 150,000 | 13 min 22 s (the seconds each step ran for, 802 s) |
| UK again, stopped at the history (3 runs of the command) | 0 | 22,703 | 0 | **22,703** | 150,000 | 5 min 23 s (323 s) |
| **All** | 76,616 | 76,101 | 8,463 | **161,180** | | |

- India's 76,616 for Qwen is 29,578 in 10 calls that the saved run lists by model, plus the 47,038 tokens of the failed lessons step (6 asks), which the run records as tokens but not by model; the lessons job is Qwen's. The results file says so in a line. I count them as Qwen's from the job table, not from a model line.
- The India lessons failures cost 47,038 tokens, 36% of its total, for no lesson.
- Allowance state is inferred, not measured: Groq's message says the limit of `openai/gpt-oss-120b` is used up for now. Earlier runs on the same account used part of it (RR-07's report counts 53,702 tokens of this model for the US sample and the free brief). I cannot say how much of the 200,000 was left when RR-08's runs began.

### The bars

| Run | 1. Found quotes | 2. At most 10% dropped | 3. Tokens | 4. Time | 5. Lessons check ran |
|---|---|---|---|---|---|
| India again | not tested (no report) | **FAIL, 10 of 98 (10.2%)** for the steps that ran (SAMPLES-1: 3.9%) | PASS (132,003) | PASS (13 min 22 s) | not tested (lessons failed) |
| UK again | not tested | not a verdict: 1 of 8 (12.5%) in the history step alone, the only one that ran | PASS (22,703) | PASS (5 min 23 s, not finished) | not tested |
| VOICE-4 | | | PASS (6,474 of 20,000) | | The reviewer judges the 30 texts. Not judged by me |

- The bars are reported for what exists. Bar 1 and bar 5 cannot be tested without a report. The India bar 2 number is final for the four steps that ran (the lessons are not in it).
- Which model tagged: `openai/gpt-oss-120b` for the India run (13,513 tokens, 129 of 129 texts tagged for 2 competitors with counts). The UK run did not reach its tags step.
- Lessons dropped for making the same point: not seen (no lessons step finished).
- The competitors are still the first 5 proposals that pass the checks, in the order the list gives them; nothing was chosen by hand: India ClearTax GST, Zoho Books, TallyPrime, Busy GST, myBillBook GST; UK QuickBooks Self-Employed, FreeAgent Accounting, Xero Accounting, Sage Business Cloud Accounting, KashFlow Accounting.
- Earlier attempts (the RR-06 runs, kept as `.attempt-1.json`): India 82,158 tokens, UK 108,911; both made their reports. Their tokens are not in the table.

## Screenshots

Saved in `screenshots/rr-08/` (not committed; the folder is ignored): the published India and UK samples as the site serves them, desktop and phone, light and dark, with every part open (8 files: `sample-in-gst-billing-*` and `sample-uk-mtd-bookkeeping-*`). They show the RR-06 files, because no new sample was made.

## New wording (DRAFT)

No sentence that a user sees is new in this round: the home page, the plans page, the sample pages and the report view are unchanged. Two sentences were added to AI instructions (a user does not see them), as the round file gave them, and are listed here so the reviewer knows:

- DRAFT, tagging: "If the text names a topic, give that topic, even when the text is mostly praise."
- DRAFT, lessons: "A feature that two or more competitors list is table stakes, not a differentiator."

`docs/DEPLOY.md` and `docs/evals/SAMPLES-3.md` are for the owner and the reviewer, not for users.

## Questions

1. **The India lessons step fails with the current instructions and limits.** Six asks over three runs of the command failed (the answer was "not valid JSON" on the second try of the first two runs and "cut off before its end" on the second try of the third; I cannot see the first tries). Each pair of asks used about 15,800 tokens, about twice the 3,500-token answer limit plus the evidence, which points to an answer cut off at the limit (Qwen's thinking counts against the limit); this is not proven, because the sample script does not keep the answers of a failed step. The same step worked in RR-07 for the US (15,425 tokens for the whole step). I changed nothing, because the bars, caps and code were fixed before the runs and the owner is away. **Proposed for the next round:** (a) keep the first 4,000 characters of the answer of a failed step in `.cache` (git-ignored, never committed), (b) raise `LESSONS_STEP.maxCompletionTokens` (3,500) and the second ask's limit (3,000), for example to 6,000 each, which adds up to about 5,000 tokens to a report, (c) then run India again with `--again`. Do you agree, or do you want fewer than 10 lessons asked for instead?
2. **Was it right to run the command again after a lessons failure?** SAMPLES-3 says a run that stops (it names a network trouble and a model's allowance) is continued by the same command. A step whose answer cannot be used is not one of those two. I continued twice, which used 31,255 of India's tokens, and stopped when a third would have come to the cap. If you would rather such a failure be reported at once, the report would have been the same one run earlier and 31,000 tokens cheaper.
3. **The tags now share the day's allowance of `openai/gpt-oss-120b` with history, proposals, open roles and the whole free brief.** SAMPLES-3 asked only for the 150,000-token cap in the rule and said the allowance would be reported; it is what stopped UK. The India run used 46,924 tokens of this model (history 23,936, tags 13,513, open roles 8,674, proposals 801), so about 4 full reports fit in a day of 200,000 tokens, fewer if the free brief is also used. Options: keep it (the reviewer judges VOICE-4 first; if the tags are not better, put the line back); or put history's job on Qwen (not tested; it would use Qwen's allowance, which the lessons need); or make the samples on separate days. Which?
4. **Bar 2 for India is 10.2%, over the 10% bar by 0.2 points, and 4 of the 10 drops are "the plan's name is not in the quote" after B2.** The plan rule in the facts step is the part B2 changed; on Busy's three prices it did not help. I did not open Busy's page to see its layout. Should the next round look at whether the plan's name is further than 3 lines above the price there (then the limit is the question), or is a table (then it is a different rule)?
5. **The India and UK samples on the home page are still the RR-06 reports**, with lessons written the old way, next to the new US one. Leave them until the UK run and the India lessons are fixed, or take the two down from the list for now?
6. **For the reviewer, two columns are blank on purpose:** VOICE-4's 30 tags ("right", "weak" or "wrong"; bar 24 and at most 1 wrong; `docs/evals/SAMPLES-3-results.md`), and the lessons of the two new reports, which do not exist. The 30 texts are the same as in VOICE-3, so the table has the judged VOICE-3 column beside the new tags.
7. **Nothing has been timed on Vercel.** `docs/DEPLOY.md` lists what Vercel's pages did not settle (Fluid Compute's switch, the Node version for `engines >=22.9`, the label of a hidden variable, Hobby for commercial use, the region, where the logs are); they are the owner's to check at the first deploy.
