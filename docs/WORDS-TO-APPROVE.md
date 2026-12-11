# Words to approve

Every sentence that a visitor to Rival Radar can see, or hear from a screen reader, and that is still DRAFT. **None is waiting now** (RR-36): a new sentence goes in a table below, with the next number, 298. Words in curly brackets stand for a name, a number or a date. Where one row has several wordings, they are separated by " / ".

How to approve: say which numbers, or what to change. An approved row is taken out. A number is never used twice: rows 1 to 282 were approved by the owner on 2026-12-09 (docs/DECISIONS.md, RR-23), and rows 283 to 297 by the reviewer for the owner, at his request, on 2026-12-09 (docs/DECISIONS.md, RR-36). The owner will read them later and change what he wants.

Not here: what is written for the AI, the output of the scripts, the server's log, the competitors' own words, and the AI's own sentences inside a report (a lesson, a role, a one-line answer). README.md and the documents are not pages of the site.

## A step on Claude (only when AI_PROVIDER is anthropic)

| No. | Words | Where it shows | Added |
|---|---|---|---|
| 298 | The AI step "{step}" ran out of time before Claude answered. | In a report's steps, when a step stops | RR-39 |
| 299 | The AI step "{step}" failed: Claude declined to answer. | The same place | RR-39 |
| 300 | Claude is busy for {model} (it asks to wait {time}). Stopped at "{step}". Try again later. | The same place | RR-39 |
| 301 | The AI step "{step}" failed: Claude answered {number}. / Claude could not be reached / Claude answered {number} | The same place | RR-39 |
| 302 | Claude is busy for {model}: waiting {time}. | The same place, while a step waits | RR-39 |
| 303 | The AI step "{step}" has too much text to send, so nothing was sent. | The same place, whichever company runs the step | RR-39 |
