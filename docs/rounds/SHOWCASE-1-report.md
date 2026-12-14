# SHOWCASE-1: README and showcase pictures

Branch `rr-43-showcase`, from `main` after pull request #35. No AI call was made and no access code was typed.

## Result

DONE. Three pictures of the India sample, light, from a local build with every key set to empty:

| File | Window | Shows |
|---|---|---|
| `docs/pictures/showcase/desktop-hero.png` | 1440 by 900, scale 2 | The brief |
| `docs/pictures/showcase/desktop-new.png` | 1440 by 900, scale 2 | The market map |
| `docs/pictures/showcase/phone.png` | 390 by 844, scale 3 | The brief, on a phone |

`README.md` now has `desktop-hero.png` as its top picture and `desktop-new.png` under "What is new", in place of the earlier market map picture. To take them again: `npm run build && npx tsx scripts/readmePictures.ts showcase`.

## How the windows were placed

Each was looked at, and taken again where a line was cut.

- **Brief, computer:** scrolled a little, so that the last change in view is whole.
- **Market map:** **four of the five competitors are in view.** The chart with its price scale is taller than the window. ClearTax GST is below it. The layout was not squeezed to make it fit.
- **Phone:** scrolled to the report's tabs, so that all three counts are whole. The site's header, with its name, is above the window.

## Words (DRAFT)

The two picture descriptions in `README.md`, because the old ones described other pictures:

- DRAFT: "The brief of the India sample report on a computer: its headline, its counts of competitors, sources and reviews, and what changed"
- DRAFT: "The market map of the India sample: four of its five competitors grouped by who they are for, two prices on the scale and two beside it"

No other wording in the README changed.

## Worth knowing

The earlier top picture showed a claim's proof opened beside it. The new one does not, so the README's pictures no longer show a quote and its source.
