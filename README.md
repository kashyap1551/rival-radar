# Rival Radar

Rival Radar turns a startup idea into a market report on its competitors, for founders who want to see the evidence and not only the opinion. It covers the United States, India and the United Kingdom first.

![The first screen of a sample report: one sentence on the market, two things that matter for the idea, what the report could not find out, and what to do next](docs/pictures/rr-74/first-screen.jpg)

[Live site](https://rival-radar-olive.vercel.app) · [Demo, no sign-up](https://rival-radar-olive.vercel.app/samples)

## Three ways in

- **Read a sample report.** Three finished reports on real markets (US, India, UK). Opening one uses no AI and starts no work, and needs no code.
- **Start a free brief.** Three competitors, their websites and how those changed. No code needed. It runs on Groq's free allowance, while the day's capacity lasts.
- **Start a full report.** 5 to 8 competitors, with reviews, comments, their offer and who they are hiring. Needs an access code. Ask for one at contact@chinmaykashyap.com.

Still being built: this is an early version, and more features are on the way.

## What is new

**A report you can act on in five minutes.** The first screen of a report says what the market looks like in one sentence, up to three things that matter for your idea, each with its proof one press away, and what the report could not find out. On paper, page one stands alone ([tested on the three samples](e2e/rr72.e2e.ts)). Code picks and counts all of it from what the report already holds, with no new AI step. Where a lesson speaks of how a company sells, or of its price, and nothing was found on that, the lesson says so. It was tested by walking through it as eight invented people, with AI helpers as judges. That is not a user test: what was found, what was repaired and what is still open are in [the list of findings](docs/rounds/RR-68-issues.md) and [the scorecard](docs/SCORECARD.md). One more page, **Before you build**, does not say whether to build but helps you decide: what speaks for the idea and against it, each with the words it rests on, what nobody knows yet, and a small test for each unknown, with what result would speak for the idea and what against. Code writes it from what the report already holds, with no AI, no score and no chance of success. It is reached from "What to do next" on the first screen. It also says which parts of your idea no page read mentions, or that each was found, with what was searched; it compares words, not meanings. It was tried twice as three invented founders, judged by AI helpers from pictures ([first](docs/rounds/RR-82.md), [then](docs/rounds/RR-86.md)); that is not a user test. A company asks money when its own page prints a price for the product; where the price fits no plan, the same line says so ([what was made to agree](docs/rounds/RR-84.md)).

**Price map.** A full report, and each sample, sets every competitor's entry price against who it says it is for, then shows which features its pages list. Code draws it from claims already in the report, with no AI. A price that was not found is shown as not found. The samples hold few prices: of 5 competitors, only 3 (US), 2 (India) and 1 (UK) have one that can stand on the scale ([the India sample's map](docs/pictures/rr-74/map.jpg)).

**Battlecards.** Every report has one card for each competitor, put together by code, with each line linked to its quote. The samples show these ([a card from the India sample](docs/pictures/rr-74/battlecard.jpg)).

In a full report of your own (with an access code), "Write battlecards" also asks Claude for longer cards: what each competitor promises and charges, its customers' complaints as counted by code, where your idea can win and answers to likely objections. A line whose quote cannot be found is dropped. The same click lists complaints, counted at least 3 times, that no competitor's own words answer: openings for your idea, each with its counts and quotes. The public samples do not have these longer cards.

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

A second, smaller run of the site's own routes is in [docs/QUALITY.md](docs/QUALITY.md).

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

  ![A claim's proof opened beside the pricing view of the sample report, on a computer](docs/pictures/rr-74/proof.jpg)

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
- On 28 December 2026, 2,099 unit tests and 555 browser tests passed in the last complete run (93 browser tests are skipped on purpose: they run on one screen size or in one theme only). On 9 December, a sample report's headline was two clicks from the home page (0.3 seconds on a local build, with no network).
- Review tags are not perfect: on the same 30 test texts Groq was rated 22 of 30 right at first and 26 of 30 in the later run above (the bar was 24). The counts are exact; the tagging behind them is not.
- The ratings in this README are an AI model's (Claude, working as my reviewer in a separate chat), including its ratings of Claude's own answers, so they may favour Claude; no human rated them.
- It sees public pages only: no traffic, ad spend or revenue. A report is a reading of those pages on one day, and says so.

More: [how it works](docs/HOW-IT-WORKS.md) · [how quality is kept](docs/QUALITY.md) · [all the limits](docs/LIMITS.md) · [what and why](docs/PRFAQ.md) · [the plan](docs/PRD.md) · [the handoff](docs/HANDOFF.md). The click-path, silent-failure and polish checks in [docs/qa-kit/](docs/qa-kit/) are adapted from [ECC](https://github.com/affaan-m/ECC), used under its MIT licence.

Built by Chinmay Kashyap as a product portfolio project, with Claude Code as the builder.
