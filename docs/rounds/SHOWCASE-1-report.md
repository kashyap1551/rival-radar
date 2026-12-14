# SHOWCASE-1: README and showcase pictures

Branch `rr-43-showcase`, from `main` after pull request #35. No AI call was made and no access code was typed.

## Result

DONE, with the reviewer's fixes. Four pictures of the India sample, light, from a local build with every key set to empty:

| File | Window | Shows |
|---|---|---|
| `docs/pictures/showcase/desktop-hero.png` | 1440 by 900, scale 2 | The brief |
| `docs/pictures/showcase/desktop-new.png` | 1440 by 1100, scale 2 | The market map, all five competitors |
| `docs/pictures/showcase/phone.png` | 390 by 844, scale 3 | The brief, on a phone |
| `docs/pictures/showcase/proof.png` | 1440 by 900, scale 2 | A price with its quote and source opened beside it |

`README.md` has `desktop-hero.png` as its top picture, `desktop-new.png` under "What is new" and `proof.png` under "The AI has to show its proof". To take them again: `npm run build && npx tsx scripts/readmePictures.ts showcase`. `sharp` is now in `devDependencies`; the script uses it to pack each PNG smaller. Three pictures have no pixel changed. `proof.png` is written with 256 colours, because with every pixel kept it was 325 KB, over the README's limit of 300 KB; some shades differ a little.

## How the windows were placed

Each was looked at, and taken again where a line was cut.

- **Brief, computer:** scrolled a little, so that the last change in view is whole.
- **Market map:** a taller window, so that the whole chart is in view.
- **Phone:** scrolled to the report's tabs, so that all three counts are whole. The site's header, with its name, is above the window.
- **Proof:** myBillBook's yearly price, the same one that the map places on its scale.

## Words

Approved by the reviewer (an AI model), at the owner's request, on 14 December 2026. This is the reviewer's approval, not the owner's own reading.

- "The brief of the India sample report on a computer: its headline, its counts of competitors, sources and reviews, and what changed"
- "The market map of the India sample: four of its five competitors grouped by who they are for, two prices on the scale and two beside it". **No longer used:** the new picture shows all five, so the README went back to the sentence the reviewer approved in RR-42 ("five competitors ... two prices on the scale and three beside it").

The description of `proof.png` is the sentence that described the README's earlier top picture, unchanged: "A claim's proof opened beside the pricing view of the sample report, on a computer".

## Found, not fixed: ClearTax prices in the India sample

`public/samples/in-gst-billing.json` shows ClearTax GST with four prices (claims c001 to c004: ₹2,499, ₹3,799, ₹5,999 and ₹14,999). The quote saved for the third names salary, rental and capital gains income, so these look like ClearTax's **income tax filing** plans, not GST billing. They were read from `https://cleartax.in/`, and each quote is on the page, so the quote check passed them: it checks that a quote states its claim, not that the plan belongs to the product asked about. The market map shows ₹2,499 as ClearTax's entry price, so `desktop-new.png` shows it too. The sample was not changed in this round.
