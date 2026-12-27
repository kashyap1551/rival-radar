# How Rival Radar works

Moved out of the README in RR-27, with its words unchanged except where a number or a date was brought up to date.

## The sample reports

Three full reports are saved in [public/samples/](../public/samples/) as JSON, and the site shows them read-only, with no sign-up and no AI call:

| Sample | Idea |
|---|---|
| `us-meeting-notes` | Meeting notes and CRM updates for small sales teams in the United States |
| `in-gst-billing` | GST billing and invoicing for small shops in India |
| `uk-mtd-bookkeeping` | Bookkeeping for Making Tax Digital for Income Tax in the United Kingdom |

To open them: `npm install`, `npm run dev`, then open `http://localhost:3000/samples`. A report shows one view at a time (the brief, the battlecards, what changed, the market map, the market, positioning, pricing, the offer, how they sell, customer voice, lessons for you, and the sources). The market map, in a full report, is drawn by code from claims already in it: each competitor's entry price against who it says it is for, and a grid of which features its pages list. A click on a claim opens its quote, its page address and the date it was read beside the report, and the print holds everything. A report can be copied as Markdown, printed, or downloaded as JSON. A report you made can be checked again against the competitors' pages with "Re-check now", which reads them again and compares lines by code, with no AI.

![The same proof on a phone, in light](pictures/rr-74/proof-phone.jpg)
![The opening view of a report on a phone, in dark](pictures/rr-74/first-screen-phone-dark.jpg)
![The same pricing view in dark, on a computer](pictures/rr-74/proof-dark.jpg)

A sample is a reading of public pages on one day, and it says so. The US sample was made on 6 December 2026, after the fixes of the round RR-07; the India and UK samples were made again on 7 December 2026, after the fixes of RR-07 to RR-10, and replaced the first ones. Each run is recorded in [the results files](evals/), with its misses next to its passes. The finished report says how many claims the checks set aside and does not show them.

## What a report shows first

The top of a report is made by code from the report itself, with no AI step of its own:

- **One sentence**, the strongest counted fact (for example how many of the competitors sell through a sales call). A saved AI verdict replaces it only when the verdict passes a check of its names and numbers. That check does not read meaning, and the page says so under the line. Where the line speaks of all, most, few or none of the competitors and a price, a free plan, a free trial or a sales call, and the code's count differs, the count is written under it (RR-79).
- **What matters for your idea**: one lesson that points to a gap, one worth copying and one to avoid, with a link to its proof. Where code can see that a lesson speaks of how a company sells, or of its price, or of something it lacks, and nothing was found on that, it takes another lesson of the same kind; if there is none, the lesson is shown with that doubt under it.
- A lesson the report's own evidence cannot carry (a gap resting on praise or filled by a company's own feature list, "priced out" with no price found, or something only not found called missing, a free plan only holders of certain accounts can have) is left out and listed with the dropped ones, with why. The saved report is not changed.
- **What this report could not find out**: companies with no fact or no price, prices that may be for another country, pages with no earlier copy, and apps with no reviews counted.
- **What to do next** (on screen only): the prices to look up, with a link to each page, the complaint with the most poor reviews, and that the report cannot say whether to go ahead. Where a company has no price and a quoted review says what its writer pays, those words are given as one person's. Where its own page printed sums that name no plan, they are quoted as they stand, with no plan guessed.
- **Counts** open to every review or comment they count: with its words and address in a report made now, in that report only; in the three samples by number, stars and day, to be looked up in Apple's public list of reviews. The samples keep the words of two examples of each.

The printed report begins with one page that holds this, the counted cards and the field at a glance.

## How a report is made

A full report needs the owner's access code and covers 5 to 8 competitors. Without a code you get a free brief on 3 competitors, which reads fewer pages.

1. **Propose.** An AI model proposes competitors for the idea; code adds apps from an App Store search and checks that each address is a public website that answers and allows reading. You tick the right ones.
2. **Read.** Code reads each competitor's pages (robots.txt obeyed, one request a second) and old copies of its pricing and home pages from the web archive.
3. **Find facts and changes.** An AI model answers with a sentence and the line numbers it rests on. Code copies the quote from those lines, refuses the claim if a number or a plan's name is not in the quote, and a second, smaller model asks whether the quote states the claim.
4. **Count the customers.** An AI model only tags each review or comment with a topic and a tone. Code counts.
5. **Check the evidence.** Every quote is looked for once more in the saved page, and each claim gets an id.
6. **Write the lessons.** Five to ten lessons for your idea, each citing at least two ids. Code refuses a lesson that cites an id it was not shown, writes a number that none of its cited entries writes, is generic with no competitor and no number, or repeats another lesson.
7. **Assemble** the report, with every source, every limit and the claims that were dropped.

## The stack

Next.js (App Router), React and TypeScript, Tailwind CSS, Zod for every schema. Groq's free API runs three models (`qwen/qwen3.8-27b`, `openai/gpt-oss-120b` and `openai/gpt-oss-20b`), each with its own job, paced by Groq's rate-limit headers. In a full report, Claude Sonnet 5.5 finds the facts on pages and checks quotes, and Claude Haiku 5.5 writes the lessons and battlecards; one table, [src/lib/ai/models.ts](../src/lib/ai/models.ts), says which step goes where. Cheerio reads pages. Vitest for unit tests, Playwright and axe for browser and accessibility tests, GitHub Actions for the checks, and Vercel's Hobby plan as the host. Reports are saved in the browser (IndexedDB) and exported as files; there is no database and no login in version 1.
