# RR-48: how it works, drawn

Branch `rr-48-diagram`, from `rr-47-axe`. No AI call was made (0 tokens), nothing was merged.

## Status

DONE, with one check not made: see "Not checked".

## What was added

A Mermaid flowchart in README.md, under "How it works", with one sentence above it. GitHub draws Mermaid on its own.

The README may not be longer than 120 lines (a test from RR-27, the owner's rule), and it was at 106. So the chart is written in 9 long lines, each holding the arrows of one stage, joined with `;`, and the README is now exactly 120 lines. The test was not changed. The price is that the chart's text is hard to edit by hand.

- **AI steps** are hexagons, each with who runs it: propose competitors (Groq); say what changed between old copies (Groq); find facts and prices (Claude); list the features (Groq); does the quote state the claim (Claude); open roles by team (Groq); tag each review and comment (Groq); write the lessons, the players' roles and what is changing (Claude); do the cited entries support the lesson (Claude); the one-line verdict (Groq); battlecards and unanswered complaints, on request only (Claude).
- **Code** is boxes: reading the pages, finding the careers page, reading reviews and comments, counting every number in "Customer voice", putting the report together.
- **Code checks** are named in the box after each AI step: the site answers and robots.txt allows reading it; the quote is copied by code from the saved page; every number is in it; a price names its plan; "not offered" becomes "not found"; it is for this product, not another line of the company; a price holds in two old copies and is not a discount, another billing or another currency; a lesson cites at least 2 entries, its numbers are in them, no phrase that fits any company, and one rewrite is asked for; the verdict has no name or number the brief lacks, is one sentence of at most 30 words; and the last check, that every quote is found again in its saved page.
- Where the person acts is marked: giving the idea and countries, ticking the competitors.

Every model and job was read from `src/lib/ai/models.ts` and from the step code in `src/lib/run/executors.ts`, not from memory. In a full report, the facts, the support checks, the lessons and the battlecards run on Claude and the rest on Groq. The free brief runs on Groq only; the diagram describes the full report.

## Not checked

The diagram was **not drawn by a renderer** here. A first attempt to load Mermaid from the web in a browser was refused by the permission check, and I did not try another way round it. Instead the text was read by a small script: every node is named and given a shape, no quote is left open and no HTML but line breaks is used. That finds typing mistakes, not every drawing rule. **Chinmay: look at the README on GitHub once; if the chart shows an error box, the text is in README.md and the fix is small.** It is also a large chart (29 boxes); on a phone GitHub lets the reader zoom. Semicolons inside the labels were changed to commas, so that none can be read as the end of an arrow.

## DRAFT wording

The README sentence above the chart ("How a report is made. Hexagons are AI steps (Claude or Groq), boxes are code, and every AI answer meets a code check before it can reach the report.") and every label in the chart are new wording. README is not a page of the site, so they are not in `docs/WORDS-TO-APPROVE.md`; they are marked DRAFT here for Chinmay to read.

## For Chinmay

1. Read the chart on GitHub (see above).
2. The chart says "Claude" and "Groq" by name, as the README's "Which AI reads what" section already does; if models change, the chart needs the same update.
