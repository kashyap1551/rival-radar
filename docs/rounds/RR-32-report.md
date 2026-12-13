# RR-32 report: the case study, short enough for the site

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

## Status

Done. `private/CASE-STUDY-SITE.md` exists and follows the round's rules. It is **not committed and not quoted here**: it is a document for the owner to approve, so it stays in `private/` (git ignores it) until he approves it in chat. This commit holds only the round file and this report. No code, no network, no AI call, no package installed. I did not read any `.env*` file.

Branch: `rr-31-reviewer-walk` (RR-31 is not merged yet, so this round sits on top of it). Pushed; not merged.

## Decide before merging

1. **Read `private/CASE-STUDY-SITE.md` and answer its five questions.** Nothing in it goes to the site, and nothing moves into `docs/`, until you approve it in chat. Three of the five answers change the text (see below), so approve after answering, not before.
2. **Which of the three decisions are yours.** The records show that the weekly re-check was cut by the owner (RR-22) and that "Re-check now" without AI was the reviewer's call (RR-20). The page says "I" for all three decisions and for the cuts. Question 3 asks you to name any that were not yours.

## The word count

**841 words** for the case study (the title, the six headings and the text after the top block; the picture's path and the two links are counted). The limit is 650 to 850. The first draft was 1,093 and I cut it four times; nothing was dropped that carries a limit (every honest limit of the long draft that fits in the page is still there, see "What the short version leaves out").

Checked by code: 6 headings in the required order; no em or en dashes; none of "seamless", "powerful", "leverage", "cutting-edge"; no emoji; no year or month name.

## The five questions (top block of the file)

| # | Question | The sentence it changes |
|---|---|---|
| 1 | Did you talk to any founder or other future user before or while building? yes (how many) / no | The last sentence of "The problem" (now says no user research was done) |
| 2 | Has anyone outside you, the reviewer and the builder used the live site and told you what they thought? yes (how many) / no | The first item of "What I would do next"; adds a sentence to "How I know it works" |
| 3 | Are the three decisions and the cuts yours? Name any that was the reviewer's call | The "I" that opens each decision and "What I cut, and why" |
| 4 | May the page name the tools, or only say "AI agents"? | The one sentence on how it was built, in "What I built" |
| 5 | Which link is the demo: the sample reports or the home page? | The demo link in "What I built" |

## Each number and where it comes from

| In the case study | Value | Source in the repo |
|---|---|---|
| First check dropped claims in one market | 20.0% (10 of 50), bar 10% | `day0/DAY0-REPORT.md` line 24, `docs/rounds/RR-00-report.md` |
| Kept quotes found on the page | 62 of 62 | same line |
| Prices on the wrong plan | 6; none kept after the plan rule | `docs/rounds/RR-03-report.md` ("The 6 wrong-plan prices of FACTS-1: 0 kept") |
| Answers cut off at the limit | 7 of 51 claims had no answer before the fix, none after | `docs/DECISIONS.md` (RR-04 entry), `docs/rounds/RR-04-report.md` |
| Weekly re-check built and cut, "Re-check now" in its place | decision, no number | `docs/DECISIONS.md` (RR-22 record 2: the owner cut RR-21, the weekly re-check; RR-20 record 2: the reviewer's "Re-check now" without AI), `docs/HANDOFF.md` |
| Unit tests | 1,640 | `docs/rounds/RR-31-report.md`, Checks (83 files, 1640 passed) |
| Browser tests | 322 passed | same report (322 passed, 32 skipped) |
| Controls pressed with no dead click | 140 on a computer, 164 on a phone | `docs/rounds/RR-29-report.md`, click-path audit |
| Clicks from the home page to a sample's headline | 2 | `docs/rounds/RR-25-report.md` (measured from the click) |
| Headline time, computer | 0.4 to 1.7 s over three runs | `docs/rounds/RR-29-report.md` (0.43 s, and "0.43 to 1.7 s" across three runs) |
| Headline time, slow phone | about 2.6 s | `docs/rounds/RR-29-report.md` (slow phone row) |
| First full live report | about 25 minutes, estimate 10 to 13 | `docs/DECISIONS.md` (RR-14, record 3), `docs/HANDOFF.md` |
| Tags | 22 of 30 right, bar 24 | `docs/LIMITS.md`, `docs/PRD.md` (RR-09) |
| India and UK samples dropped claims | 10.2% and 15.7%, bar 10% | `docs/rounds/RR-10-report.md`, `docs/DECISIONS.md` (RR-10 part C) |
| Lessons step | finished on one run | `docs/DECISIONS.md` (RR-10, "one run on one market's evidence") |
| Free plan | about 4 full reports a day | `README.md`, `docs/DEPLOY.md` |

Two differences from the numbers in the README, on purpose: the README says 1,635 unit and 290 browser tests (counted before RR-29 to RR-31); the case study uses the latest count, from the RR-31 report. When the page goes out, the counts will be old again. If you want no counts that can go stale, say so and I will round them ("more than 1,600 unit tests").

## What the short version leaves out

Kept from the long draft: the no-user-research sentence, the 22 of 30 tags, the two samples over the 10% bar, the one-run lessons step, public pages only, "not found on the pages read". Left out for length: the daily limits being counted per server (it is in `docs/LIMITS.md` and README), the loose price rule for one named competitor, and the long list of questions (cut to five).

## The sentence a recruiter will remember

My own judgement, not the file's words: *he built a tool where nothing is shown without its source quote, and the page owns up to the places where his own checks failed.*

## Out of scope

Putting the page on the owner's site (his site launches when he approves); changing any code or sample; a short version for the README; a second case study. Nothing from `private/` was moved into `docs/`.

## A failure that would surprise a junior engineer

The numbers in a portfolio page are true on the day they are written and false a week later. Three of them (tests, browser tests, headline times) change with every round, and the page has no date to warn a reader. A junior engineer would assume "the page says 322 browser tests" stays correct. It does not. The counts are in the table above with their sources so that whoever updates the page can redo them, and the owner can choose to round them.

## Did we solve the right problem

Yes, if the page is read in two minutes and approved in one sitting: it is 841 words, five questions, and every figure has a record. The risk is that the owner answers "no" to questions 1 and 2, and then the page says plainly that no user has told him anything. That is true, and I think it is the right thing to show, but it is the owner's call and it is why question 1 and 2 are first.

## New wording (DRAFT)

All of the case study is new wording and is marked DRAFT for the owner at the top of the file. None of it is on the site.

## GitHub: left to the reviewer
