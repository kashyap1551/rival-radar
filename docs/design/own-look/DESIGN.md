# Rival Radar's own look: "Operator"

Chosen by the owner on 2026-12-08. Each product now has its own design. This one replaces the shared "new direction" recipe for Rival Radar. The words, names and numbers in the mockups are sample content.

- `rival-radar-site-own.html`: the website
- `rival-radar-app-own-light.html` and `-dark.html`: the app

Each has a `.png` beside it. Open the `.html` files to see the motion.

## The idea

A technical instrument for people who watch the market. Black, gridded and precise, with amber as the only light.

## Website

- **Ground:** black (`#050403`), with a faint 40 px grid that fades out.
  - The page sits in a frame of thin vertical lines.
  - Sections are split by thin horizontal rules, with small `+` marks at the corners.
- **Type:**
  - JetBrains Mono, in capitals, for the headline (about 52/58 px, weight 500), the labels (`[ COMPETITOR INTELLIGENCE ]`), the navigation and the buttons.
  - Inter for body text.
- **Hero:** text on the left. On the right, a radar:
  - dotted rings and crosshair lines
  - an amber sweep that turns slowly (8 s a turn)
  - three blips that pulse, with mono labels such as "BRIGHTLEDGER, TEAM PLAN €11 → €14"
- **Buttons:**
  - Primary: an amber block with a 6 px radius and an amber glow.
  - Secondary: an outlined block.
- **A sources strip** lists what Rival Radar reads: pricing pages, home pages, App Store reviews, open roles, Hacker News.
- **The brief:** the app sits in a frame with an amber edge and a mono status bar ("BRIEF READY", "3 RIVALS", "24 PAGES READ").
- **Three cells** with an amber glow in one corner. Each holds a small UI: a price diff, an offer left out, an honest label.
- **The last call:** a dotted amber sphere with a glow.

## App

- **Canvas:** paper (`#f7f4ee`), with a 32 px grid. In dark, near black with the same grid.
- **Sidebar:** a flat panel divided by a thin rule. The current page has an amber bar on its left edge.
- **Cards:**
  - 8 px radius, thin borders and no soft shadow.
  - Small amber corner ticks. On hover, an amber outline and a glow.
- **Hero card:** black, with an amber border and glow, and amber numbers.
- **Mono, small and in capitals:** labels, meta lines, pills and section names. The page title is in mono capitals too.

## Rules that do not change

- **Contrast:** text meets WCAG AA. Measure amber text on black and on paper.
- **Meaning:** a glow never carries meaning alone.
- **Motion:** the sweep and the blips stop under `prefers-reduced-motion`.
- **Numbers:** every number comes from code. The printed report keeps its own layout.
