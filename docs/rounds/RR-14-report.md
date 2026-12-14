# RR-14 report: the brief, a designed PDF, and the fixes from the first live runs

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: CLOSED by the reviewer in RR-14b** (stand-ins accepted; see docs/DECISIONS.md). It was STOPPED for two checks that needed saved live runs.

- **C5** asks for the print checks on a fixture of the live full report of record A3. That report is not in this folder. The checks run on an invented report that is as full as one can be (`e2e/briefFixture.ts`, 8 competitors) and on the three samples.
- **E6** asks for the token measurement on the saved brief of record A2. That run is not in this folder. The figure below is worked out from the builder's own saved free brief.

**To finish:** save the A3 report from the live site ("Download as JSON") as `.cache/live/a3.json` and type "next"; the layout checks will be run on it. A2 stopped before a report existed, so there may be no file to save: please accept the estimate for E6, or say how to get that run. If both stand-ins are accepted, the branch can be merged as it is.

**Live runs: none.** No AI call, 0 tokens. The network was used for documentation pages and `git` only. No new package.

## Parts

| Part | Done | Commit | Main files |
|---|---|---|---|
| A. Records | Yes | e85405e | `docs/DECISIONS.md`, `docs/rounds/RR-14.md` |
| B. The brief | Yes | bdc21bc | `src/lib/brief/`, `src/app/run/[id]/Brief.tsx`, `globals.css`, `src/app/wording.ts`, `tests/brief.test.ts` |
| C. The designed PDF | Yes, but C5 on stand-in data | 736293c | `src/lib/brief/print.ts`, `ReportView.tsx`, `RunView.tsx`, `SampleView.tsx`, `e2e/rr14.e2e.ts` |
| D. Battlecards | Yes | e1a1ac5 | `src/app/run/[id]/Battlecards.tsx` |
| E. The eight fixes | Yes, but the E6 figure is an estimate | e3c1254 | see below |
| F. Node 24.x | Yes | 355680e | `package.json`, `package-lock.json`, `docs/DEPLOY.md` |
| G. Finish | Yes: handoff, one wording correction, both checks, this report | 202b456 and the commit with this report | `docs/HANDOFF.md` |

### The eight fixes

1. **Hacker News** (`src/lib/voice/about.ts`): counted only when the comment links to the site, names the domain, or names the product with a category word within 8 words. Fewer than 5 such comments: no topic counts. Tested on invented copies of the "Canny Control" and "un-Canny" shapes.
2. **Job boards** (`src/lib/sources/jobBoards.ts`): Greenhouse, Lever and Ashby all document a public read, so all three are in. Their words and the date are in DECISIONS. No AI is used for a board.
3. **Names** (`src/lib/intake/siteName.ts`): `og:site_name`, else the title before its first separator, else the AI's name without its suffix. One guard was added: a title's first part is taken only when it holds the domain's name or matches the AI's name, so a slogan does not become a name. Two competitors with the same name get their domain in brackets.
4. **App Store** (`src/lib/intake/candidates.ts`, `src/lib/text/words.ts`): done as written.
5. **Country note** (`src/lib/facts/country.ts`): said only when the site has pages for other countries and none for the chosen one.
6. **The free brief's history** (`src/lib/history/copies.ts`): the pricing page (the home page only if that gives no copy), the newest archived copy before today and the one about a year before it. Today's page is compared only when the archive has a single copy. The cap stays 30,000.
7. **Token limit:** the step shows the sentence and no button.
8. **Time estimate** (`src/lib/run/steps.ts`): a full report of 6 starts at "About 24 minutes left", and the figure falls each time a competitor is done in a step. The free brief's history time (40 seconds a competitor) is not measured.

## E6: the tokens

The builder's saved free brief used **11,892 tokens in 8 history calls**, about 1,490 a call. The new rule allows at most one call a competitor, so at most 3 calls: **about 4,500 tokens**. In the run of record A2 the history used 20,358; with about 4,500 instead, that run would have been near **10,700 of 30,000** where it stopped at 26,553.

## The headline rules (B2) and the grey line

**Number cards:** a card with nothing to count is left out. "How they buy" shows only when at least one sells by sales or demo, and says for how many the pages do not say. "Free way in" shows only when at least one has a trial or a free plan. Prices in more than one currency give "Not compared".

**Headline, first that applies:**
1. The widest share that is at least half, of: sells through sales or a demo, free trial, free plan (ties in that order).
2. The price range: one currency, at least 2 prices that differ.
3. The newest kept change.
4. The widest share, however small.
5. The one published price.
6. "Too little was found to count a market fact."

**Grey line, first that fits, else none:**

| Rule | When | Sentence |
|---|---|---|
| Self-serve open | At least 3 competitors, more than half sell by sales or demo, one currency, the lowest yearly price is at least $1,000 (£800, €900, ₹80,000, C$1,400, A$1,500) | A self-serve tool at a low price is open. |
| No price | Most sell by sales or demo and no price at all is published | None of the pages read publishes a price, so a clear one would stand out. |
| No free plan | At least 3 competitors, none has a free plan, more than half offer a trial | None of the pages read shows a free plan, so one would stand out. |
| Price gap | A gap of 5 times or more between two neighbouring prices | No published entry price was found between {a} and {b} a year. |

**What to do:** the first 3 lessons of kind gap or avoid. **Page 2 cards:** the first gap, worth copying and avoid.

**Market map:** across, self-serve, both, sales or demo (not found: the middle); up, large, middle, small (not found: the middle). A hollow dot means one fact is missing. "Possible opening" is outlined only when at least 3 are placed and at least one is in a corner: the emptiest corner, ties in the order small and self-serve, large and self-serve, small and sales, large and sales.

## The word list (B7)

- **Up:** enterprise, enterprises, scale, governance, large.
- **Down:** startup, startups, small, individual, individuals, freelancer, freelancers, solopreneur, solopreneurs, micro, sole trader, sole traders, self-employed, smbs, msmes. "Start-up" is read as "startup".
- Both or neither: the middle.

## The browser's header and footer

**In Chromium, none remains** on any page: checked in the test browser, printing with its default header and footer switched on. The brief and battlecard pages have margin 0. The appendix has page margins, with our own footer and page number in the bottom margin. **Safari and Firefox were not checked.**

## Checks

- `npm run verify`: exit 0. 67 files, **1,225 tests** passed (1,172 before the round), types, lint, build and bundle scan OK.
- `npm run e2e`: exit 0. **160 passed, 20 skipped** (print checks run on the desktop size only).

## Screenshots

`screenshots/rr-14/` (not committed): 72 pictures of the brief and the first battlecard page, screen and print, light and dark, and 4 printed files. Pages in print: US 43, India 40, UK 34, the invented full report 29.

## New wording (all DRAFT)

**The brief, headings and labels:** "A dash means not found on the pages read." · the table columns "Competitor", "Who it says it is for", "Entry price", "Free plan", "Free trial", "How you buy" · "Battlecards" · "The evidence" · "Counted from what their pages say:" · "For {n} of {m}, the pages do not say how you buy." · "lowest and highest published entry price, a year" · "the one published entry price, a year" · "{n} of {m} publish a price for a month or a year:" · "Not compared" · "published prices are in {currencies}, and nothing is converted" · "Shown on the pages read:" · "Seen on {date}, then on {date}:" · "the words" · "Yes" · "Not found on the pages read" · "{price} a year per seat" · "{price}, period not stated" · "Self-serve", "Both", "Sales", "Demo first" · "Reading" · "Reading: the words only partly state it." · "See the lesson" · "Three lessons"

**Headlines:** "{n} of {m} competitors sell through a sales call or a demo." · "{n} of {m} competitors offer a free trial." · "{n} of {m} competitors offer a free plan." · "Published entry prices run from {a} to {b} a year." · "{name} publishes an entry price of {price} a year." · "{name} changed its {price, plans, free plan, free trial, main promise or audience} between {date} and {date}." · "Too little was found to count a market fact." · the last three grey lines in the table above

**Ladder and map:** "Each published entry price for a year, on a log scale. A monthly price is multiplied by 12. Nothing is converted." · "Period not stated on the page" · "Published prices are in {currencies}, so they are not put on one scale." · "No price for a month or a year was found on the pages read." · "Published entry prices for a year" · "A hollow dot: one of the two facts was not found, so it sits in the middle on that side." · "Not placed, because neither fact was found: {names}." · "For large organisations" · "For small ones" · "Sales or demo first" · "Neither fact was found for any competitor, so there is no map."

**Battlecards:** "Who it is for" · "Its promise" · "Entry price" · "Free way in" · "How you buy" · "Newest change" · "Features others do not list" · "Free plan" · "Free trial" · "Seen on {date}, then on {date}." · "Nothing for this card was found on the pages read."

**The fixes:**
- "Code set aside {n} of those without asking the AI: they do not name the product's web address, link to its site, or name the product beside a word for what it does."
- "The careers page was read, and the AI found no open role on it. The page may load its roles with scripts, which are not run."
- "The company's {provider} job board lists no open role."
- "The careers page links to a {provider} job board, which could not be read ({why})."
- "The job board lists {n} roles; the first 60 are counted."
- "Team not given", and "on its {provider} job board" in the count of roles
- "How each competitor sells: how a customer buys, whether its pages show a free trial or a demo, and the open roles on its careers page, or on the job board that page links to. The roles are counted by code."
- "This report reached its token limit. What was done is kept below." (the round file marks it DRAFT)
- "The step "{label}" stopped. Everything done so far is kept."
- "Their websites today, and how those changed over the last year" (the free brief's line on the plans page)

## Questions

1. **Names of companies with several products.** The site's own name is often the company's ("Square", not "Square Appointments"). That name is also used to find App Store reviews and Hacker News talk, so another product of the same company could be counted. Suggestion: when the product page is not the home page, take the name from that page's title.
2. **The App Store rule** drops a store-only app whose name is a brand alone (no word of the idea in its name or seller), even a well-known one the AI did not name. Is that right?
3. **The ladder's sentence** "No one sells between {a} and {b} a year" is as approved, but only published prices on the pages read are counted. Suggestion: "No published entry price between {a} and {b} a year", as the grey line says it.
4. **The printed file is long:** 34 to 43 pages for the samples (5 competitors each), against the 26 you noted for the live report. The answer now comes first, but the appendix is as it was. Should print leave out part of it, or shorten the quotes?
5. **The free brief's two copies** do not include today's page when the archive has two. Should today's page be a third?

## Choices made where the round file left room

- The header's "product name" is read as "Rival Radar". Inter is named first in the font list but not bundled (no new package or file), so it shows only where installed.
- The battlecard's features follow C4 and D together: listed by 2 or more competitors, and not listed by 2 or more others.
- "The market on one page" stays on screen and is left out of print, since C1's list of appendix sections does not name it.
- "Price on request" also lists competitors where no price was found.
- The run and sample pages no longer repeat the idea above the brief.
- A fault found on the way and fixed: "talk-to-sales" written with hyphens was read as an unknown way to buy.

## Known limits

- Hacker News: a different company whose name starts with the competitor's can still pass the code check when a category word is near. The AI's own "about something else" answer is the second check.
- Saved runs from before this round are counted as they were.
- Job boards are found from links only, not from scripts that embed them; Lever's EU address is not covered.
- The US sample's map outlines no opening, because no competitor sits in a corner.
- The India sample's audience line for Zoho Books rests on a German page. This is in the published sample data, from before this round.
