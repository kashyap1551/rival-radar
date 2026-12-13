# RR-38 report: launch-day check of the live site

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Branch `rr-38-final-check`, from `main` at `d8aebf0`. Live site: https://rival-radar-olive.vercel.app. 10 Dec.

## Status

**The live site passed. Nothing on any page was broken, and no page changed in this round.** `npm run verify` exits 0 (1546 tests in 87 files).

## Checked

| What | Count | Result |
| --- | --- | --- |
| Page loads: 38 pages, 1280×800 and 390×844, light and dark | 152 | all answer as they should (the not-found page answers 404), no console error besides that 404, no failed request |
| Runs off the screen or sideways scroll | 152 loads | none |
| Overlaps on the phone size | 76 loads | none |
| axe, serious or critical | 152 loads | none |
| Buttons and controls pressed (146 computer, 173 phone) | 319 | all do something (two on the phone were flagged once, and worked every time when pressed again) |
| Links to the site's own pages | 40 | all 200 |
| Links to other sites, not counting saved copies | 73 | 71 open; 2 below |
| Links to saved copies on web.archive.org | 156 | see below |
| README links, with the GitHub repository | 9 | all 200 |

The deployed site is `main`: RR-35's changes are live (feature chips such as "CRM integration", the report's parts on one line). RR-36 and RR-37 changed no page.

## Broken, and fixed

One thing, in a script, not on the site: `npm run smoke:live` failed because it still looked for the label "Competitor intelligence", which RR-33 took off the home page. The label is out of the script's list; `tests/smokeLive.test.ts` was written first and failed on it. `npm run smoke:live` now passes.

## Listed, not fixed

1. **Saved copies on web.archive.org.** These could not be checked by opening them all: web.archive.org answered "429, too many requests" to the checker, and of five tried in a browser around 12:10 one opened, two said "Internet Archive: Temporarily Offline" and two timed out. The Internet Archive's own index confirms that 142 of the 156 exist at the exact date linked, gave no answer for 14, and reported none missing. So the links look right but the Archive is unsteady today: a visitor who presses one may have to try again. Nothing on our side fixes that. Open one or two by hand before 13:00.
2. **Two sage.com links** (`https://www.sage.com/de-de/` and `https://www.sage.com/en-sg/company/careers/`) answer 403 with a Cloudflare check page, to a script and to an automated browser. That is a block on robots; open them once by hand to be sure.
3. **No link to the case study** on the site or in the README: it is not published (still in `private/`). The site also has no link to GitHub. Adding either needs new words.

## Screenshots (from the live site)

| | Computer, light | Computer, dark | Phone, light | Phone, dark |
| --- | --- | --- | --- | --- |
| Home | [view](../pictures/rr-38/home-computer-light.jpg) | [view](../pictures/rr-38/home-computer-dark.jpg) | [view](../pictures/rr-38/home-phone-light.jpg) | [view](../pictures/rr-38/home-phone-dark.jpg) |
| Report | [view](../pictures/rr-38/report-computer-light.jpg) | [view](../pictures/rr-38/report-computer-dark.jpg) | [view](../pictures/rr-38/report-phone-light.jpg) | [view](../pictures/rr-38/report-phone-dark.jpg) |

No AI call, no paid call, no access code typed. No new wording.

GitHub: left to the reviewer.
