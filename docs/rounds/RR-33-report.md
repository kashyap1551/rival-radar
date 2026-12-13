# RR-33 report: a calm, professional look

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

## Status

Done. Every page has the new look, in light and in dark: the home page, the sample list, a sample report and each of its eleven views, new report, plans, the access code, the 404 page, and print. The product, the data and the words are the same. Branch `rr-33-calm-look`, pushed, not merged.

## Decide before merging

1. **Look at the screenshots first.** Sixteen before-and-after pictures at 1280 by 800, light and dark, are in [docs/pictures/rr-33/](../pictures/rr-33/) (names end in `-before` or `-after`): the home page, the top of a report, its battlecards, and the access code. The full set (every view of the report, the 404 page, print; about forty pictures each side) is in `screenshots/rr-33/before` and `screenshots/rr-33/after` on the builder's computer (git ignores that folder).
2. **One colour is not the round's.** The round gives the light orange as `#D9480F`. White text on it reaches **4.30 to 1**; the primary button's label needs 4.5 (WCAG AA), and the browser tests' accessibility scan would fail every page with a button. I used **`#cc440e`** (4.77 to 1), the same orange 6 per cent darker. The dark orange `#FF7A33` is as given. If you want `#D9480F` exactly, the button's label would have to be larger or bolder (18.7 px bold counts as large text), which changes the buttons. One line in `src/app/globals.css` changes it; `tests/tokens.test.ts` says why it differs.
3. **The small logo stays orange.** It is the brand's mark (and the favicon is orange), but the round's list of orange places does not name it. `tests/calm.test.ts` lists it as the one place beyond the three. Say if you want it black.
4. **Orange on a link's hover is not used.** The round's colour table says "links on hover" and the sentence under it says orange appears "only on" the primary button, the change markers and the active menu item. I took the stricter sentence. Links are underlined in the text's own colour and go grey on hover. The focus ring is the ink colour, not orange.
5. **Buttons are 36 px high on a computer, 40 on a phone.** The round says 36. RR-25 made every control at least 40 by 40, so the 40 stays where a finger presses (`pointer: coarse`), and the RR-25 sweep now accepts 36 for a button or a field on a computer. Links that stand alone keep their 40 px hit area.
6. **The home page now follows the light or dark setting** (it was black always) and has the Light, Dark and System switch in its footer, so that a visitor on the home page can choose.

## What changed, in the round's terms

**Gone (A):** all-caps typewriter type (headings, menus, buttons, labels are sentence case in Geist); the radar sweep and its blips (`Radar.tsx` is deleted); every glow; the bracket labels (`[ THE BRIEF ]`); the crosshair marks, the grid behind the page and the orange corner ticks; the second navigation in a report. A report's one list of parts is now at its top: *The brief, Battlecards 5, Changes, 1. Market ... 8. Sources and limits*. The left menu holds the app's three pages only, and marks the current page with the orange bar. The battlecard count is plain grey.

**Came (B):** the seven colours as CSS variables in light and in dark (`--bg --surface --border --ink --ink-2 --accent --accent-soft`; the older names are made from them); Geist for everything and Geist Mono only for web addresses and source names under a claim, from `next/font/google`, no package installed; the type scale (40 hero, 32 on a phone, 24 page title, 18 section, 15 body, 13 small; 600 for headings, 400 for body); tabular figures in every table and number card, numbers right-aligned in the sources column; cards with a 1 px line and a 10 px corner, no shadow in light and a faint one in dark; buttons with an 8 px corner; links underlined in the text's colour, claims that open their words with a dotted underline; no motion on load, 150 ms for hover and open states, nothing for a visitor who asks for less.

**The home page hero:** the radar is replaced by one real piece of the sample report, built as HTML and read by code from the saved sample (`heroPieceOf` in `src/lib/home/facts.ts`): the claim ("The headline changed from ... to ..."), the old and the new words with the day each was read (the new words carry the orange marker), the source line (address, page, day) and a link to the sample report. It is the newest price change, else headline change, else audience change of the picture sample whose words are at most 140 characters, so that they show whole.

**Battlecards:** each card keeps its lines and now ends with the tone of its App Store reviews as the three counted numbers (the existing sentence "Tone: 32 positive, 4 mixed, 14 negative.") and a link to its sources. I kept the other lines (who it is for, entry price, how you buy, newest change, features) because taking them out would remove facts; the round's list of five things is all there.

**Print (C):** the print view is a clean document: white, no menu, no list of parts, a white sheet and white cards with a line. The paper keeps the line height its pages were fitted to; a screen has a little more air. All the print page-fit tests pass with Geist, the smallest room being 34 px against the 24 required (`uk-mtd-bookkeeping`, page 2). Geist is a little wider than Inter, and the first run showed it: 21 px of room before I put the paper's line height back.

**Pictures:** `public/home-brief.png` and the four README pictures in `docs/pictures/` are made again from this branch, with no network, by the scripts RR-31 used (`scripts/heroPicture.ts`, `scripts/readmePictures.ts`). The home picture is the light one. The share picture (`opengraph-image.tsx`) is in the same colours.

## Checks

- `npm run verify`: tsc OK, lint OK 0 errors 0 warnings, tests **84 files, 1525 passed**, build OK, bundle OK 176 files, verify OK.
- `npm run e2e`: **330 passed, 38 skipped** (the skips are the one-size-only tests and the screenshot file). The full run on the final code gave 328 passed and 2 failed, both in my new `e2e/rr33.e2e.ts` (a button is 40 px on a phone and I had written 36 for both); the file was corrected and run again: 14 passed. Nothing else changed after that run.
- New tests: `tests/calm.test.ts` (no capitals and no mono except in two places; orange only in the listed places in the styles and only on the primary button in the code; no glow, radar, crosshair, bracket or grid; no motion on load; card and button sizes), `tests/tokens.test.ts` (rewritten for the seven values, light and dark, and the contrast of every pair), and `e2e/rr33.e2e.ts` (in a browser, on every page and both themes: no computed text in capitals, no Geist Mono outside addresses and source names, no orange element outside its places; the type sizes; card and button shape; the side menu; print).
- **Break check:** I put `text-transform: uppercase` back on `.ui-title`. `tests/calm.test.ts` failed with `expected [ '.ui-title' ] to deeply equal []`. I restored the file and it passed again.
- The words baseline (`tests/fixtures/words-in-code.json`): no word changed case, because the capitals were drawn by the styles and the words in the code were already in sentence case. The lines that changed: removed `Changes in the sample reports`, `Price {} → {}`, `Price changed`, `Main promise changed`, `Audience changed` (the radar's words, now unused) and the radar's size string; two style strings changed (`2px solid #3b2a1c` to `2px solid #e4e6eb` in the share picture, and `underline decoration-accent ...` to `underline decoration-dotted ...` in the summary table).
- Tests changed because the thing they guarded is gone or moved: `e2e/rr19.e2e.ts` (the radar and the Operator look tests are replaced by the piece and by no-motion tests), `rr16`, `rr18`, `rr24`, `rr25`, `rr31`, `smoke`, `intake`, `rr14` (it now checks that Geist is the font that is loaded), `tests/home.test.ts`, `tests/polish.test.ts`.

## Contrast pairs (WCAG AA: 4.5 to 1 for text, 3 to 1 for control borders, rings and shapes)

All are held by `tests/tokens.test.ts`, which fails below these.

| Pair | Light | Dark |
|---|---|---|
| ink on page / card / hover / selected / change marker | 18.11 / 16.90 / 15.86 / 14.50 / 16.41 | 16.27 / 15.00 / 13.72 / 12.37 / 14.41 |
| ink-2 on page / card / hover / selected / change marker | 6.21 / 5.80 / 5.44 / 4.98 / 5.63 | 7.27 / 6.71 / 6.14 / 5.53 / 6.44 |
| faint text (`ink-tertiary`) on page / card / hover | 5.36 / 5.00 / 4.70 | 6.14 / 5.66 / 5.18 |
| danger text on page / card | 6.47 / 6.04 | 6.83 / 6.30 |
| warning text on its ground | 4.57 | 9.67 |
| button label on orange | **4.77** (white on `#cc440e`; `#d9480f` would be 4.30) | 7.27 (`#0f1115` on `#FF7A33`) |
| orange as a shape (marker, bar, logo) on page / card / marker ground | 4.77 / 4.45 / 4.32 | 7.27 / 6.71 / 6.44 |
| control border on page / card | 3.43 / 3.20 | 3.91 / 3.60 |
| focus ring (ink) on page / card | 18.11 / 16.90 | 16.27 / 15.00 |

No text is set in orange. The change marker's words are in the ink colour; only its bar and its ground are orange.

## Anything I could not make calm without a word change

Nothing. No word was changed. The two places where I would change a word if the owner wanted: "Battlecards" is a game-like word, but the round says to keep it; and the home page's "Competitor intelligence" label is gone from the page (it was a bracket label) and stays only in the share picture.

## Live runs

None. No AI call and no network use. The fonts were fetched by the build, as Inter was.

## Questions

1. Is `#cc440e` acceptable in light, or should the buttons change so that `#d9480f` can stay (decision 2)?
2. Should the logo stay orange (decision 3)?
3. Should the home picture also have a dark version, to show when the visitor's setting is dark? Today the light picture shows in both.

## Out of scope

Any change of a word, of the data or of what a page does; a new logo or favicon (the favicon is the old orange mark); the plans page's content; moving `docs/design/own-look/` (it stays as the record of the old look, and `docs/DECISIONS.md` says it is no longer the reference); the slow-phone work (RR-30), which stays stopped.

## A failure that would surprise a junior engineer

Changing the font changes the printed pages. A printed sheet is one A4 page with a fixed room under its content, so a font only slightly wider than the one before can push a line to a new row and a sheet past its footer. Geist did exactly that on one page (3 px short of the room that was required) until the paper's line height went back to what the pages were fitted to. Nothing on the screen showed it: only the print page-fit tests did.

## Did we solve the right problem

I think so. The complaint was that the site reads like a gaming site; the cause was a set of loud choices in the styles (capitals, mono, glow, a radar, black and amber), and each is removed and held by a test so that it does not come back. What the tests cannot say is whether the result reads as calm to the owner: that is the screenshots, and it is his call.

## New wording (DRAFT)

None. The home page's piece and the battlecards' new line use words that were already approved (`Sample report`, `Before`, `After`, `Source`, `Read on ...`, `Open this sample report`, the tone sentence and the sources count).

GitHub: left to the reviewer
