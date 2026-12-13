# Lessons check 2: why the India lessons step fails (RR-09, part B)

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written before any live call of RR-09. The inputs, the cap, the rule and the bar below are fixed now and are not changed after the runs.

**Name.** The round file calls this file `LESSONS-1.md`, but `docs/evals/LESSONS-1.md` already exists: it is RR-05's check of the lessons step, with its results and its ratings, and writing over it would erase them. This check is therefore `LESSONS-2` (this file, `LESSONS-2-results.md`, `npm run sample -- lessons2`). Everything else in part B is as the round file says.

## The question

The step "Write the lessons" failed for the India sample in RR-08: 6 asks over 3 runs of the command, none usable (the second try of the first two runs said "not valid JSON", the second try of the third said "cut off before its end"), 47,038 tokens, no lesson. The same step worked for the US sample in RR-07. Nobody kept the answers, so the cause is not recorded. The reviewer's reading: each model has about 8,000 tokens a minute on the free plan, one request's words plus its answer limit must fit under that, India's asks used about 7,900 tokens each, and Qwen's thinking counts against the 3,500-token answer limit. If that is the cause, raising the limit cannot work on this plan. This check proves the cause before anything is changed.

## What the builder counted without a call (before writing this file)

The lessons ask for each saved full report, rebuilt by the report's own code (`evidenceOf`, `evidenceItems`, `evidenceLines`) and sized with the client's own estimate (about four characters a token):

| Saved run | Entries | Shown to the AI | Instructions | Request words | With the 3,500-token answer limit | What the lessons step did |
|---|---|---|---|---|---|---|
| US (RR-07) | 92 | 81 | about 842 | about 3,524 | **about 7,866** | finished (15,425 tokens for the whole step) |
| India (RR-08) | 96 | 92 | about 842 | about 3,528 | **about 7,870** | failed (47,038 tokens, 6 asks) |
| UK (RR-08, the saved run stopped at the history step) | 11 | 11 | about 842 | about 632 | about 4,974 | not reached (that run stopped earlier; the evidence is only what the first steps kept) |

**The India ask and the US ask are the same size** (7,870 and 7,866), and the US one finished. So the size of the ask alone does not tell the failure from the success; the check below looks at what the model sent back. Also: the ledger counts a guess (the whole ask) for an answer that Groq refuses as not valid JSON and sends no count for, so some of India's 47,038 tokens may be guesses, not measured.

## What Groq's own pages say (read 2026-12-07)

The builder read these pages on 2026-12-07 and quotes them as they are written.

**The free plan's limits** (https://console.groq.com/docs/rate-limits, "Free Plan Limits"): the row for `qwen/qwen3.8-27b` is 30 requests a minute (RPM), 1K requests a day (RPD), **8K tokens a minute (TPM)**, 200K tokens a day (TPD). The page says "You can hit any limit type depending on which threshold you reach first." and "The following is a high level summary and there may be exceptions to these limits. You can view the current, exact rate limits for your organization on the limits page in your account settings." **The page gives no limit for a single request** other than these per-minute and per-day ones. The model's own page (https://console.groq.com/docs/model/qwen/qwen3.8-27b, a "Preview" model) gives a context window of 131,072 tokens and "MAX OUTPUT TOKENS 16,384", and lists the capabilities "Tool Use , JSON Object Mode , JSON Schema Mode , Reasoning , Vision".

**Its thinking** (https://console.groq.com/docs/reasoning):

- "Options for Reasoning Effort (Qwen 3.8 27B). The reasoning_effort parameter controls the level of effort the model will put into reasoning. Qwen 3.8 27B supports the following options:"
  - `none`: "Disable reasoning. The model will not use any reasoning tokens."
  - `default`: "Use the default behavior. On Groq, Qwen 3.8 27B does not return reasoning tokens at this setting."
  - `low`, `medium`, `high`: "Enable reasoning with a low effort level." (and a medium and a high effort level).
- In the parameter table: "reasoning_effort ... `none` and `default` are only supported by Qwen 3.8 27B."
- `reasoning_format`: "`parsed` Separates reasoning into a dedicated message.reasoning field while keeping the response concise. `raw` Includes reasoning within <think> tags in the main text content. `hidden` Returns only the final answer." And: "The format defaults to raw or parsed when JSON mode or tool use are enabled as those modes do not support raw. If reasoning is explicitly set to raw with JSON mode or tool use enabled, we will return a 400 error."
- `max_completion_tokens`: "Maximum length of model's response. Default may be too low for complex reasoning - consider increasing for detailed step-by-step solutions". The page does not say in so many words that thinking counts against this limit; the note suggests it, and the check below measures it.

**So Groq's docs say this model's thinking can be turned off (`none`) and that `reasoning_format: "hidden"` returns only the final answer.** What the step sends today (`src/lib/ai/groq.ts`, `src/lib/ai/models.ts`, `src/lib/report/lessons.ts`): the first ask of the lessons step sends `reasoning_effort: "low"` and `reasoning_format: "hidden"`, with `max_completion_tokens` 3,500 and JSON object mode; when an answer was cut off the repair asks again with `reasoning_effort: "none"`; when an answer was not valid JSON the repair keeps `"low"`.

## What is run

`npm run sample -- lessons2` (run 1), once. It runs **the lessons step alone**, through the step's own code (`writeLessons`, as the lessons route calls it), on **India's saved evidence from the RR-08 run** (`.cache/samples/in-gst-billing.json`; the same entries, rebuilt by the same code). Nothing is read from the web and nothing else is run. The step's first ask is the diagnosis: it is sent as the report sends it, and the client's one automatic repair (a second try after an answer that cannot be used) follows when needed. If the first ask is used, the step goes on as it does in a report (a second ask for the lessons that failed the code's checks, if any, and the check by `openai/gpt-oss-20b`), because the bar below asks for lessons that pass it.

- **Cap: 20,000 tokens in all**, for the run. `qwen/qwen3.8-27b` writes the lessons and `openai/gpt-oss-20b` checks them; `openai/gpt-oss-120b` is given no allowance. The code refuses a request that would pass the cap (the largest size it may have is set aside first). Two asks of about 7,900 are 15,800, so a first ask and its repair fit; a third Qwen request would not, and the step stops cleanly.
- **What it prints, for each request that Groq answered:** the step, the try, the finish reason, the input tokens, the thinking tokens and the answer tokens. Groq's numbers are read as follows (written now): the **thinking** is the number Groq reports for it (`completion_tokens_details.reasoning_tokens`, or `reasoning_tokens`); failing that, what the total holds beyond the prompt and the completion (the measure the token ledger already uses); failing that, an **estimate** (what was generated, less the client's estimate of the visible words), marked as estimated. The **answer** tokens are what was generated, less the thinking. Every number in Groq's usage object is also kept, by name, so the results show what Groq gives.
- **What is kept:** the raw answer of every ask that failed (not usable, or cut off), with its finish reason and tokens, in `.cache/samples/lessons2-1.json` (git-ignored, never published). **The results file shows the finish reason, the tokens and the shape of the answer in counts (characters, whether it starts and ends as an object, the braces left open, whether it ends inside a sentence, how many lessons were begun and how many different lesson texts were written), never the words of an answer.**
- **Stops.** If the day's allowance of a model is used up, the run stops cleanly and says so; no model is ever used in place of another. A run that got no answer at all (a network trouble, the allowance) is not kept and the same command is run again later; a run that got an answer is kept and is not run again.

## The rule, written before the call

The rule reads **the first ask of the lessons step (its first try)**. The limit of that ask is 3,500 tokens, so "more than half of it" is **more than 1,750 tokens of thinking**. The repair, and everything after the first ask, is reported but does not change the reading. The same rule is in code (`diagnose` in `src/lib/samples/lessons2.ts`), with tests.

| Reading | What was found | What is done |
|---|---|---|
| **R1** | The first ask was **cut off at the limit** (finish reason `length`), **and thinking used more than half of it** (more than 1,750 tokens). | **(a) Turn thinking off for the lessons step only.** Groq's docs allow it for this model (`reasoning_effort: "none"`, "will not use any reasoning tokens"), so (b), splitting the step into smaller asks, is not built. The step's asks (the first and the second) send `reasoning_effort: "none"`; no other step changes; the free brief's model (`openai/gpt-oss-120b`) keeps its smallest setting. Tests on fixtures, no network. Then **run 2** (`npm run sample -- lessons2-fix`), once, on the fix, with the same cap and the same evidence. |
| **R2** | Cut off at the limit, with thinking **at most half** of it. | Thinking is not the cause: the answer itself fills the limit. The rule names no fix. **Nothing is built.** The shape of the answer is shown (counts), and the reviewer decides in the report. |
| **R3** | **Not cut off** (finish reason `stop`, or Groq's `json_validate_failed`), **but not usable** (not valid JSON, or the wrong shape). | Show why (the shape, in counts), **build nothing**, and ask the reviewer in the report. |
| **R4** | The first ask was **used** (valid lessons, finish reason `stop`). | The failure did not repeat. Record it. **Build nothing.** |
| **R0** | No answer came back, or the first ask was cut off and Groq gave no count, so thinking cannot be told from the answer. | No verdict. Nothing is built. A network trouble or a used-up allowance is continued by the same command later. |

## The bar of run 2 (the run on the fix)

**Valid lessons that pass the lessons check, within the cap.** Four points, all needed:

1. The first ask gave a whole answer that was used (finish reason not `length`, and usable).
2. At least 5 lessons passed the code's checks (the step's own minimum).
3. The lessons check (the second check, by `openai/gpt-oss-20b`) ran: the result carries no note that it could not be made.
4. At most 20,000 tokens in all.

Run 2 is made once. If it misses the bar, part B is reported as **not solved**, with the numbers of both runs, and no second fix is tried in this round: the next step is the reviewer's. If the fix changes the lessons step for every report, the report says what it costs in tokens: the words sent are the same, so the change is counted from the two runs' thinking tokens and totals, beside the US step's 15,425 tokens in RR-07; it is not counted for a free brief, which does not use Qwen.

## What this check cannot show, written down now

- **That the lessons are good.** The bar shows that they are whole, pass the code's checks and the second check. Whether they are specific is the reviewer's rating (bar 7 of 10), and the column is left blank.
- **That the fix works for every market.** It is run on India's evidence only, once. The US and UK lessons are not run again here.
- **What happened in RR-08.** The answers of those six asks were not kept. This check shows what the same step does on the same evidence now; a model's answer is not the same twice (temperature 0.2, and Groq's own variation), so a run that does not fail is recorded as "the failure did not repeat" (R4), not as an explanation.
- **Time on Vercel.** Nothing here runs there.

## Where the result goes

`docs/evals/LESSONS-2-results.md`, written by the script (`npm run sample -- lessons2-results`, which also runs at the end of each run): the asks of each run with finish reason and tokens, the shapes of the failed answers, the reading of the rule, the bar of run 2, the tokens by model and the time. No words of an answer, no keys.

## Added in RR-10, before any call of run 2

Written on 2026-12-07 after the reviewer's answers to RR-09's questions, and before `lessons2-fix` was run. Nothing above is changed.

**What run 1 gave.** The rule read run 1 as R3 (both tries of the first ask were refused by Groq, with no count). The first lessons ask of the UK sample run, which is the same step with the same settings, was cut off at its limit with thinking at 3,188 of 3,500 tokens: R1 by the same rule. RR-09 did not choose between the two readings and asked.

**The reviewer's answer: build (a) now, on the UK measurement.**

1. **The guard.** `lessons2-fix` is made when the rule reads run 1 as R1, as before, and now also when it reads the first lessons ask that a sample run kept as R1 (`fixReading` in `src/lib/samples/lessons2.ts`, with tests). Run 1's own reading comes first; the sample run is looked at only when run 1 did not read R1. Any other reading (R0, R2, R3, R4) names no fix. The results file says which of the two the run was made on.
2. **The fix (a).** `reasoningEffort: "none"` on both asks of `writeLessons` (the first ask and the second ask for the lessons that failed), `LESSONS_STEP.reasoningEffort` in `src/lib/report/lessons.ts`. Groq's docs allow it for this model (quoted above: "will not use any reasoning tokens"). The answer limits (3,500 and 3,000), the instructions and the evidence are unchanged. The free brief's model, `openai/gpt-oss-120b`, has no `"none"`: the client gives it its smallest setting, `"low"`, which is what it used before, so nothing changes for a free brief. A fixture test checks the request that is sent.
3. **Run 2.** `npm run sample -- lessons2-fix`, once, on India's saved evidence, through the step's own code, **cap 20,000 tokens**, as in run 1. It records, for each ask, the finish reason, the thinking tokens and the answer tokens, and Groq's own sentence when it refuses an answer.
4. **The bar is the bar written above** (valid lessons that pass the lessons check, within the cap): the first ask gave a whole usable answer; at least 5 lessons passed the code's checks; the lessons check ran; at most 20,000 tokens.
5. **Tokens that Groq did not count** are shown as **"guessed (Groq gave no count)"** wherever a total includes them (the ledger now counts them apart; the printed lines and the results files show them). The guess itself stays, so that the caps stay safe.
6. **If run 2 misses the bar,** the round file says: (b) the step is split into smaller asks, each well under the per-minute limit, with fixture tests, and run 3 is made once with the same cap and the same bar. The design of (b) is written in this file, before run 3, if it is needed. If run 3 also misses, no third design is tried: part B and the samples stop and the report says so.

**What this still cannot show.** Run 2 is one run on one market's evidence. RR-08 once saw a repair with thinking `"none"` cut off again, so `"none"` may not be enough, and a model's answer is not the same twice. A pass shows that the step can finish on this evidence now, not that it will every time.
