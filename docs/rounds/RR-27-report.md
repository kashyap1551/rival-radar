# RR-27 report: a README that reads like a person wrote it

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** The README is 45 lines, in the style the owner asked for: the name and one plain sentence, one line of links, one picture, how it works, what I am proud of, what it is built with, how to run it, status and limits, and a footer line. Everything removed from it lives in `docs/` and is linked. Branch `rr-27-readme`, built on `rr-26-readme`, not merged. No AI call, no paid call, no package installed. `.env*` never read. **No network at all**: the picture is one of RR-26's, taken from the local build.

## Decide before merging

**1. The README is shorter than the round's range.** The round says "roughly 60 to 110 lines"; it is 45, because the round's own list (nine parts, each short) fits in 45 lines without padding. The test holds the ceiling of 120 and does not hold a floor. If the owner wants more of anything, the parts that moved are one click away.

**2. The picture is from the local build, not the live site.** The round allows a headless browser on the live site to take it. I did not need to: `docs/pictures/report-proof-computer-light.jpg` (117 KB, taken in RR-26 from the local build with the saved sample, nothing private) shows a claim's proof opened beside the report, which is the product at its best moment. A picture from the live site would show the same page. Say if you would rather have the live one.

**3. The case study is not linked,** because it is not public (the round: "only if it is public"). The old README had a "The case study" section saying it waits for approval. That section is gone, and `tests/readme.test.ts` now fails if the README names the case study or if `docs/CASE-STUDY.md` appears, so the owner's approval stays the gate.

**4. One line was dropped, not moved:** "Nothing can be bought, and no payment is taken." The README no longer says it. The Plans page on the site says what it says. Tell me if you want it back in the status bullets.

**5. "Built with Claude Code as the builder" appears once, as the footer,** as the round asks. RR-26's longer line and its link to `docs/rounds/` are replaced by the "More:" line, which links the plan, the handoff and the rest.

## The length

| | Lines |
|---|---|
| README before RR-26 (at the merge of RR-24) | 67 |
| README at the end of RR-26 | 83 |
| **README now** | **45** |
| `docs/HOW-IT-WORKS.md` (new) | 37 |
| `docs/QUALITY.md` (new) | 9 |
| `docs/LIMITS.md` (new) | 13 |

## What moved to `docs/`, and where

| Was a section of the README | Now |
|---|---|
| "Read a sample report" (the three samples, how to open them, the views, the dates) and its three pictures | [docs/HOW-IT-WORKS.md](../HOW-IT-WORKS.md), "The sample reports" |
| "How a report is made" (seven steps, full report and free brief) | [docs/HOW-IT-WORKS.md](../HOW-IT-WORKS.md) |
| "The stack" (the three Groq models, pacing, Cheerio, where reports are saved) | [docs/HOW-IT-WORKS.md](../HOW-IT-WORKS.md), "The stack" |
| "How quality is kept" (the evals, the tests, the three live scripts, the ratings, the round reports) | [docs/QUALITY.md](../QUALITY.md) |
| "The honest limits" (all seven) | [docs/LIMITS.md](../LIMITS.md); the README keeps three bullets |
| "The case study" | Nowhere public (decision 3). The draft stays in `private/`. |
| The reading list (PRFAQ, PRD, DECISIONS, HANDOFF) | One "More:" line at the foot of the README |
| The credit to ECC | One sentence on the "More:" line, with its MIT licence |

The words in the moved files are the old ones, with the paths changed for their new place. Nothing is cut.

## What the README now says, part by part

1. Name and one sentence: what it does and for whom.
2. Links: the live site and the demo (no sign-up). No case study link.
3. One picture, the proof beside a claim.
4. **How it works:** four bullets from the user's side.
5. **What I'm proud of:** three bullets, each with its reason: the AI has to show its proof; code counts and the AI does not; a feature cut on purpose (the weekly re-check, with the reason in `docs/DECISIONS.md`).
6. **Built with:** one line.
7. **Run it locally:** four commands in one block and where the owner's own keys go (`.env.local`, never committed). No key is in the file.
8. **Status and limits:** three bullets. The first has the free plan's numbers, the test counts with their date, and the time to first value.
9. The footer line, as given.

No emoji, no badges, no table of contents.

## Checks

- `npm run verify`: OK (82 test files, 1,635 tests, the build and the bundle scan).
- `tests/readmeLinks.test.ts` now covers the README and the three moved files: every relative link and picture exists, every picture has alt text and is under 300 KB, the live and demo links are the real ones, the README is 120 lines or fewer, the picture comes before the first section, the last line is the footer, and each of the three moved files is linked.
- `tests/readme.test.ts` was changed for the new parts and for the shortness: the headings, the saved samples (now looked for in `docs/HOW-IT-WORKS.md`), no placeholder, no key and no emoji, the limits, and the case study kept out.
- **Break check, seen red and restored:** the "docs/LIMITS.md" link pointed at "docs/LIMITS-gone.md": the tests failed and named README.md line 43. The README was restored from a copy.
- The browser tests were not run: no page changed.
- GitHub: left to the reviewer.

## Commands you skipped

None.

## Live runs

None. No network.

## New wording (DRAFT, word for word)

The README's sentences, all new, for the owner:

- "Rival Radar turns a startup idea into a market report on its competitors, for founders who want to see the evidence and not only the opinion. It covers the United States, India and the United Kingdom first."
- "You describe your idea and pick your countries. It proposes competitors, and you tick the right ones before anything else is read."
- "It reads their public pages, old copies of those pages from the Internet Archive, App Store reviews and Hacker News comments."
- "The report covers their prices, what they promise, how they sell and what their customers say, and ends with lessons for your idea. It shows one view at a time."
- "Every claim opens to the quote it rests on, the page it came from and the day it was read. Print, Markdown and JSON are there too, and "Re-check now" reads the pages again and shows what changed."
- "**The AI has to show its proof.** A claim whose quote cannot be found on the saved page is dropped, never shown. The report says "not found on the pages read", never "has no"."
- "**Code counts, the AI does not.** Every number in the customer section is counted by code. The AI only tags each review with a topic and a tone."
- "**I cut a feature on purpose.** A weekly re-check would have published other companies' page lines into a public repository every week, unreviewed. It was built, then cut, and the reasons are in docs/DECISIONS.md."
- "Next.js, React and TypeScript, Tailwind CSS, Groq's free AI models, Vitest and Playwright, GitHub Actions, and Vercel's Hobby plan."
- "The three sample reports need no key. To make a report of your own, copy `.env.local.example` to `.env.local` and put your own keys in it. Never commit them."
- "It is live and works, on the free plan: about 4 full reports and 10 free briefs a day, because that is the free AI allowance. On 9 December 2026: 1,635 unit tests and 290 browser tests passed, and a sample report's headline is two clicks from the home page (0.3 seconds on a local build, with no network)."
- "Tags are 22 of 30 right on the rated test texts (the bar was 24), and dropped claims are a little above the 10% bar. The counts are exact; the tagging behind them is not perfect."
- "It sees public pages only: no traffic, ad spend or revenue. A report is a reading of those pages on one day, and says so."
- "More: how it works · how quality is kept · all the limits · what and why · the plan · the handoff. The click-path, silent-failure and polish checks in docs/qa-kit/ are adapted from ECC, used under its MIT licence."
- "Built by Chinmay Kashyap as a product portfolio project, with Claude Code as the builder." (the owner's own line, given in the round)

Alt text of the picture: "A claim's proof opened beside the pricing view of the sample report, on a computer" (as in RR-26).

## The 4D lines

- **Measured:** the README from 83 lines to 45, with nothing removed from the record: 59 lines of it live in three files in `docs/`.
- **Cut and why:** the case-study section and link (not public), "Nothing can be bought" (decision 4), the second to fourth pictures (the round asks for one; they are kept in `docs/HOW-IT-WORKS.md`), and TTFV as a paragraph of its own (it is one clause of the status bullet).
- **Left for Deploy:** the owner's approval of the README's words, and whether the owner wants the live site's picture instead.

## Closing

**Out of scope:** product changes, prompts, publishing the case study.

**A failure that would surprise a junior engineer:** the README's tests would have passed with a README that dropped the case study's gate or the saved samples' names. A shorter README must not lose the checks that guarded the longer one, so each old check was moved to where its text went, or changed on purpose, and decision 3 and the test comments say which.

**Did we solve the right problem?** The owner's words were "proper, updated, not too in-depth, done by a human, not automated". The README is short, current and in first person, and every sentence is true today, checked against the records. Whether it reads like a person wrote it is for the owner to say.
