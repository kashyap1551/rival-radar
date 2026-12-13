# RR-29 report: launch check on the live site

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** The live site is up, shows this week's work, and a cold visitor reaches a finished report in 2 clicks. The walk found two problems that a visitor could meet and one that only a script meets, and all three are fixed and tested here. Two smaller things are listed, not fixed. Branch `rr-29-live-check`, built on `main` at the merge of RR-28, not merged. No AI call, no paid call, no access code typed, no package installed. `.env*` never read.

## Decide before merging

1. **The fixes are not live until this is merged.** Everything below that says "fixed" is fixed in this branch. The live site still has the old behaviour (no share picture, the offer-view label), and the last walk of the live site, made before the fixes, shows exactly that.
2. **A new share picture and share tags.** Pasting any address of the site into a chat showed no picture and no title card, because the pages had no Open Graph or Twitter tags. The picture is made at build time from the home page's approved headline and lead (`src/app/opengraph-image.tsx`, 1200 by 630, 75 KB). Look at it once, and say if you want it changed. A copy is at `/private/tmp/claude-501/s/536108940423/scratchpad/og.png`.
3. **After the merge, paste the live address into a chat.** The tests check the tags and the picture on this computer's production build. I cannot check a chat's own preview (it fetches the live page itself, and caches it for days). If a chat shows an old card, that is its cache.
4. **I added `npm run smoke:live`.** The round said "if this repo has it", and it did not, so I wrote it (`scripts/smokeLive.ts`). It reads the live site with plain GET requests, never presses anything, and is not part of `verify`. CLAUDE.md says live calls happen only in `day0`, `sample` and `eval`. Those are AI calls, and this one calls no AI, but the sentence can be read either way. Say if you want the line in CLAUDE.md changed or the script removed.
5. **I touched the README's GitHub links once** (9 to 14 plain GET requests to `github.com` and `raw.githubusercontent.com`, not the API), because part B4 asks for it, although the round's "network" line names only the live site. The run is described below.
6. **I reached other companies' sites more than I should have, once.** My first link check asked a web archive for 156 pages in a burst and was answered "429 too many requests", with 73 other third-party addresses. I changed the script to ask each outside site for at most 6 addresses, 2 seconds apart, and checked three archive links by hand afterwards: all opened. This is why the numbers below are in two parts.

## Is live the latest? Yes

- `npm run smoke:live` passes: 11 checks, all `ok`.
  - `/`, `/samples`, `/plans` and `/start` answer 200 and say the sentences of this repository's current wording (9, 6, 6 and 2 sentences, imported from `src/app/wording.ts`).
  - The three saved samples on the site are byte for byte the files in `public/samples` (sha256 starts `ff2624df6d79`, `8a29b9227058`, `6d25c5192875`). A site that was behind would fail here.
  - A missing address answers 404 with the page's own words.
- The newest README picture's screen is live: the home page's radar link `AVOMA AUDIENCE CHANGED` opens that sample at the claim and the proof opens beside it (checked by hand with a short script, not in the walk, which only checks that a press shows something).
- The first run of `smoke:live` failed on one line, `"Changes in the sample reports"`, which I had wrongly expected as text. It is a screen-reader label in the markup. I removed it from the check. The site was right.
- I cannot see Vercel's dashboard, so I cannot say that RR-28's merge (the `main`-only deploy) has been built. The live pages above are the proof that RR-22 to RR-27 are.

## The first minute (cold visitor, nothing stored, live site)

- **Clicks to the main job: 2.** Home, "Read a sample report", "Read this sample". The page then shows the report's headline and its numbers.
- **Time (final run, headless Chrome on this computer's own network):**

| | Headline seen | First paint | Largest paint | Two clicks to the report | Whole path | Sent |
|---|---|---|---|---|---|---|
| Computer, 1280 by 800 | 0.43 s | 0.35 s | 0.35 s | 0.32 s | 0.75 s | 429 KB |
| Phone, 390 by 844 | 0.43 s | 0.29 s | 0.29 s | 0.36 s | 0.80 s | 419 KB |
| Phone, slow (1.6 Mbit/s, 150 ms to the server, processor 4 times slower) | 2.6 s | 0.9 s | 1.7 s | 1.7 s | 4.2 s | 419 KB |

- Three runs of the same walk gave the computer's headline at 0.43 to 1.7 s. The slow phone was steady (4.2 to 4.3 s). The numbers vary with the network of the minute, so quote the slow phone's 4.2 s as the honest number for a recruiter on a bad connection.
- Screenshots: `private/live-check/first-minute-*.png`.

## What was walked

- **Pages, at 1280 by 800 and 390 by 844:** home, plans, samples, start, a page that is not there, and each of the three samples in each of its 11 views: 38 pages on a computer, 40 on a phone (two with the phone's menu open).
- **The three QA-kit checks:**
  - **Click-path audit (all nine patterns):** 140 controls pressed on a computer and 164 on a phone, each from a fresh page, with the same rules as `e2e/rr25.e2e.ts` (now shared in `e2e/sweepKit.ts`, so the live site is held to the same rule). A press passes if the address, a dialog, the focus, the control's own state or the text in view changes within 3 seconds. **Final result: 0 dead presses on the 38 pages and 0 on the 40.** The first run listed 4 dead presses, all of them my script waiting only 0.3 s on a real network; with 3 seconds they were gone. The last run's two remaining entries were my script's own `about:blank` step on the 404 page, and I pressed those two controls by hand ("Dark" and "Open a sample report"): both work.
  - **Polish check, mechanical parts:** 0 controls under 40 by 40 px (apart from links inside a sentence, which the rule allows), `tabular-nums`, `text-wrap: balance` and `prefers-reduced-motion` are all in the live stylesheet, and the first 12 Tab stops of every page all show a focus ring. One rule failed: the live stylesheet had `transition-property: all` (finding 3).
  - **Silent failures:** see the section below.
- **Console:** the only line on any page, at both sizes, is the browser's own `Failed to load resource: the server responded with a status of 404` on the page that is not there, which is that page's own 404. **No other error and no warning on any page.** No page error, no failed request, no request to any host except the site's own. **No page or press tried to reach `/api/`.**
- **Links:**
  - The 269 unique links found on the live site: the 40 that are the site's own all open (200).
  - The other 229 are the pages the samples read (the competitors' own pages and web-archive copies). In the second run, 59 of the 67 I asked for opened (200), 6 archive links were answered 429 (my own burst, see above), and 2 `sage.com` pages answered 403 (a site that turns automated readers away). A hand check of three archive links, 5 seconds apart, answered 200 for all three. I did not test the other ~160: they are not ours to load, and the report shows the saved quote beside each of them either way.
  - The README's 9 to 14 links (the live site, the demo, the repository, the picture on GitHub, the docs it links, the QA-kit source) all answered 200.
- **Sharing:** see finding 1.
- **Not walked:** `/run/{id}`, a report that is being made. A cold visitor only reaches one by starting a brief, which calls the AI, and the round forbids that. The browser tests cover it on this computer. The start form was looked at and never submitted.

## Findings

| # | Page | Size | What a visitor sees | Result |
|---|---|---|---|---|
| 1 | Every page | both | The address pasted into a chat shows no picture, no site name and the same description for every page. | **Fixed** |
| 2 | Offer view of two samples (US, India) | both | A screen reader says "Listed: Gong.io, ai agents" for a cell whose visible text is "Listed Reading". Axe: serious, `label-content-name-mismatch`, 2 cells on each page. | **Fixed** |
| 3 | Every page | both | The built stylesheet had `transition-property: all`, from a class that nothing uses. Invisible, but it breaks the polish rule. | **Fixed** |
| 4 | UK sample, sources | both | The sample's source for Sage Business Cloud Accounting is `https://www.sage.com/de-de/`, a German-language home page, in a UK market. | **Listed** |
| 5 | `/favicon.ico`, `/robots.txt`, `/sitemap.xml` | n/a | They answer 404. A browser that reads the page's own icon link never asks, so a visitor sees nothing. | **Listed** |

**1. Sharing.** Before: the home page had a title and one description, and no `og:*`, no `twitter:*`, no canonical address and no picture, on every page. After (`src/app/share.ts`, used by every page; `src/app/opengraph-image.tsx`):
- Each page's `og:title` and `twitter:title` are its own tab title.
- A sample's description is its idea, and the samples, start and plans pages use their approved intro.
- Every page has a canonical address, the site name and a 1200 by 630 picture with alt text.
- The tags use the live address as their base: `VERCEL_PROJECT_PRODUCTION_URL` when Vercel sets it, the live address when it does not, and `localhost` only for `npm run dev`. I wrote the first version with a `localhost` fallback, and caught it in my own review before the full run (a page shared from a build without that variable would have named a computer that is not the visitor's), so the test now fails on any `localhost` in a tag.
- A page that set its own `openGraph` lost the picture the file gives, which is why `share()` names the picture itself.
- Test: `e2e/rr29.e2e.ts`, "every page can be shared", on 7 pages. The live site is the "before".

**2. The label.** `src/app/run/[id]/ReportView.tsx`: the cell's name is now "Listed Reading: {competitor}, {feature}" when the "Reading" badge is shown, and a space now stands between the two visible words. Before, both the missing space and the missing word broke the rule. Test: the offer view of each of the 3 samples through axe, at both sizes. It failed on the two samples before the fix, and passed after.

**3. The class.** Tailwind reads every file of the project, including `tests/polish.test.ts` and the QA-kit documents, which name the banned class. `src/app/globals.css` now tells Tailwind to leave `tests`, `docs`, `e2e` and `scripts` alone. Test: the stylesheet that is served has no `transition: all` and no `.transition-all`. It failed before the fix. Running the unit tests also found that my own comment in the CSS tripped the banned-words test, so I reworded the comment.

**4. The German Sage page.** A saved sample is data. Making the UK sample again to fix one source address needs a live AI run and a paid search, which this round forbids and which would change every number in the report. **Proposal:** a later round that makes the sample again, or removes the Sage page from the saved list by hand and says so in the report. Cost: one `npm run sample -- uk-mtd-bookkeeping` run, plus a check of its numbers. What it changes for a recruiter: very little. It is a small oddity in one source list, which only shows to someone who opens the source.

**5. No favicon.ico, robots.txt or sitemap.** Small, and a choice for the owner (what a crawler may read). **Proposal:** a `robots.ts` that allows everything and a sitemap of 6 addresses, about 20 minutes. Not done here, because it decides what search engines see.

## Silent failures (docs/qa-kit/silent-failure-hunter.md)

I read for anything that behaves differently live than on this computer. I did not run the read-only agent, and I read these places:
- **Demo data:** all three samples show their headline, numbers and all 11 views live. A request for `/samples/{id}.json` on the live site returns the file in the repository, so no empty list is possible from a missing file.
- **A request that fails without a message:** every request to `/api/` was refused by the browser during the whole walk, and none was attempted on load or by any press. So the pages a cold visitor reaches call no server step, and the demo cannot show "no results" because of a missing key.
- **A setting missing in production:** the one I found is mine, and it is the `localhost` fallback above. The keys (`GROQ_API_KEY` and the rest) are not needed for any page I could reach.
- **Not covered:** the failures of the steps behind the start form (a missing key, a refused search), because reaching them calls the AI. `docs/rounds/RR-25-report.md` covers them on this computer.

## Checks

- `npm run verify`: tsc OK, lint OK 0 errors 0 warnings, test OK **83 files, 1636 passed**, 0 skipped, build OK, bundle OK 176 files, verify OK. The unit count is unchanged at 1636 because the new tests are browser tests.
- `npm run e2e`: **302 passed, 32 skipped** (the skips are the one-size-only tests), 12.1 minutes. Includes the dead-click sweep (140 controls on a computer, 168 on a phone, all showing something) after the sweep's code moved into `e2e/sweepKit.ts`, and 6 new tests in `e2e/rr29.e2e.ts` on each size.
- `npm run smoke:live`: OK (11 of 11).
- `npm run live:check` (new, about 10 minutes): written to `private/live-check/` (git-ignored). It is the walk above.
- GitHub: left to the reviewer.

## Commands you skipped

None.

## Live runs

No AI and no paid service. Network: the live site (`smoke:live` once and then fixed and run again; `live:check` three times, because I improved the script between runs), the 3 archive pages by hand, the README's GitHub links twice, and the third-party links described in "Decide before merging", item 6. No tokens on any model.

## Screenshots

`private/live-check/` (not committed): one picture of every page walked, at each size, plus `first-minute-desktop.png`, `first-minute-phone.png`, `first-minute-phone-slow.png`, and `result.json` (the last run, without the link check). The share picture is at `/private/tmp/claude-501/s/536108940423/scratchpad/og.png`.

## New wording (DRAFT)

No new sentence is shown on a page. These words are new, and are shown only to a screen reader or a chat:
- "Listed Reading: {competitor}, {feature}": the name a screen reader gives to a cell of the offer view that carries the "Reading" badge. It is the approved words "Listed" and "Reading" in one name. DRAFT.
- The share card's title, description and picture text are existing approved words: the tab titles, the sample's idea, the approved intro of the samples and start pages, the site's subheading, and the home page's headline, lead and eyebrow. The picture's alt text is "Rival Radar: Know who you are up against before you build." DRAFT.

## Questions

1. The picture: keep as it is, or change it (item 2 above)?
2. Allow search engines to read the site (finding 5), and should the samples be listed in a sitemap?
3. The Sage page in the UK sample (finding 4): make the sample again later, or leave it?
4. CLAUDE.md's "live calls" line and `smoke:live` (item 4 above).

## Closing

**Out of scope:** the Vercel dashboard, the 404 page's design, making a sample again, anything behind the start form or an access code, a custom domain, the third-party pages themselves.

**A failure that would surprise a junior engineer:** a walk of a live site that reports 4 dead buttons when the buttons work. My script looked at the page 0.3 s after a press, which is long enough on a local machine and not on the Internet. The same applies to the first link check: a tool that is polite to one host at a time can still be refused when it asks for 156 pages in a minute. Both are fixed in the script, and both are why this report names the script's own faults separately from the site's.

**Did we solve the right problem?** The problem was "what does a recruiter meet tomorrow". The answer is mostly good: a finished report in 2 clicks, no console errors, every own link opens, nothing dead. The one thing a recruiter would have met was a shared link that looked bare, and that is fixed here. What I could not look at is the part of the product a recruiter might try next: starting their own brief. That calls the AI and needs the owner's access code for a full report, and a free brief depends on the day's capacity, so the first minute I measured is the demo's, not the product's own.
