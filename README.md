# Rival Radar

Rival Radar turns a startup idea into a market report on its competitors, for founders who want to see the evidence and not only the opinion. It covers the United States, India and the United Kingdom first.

![Rival Radar: the new version on a laptop and a phone (real screens of a sample report)](docs/pictures/showcase/mockup.jpg)

[Live site](https://rival-radar-olive.vercel.app) · [Demo, no sign-up](https://rival-radar-olive.vercel.app/samples)

![The brief of the India sample report on a computer: its headline, its counts of competitors, sources and reviews, and what changed](docs/pictures/showcase/desktop-hero.png)

## What is new

**Price map.** A full report, and each sample, sets every competitor's entry price against who it says it is for, then shows which features its pages list. Code draws it from claims already in the report, with no AI. A price that was not found is shown as not found. The samples hold few prices: of 5 competitors, only 2 (US), 2 (India) and 1 (UK) have one that can stand on the scale.

![The market map of the India sample: five competitors grouped by who they are for, two prices on the scale and three beside it](docs/pictures/showcase/desktop-new.png)

**Battlecards.** Every report has one card for each competitor, put together by code, with each line linked to its quote. The samples show these:

![A battlecard from the India sample, made by code: who myBillBook GST is for, its promise, entry price, free plan and trial, newest change and features](docs/pictures/rr-42/battlecard-light.jpg)

In a full report of your own (with an access code), "Write battlecards" also asks Claude for longer cards: what each competitor promises and charges, its customers' complaints as counted by code, where your idea can win and answers to likely objections. A line whose quote cannot be found is dropped. The public samples do not have these longer cards.

**Complaints nobody answers.** The same click lists complaints, counted at least 3 times, where Claude finds no competitor's own words that answer them: openings for your idea, each with its counts and quotes.

**Claude for some steps.** In a full report, facts from pages and the quote check run on Claude Sonnet 5.5. Lessons, battlecards and openings run on Claude Haiku 5.5. Tagging reviews stays on Groq.

## How the models were chosen

One run on 13 December 2026 ([results](docs/evals/CLAUDE-1-results.md), [bars written before it](docs/evals/CLAUDE-1.md)), on saved pages and reviews:

| Measure (bar) | Groq's models | Claude Haiku 5.5 | Claude Sonnet 5.5 |
|---|---|---|---|
| Claims dropped by the checks (at most 10%) | 17.9% (10 of 56) | 15.9% (10 of 63) | 6.5% (3 of 46) |
| Lessons rated specific (7 of 10) | 5 | 9 | 10 |
| Battlecards and openings rated useful (no bar), of 12 | 6 | 12 | 11 |
| Review tags rated right (24 of 30) | 26 | 23 | 27 |
| Battlecard lines without a verified quote (0) | 0 of 94 | 0 of 94 | 0 of 94 |

Read it with care. It is one run on small samples, where a difference of one or two is not a difference. The answers were rated blind by an AI reviewer (Claude, in a separate chat), not by me: it did not know which model wrote each answer. The quote check on its own did not tell the three apart, and lessons written by Haiku and checked by Sonnet were not measured as a pair.

A second run sent 10 requests through the site's own routes, for 2 competitors of the US sample, on my computer: 10 claims kept and 1 dropped, 9 lessons, 2 battlecards with 24 lines and none without a verified quote, 3 openings, and $0.043 of Claude, worked out from tokens. It shows that the wiring works, and is too small to say anything about quality ([report](docs/rounds/RR-40-report.md)).

## How it works

- You describe your idea and pick your countries. It proposes competitors, and you tick the right ones before anything else is read.
- It reads their public pages, old copies of those pages from the Internet Archive, App Store reviews and Hacker News comments.
- The report covers their prices, what they promise, how they sell and what their customers say, and ends with lessons for your idea. It shows one view at a time.
- Every claim opens to the quote it rests on, the page it came from and the day it was read. Print, Markdown and JSON are there too, and "Re-check now" reads the pages again and shows what changed.

How a report is made. Hexagons are AI steps (Claude or Groq), boxes are code, and every AI answer meets a code check before it can reach the report.

```mermaid
flowchart TD
    you(["You: your idea and your countries"]) --> propose{{"AI: propose competitors<br>(Groq)"}}; propose --> check["Code check: the site answers, robots.txt allows reading it,<br>the product page is found, the page is in the same language"]; check --> confirm(["You: tick the competitors"])
    confirm --> pages["Code: read the home, product and pricing pages<br>(or the web archive's copy)<br><br>Code checks: robots.txt, public addresses only, the country's page;<br>a pricing page of another product is not used"]; confirm --> careers["Code: find the careers page or a public job board"]; confirm --> reviews["Code: read App Store reviews and Hacker News comments<br><br>Code checks: the app is theirs, a comment is about the product;<br>names and links are taken out"]
    pages --> history["Code: take the lines that changed between archived copies<br>of two years"]; history --> historyAI{{"AI: say what changed<br>(Groq)"}}; historyAI --> historyCheck["Code checks: both quotes are on their copies;<br>a price holds in two copies, not a discount, another billing<br>or another currency, it is for this product"]
    pages --> facts{{"AI: find facts and prices<br>(Claude)"}}; facts --> factCheck["Code checks: the quote is copied by code from the saved page;<br>every number is in it, a price names its plan;<br>'not offered' becomes 'not found', it is for this product"]; pages --> offer{{"AI: list the features<br>(Groq)"}}; offer --> offerCheck["Code checks: the same quote checks;<br>it is for this product"]; factCheck --> support{{"AI: does the quote state the claim?<br>(Claude)"}}; offerCheck --> support
    careers --> roles{{"AI: open roles by team<br>(Groq)"}}; roles --> roleCheck["Code checks: the title is on the line it names,<br>and the line is on the page"]; reviews --> tags{{"AI: tag each review and comment<br>(Groq)"}}; tags --> counts["Code: count every number in Customer voice"]
    historyCheck --> verify; support --> verify; roleCheck --> verify; counts --> verify["Code check: every quote is found again in its saved page"]
    verify --> lessons{{"AI: write the lessons, the players' roles<br>and what is changing<br>(Claude)"}}; lessons --> lessonCheck["Code checks: a lesson cites at least 2 entries;<br>its numbers are in them, no phrase that fits any company;<br>no repeat. One rewrite is asked for"]; lessonCheck --> lessonSupport{{"AI: do the cited entries support the lesson?<br>(Claude)"}}; lessonSupport --> assemble["Code: put the report together"]
    assemble --> verdict{{"AI: write the one-line verdict<br>(Groq)"}}; verdict --> verdictCheck["Code checks: no name or number that the brief does not have;<br>one sentence, at most 30 words, no generic phrase"]; verdictCheck --> report(["Your report: every claim opens to its quote"]); report -. "when you ask" .-> battle{{"AI: battlecards and unanswered complaints<br>(Claude)"}}; battle --> battleCheck["Code check: every line has a quote<br>found in a saved source"]
```

## Which AI reads what

In a full report these steps send text to Anthropic, the company that makes the Claude models:

| Step | What is sent to Anthropic | Model |
|---|---|---|
| Finding facts on competitors' pages | The competitor's name and the text of its public pages | Claude Sonnet 5.5 |
| Checking that a quote states its claim (facts, offer features, lessons) | The claims and their quotes, or the lessons and the evidence they cite | Claude Sonnet 5.5 |
| Writing the lessons | Your idea, your countries, facts from pages, and counts and quotes from reviews and comments | Claude Haiku 5.5 |
| Battlecards, when you ask for them | Your idea and quotes from pages and reviews | Claude Haiku 5.5 |
| Complaints nobody answers, in the same click | Your idea, counted complaints with their quotes, and what competitors say | Claude Haiku 5.5 |

Groq runs every other AI step: proposing competitors, tagging reviews and comments, price history, offer features, open roles and the one-line verdict. A free brief uses Groq only. Setting `AI_PROVIDER` to `groq` switches Claude off: Groq then runs every step and battlecards are not offered.

What Anthropic says it keeps (read on 13 December 2026):

- Its [documentation on API data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention): "Conversation content (your prompts and Claude’s outputs) is not retained by default". The exception it names is for models this site does not use.
- Its [help page on how long it keeps data](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data): "For Anthropic API users, we automatically delete inputs and outputs on our backend within 30 days of receipt or generation", with exceptions.
- The documentation also says: "if a chat or session is flagged, Anthropic may retain inputs and outputs for up to 2 years."

The site never sends a visitor's request through Anthropic's Batch API, which keeps data longer; a test checks this.

## What I'm proud of

- **The AI has to show its proof.** A claim whose quote cannot be found on the saved page is dropped, never shown. The report says "not found on the pages read", never "has no".

  ![A claim's proof opened beside the pricing view of the sample report, on a computer](docs/pictures/showcase/proof.png)

- **Code counts, the AI does not.** Every number in the customer section is counted by code. The AI only tags each review with a topic and a tone.
- **I cut a feature on purpose.** A weekly re-check would have published other companies' page lines into a public repository every week, unreviewed. It was built, then cut, and the reasons are in [docs/DECISIONS.md](docs/DECISIONS.md).

## Built with

Next.js, React and TypeScript, Tailwind CSS, Anthropic's Claude and Groq's free AI models, Vitest and Playwright, GitHub Actions, and Vercel's Hobby plan.

## Run it locally

```
npm install
npm run dev            # then open http://localhost:3000/samples
npm run verify         # lint, types, unit tests, build
npm run e2e:install && npm run e2e   # the browser tests
```

The three sample reports need no key. To make a report of your own, copy `.env.local.example` to `.env.local` and put your own keys in it. Never commit them.

## Status and limits

- It is live, for about 4 full reports and 10 free briefs a day. Free briefs run on Groq's free allowance; parts of a full report run on Claude, which is paid. A full report on Claude has not been timed or measured on the live host.
- On 16 December 2026, 1,804 unit tests and 393 browser tests passed, in each of three runs (49 browser tests are skipped on purpose: they run on one screen size or in one theme only). On 9 December, a sample report's headline was two clicks from the home page (0.3 seconds on a local build, with no network).
- Review tags are not perfect: on the same 30 test texts Groq was rated 22 of 30 right at first and 26 of 30 in the later run above (the bar was 24). The counts are exact; the tagging behind them is not.
- The ratings in this README are an AI model's (Claude, working as my reviewer in a separate chat), including its ratings of Claude's own answers, so they may favour Claude; no human rated them.
- It sees public pages only: no traffic, ad spend or revenue. A report is a reading of those pages on one day, and says so.

More: [how it works](docs/HOW-IT-WORKS.md) · [how quality is kept](docs/QUALITY.md) · [all the limits](docs/LIMITS.md) · [what and why](docs/PRFAQ.md) · [the plan](docs/PRD.md) · [the handoff](docs/HANDOFF.md). The click-path, silent-failure and polish checks in [docs/qa-kit/](docs/qa-kit/) are adapted from [ECC](https://github.com/affaan-m/ECC), used under its MIT licence.

Built by Chinmay Kashyap as a product portfolio project, with Claude Code as the builder.
