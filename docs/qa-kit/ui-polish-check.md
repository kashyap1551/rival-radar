---
name: ui-polish-check
description: A short list of design-engineering details that make an interface feel finished, with mechanical checks for each. Use when a page is built and works, before calling it done.
---

# UI polish check

Adapted for this project from the `make-interfaces-feel-better` skill in ECC (github.com/affaan-m/ECC, MIT licence, © 2026 Affaan Mustafa). The project's own look (its `DESIGN.md` and tokens) always wins over this list.

## The checks

| Check | Rule | How to test it |
|---|---|---|
| **Hit areas** | Every button and link is at least 40 by 40 px, and 44 by 44 where the layout allows. Grow a small icon's area with padding or a pseudo-element, and don't let areas overlap. | A browser test measures every visible control on each page, on a computer and a phone. |
| **No `transition: all`** | Name the properties that change. | A test greps the CSS for `transition: all`, `transition-property: all` and `will-change: all`. |
| **Numbers that change** | Counters, scores, prices and tables use `font-variant-numeric: tabular-nums`. | Check by reading the CSS. |
| **Headings wrap well** | `text-wrap: balance` on headings and short titles, and `text-wrap: pretty` on short body text. Neither on long prose or code. | Check by reading the CSS. |
| **Nested corners** | An outer radius is the inner radius plus the padding, where the two sit close. | Check by eye on the screenshots. |
| **Images have an edge** | A 1 px inset outline in neutral black or white alpha, not a brand colour. | Check by eye. |
| **Press and focus states** | Every control has a designed hover, a pressed state (a small scale or shade) and a visible focus ring. | A browser test checks that focus is visible on each control. |
| **Motion** | Enter: fade plus a small move, under 200 ms. Exit: shorter. Nothing moves for visitors who ask for less motion. | The reduced-motion test. |

## Report

Give a before and after table with the file and the property, for each check you changed. Leave out the checks you looked at and did not change.
