# Rival Radar — Product requirements (version 1)

Owner: Chinmay Kashyap. Reviewer: Claude (chat). Builder: Claude Code. Written 2026-12-06. Read docs/PRFAQ.md first.

## 1. Goal
A founder describes an idea and gets an evidence-backed market report on 5 to 8 competitors, in about 15 minutes, for any country. Version 1 is a working portfolio product: real data, real AI, sample reports anyone can open, live reports behind the owner's access code, and a small free brief for the public.

## 2. Users
- **Primary:** a founder or product person about to enter a market (US, India, UK first; any country works).
- **Secondary:** students and job-seekers studying a market; product marketers watching rivals (the radar).

## 3. What the user can do (version 1)
1. **Read a sample report** with no sign-up: 3 ready reports (RR-06: meeting notes for sales teams in the United States; GST billing for small shops in India; Making Tax Digital bookkeeping in the United Kingdom). They are saved files that the site shows read-only, with no step route called and no AI used.
2. **Start a report:** write the idea (20 to 600 characters), pick countries (US, India, UK; at least one).
3. **Confirm competitors:** AI proposes up to 8. Each proposal has a company name, a product name, a domain, a product page and a one-line reason. The AI also writes 2 or 3 short search terms; code searches the App Store with them for each chosen country and merges the first 15 apps the store gives (its own search order, not the number of ratings) with the AI's proposals by domain. A product that only the App Store found is marked with its rating count and is never ticked for the user. Tavily search results are added to the question when a key is set. The code checks that the domain is an ordinary public address, that the home page and the product page answer, and that robots.txt allows both. If the AI's product page is "not found", code looks in the home page's links for one whose text or address holds the product name, and otherwise uses the home page, with the note "Product page not found; the home page is used." If fewer than 5 (full report) or 3 (free brief) pass, the AI is asked once more, never more than once, with the names already tried. The user ticks, removes or adds by domain. Full report: 5 to 8. Free brief: 3.
4. **Watch progress:** each step shows status, sources read, tokens used and time left. Closing the tab and coming back resumes from the last finished step.
5. **Read the report** (section 5), open any source quote, copy the report as Markdown, print it or save it as PDF from the browser, download the report JSON.
6. **Re-check now:** reruns the website reading for the report's competitors and shows what changed since the report date.
7. **See "What changed this week"** for the sample reports' competitors (updated by a weekly scheduled run).
8. **Plans page** with planned prices, clearly marked as planned: Free brief; Full report $29 once; Radar $49 a month. No payments in version 1.

## 4. Access and capacity
- **Full reports** need the owner's access code (the same pattern as Pipefinch). They use the three Groq models below. The code is typed into the home page or the start page, held in the open page's memory only, sent in a header with each request and never stored (RR-06, docs/DECISIONS.md): a reload asks for it again, and a code the server refuses is refused with "That access code is not right." and asked for again.
- **Free brief** (3 competitors, website and history only, no reviews) is open to anyone and runs only on `openai/gpt-oss-120b`, so the public can never use up the strongest model's capacity for full reports. When that model's daily limit is reached, the page says: "Today's free capacity is used up. Read a sample report, or come back tomorrow." No database is needed for this.
- No accounts and no login in version 1. Reports live in the user's browser (IndexedDB) and can be exported.

## 5. The report
Every claim is stored as `{id, text, competitor, sourceUrl, quote, capturedAt, kind: "fact" | "reading"}`.

1. **Market on one page:** the players (leader, challenger, newcomer, by evidence such as plan breadth and hiring), and what is changing (from history).
2. **Positioning:** for each competitor its stated audience, main promise (headline), and changes to these over two years.
3. **Pricing ladder:** plans and prices as published, free tier yes or no, trial yes or no, and every price move found with dates. Prices are kept in their own currency; nothing is converted.
4. **Offer** (RR-06): a feature grid built from their own pages; a feature that only one competitor's pages list is marked "Only [name]'s pages list it" (never "only they have it": a page cannot prove that a feature is missing), and only when at least 2 competitors had features to compare. Full report only.
5. **How they sell** (RR-06): self-serve or "talk to sales", free trial or demo call (read from the facts), and open roles by team from the careers page, counted by code. Full report only.
6. **Customer voice:** App Store reviews (per chosen country) and Hacker News comments. The AI only tags each item; the code counts. The report shows counts by topic, the share of 1- and 2-star reviews per topic, and 2 linked example quotes per topic. "Why people pay" and "why people leave" are marked as readings. Built in RR-04: the App Store is searched with the product's name in each chosen country, and an app is taken only if its name holds the product's name as whole words and its seller is the competitor (its web address or bundle id is on the competitor's domain, or its name is the company's); otherwise the report says "no app that is clearly theirs was found", and it names every app it used. Up to 100 reviews (newest first across the chosen countries) and up to 50 Hacker News comments from the last two years that name the product or its domain are read; links, addresses and long numbers are taken out. The server signs each text it read, like a page, and the tags route refuses a text that was changed. `openai/gpt-oss-120b` tags groups of 25 reviews or 15 comments (RR-08; it was `openai/gpt-oss-20b` until then) (topics: ease of use, price, bugs, speed, support, missing features, integrations, accuracy, other; tone; whether it is about the product); the browser counts by code, and each example quote is found again in its text.
7. **Lessons for you:** 5 to 10 lessons tied to the user's idea: gaps to take, what to copy, what to avoid, a suggested one-line pitch and a price point. Each lesson cites at least 2 claim ids. A lesson without valid citations is dropped.
8. **Sources and limits:** every page and snapshot used with dates, what could not be read and why, claims dropped by the verifier (count), and tokens used.

## 6. Data sources (all free; checked 2026-12-06)
| Source | Access | Limits and rules |
|---|---|---|
| Competitor websites | Plain HTTP fetch from the server | Respect robots.txt, 1 request a second per site, 10 s timeout, `Accept-Language: en`, a user agent naming the project. If a site's robots.txt disallows our user agent or `*` for a page, we do not read that page, neither live nor from the web archive, and the report says "its robots.txt asks us not to read it". If a page fails in another way (an error, a timeout, a refusal without robots.txt), use its latest Wayback snapshot and mark it "read from archive". |
| Wayback Machine | CDX API and snapshot fetch, no key | One snapshot per quarter for 2 years, for the home and pricing pages. Be polite: at most 1 request a second. Cache everything. |
| App Store | iTunes Search and Lookup to find competitor candidates and each competitor's app; Apple's public customer-reviews feed (JSON) | Up to 500 newest reviews per app per country (Apple's cap: 10 pages of 50). Version 1 reads up to 100 per competitor in total. |
| Hacker News | Algolia HN Search API, no key | Search the competitor's name and domain; up to 50 comments from the last 2 years. |
| Tavily search (optional) | Owner's free key, 1,000 credits a month | Only to find extra competitor candidates. If no key is set, skip it. |
| Not used in version 1 | Reddit, G2, Capterra, Trustpilot, Google Play, ad libraries, traffic data | No open access for this use, or their terms forbid it. The report may link to them. |

## 7. AI models (Groq, owner's dedicated free account)
Groq's base limits per model (the docs list them for the Developer plan; the new account's own Limits page is the truth): 30 requests a minute, 1,000 a day, 8,000 tokens a minute, 200,000 tokens a day. Limits apply per organisation and per model, so the three models below have separate budgets.

| Model | Job |
|---|---|
| `qwen/qwen3.8-27b` | The strongest model on the account: page facts, lessons, the market summary |
| `openai/gpt-oss-120b` | Competitor proposals, history changes, review and comment tagging (RR-08), all of the public free brief |
| `openai/gpt-oss-20b` | The small checks: does a quote state its claim, do the cited entries state a lesson |

Changed by the reviewer on 2026-12-06. Artificial Analysis currently scores Qwen3.8 27B well above gpt-oss-120b:
- Intelligence Index: 20 against 4
- Rate of answers that are not made up: 71% against 13%
- GDPval Elo: 1430 against 618

Artificial Analysis also marks Qwen3.8 27B as superseded by a newer Qwen, so Groq may retire it. The model names live in one config file, so a swap is a one-line change. The Day 0 test checks the choice by writing the lessons with both models and having the owner rate them blind.

If a model returns reasoning text, use Groq's reasoning settings for that model to keep it short, and count reasoning tokens in the budget.

Rules: JSON output validated with a schema, one retry on invalid JSON, then the step fails with a clear message. A client-side scheduler paces calls per model using Groq's rate-limit response headers and waits on 429 using `retry-after`. Every run records tokens per model.

**Budget:** a full report should use at most 150,000 tokens in total and finish in at most 25 minutes. A free brief should use at most 30,000 tokens and finish in at most 5 minutes. On free limits that means **about 4 full reports a day** plus a few free briefs: a known limit of the deployed site (reviewer, 2026-12-07; RR-09), because each model's allowance is about 200,000 tokens a day and `openai/gpt-oss-120b` is shared by a full report's history, proposals, open roles and tags and by the whole public free brief. Measured in RR-06 (docs/evals/SAMPLES-1-results.md): three full reports used 78,383, 82,158 and 108,911 tokens in 10 to 13 minutes, which on one day was 119,000 tokens on `qwen/qwen3.8-27b`, 93,000 on `openai/gpt-oss-120b` and 57,000 on `openai/gpt-oss-20b` (each model's allowance is about 200,000 a day); a free brief used 25,702 tokens in 5 minutes 26 seconds.

## 8. How it is built
- **Stack:** copy Pipefinch's setup (framework, TypeScript settings, lint, unit tests, Playwright end-to-end tests, GitHub Actions CI, `npm run verify` and `npm run e2e`, Vercel config, access-code gate). Do not copy Pipefinch's product code.
- **Pipeline:** the browser runs the steps in order; each step is one server route. The routes that read pages and check addresses finish within 60 seconds; the history and facts routes handle one competitor in each request and may take up to 300 seconds, which is the default and the most that Vercel allows a function on the Hobby plan (https://vercel.com/docs/functions/limitations, page last updated 2026-08-24). Steps: propose competitors, confirm, read pages, read history, extract facts, read reviews and comments, tag them, verify evidence, write lessons, assemble. Progress is saved after each step in IndexedDB, so a reload resumes.
- **Pages and facts (RR-02):** the pages route reads one competitor's home, product and pricing pages (the Day 0 adapters; robots.txt obeyed; at most 40,000 characters of each kept) and returns their text, which the browser keeps. The facts route takes one competitor's saved pages from the browser, numbers their lines, and has `qwen/qwen3.8-27b` return claims as a sentence and the first and last line it rests on. Code copies the quote from those lines, applies the accuracy rules of section 9, and checks the quote against the saved page again; then `openai/gpt-oss-20b` says whether each quote states its claim. The pages route signs each page it returns (an HMAC over the report's id, the address, a hash of the text and the read time; the key is derived from `GROQ_API_KEY` with HKDF and a fixed label, so there is no new secret), and the facts and history routes refuse text whose signature does not match. The free brief runs both AI requests on `openai/gpt-oss-120b`. A request told to wait by the free allowance (per minute) is waited out by the browser and asked again.
- **History (RR-03):** for each confirmed competitor, one request reads its home page and pricing page from the web archive (`web.archive.org` only; one copy for each quarter over two years; never when robots.txt asks us not to read the page), takes the page as it is today from the signed pages as the last copy, and numbers the lines of the copies. `openai/gpt-oss-120b` is asked about one pair of copies in a row at a time (RR-04): only the lines that differ between the two are shown, and only pairs with a changed line that holds an amount, a plan word or a trial word are asked about, at most 4 pairs for a competitor (the pairs whose amounts differ first). It returns changes (a price, a plan, the free tier, the trial, the promise or the audience) as a sentence, a side's words and the lines of each of the two copies; lines of any other copy are refused. Code copies a quote from each side, applies the number and plan rules of section 9 to each side, refuses a price change that is a discount (the old price is still shown beside the new one, or a quote speaks of a percentage off, a coupon or an offer), and holds back a price change that rule 5 does not count. A competitor ends with a dated list of changes, "the pages did not change", or the reason no history could be read.
- **Address safety:** a domain typed by a user or proposed by the AI is normalised (lower case, no scheme, path, port or leading "www.", punycode), refused if it is an IP address, a single-label name, `localhost` or ends in `.local`, `.internal` or `.localhost`, and refused if any address it resolves to is loopback, private, link-local, carrier-grade NAT, multicast or reserved. The check runs inside the connection's own address lookup, and again at every redirect (http or https, ports 80 and 443 only, at most 5 hops).
- **Evidence verifier (code, not AI):** a quote is kept only if, after normalising case, whitespace and quote marks, it appears in the saved text of its source. Dropped claims are counted and listed in section 8 of the report.
- **Counts in code:** every number in "Customer voice" comes from code counting tags, never from AI text.
- **Generic-advice check:** a lesson containing a phrase from `src/lib/generic-phrases.ts` (for example "focus on user experience", "leverage social media", "build a strong brand") without a cited number or competitor name fails, and is rewritten once or dropped.
- **Lessons and the report (RR-05):** "Check the evidence" and "Put the report together" are code only. `buildEvidence` (`src/lib/report/evidence.ts`) looks for every fact's quote once more in its saved page and gives each kept claim an id (`c001`, in order, competitor by competitor, facts and then changes) and each code count an id (`n001`: price moves with their dates, the counts by topic and tone of each competitor's reviews and comments, the top topic at 1 or 2 stars, and how many competitors show a free plan or a free trial). The same function runs for the lessons and for the page, so the ids agree. "Write the lessons" is one request on `qwen/qwen3.8-27b` with thinking off (RR-10; a free brief: `openai/gpt-oss-120b`, so the public never uses up Qwen) that returns 5 to 10 lessons, a role for each competitor and what is changing, each citing ids. The server then refuses a lesson that cites fewer than 2 listed ids, that writes a digit number which none of its cited entries writes (rule 7; a competitor's own name counts as part of a claim; a number spelled out in words is not read), or that holds a generic phrase; a refused lesson is asked for once more with the reason, and is otherwise dropped and counted in "Sources and limits". If Qwen is not available the step stops with a message and never switches model by itself. The report page shows the eight sections of section 5 with a contents list; every claim opens to its words and its address, a reading carries the reading mark, and sections 4 and 5 say "Not in this report yet." until they are built. The finished report is saved as a JSON file with a version number and opened again by "Open a saved report" on the start page (checked with a schema, 20 MB at most; a broken or old file is refused with a sentence), as a Markdown file for pasting into Notion or Google Docs, and by print, which opens every quote and writes out every address.
- **Offer and how they sell (RR-06):** two steps before "Check the evidence", for full reports only (the free brief skips them, and their routes refuse a request without the code). *Find their offer:* one request for each competitor to `qwen/qwen3.8-27b`; it is shown the saved pages with numbered lines and returns up to 12 features, each as a name, a sentence and the first and last line it rests on. Code copies the quote from those lines and applies the rules of section 9, `openai/gpt-oss-20b` says whether the quote states the feature (yes: a fact; partly or no answer: a reading; no: dropped), and the quote is looked for once more in the saved page when the evidence is checked. The grid matches features by their names, normalised (case, plural, punctuation); the same feature named differently on two sites is two rows, and the page says so. *Find how they sell:* one request for each competitor: the careers page is found from the home page's links, then `/careers`, `/jobs` and `/about/careers` (the same reading rules as the other pages: robots.txt obeyed, public addresses only), the first 7,000 characters of its lines are shown to `openai/gpt-oss-120b`, which returns at most 60 open roles with their team and the line each stands on; code finds the title in that line, copies the quote and counts the roles by team. How customers buy and whether a trial or a demo is shown are read from the facts of the pages (the `sales_motion`, `trial` and `free_tier` facts), not guessed. A feature, a role or a careers page that is not found says "not listed on the pages read" or "no careers page was read", never "has no".
- **The public parts (RR-06):** the home page offers "Start a free brief", "Read a sample report" and a field for the access code of a full report; the plans page shows the planned plans and prices and says that nothing can be bought; the sample list and each sample page read one saved file (`public/samples/<id>.json`, checked like any saved report) and call no step route. A free brief that meets the used-up daily allowance of `openai/gpt-oss-120b` stops with the sentence of section 4 and a link to the samples.
- **Fixes after the first samples (RR-07):** *History:* a price change may stand when the plan's name is a heading at most 3 non-blank lines above the price (at most 60 characters, no amount, no other plan's name or price between them); the quote runs from the heading to the price. *Lessons:* they are no longer given the count of features that only one competitor's pages list; for each counted topic with at least 5 texts they are given the 2 most recent texts (cut at 200 characters) as entries with ids, shown as "Picked by code" and not as counts, and the instructions ask a lesson built on reviews or comments to name what they complain about and one product decision. *Tags:* four more sentences in the tagging instructions. *Free brief:* one archive copy for each half-year. *Home-page check:* one second try after 5 seconds for "no answer within 10 seconds". *Time estimates:* 800 seconds for a full report and 290 for a free brief, from the times the sample runs measured. The checks are in `docs/evals/SAMPLES-2.md` and its results.
- **Fixes after the second samples (RR-08):** *Tags:* the job "tagging" runs on `openai/gpt-oss-120b` (one line in `src/lib/ai/models.ts`) and the instructions add "If the text names a topic, give that topic, even when the text is mostly praise." The reason was VOICE-3 (19 right, 9 weak, 2 wrong of 30, below its bar): the small model applied "other" too widely. A full report's tags now share the daily allowance of `openai/gpt-oss-120b` with the free brief, history, proposals and open roles. *Facts:* the plan rule takes the heading rule of history: the plan's name may stand as a heading up to 3 lines above the price, with no other plan's name or price between (the layout guard of RR-04 stays). *Lessons:* a lesson whose cited ids are all cited by another lesson of the same kind is dropped and counted (of two with the same ids, the later one), and the instructions say that a feature two or more competitors list is table stakes. *Deploy:* `docs/DEPLOY.md` is the owner's checklist for Vercel's Hobby plan. The checks are in `docs/evals/SAMPLES-3.md` and its results.
- **After the third samples (RR-09):** *Tags:* the reviewer rated VOICE-4 at 22 right, 7 weak and 1 wrong of 30 (the bar was 24 and at most 1 wrong; VOICE-3 was 19, 9 and 2); the tags stay on `openai/gpt-oss-120b` and **are a known limit** (22 of 30 right): there are no more tag rounds, because the 30 texts are the test set and more changes tuned to them would make the score look better than the tags are. *Lessons:* the lessons step still fails for the India idea. LESSONS-2 run 1 (docs/evals/LESSONS-2.md and its results) read R3 on India's saved evidence: Groq refused both tries of the first ask as not valid JSON, with no count and no text. The UK sample run then showed the same step's first ask cut off at its 3,500-token limit with thinking at 3,188 tokens (Groq's own count) and 312 for the answer, which is what the rule calls R1. Nothing was changed in the step, because the rule names no fix for R3; the reviewer decides. A step whose answer cannot be used is reported at once and not run again. *Failed asks:* a sample run keeps the raw answer, the finish reason and Groq's numbers of every ask in its local folder (git-ignored; never published; the results show the finish reason and tokens only). *Busy's prices:* three prices are refused by the plan rule because Busy's page puts the plan's name 73 to 177 lines from the price; a known limit (docs/evals/BUSY-1.md). *Capacity:* about 4 full reports a day on the free plan is a known limit of the deployed site (section 7). The checks are in docs/evals/SAMPLES-4.md.
- **After the lessons check (RR-10):** *Lessons:* "Write the lessons" asks with thinking off (`reasoning_effort: "none"` for `qwen/qwen3.8-27b`, in the first ask and the second ask); the free brief's model has no "none" and keeps its smallest setting. The cause, found in LESSONS-2: with thinking "low" the model used 3,188 of the 3,500 tokens of one ask on thinking and was cut off (UK), and in another ask Groq refused the answer as not valid JSON with no count and no text (India). LESSONS-2 run 2, on India's saved evidence, finished on its first ask, kept 8 lessons and ran the lessons check in 7,896 tokens (bar PASS; one run). *Tokens:* tokens that Groq did not count are shown as "guessed (Groq gave no count)" wherever a total includes them. *Docs:* README.md for a visitor, docs/DEPLOY.md as nine steps for the owner, and a case study written as a DRAFT in `private/` for the owner to approve. The checks are in docs/evals/LESSONS-2.md and SAMPLES-4.md.
- **Sample reports:** generated by `npm run sample -- <id>`, saved as JSON in `public/samples/`, committed. The weekly re-check is a scheduled GitHub Action that commits `public/samples/changes.json`. It uses only website fetches, no AI, so it needs no secret.
- **Secrets:** `GROQ_API_KEY`, optional `TAVILY_API_KEY`, `ACCESS_CODE` in `.env.local` (never committed, never read by the builder) and in Vercel. `.env.local.example` lists the names only.

## 9. Quality gates (every round)
1. `npm run verify` green: lint, types, unit tests.
2. `npm run e2e` green: Playwright on fixtures, light and dark, phone width 390 px.
3. No test calls the network or the AI. Live calls happen only in `day0`, `sample` and `eval` scripts, which print tokens used.
4. Accessibility: axe checks with no serious or critical issues on every page.
5. Screenshots of changed pages (light, dark, phone) saved under `screenshots/` (not committed), listed in the round report.
6. CI green on the pull request before the reviewer merges.

**Accuracy rules (from Day 0).** A quote that is really on the page does not prove the sentence above it. These rules close the gap, in the round shown:
1. The AI cites line numbers of the saved, numbered source text, and code copies the quote from those lines. (RR-02)
2. Every number and currency amount in a claim must appear in its quote. A plan the claim names must appear in its quote. (RR-02)
3. "Has no X" is never a fact. It is shown as "not found on the pages read", with the pages and dates. (RR-02)
4. A second check by `openai/gpt-oss-20b` asks whether the quote states the claim. "No" drops the claim; "partly" turns it into a reading. (RR-02)
5. A price change counts only if the new price appears in at least 2 archived copies in a row, or in one copy and the live page. (RR-03) "Appears" means the amounts and the plan's name together in one run of at most 300 characters. As built, the old price must also stand in the copy before the older copy (unless the older copy is the first one), so that a price seen in one copy only never gives a counted change in either direction; a new price seen only on the live page is held back, not counted; and a change must show something quotable on both sides. See docs/evals/HISTORY-1.md.
6. App Store apps are matched by product name, not only by the maker's domain, and the report names the app. (RR-04)
7. Every number in a lesson must come from a cited claim or a code count. (RR-05)

## 10. Success measures for version 1
- Day 0 pass bars met (docs/rounds/RR-00.md).
- In the 3 sample reports: 100% of shown claims have a found quote; at most 10% of claims dropped; the owner rates at least 7 of every 10 lessons as specific.
- Budgets in section 7 met.
- All quality gates green at launch; the case study is written.

## 11. Not in version 1
Accounts, payments, email alerts, team sharing, reports in languages other than English (sources in any language are read), and the sources excluded in section 6.

## 12. Plan (one round a day; the builder chains rounds when all gates are green)
| Day | Round | Outcome |
|---|---|---|
| 0 (6 Dec) | RR-00 | Repo, source adapters, Groq client, verifier, Day 0 test on 2 markets |
| 1 | RR-01 | Idea intake, competitor proposals and confirmation, pipeline runner with resume |
| 2 | RR-02 | Page reading and fact extraction with evidence |
| 3 | RR-03 | History from the Wayback Machine: price and promise changes |
| 4 | RR-04 | Customer voice: App Store and Hacker News, tagging and counts |
| 5 | RR-05 | Lessons, report page, exports |
| 6 | RR-06 | Free brief, access code, home page, plans page, 3 sample reports |
| 7 | RR-07 | Planned: re-check now, weekly scheduled re-check, "What changed this week". Built as a fixes round instead (docs/rounds/RR-07.md): the plan rule in history, lessons that say what to do, sharper tags, the SAMPLES-2 check. The re-check work is not built yet |
| 8 | RR-08 | Planned: hardening, accessibility, phone, README, case study, launch. Built as a fixes round instead (docs/rounds/RR-08.md): the tags on the larger model, the plan rule in the facts step, one lesson for each complaint, the India and UK samples again, and the deploy checklist (docs/DEPLOY.md). The planned work is not built yet |
| 9 | RR-09 | A fixes round (docs/rounds/RR-09.md): records, why the India lessons fail (not found: LESSONS-2, R3), Busy's prices (a known limit), the India and UK samples finished as far as the free allowance and the lessons step allow, and VOICE-4 recorded. The planned work is not built yet |
| 10 | RR-10 | A fixes round (docs/rounds/RR-10.md): thinking off for the lessons step (LESSONS-2 run 2 met its bar), the India and UK samples carried on as far as the free allowance allows, and, with no AI, the README, the deploy steps and the case study draft (in `private/`). The planned work is not built yet |

## 13. Cut order (first to cut at the top)
1. The weekly scheduled re-check (keep "Re-check now")
2. Hacker News as a source
3. Tavily competitor discovery
4. The UK as a third country
5. PDF and JSON export (keep print and Markdown copy)
6. The public free brief (owner's code only)

Never cut: the evidence verifier, counted customer voice, history, the sample reports, the quality gates.

## 14. Risks
| Risk | Answer |
|---|---|
| Lessons come out generic | Day 0 test, at least 2 citations per lesson, the generic-phrase check |
| Groq limits slow reports | Three models with separate budgets, pacing by headers, resumable steps, honest "capacity used" message |
| Wayback is slow or limits us | Quarterly sampling, caching, timeouts, skip with a note in "Sources and limits" |
| Sites block our reader | Fall back to the latest Wayback snapshot, marked as such, unless robots.txt forbids the page |
| Apple's review feed changes | One adapter with fixtures; the report says "reviews unavailable" instead of failing |
| A wrong claim about a real company | Quote verification, dates on every claim, "reading" labels, a visible note that the report is generated from public pages |

## 15. Owner's steps
Create the Groq account and key and put the key in `.env.local` and Vercel; optional Tavily key; rate the Day 0 lessons; set the access code; approve the case study wording. Everything else is the builder's and the reviewer's job.
