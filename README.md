# Rival Radar

Describe your startup idea. Get a market report built on evidence: who your competitors are, how they price, what they promise, how they sell, and what their customers love and hate. **Every claim shows the quote it comes from, and a claim whose quote cannot be found on the saved page is dropped, never shown.** It reads competitors' own websites, their old pages from the Internet Archive's Wayback Machine, App Store reviews and Hacker News comments. Every number in the customer section is counted by code, not written by an AI. It is for founders anywhere; the United States, India and the United Kingdom come first.

**Live site:** https://rival-radar-olive.vercel.app. **Demo, no code and no sign-up:** https://rival-radar-olive.vercel.app/samples. Nothing can be bought, and no payment is taken.

![A claim's proof opened beside the pricing view of the sample report, on a computer](docs/pictures/report-proof-computer-light.jpg)

**Time to first value:** two clicks from the home page to a sample report's headline and its numbers, 0.3 seconds on the builder's computer, measured on 9 December 2026 against a local build (no network between the page and the browser). Details in [the RR-25 report](docs/rounds/RR-25-report.md).

Built with Claude Code as the builder and the owner as the product manager: every round's plan, report and decisions are in [docs/rounds/](docs/rounds/) and [docs/DECISIONS.md](docs/DECISIONS.md).

## Read a sample report

Three full reports are saved in [public/samples/](public/samples/) as JSON, and the site shows them read-only, with no sign-up and no AI call:

| Sample | Idea |
|---|---|
| `us-meeting-notes` | Meeting notes and CRM updates for small sales teams in the United States |
| `in-gst-billing` | GST billing and invoicing for small shops in India |
| `uk-mtd-bookkeeping` | Bookkeeping for Making Tax Digital for Income Tax in the United Kingdom |

To open them: `npm install`, `npm run dev`, then open `http://localhost:3000/samples`. A report shows one view at a time (the brief, the battlecards, what changed, the market, positioning, pricing, the offer, how they sell, customer voice, lessons for you, and the sources). A click on a claim opens its quote, its page address and the date it was read beside the report, and the print holds everything. A report can be copied as Markdown, printed, or downloaded as JSON. A report you made can be checked again against the competitors' pages with "Re-check now", which reads them again and compares lines by code, with no AI.

![The same proof on a phone, in light](docs/pictures/report-proof-phone-light.jpg)
![The opening view of a report on a phone, in dark](docs/pictures/report-brief-phone-dark.jpg)
![The same pricing view in dark, on a computer](docs/pictures/report-proof-computer-dark.jpg)

A sample is a reading of public pages on one day, and it says so. The US sample was made on 6 December 2026, after the fixes of the round RR-07; the India and UK samples were made again on 7 December 2026, after the fixes of RR-07 to RR-10, and replaced the first ones. Each run is recorded in [the results files](docs/evals/), with its misses next to its passes. The finished report says how many claims the checks set aside and does not show them.

## How a report is made

A full report needs the owner's access code and covers 5 to 8 competitors. Without a code you get a free brief on 3 competitors, which reads fewer pages.

1. **Propose.** An AI model proposes competitors for the idea; code adds apps from an App Store search and checks that each address is a public website that answers and allows reading. You tick the right ones.
2. **Read.** Code reads each competitor's pages (robots.txt obeyed, one request a second) and old copies of its pricing and home pages from the web archive.
3. **Find facts and changes.** An AI model answers with a sentence and the line numbers it rests on. Code copies the quote from those lines, refuses the claim if a number or a plan's name is not in the quote, and a second, smaller model asks whether the quote states the claim.
4. **Count the customers.** An AI model only tags each review or comment with a topic and a tone. Code counts.
5. **Check the evidence.** Every quote is looked for once more in the saved page, and each claim gets an id.
6. **Write the lessons.** Five to ten lessons for your idea, each citing at least two ids. Code refuses a lesson that cites an id it was not shown, writes a number that none of its cited entries writes, is generic with no competitor and no number, or repeats another lesson.
7. **Assemble** the report, with every source, every limit and the claims that were dropped.

## How quality is kept

- **The evals.** Every live check wrote its question, bars and token cap into a file in [docs/evals/](docs/evals/) before any call, and the bars were not changed after the runs. They cover finding competitors (PROPOSE), facts (FACTS), the support check (SUPPORT), price history (HISTORY), customer voice and tags (VOICE-1 to VOICE-4), the lessons (LESSONS-1, LESSONS-2) and the whole reports (SAMPLES-1 to SAMPLES-4). Each results file keeps the failures next to the passes.
- **Tests that never call the network or the AI.** `npm run verify` runs the linter, the type check, the unit tests and the build; `npm run e2e` runs the browser tests (desktop and phone, light and dark, with accessibility checks). On 9 December 2026 the last runs of both were green: 1,633 unit tests, and 290 browser tests passed (32 are skipped, because they run on one size only). One browser test clicks every control a visitor can reach, on a computer and on a phone, and fails on a click that shows nothing.
- **Live calls are in three scripts only** (`day0`, `sample`, `eval`), and each prints the tokens it used. A free Groq account is all they need.
- **People rate what a machine cannot.** Whether a lesson is specific and whether a tag is right are rated by a person and recorded beside the numbers. The builder never rates its own output.
- **Every round leaves a report** in [docs/rounds/](docs/rounds/): what was done, the checks, the tokens, the new wording and the questions.

## The honest limits

- **Tags are 22 of 30 right** on the rated test texts (the bar was 24). The counts are exact; the tagging behind them is not perfect. No more tag rounds are planned.
- **Some price pages cannot be read right.** A page that puts a plan's name far from its price (Busy's does) leaves those prices out, on purpose: a looser rule brought back prices shown on the wrong plan.
- **Dropped claims are a little above the 10% bar** in the sample reports measured after the fixes.
- **About 4 full reports and 10 free briefs a day on the free plan.** That is the free AI allowance, not the cost of a report, and the site says so when the day's number is reached.
- **A report says "not found on the pages read", never "has no".** A page cannot prove that something is missing.
- **It sees public pages only.** No traffic, ad spend or revenue, and no Reddit, G2, Capterra, Trustpilot or Google Play.
- **The live host has not been timed.** The seconds above were measured on a local build, on one computer.

## The stack

Next.js (App Router), React and TypeScript, Tailwind CSS, Zod for every schema. Groq's free API runs three models (`qwen/qwen3.8-27b`, `openai/gpt-oss-120b` and `openai/gpt-oss-20b`), each with its own job, paced by Groq's rate-limit headers. Cheerio reads pages. Vitest for unit tests, Playwright and axe for browser and accessibility tests, GitHub Actions for the checks, and Vercel's Hobby plan as the host. Reports are saved in the browser (IndexedDB) and exported as files; there is no database and no login in version 1.

## Run it yourself

```
npm install
npm run dev          # the site, with the three samples
npm run verify       # lint, types, unit tests, build
npm run e2e:install  # once: the browser for the end-to-end tests
npm run e2e
```

A full report needs keys and an access code in `.env.local` (names only in `.env.local.example`; never commit values). The documents to read first are [docs/PRFAQ.md](docs/PRFAQ.md) (what and why), [docs/PRD.md](docs/PRD.md) (the requirements and the plan), [docs/DECISIONS.md](docs/DECISIONS.md) (one dated line for each round) and [docs/HANDOFF.md](docs/HANDOFF.md) (the known limits).

## The case study

A case study (the problem, the evals and what they found, the decisions that changed, and what comes next) is written and waits for the owner's approval. It will be at `docs/CASE-STUDY.md` once it is approved.

## Credits

The three checks in [docs/qa-kit/](docs/qa-kit/) (a click-path audit, a silent-failure hunt and a polish check) are adapted from [ECC](https://github.com/affaan-m/ECC), used under its MIT licence.
