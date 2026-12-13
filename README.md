# Rival Radar

Rival Radar turns a startup idea into a market report on its competitors, for founders who want to see the evidence and not only the opinion. It covers the United States, India and the United Kingdom first.

[Live site](https://rival-radar-olive.vercel.app) · [Demo, no sign-up](https://rival-radar-olive.vercel.app/samples)

![A claim's proof opened beside the pricing view of the sample report, on a computer](docs/pictures/report-proof-computer-light.jpg)

## How it works

- You describe your idea and pick your countries. It proposes competitors, and you tick the right ones before anything else is read.
- It reads their public pages, old copies of those pages from the Internet Archive, App Store reviews and Hacker News comments.
- The report covers their prices, what they promise, how they sell and what their customers say, and ends with lessons for your idea. It shows one view at a time.
- Every claim opens to the quote it rests on, the page it came from and the day it was read. Print, Markdown and JSON are there too, and "Re-check now" reads the pages again and shows what changed.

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

- It is live and works, for about 4 full reports and 10 free briefs a day. Free briefs run on Groq's free allowance; parts of a full report run on Claude, which is paid. On 9 December 2026: 1,635 unit tests and 290 browser tests passed, and a sample report's headline is two clicks from the home page (0.3 seconds on a local build, with no network).
- Tags are 22 of 30 right on the rated test texts (the bar was 24), and dropped claims were a little above the 10% bar with Groq's models; [a later, small test](docs/evals/CLAUDE-1-results.md) compares Claude. The counts are exact; the tagging behind them is not perfect.
- It sees public pages only: no traffic, ad spend or revenue. A report is a reading of those pages on one day, and says so.

More: [how it works](docs/HOW-IT-WORKS.md) · [how quality is kept](docs/QUALITY.md) · [all the limits](docs/LIMITS.md) · [what and why](docs/PRFAQ.md) · [the plan](docs/PRD.md) · [the handoff](docs/HANDOFF.md). The click-path, silent-failure and polish checks in [docs/qa-kit/](docs/qa-kit/) are adapted from [ECC](https://github.com/affaan-m/ECC), used under its MIT licence.

Built by Chinmay Kashyap as a product portfolio project, with Claude Code as the builder.
