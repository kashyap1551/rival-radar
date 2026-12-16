# Morning

(Written during the night; the last round tidies it.)

## RR-54: a fresh tag test set (made, waiting for two people)
Two people must label the 40 texts, alone, without seeing any tag.
1. Send each person `private/tag-labels-2.html` (open it in a browser; no server).
2. Each answers all 40 texts, writes a name or initials, and presses "Download my answers".
3. Put the two files in `private/`, then run `npx tsx scripts/agreeTagLabels.ts private/tag-labels-2-AB.json private/tag-labels-2-CD.json`. It prints how much they agree and the texts to settle together.
4. Only after that, open `private/tag-labels-2.key.json`. Nothing is tuned until then.
