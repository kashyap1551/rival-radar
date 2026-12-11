# Words to approve

Every sentence that a visitor to Rival Radar can see, or hear from a screen reader, and that is still DRAFT. **Rows 298 to 336 are waiting** (RR-39): a new sentence goes in a table below, with the next number, 337. Words in curly brackets stand for a name, a number or a date. Where one row has several wordings, they are separated by " / ".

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

## Writing battlecards (a full report, once the owner has an access code)

| No. | Words | Where it shows | Added |
|---|---|---|---|
| 304 | Write battlecards | The battlecards view of a full report: the button | RR-39 |
| 305 | Write them again | The battlecards view of a full report: the button, once they are written | RR-39 |
| 306 | Writes one card for each competitor from the evidence in this report, and looks for complaints that none of them answers. This uses AI. | Under the button | RR-39 |
| 307 | Writing battlecards: {done} of {total} competitors done. | Under the button, while they are written | RR-39 |
| 308 | Looking for complaints nobody answers. | The same place, at the last step | RR-39 |
| 309 | A report opened from a file cannot have battlecards written: the file does not hold the pages as they were read. | The battlecards view of a full report, in place of the button | RR-39 |
| 310 | Battlecards written on {date}. | Under the button, once they are written | RR-39 |
| 311 | See the battlecards | Beside that line | RR-39 |
| 312 | Battlecards need the access code. | Under the button, when no code or a wrong one is sent | RR-39 |
| 313 | Today's battlecards are used up. Try again tomorrow, or open a sample report. | Under the button, when the day's limit is reached | RR-39 |

## A written battlecard, and the complaints nobody answers

| No. | Words | Where it shows | Added |
|---|---|---|---|
| 314 | Battlecard: {name} | On a written battlecard: its heading | RR-39 |
| 315 | Code checks every quote and counts every complaint. The suggestions are written by AI, so judge them yourself. | Above the first card | RR-39 |
| 316 | What they say | On a written battlecard | RR-39 |
| 317 | What they charge | On a written battlecard | RR-39 |
| 318 | No price was found on the pages read. | On a written battlecard | RR-39 |
| 319 | What unhappy reviewers complain about | On a written battlecard | RR-39 |
| 320 | {count} of {total} tagged App Store reviews gave 1 or 2 stars and mention {topic}. | On a written battlecard | RR-39 |
| 321 | No complaint was counted for them. | On a written battlecard | RR-39 |
| 322 | Where your idea can win | On a written battlecard | RR-39 |
| 323 | No suggestion passed the checks. | On a written battlecard | RR-39 |
| 324 | Likely objections, and answers you could give | On a written battlecard | RR-39 |
| 325 | You could say: | On a written battlecard: before a suggested answer | RR-39 |
| 326 | Source, read on {date} | On a written battlecard: the link under a quote | RR-39 |
| 327 | Complaints nobody answers | The heading above the gaps | RR-39 |
| 328 | {count} reviews with 1 or 2 stars mention {topic}. | Under a gap | RR-39 |
| 329 | No topic has 3 or more reviews with 1 or 2 stars, so there is no gap to name. | In place of the gaps | RR-39 |
| 330 | No gap is named: no topic with 3 or more complaints was left unanswered by every competitor. | In place of the gaps | RR-39 |
| 331 | {n} line or suggestion failed a check and was left out. / {n} lines or suggestions failed a check and were left out. | Above the gaps | RR-39 |
| 332 | This is wrong | A button on each card and each gap | RR-39 |
| 333 | What is wrong? | The label of the box it opens | RR-39 |
| 334 | Save note | The button under that box | RR-39 |
| 335 | Your note, saved in this browser only: | Under the button, before the saved note | RR-39 |
| 336 | The note could not be saved in this browser. | The same place, when the browser refuses | RR-39 |
