# Design reference: the Product Family look

The owner approved this look on 2026-12-08. It is shared by four products (Pipefinch, Career Co-pilot, Rival Radar and Pinquote); only the accent colour changes from product to product. The files here are the reviewer's export of the approved mockups.

## What is binding
- **The tokens** in `product-family-tokens.css`: every colour (light and dark), the type sizes, spacing, radii and shadows. Use the exact values.
- **The patterns** in `kit.css` and the mockup pages: the grey canvas with the sidebar on it, one surface panel for the page, raised cards with a soft shadow, at most one card filled with the accent, icon tiles, pills, 42 px buttons with a 12 px radius, the table style, chart axes in `ink-tertiary`.
- **Layout and hierarchy**: the answer first (a headline sentence and the key numbers), details after.

## What is not binding
- **The words, names and numbers** in the mockups. They are made-up sample content. Use the product's approved words; any new sentence a user will see is DRAFT until the owner approves it.
- **Features.** A chart, a count or a list in a mockup is built only if the product already has its data. No new tracking to fill a mockup.

## The rules that keep it clean
- Layers, not boxes: never a bordered box inside a bordered box; use `surface-sunken` or space.
- Text meets 4.5:1 on its ground in light and dark (3:1 at 24 px and up, and for control borders, focus rings and icons).
- Status colours always come with a word or an icon.
- Icons are the product's own inline outline icons (1.5 to 1.7 px stroke, `currentColor`). No icon library, no emoji.
- Dark is its own design: higher layers are lighter, shadows get a faint top highlight.
- The accent is used sparingly: the one primary button, the current place in the sidebar, selected chips, links, focus rings and the most important number.
