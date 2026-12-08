# RR-19 report: Rival Radar's own look, "Operator"

**Status: DONE.** The home page and a report follow `docs/design/own-look/`, in light and dark, on a computer and a phone. Every name, number and change on the home page is read by code from the three saved samples. Branch `rr-19-operator`, not merged. No AI call, 0 tokens, $0. No package installed.

## Decide before merging

**1. There are two cells, not three: no price change.** No saved sample holds a price change, so the home page shows an offer left out and an honest label, and no radar blip carries a price. The nearest thing in the samples is a plan renamed from "Basic" to "Essential" (myBillBook). That is not a price change, so I did not put it in its place. The price cell and the price blip are built and appear by themselves when a sample has one. What they read is tested on invented data; how they look on the page has not been seen.

**2. The footer puts the owner's full name on the live site.** The line is "Rival Radar is a portfolio project by Chinmay Ramesh Kashyap". The round file calls the footer line new and DRAFT, and record 4 keeps the full name in the mockups' footers. Please confirm that the live site is meant too.

**3. `docs/design/new-direction/` is still on this computer.** The round says to delete it. The command was refused by the permission system, and I did not delete it another way. It is untracked and not committed. To delete it: `rm -rf docs/design/new-direction`.

**4. Two of the three blips say "Audience changed".** The code takes each sample's newest change. Avoma's (US) is a small rewording, which looks weak beside a mockup that shows a price rise. I did not choose a "better" change by hand.

**5. The browser tests on GitHub are close to their 25-minute limit.** The first run on this round's code was cut off: the runner took 14 minutes to install the browser, which usually takes half a minute. The next run passed, with the tests taking 19 minutes. RR-18's runs of the whole job took 13 to 19 minutes, so much of this is the runner, and the new tests add about 1 minute on this computer. I did not change the limit. Raising it to 35 minutes in `.github/workflows/ci.yml` is a one-line change if you want it.

## What changed

- **First commit** (0391c75): `docs/design/own-look/`, unchanged.
- **Parts A and B, records and approved words** (11ab533): `docs/DECISIONS.md`, `docs/rounds/RR-19.md`, `src/app/wording.ts` (comments only).
- **Parts C and D, the look and its checks** (96aa91e):
  - Fonts and colours: `src/app/layout.tsx`, `src/app/globals.css`.
  - The home page: `src/app/page.tsx`, `src/app/Radar.tsx` (new), `src/app/HomeActions.tsx`, `scripts/heroPicture.ts`, `public/home-brief.png`.
  - What the home page reads: `src/lib/home/facts.ts` and `samples.ts` (new), `src/lib/report/sourceKinds.ts` (new), `src/lib/report/assemble.ts` (words each source from that one list).
  - The report: class names in `src/app/Frame.tsx` and, under `src/app/run/[id]/`, `Answer.tsx`, `Summary.tsx`, `ReportView.tsx`, `RunView.tsx`; also `src/app/samples/[id]/SampleView.tsx`.
  - Words: `src/app/wording.ts` (`HOME_LOOK`). A comment in `src/lib/brief/screen.ts`.
  - Tests: `tests/home.test.ts` and `e2e/rr19.e2e.ts` (new), `tests/tokens.test.ts`, `e2e/helpers.ts`, `e2e/smoke.e2e.ts`, `e2e/public.e2e.ts`, `e2e/rr16.e2e.ts`, `e2e/rr18.e2e.ts`.
- **Part E**: `docs/HANDOFF.md` (56aafa9) and this report.

### What the home page reads today

| Where | Shows |
|---|---|
| Blip, US sample | Avoma: "Audience changed" |
| Blip, India sample | Busy GST: "Audience changed" |
| Blip, UK sample | Xero Accounting: "Offer, left out" |
| Status bar (US sample) | 5 competitors, 74 pages read |
| Cell: offer left out | "Price changes of Xero Accounting": the report's own sentence, 4 left out |
| Cell: honest label | Gong.io: "Leader, judged on App Store reviews and listed features" |

The pages in the status bar leave out the lists of reviews and comments, so the number is lower than the report's "sources" card.

### The printed report

Its layout and page count did not change: 24 (US), 23 (India), 21 (UK). The print pictures taken before and after part C are identical byte for byte, in a light and a dark system.

## Left out of the mockups, and why

| Left out | Why |
|---|---|
| Header: "How it works", "Example brief", "Privacy" | No such pages. The header keeps today's places. |
| Footer links: "Privacy", "Send feedback" | No such pages |
| Price change cell and price blip | No data (point 1) |
| "An offer is never shown as a price cut" | Not true: the discount rule is a list of wordings, and some offers get through |
| The mockup's headline, lead and button words | Today's approved words stay |
| A quote of the offer in its cell | The sample keeps no quote of an offer that was left out. The cell shows the report's own sentence. |
| Report: search, bell, avatar, price line chart, "Since October", "+12 new" | As in RR-18: no accounts and no data |

## Where I chose to differ

- **The status bar says "Sample brief"**, not "Brief ready", and links to the sample by its title in place of "Every line linked to its page".
- **The sources strip has 7 items**, not 5, because the code reads 7 kinds.
- **The picture in the frame is a real screenshot** of the US sample.
- **The sentence under "Every claim has a source"** is the approved one.
- **The access code card stays** at the foot of the home page.
- **The glows are weaker and the quiet grey is lighter**, so that every text pair reaches 4.5 to 1. The mockup's footer grey reaches about 3.9 to 1.
- **The sidebar's links are mono**, as the round says; the app mockup shows them in Inter.
- **Card titles stay Inter**, as the mockup shows. "Section names" in mono capitals are the headings of the evidence sections.
- **Long sentences in mono are in mixed case**, and web addresses are never capitalised.

## New wording (DRAFT), word for word

The home page:

1. "Competitor intelligence"
2. "Changes in the sample reports" (read out by a screen reader)
3. "Price {from} → {to}" (not shown today)
4. "Price changed" (not shown today)
5. "Offer, left out"
6. "Main promise changed" (not shown today)
7. "Audience changed"
8. "Reads"
9. "Home pages", "Product pages", "Pricing pages", "Web archive copies", "Open roles", "App Store reviews", "Hacker News comments"
10. "Sample brief"
11. "{n} page read" / "{n} pages read"
12. "What it catches"
13. "Price changes", "{name} changed a price", "Before", "After", "Source" (the price cell; not shown today)
14. "Offers left out"
15. "Left out, and said so"
16. "Honest labels"
17. "Labels say what they rest on"
18. "Ready when you are"
19. "See who you are up against"
20. "Rival Radar is a portfolio project by Chinmay Ramesh Kashyap"

RR-18's words 1, 14, 15 and 16 and RR-16's other DRAFT words are still waiting.

## Checks

- `npm run verify`: exit 0, 76 files, **1,577 tests** (1,512 before the round), lint 0 warnings.
- `npm run e2e`: exit 0, **233 passed**, 27 skipped.
- GitHub's checks: **green on 56aafa9** (verify, and the browser tests). That commit is 96aa91e's code plus the handoff. This report was committed after that run.
- Contrast: amber on black and on paper, the light-grey mono labels on black and the black number card's text are tested, each at 4.5 to 1. The large-text rule is not used. The number card has one set of colours in both themes.
- The gate: a browser test works out each blip, cell and count from the sample files on its own and compares. It also looks for any other competitor's name or price on the page. A unit test looks for a name or price typed into the code.
- Motion: with reduced motion, no animation runs on the home page or a report. Without it, the sweep turns.
- At 375 px nothing scrolls sideways.
- Break checks, each seen red and then restored:
  1. "Gong.io" typed into the first blip: the unit test failed, and the browser gate failed ("Avoma" expected).
  2. The reduced-motion rule removed: the browser test found 8 running animations on the home page.
  3. The quiet grey of the mono labels made fainter (`#6f6a66`; on black, fainter means darker): 3 contrast tests failed (3.83, 2.97 and 3.72 to 1).
- The first full browser run had 8 failures, all from this round: my new wait in `e2e/helpers.ts` failed when the browser dropped an animation, and the smoke test still expected the old background colours. Both are fixed.

## Live runs

None. 0 tokens.

## Screenshots

`screenshots/rr-19/` on the builder's computer (git-ignored): the home page and each sample, 1440 by 1000 and 375, light and dark, with a full-length picture of each. The home page's light and dark pictures show the same design.

## Questions

The five points under "Decide before merging".

## The 4D lines

- **Measured:** 3 blips, 2 cells and 2 status counts checked against a second reading; 7 source kinds; 24, 23 and 21 printed pages, unchanged; 1,577 tests; 233 browser tests.
- **Cut and why:** everything in the "Left out" table (no page, no data or not true).
- **Left for Deploy:** the owner's look at the live site, on a phone and a computer.

## Closing

- **Out of scope:** what the AI is asked; any new reading or data; the thinking steps and their switch; new features to fill the mockups.
- **A failure that would surprise a junior engineer:** the mockup draws brackets around the small heading with CSS. A screen reader reads text added by CSS, so the heading's name would have been "[ The brief ]". The style gives the brackets an empty spoken text.
- **Did we solve the right problem?** The look, yes. But the home page's promise is only as strong as its samples: with no price change among them, the radar's most striking case is missing. Fresher samples would do more than more design.
