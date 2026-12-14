# RR-25 report: the QA kit, the dead-click sweep and the last polish

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** The three ideas of the QA kit are in the repository, a browser test clicks every control a visitor can reach on both sizes and found no dead click, every standalone control is at least 40 by 40 px on a screen, and the audit, the hunt and the polish check are run and their findings fixed or listed. Branch `rr-25-qa-kit`, built on `rr-24-views`, not merged. No AI call, no paid call, no package installed. `.env*` never read.

## Decide before merging

**1. The sweep found no dead click.** It ran on the code as it stood after RR-24, which had already fixed the owner's "Open does nothing" bug. So "dead clicks before and after" is 0 and 0. What it did find was size: 400 controls on a screen were smaller than 40 by 40 px (see the table below). Those are fixed, or listed with a reason.

**2. Rows sit a little taller on a screen.** To reach 40 px, a link that stands alone on its line (the price links in the battlecards and the brief, the source links, the numbers of the three tiles, the home page's links) is now at least 40 px tall. Print is untouched: the rules are inside `@media screen`, and the print tests (rr14) pass as before. The owner may want to look at the battlecards on a computer: a table row that held one small link is now a little taller.

**3. 63 battlecard links on the computer and 58 on the phone are not raised to 40 px, and say why.** They are the text of a battlecard line that is cut to a fixed number of lines (`b-clamp`, `b-clip`, `b-way`). A taller box would break the cut. Each is still a link, and the sweep clicked its first one from every list. The sweep counts them under that reason in its output and does not hide them. The choice is the owner's: keep, or let those lines grow.

**4. A second full browser run was needed for exit 0.** The first run at the 90 s limit gave 287 passed, 32 skipped and 3 failed, all three in `e2e/public.e2e.ts` (the published samples opening as served). They passed alone (16 passed in 41 s) and passed in the second full run (see Checks). The cause is the load of another project on this computer, as in RR-23. The default 30 s limit is still too short on this computer; the CI job has 40 minutes.

**5. One new sentence is DRAFT** (row 290 below). The rest of the round has no visitor wording.

## What changed

- **The kit (parts A and B, commit f98f5c1):** `docs/qa-kit/` holds the three files. They are copied to `.claude/skills/click-path-audit/`, `.claude/skills/ui-polish-check/` and `.claude/agents/silent-failure-hunter.md`. The README has a "Credits" section naming ECC and its MIT licence. `docs/HANDOFF.md` has the rule "before every push that touches the interface". `docs/DECISIONS.md` has the two lines of part A.
- **The sweep (part C, `e2e/rr25.e2e.ts`):**
  - It opens the home page, Plans, the samples page, the start page (never given an idea) and the not-found page, then all three sample reports in all 11 views, at 1280 by 800 and at 390 by 844. On the phone it also opens the menu and clicks its links.
  - For each visible, enabled button, link, tab and summary it opens a fresh page and clicks that one control. The click passes if the address changed, a dialog opened, the focus moved to a new heading or region, the control's own state changed (pressed, checked, expanded, open) or the theme changed, or the words inside the viewport changed. A change below the fold does not count.
  - Nothing is sent to a step route (all of `**/api/**` and every address that is not local is refused), and nothing calls an AI.
  - Four pages are clicked at a time, so a click from a fresh page for every control takes 47 s on a computer and about 51 s on the phone.
  - Two controls carry `data-qa-skip` with their reason: the two download buttons ("a download of a file") and the print button ("opens the browser's own print dialog").
- **Hit areas (part C6):** the same test measures every control it found. The fixes are screen-only rules at the end of `src/app/globals.css`: the theme buttons, the brand link, the summaries of every fold, the home page's header links and the links that stand alone on their line. A checkbox inside its label is measured by the label. A link inside a sentence is not measured (the standard's own exception for inline links) and is counted.
- **The audit and the hunt (parts D and E):** one bug each, below. Both fixed with a test.
- **The polish check (part F):** a pressed state, steady digits in tables, balanced headings, and a test for `transition: all`. Below.
- **Time to first value (part G):** a test that measures it. Below.

## The sweep's numbers

| | 1280 by 800 | 390 by 844 |
|---|---|---|
| Pages opened (five site pages, three samples in 11 views each, and on the phone the open menu) | 38 | 40 |
| Controls found | 1,645 | 1,417 |
| Controls clicked, each from a fresh page | 140 | 168 |
| **Dead clicks (nothing seen)** | **0** | **0** |
| Controls under 40 by 40 px, after the fixes | 0 | 0 |

What was not clicked, and why (the phone's numbers are close; the computer's are given):

| Reason | Count |
|---|---|
| A link to another site | 361 |
| A claim link: the first of each list is clicked, and `rr24.e2e.ts` opens every one | 349 |
| The same control on another view of the same report | 692 |
| The same control (name and target) already clicked on this page | 50 |
| The choice that is already made in its group | 37 |
| A download of a file (2 buttons, marked) | 6 |
| The browser's own print dialog (1 button, marked) | 3 |
| The link to the page the visitor is on | 3 |
| A field: it takes typing, not a click | 3 |
| The computer's file picker | 1 |

Not measured for size, and counted: 378 links inside a sentence on the computer (390 on the phone), and 63 (58) battlecard lines cut to a fixed number of lines (decision 3).

**Hit areas before, grouped** (1280 by 800, from the first measuring run):

| Control | Before | After |
|---|---|---|
| Theme buttons (Light, Dark, System) | 64 by 32, on every page | 40 px tall |
| The brand link | 145 by 30 | 40 px tall |
| Summaries of the folds (`min-h-6`) | 24 px tall, 60 of them | 40 px tall |
| The home page's header links and "See the plans" | 16 to 34 px tall | 40 px tall |
| Links alone in a table cell, a list line or a source line (`text-accent underline`, `b-link`, `hover:underline`) | 14 to 17 px tall, about 180 of them | 40 px tall |
| The three tiles' numbers | 36 px tall | 40 px tall |
| A price link in the brief's table | 37 px tall | 40 px tall |
| Country check boxes | 20 by 20 | measured by their label (44 px tall); the box itself is unchanged |

## The click-path audit (part D)

I followed `docs/qa-kit/click-path-audit.md` for the main flow, from the home page to a sample report's headline and its proof, and for the start page. I read the handler of every control of the start form, the run page, the theme switch, the menu, the views and the proof panel, and the sweep clicked each one that can be clicked with no AI. The steps that call an AI (propose, confirm, the report's steps) are covered by the existing stubbed browser tests, not by the sweep.

```text
CLICK-PATH-1 [HIGH]  (fixed, with a test)
  Touchpoint: "Find competitors" in src/app/start/StartForm.tsx
  Pattern: 4, missing transition (the button says "Starting" and nothing starts)
  Trace: 1. The visitor presses it. 2. The button greys and reads "Starting". 3. The browser refuses to save the new report (a full disk, or a blocked store): the save throws.
  Expected: the visitor is told, and can press the button again.
  Actual: the throw was never caught. The button stayed on "Starting" for good, with no message and no log.
  Fix: the save is in a try. On a throw the button is pressable again and a line under the form says so (DRAFT, row 290). Nothing is sent to a step. Test: "the start page says so when the report cannot be saved" (e2e/rr25.e2e.ts); seen red without the fix.

CLICK-PATH-2 [LOW]  (listed)
  Touchpoint: the report's page when it opens (src/app/run/[id]/RunView.tsx, the first effect)
  Pattern: 5, dead path (a failed read of the saved report is never caught)
  Trace: 1. The page opens. 2. It reads the saved report from the browser's store. 3. If that read throws, the page stays on "Loading the report".
  Why LOW: the store opens first and falls back to memory when it cannot open; only a read that fails after a successful open reaches it, and no browser has been seen to do so.
  Fix (not made, needs a sentence the owner approves): a catch that shows the page's "not found" view or a new sentence.

CLICK-PATH-3 [LOW]  (listed)
  Touchpoint: the download buttons and "Print" (ReportView.tsx, Answer.tsx)
  Pattern: 7, out of view (by nature: the result is a file or the browser's dialog)
  Why LOW: it is what the visitor expects of a download and of print. They carry `data-qa-skip` with that reason, so the sweep lists them.
```

The main flow passes: the home page, the samples page and a report's headline are two clicks apart, the focus lands on the new page's heading (`rr24.e2e.ts`), Back undoes each view, and a claim's proof opens beside the report and closes with the focus back on the claim.

## The silent-failure hunt (part E)

I read the server routes (`src/lib/*/serve.ts`, every one), every AI call (`src/lib/ai/groq.ts`, `answers.ts`, `pacer.ts`), the page readers (`src/lib/sources/*`), the finders and the run steps (`src/lib/run/*`) for the five patterns of `docs/qa-kit/silent-failure-hunter.md`, as a read-only pass over about 100 `catch` blocks and every `.catch(`. I did not start another agent for it: the round asked for the hunter's method, and the method fits one reader.

```text
SILENT-1 [HIGH]  (fixed, with a test)
  Where: src/lib/intake/serve.ts, stopped()
  What happens: an error the code did not expect (a TypeError in a step, say) ended in `fail("failed", "The step failed. Try again.")` and nothing else. The route that wrote the answer is the only place that sees the error, and it logged nothing.
  What the visitor sees: "The step failed. Try again." again and again.
  Fix: the server log now gets one line, `{"event":"fault","fault":"step_crashed","error":"TypeError","todo":"…"}`. It keeps the kind of the error, letters only and at most 40 of them, and never its message (a message can hold a word of the request). The visitor's sentence is unchanged. Test: tests/visitorMessages.test.ts, "logs the kind of an unexpected error, never its message".

SILENT-2 [HIGH]  (fixed: it is CLICK-PATH-1)

SILENT-3 [MEDIUM]  (listed)
  Where: src/app/start/ContinueList.tsx, the read of the saved reports
  What happens: if the list cannot be read, nothing is shown and nothing says why.
  What the visitor sees: no "Your reports" list, as if there were none.
  Fix (not made, needs a sentence the owner approves): the same sentence as the page's "This browser cannot keep reports".

SILENT-4 [LOW]  (listed)
  Where: src/lib/run/executors.ts, the verdict step
  What happens: when the verdict cannot be written, the report is kept without it and the reason is shown to the visitor with the error's own message ("why"). Its message can be a developer's sentence.
  Fix (not made): show a fixed sentence, log the kind.
```

Read and found clean: the AI client (every call has a timeout, retries are bounded, and an answer that is not the agreed shape is refused, with the cause kept in the `ai-call` line); the checks (each of the three support checks fails by keeping the claim and adding a note, which the visitor sees, and not by showing a claim without its check); the page readers (each returns a reason, never an empty list); the finders (each keeps what it found when one answer fails, and says so in a note). Counts: 2 HIGH (both fixed), 1 MEDIUM, 1 LOW.

## The polish check (part F)

| Check | Before | After | Where |
|---|---|---|---|
| `transition: all`, `transition-property: all`, `will-change: all`, `transition-all` | none in `src` | none, and a test fails on one | `tests/polish.test.ts` |
| Press state | no `:active` rule on any button | a button and a theme button shrink to 97% for 120 ms | `src/app/globals.css`, end of file |
| Steady digits (`tabular-nums`) | only on the tiles' numbers | on every table and the price move, so a column of prices lines up | `src/app/globals.css`, end of file |
| Balanced headings (`text-wrap: balance`) | 4 rules (the page title, two panels, the battlecard title) | every h1, h2 and h3 on a screen | `src/app/globals.css`, end of file |
| Focus ring | one rule for every control | unchanged | `src/app/globals.css` line 195 |
| Motion | one reduced-motion rule that removes all animation and transition | unchanged | `src/app/globals.css`, near the end |

All the new rules are inside `@media screen`. Not changed, because I looked and they pass: nested corners, image edges.

## Time to first value (part G)

From the home page, **2 clicks** to a sample report's headline with its numbers: "See a sample" and then "Read" on a sample. Measured from the click on the home page to the headline and a number visible, against this computer's own build, so no network sits between the page and the visitor:

| | Computer (1280 by 800) | Phone (390 by 844) |
|---|---|---|
| Clicks | 2 | 2 |
| Seconds, warm | 0.3 | 0.3 (1.4 on the first run after a build) |

The test fails above 10 s. These seconds are the page's own cost, an upper limit of nothing: a visitor on a real network will wait for the page to download. The number for the case study's "Measured" line is the clicks.

## Checks

- `npm run verify`: OK. 81 test files and 1,628 tests passed (1,624 before the round's tests), the build and the bundle scan OK.
- `npm run e2e -- --timeout=90000` (the limit is given because of the load of another project on this computer): first run 287 passed, 32 skipped, 3 failed (decision 4); second run: **290 passed, 32 skipped, exit 0** (14.0 minutes). The 32 skipped are the tests that run on one size only, as before.
- **Break checks, each seen red and restored** (the working tree was clean afterwards):
  1. A theme button's handler made to do nothing: the sweep failed, naming "Light" and "Dark" on Plans, the samples page and the rest, "nothing changed in view".
  2. The same handler made to add a line at the foot of the page, 4,000 px down: the sweep failed the same way (a result below the fold does not count).
  3. `transition: all` in the new press rule: `tests/polish.test.ts` failed and named the line.
  4. The theme buttons held to 30 by 30 px: the sweep failed with "controls under 40 by 40 px" and named each.
- GitHub: left to the reviewer.

## Commands you skipped

None.

## Live runs

None. No AI call and no paid call.

## New wording (DRAFT, word for word)

| Row | Where | Words |
|---|---|---|
| 290 | The start page, under the form, when the browser refuses to keep the new report | We could not save your report in this browser, so nothing was started. Try again. If it keeps happening, free some space or try another browser. |

The server log's new sentence (`step_crashed`) is for whoever runs the site, not for a visitor, and is not in `docs/WORDS-TO-APPROVE.md`: "A step stopped on an error the code did not expect, and the visitor was told to try again. Its kind is in this line: look for it in the code of the step."

## The 4D lines

- **Measured:** dead clicks before 0, after 0, on 140 and 168 clicks. Controls under 40 by 40 px: about 400 before, 0 after (and 441 inside a sentence, plus 63 cut battlecard lines, counted and not measured). Time to first value: 2 clicks, 0.3 s on this computer.
- **Cut and why:**
  - SILENT-3, SILENT-4 and CLICK-PATH-2 are listed, not fixed: each needs a sentence the owner approves, and none is a CRITICAL or HIGH.
  - The 63 cut battlecard lines are not raised (decision 3).
  - I did not install ECC, as the owner decided.
- **Left for Deploy:** the owner's look at the battlecards and the brief on a computer and on a phone, for the taller rows. And the owner's approval of row 290.

## Closing

**Out of scope:** the product's features, the prompts, the prices, and ECC's installer, hooks and other skills.

**A failure that would surprise a junior engineer:** the first sweep reported a "dead click" on the theme buttons on pages where the theme had already been chosen: the browser kept the choice from an earlier page's click, so a click on the pressed button changed nothing. The test now clears what the browser keeps before every page, and skips the choice that is already made, with its reason.

**Did we solve the right problem?** The owner's problem was a click whose result the visitor could not see. The sweep guards that for every control that can be clicked without an AI call, and for both sizes, and the owner's rule is in the handoff. It cannot see a click that needs an AI to answer; those are the stubbed tests' work. And it found size, not death: the owner may care more about the rows that grew than about the 40 px.
