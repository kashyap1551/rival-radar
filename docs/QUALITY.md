# How quality is kept

Moved out of the README in RR-27, with its words unchanged except where a number or a date was brought up to date.

- **The evals.** Every live check wrote its question, bars and token cap into a file in [docs/evals/](evals/) before any call, and the bars were not changed after the runs. They cover finding competitors (PROPOSE), facts (FACTS), the support check (SUPPORT), price history (HISTORY), customer voice and tags (VOICE-1 to VOICE-4), the lessons (LESSONS-1, LESSONS-2) and the whole reports (SAMPLES-1 to SAMPLES-4). Each results file keeps the failures next to the passes.
- **Tests that never call the network or the AI.** `npm run verify` runs the linter, the type check, the unit tests and the build; `npm run e2e` runs the browser tests (desktop and phone, light and dark, with accessibility checks). On 9 December 2026 the last runs of both were green: 1,636 unit tests, and 302 browser tests passed (32 are skipped, because they run on one size only). One browser test clicks every control a visitor can reach, on a computer and on a phone, and fails on a click that shows nothing.
- **Live calls are in three scripts only** (`day0`, `sample`, `eval`), and each prints the tokens it used. A free Groq account is all they need.
- **An AI rates what code cannot.** Whether a lesson is specific and whether a tag is right are judged by an AI reviewer (Claude, in a separate chat), not by a person, and recorded beside the numbers. The builder never rates its own output, but it is Claude too. The one rating by the owner is of the US lessons of Day 0.
- **Every round leaves a report** in [docs/rounds/](rounds/): what was done, the checks, the tokens, the new wording and the questions.
