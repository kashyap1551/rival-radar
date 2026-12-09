# Rival Radar

Rival Radar turns a startup idea into a market report on its competitors, for founders who want to see the evidence and not only the opinion. It covers the United States, India and the United Kingdom first.

[Live site](https://rival-radar-olive.vercel.app) · [Demo, no sign-up](https://rival-radar-olive.vercel.app/samples)

![A claim's proof opened beside the pricing view of the sample report, on a computer](docs/pictures/report-proof-computer-light.jpg)

## How it works

- You describe your idea and pick your countries. It proposes competitors, and you tick the right ones before anything else is read.
- It reads their public pages, old copies of those pages from the Internet Archive, App Store reviews and Hacker News comments.
- The report covers their prices, what they promise, how they sell and what their customers say, and ends with lessons for your idea. It shows one view at a time.
- Every claim opens to the quote it rests on, the page it came from and the day it was read. Print, Markdown and JSON are there too, and "Re-check now" reads the pages again and shows what changed.

## What I'm proud of

- **The AI has to show its proof.** A claim whose quote cannot be found on the saved page is dropped, never shown. The report says "not found on the pages read", never "has no".
- **Code counts, the AI does not.** Every number in the customer section is counted by code. The AI only tags each review with a topic and a tone.
- **I cut a feature on purpose.** A weekly re-check would have published other companies' page lines into a public repository every week, unreviewed. It was built, then cut, and the reasons are in [docs/DECISIONS.md](docs/DECISIONS.md).

## Built with

Next.js, React and TypeScript, Tailwind CSS, Groq's free AI models, Vitest and Playwright, GitHub Actions, and Vercel's Hobby plan.

## Run it locally

```
npm install
npm run dev            # then open http://localhost:3000/samples
npm run verify         # lint, types, unit tests, build
npm run e2e:install && npm run e2e   # the browser tests
```

The three sample reports need no key. To make a report of your own, copy `.env.local.example` to `.env.local` and put your own keys in it. Never commit them.

## Status and limits

- It is live and works, on the free plan: about 4 full reports and 10 free briefs a day, because that is the free AI allowance. On 9 December 2026: 1,635 unit tests and 290 browser tests passed, and a sample report's headline is two clicks from the home page (0.3 seconds on a local build, with no network).
- Tags are 22 of 30 right on the rated test texts (the bar was 24), and dropped claims are a little above the 10% bar. The counts are exact; the tagging behind them is not perfect.
- It sees public pages only: no traffic, ad spend or revenue. A report is a reading of those pages on one day, and says so.

More: [how it works](docs/HOW-IT-WORKS.md) · [how quality is kept](docs/QUALITY.md) · [all the limits](docs/LIMITS.md) · [what and why](docs/PRFAQ.md) · [the plan](docs/PRD.md) · [the handoff](docs/HANDOFF.md). The click-path, silent-failure and polish checks in [docs/qa-kit/](docs/qa-kit/) are adapted from [ECC](https://github.com/affaan-m/ECC), used under its MIT licence.

Built by Chinmay Kashyap as a product portfolio project, with Claude Code as the builder.
