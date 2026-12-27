# RR-68: what the walks and the breaking found (27 December 2026)

Who judged: the builder (an AI) and fresh AI helpers that saw only pictures and did not know the code. **None of this is a user test.** No person used the site.

Scale: 0 not a problem, 1 cosmetic, 2 small, 3 big, 4 stops the person.

## The six people, written down before any walk

| | Who | Wants | Done means |
|---|---|---|---|
| P1 | A first-time founder with an idea and no money | To know whether to go on | Can say what the market looks like, what to do next, and why, without help; has started a free brief of their own idea |
| P2 | An analyst at a small fund | To find the one claim that is wrong | Has opened the proof of a price, a count and a change, and each one says what the page says |
| P3 | A product manager at Avoma, a competitor in the US sample | To know whether it is fair, and whether anything about their product is untrue or old | Can find everything said about their product, with its day, and tell a fact from a reading |
| P4 | A head of marketing with a meeting in ten minutes | One page on paper | Has printed, and page one can be handed over without the other pages |
| P5 | A founder in India, on a phone, with a slow connection | To read the India sample | Sees something useful soon, nothing jumps under the thumb, prices are in rupees |
| P6 | A recruiter with three minutes | To know what this product is and whether it was made well | Knows what it does, has seen one proof opened, met nothing broken |

Each walks on a computer (1280 wide) and on a phone (390 wide). The server's answers for a free brief are the hand-written ones of the browser tests (no AI call, no website read), so a walk says nothing about how good a new report is.

## Part 2: the walks

Pictures are in `private/walk/<person>/<computer|phone>/` (kept on this computer, not in the repository). "C3" is picture 3 of the computer walk, "P3" of the phone walk, "I" an invented report. Found by: H = a fresh AI helper with pictures only, B = the builder looking.

| No. | Sev. | Where | Person, picture | What and why | By |
|---|---|---|---|---|---|
| 1 | 4 | Brief, "Price range" | P1, P2; p2 C2 | "3 of 5 publish a price for a month or a year: Fireflies AI, Avoma": three counted, two named. The reader stops trusting every number | H, reviewer |
| 2 | 4 | Brief, "Price range" | P2; p2 C2 | "$120 to $468 lowest and highest published entry price": $468 is Avoma's Enterprise plan ($39 a seat a month, its only price found), not an entry price. No mark on the card | H |
| 3 | 4 | Thin report, brief and lessons | P1; invented-thin C1, C7 | "Too little was found to count a market fact." and no lessons, with no next step. A dead end | H |
| 4 | 4 | Invented contradicting report | P2; invented-contradict C3, C9 | "Team plan costs $4" and "costs $6" both shown as current, and the brief quietly uses $4; "large chains" against "independent cafés" passes with no word | H |
| 5 | 3 | The brief's first screen | P1; p1 C6, C9 | No answer to "what do I do now": the headline is one count, the advice is five screens down | H |
| 6 | 3 | The brief view as a whole | P1; p1 C6-12 | Very long and says things twice: a second "The brief" under "Save or share", two competitor tables, "What changed" twice, prices twice | H, B |
| 7 | 3 | "What to do with this" and "Three lessons" | P1; p1 C9-11 | The same lessons printed twice, with different picks. Which is the advice? | H, B |
| 8 | 3 | "What changed" | P1, P5; p1 C6, p5 P10 | Begins with rewording ("advanced functionalities" to "advanced value") and old trivia; prices and plans are not first | H, B, reviewer |
| 9 | 3 | Price ladder, "Price on request" | P1; invented-thin C5 | Names companies whose pages were never read as if they quote on request. Nobody saw that | H |
| 10 | 3 | "Reading" mark | P1; p1 C7 | Looks like "loading" or a button; its meaning is in small print far from the mark | H |
| 11 | 3 | Lessons warnings | P1; p1 C13 | "Rests on a reading", "Reading" and "A second check found that the entries it cites only partly state it, or could not be made: read it with care." The same doubt three times, in words nobody follows | H |
| 12 | 3 | A sample's dates | P2; p2 C1, C15 | "made on 6 December 2026. It is not updated." while the sources list pages read on 7 and 17 December | H |
| 13 | 3 | "Free way in" | P2; p2 C2 | "2 of 5 offer a free trial, 3 a free plan" then one list of three names: not said which has which | H |
| 14 | 3 | Pricing, "No change was found." | P2; p2 C6 | Otter Business had no earlier copy at all, so nothing was compared. It reads as "nothing changed" | H, reviewer |
| 15 | 3 | Home page and tab row | P1; p1 C6, P7 | Twelve tabs in two groups with near-twins ("Changes" and "2. Positioning", "Price map" and "3. Pricing ladder"); on a phone most are out of sight | H |
| 16 | 3 | Customer voice examples | P2; p2 C9-11 | Some example quotes do not fit their topic (saved tags of the sample: the tags are not ours to change; the page can say the topic is the AI's tag) | H |
| 17 | 3 | US sample at phone speed | P5 | 2.94 s to the headline and the page jumps (0.215) | B |
| 18 | 3 | Print | P4; p4 printed.pdf | 28 pages; page one does not say what could not be found out, and the three lessons print again on page 2 | B |
| 19 | 3 | Thin report's invented contradiction | P2; invented-contradict C4 | "A price that goes up and down again is noticed", with no careful word | H |
| 20 | 2 | Text at 200% on a phone | all; measured | Home and start scroll sideways by 87 px, plans by 45 px; a link's words are cut | B |
| 21 | 2 | Main buttons on a phone | P5 | 40 px high, below 44 | B |
| 22 | 2 | Brief and price map at 1920 px | measured | The lower half is centred, the upper half is left | B |
| 23 | 2 | Plans page | P6; p6 P7 | "Free brief" is marked "Planned" and "Nothing can be bought yet", though it works today | B |
| 24 | 2 | Jargon | P1 | "CRM", "GTM", "log scale", "JSON", "Markdown", "robots.txt", "403" with no help | H |
| 25 | 2 | "Tokens used: 2,480 of 30,000" | P1; p1 C20 | A founder with no money reads this as a charge | H |
| 26 | 2 | "9 accuracy reviews" and "Bugs: 9" | P1, P2 | Both true (all stars against 1 and 2 stars) and easy to take for one another | H, reviewer |
| 27 | 2 | Home page's preview of a brief | P1; p1 C2, P3 | Its headline is not the one the report opens with; on a phone it is unreadably small and the button covers the words | H, B |
| 28 | 2 | Topic counts | P2; p2 C9 | Counts add to more than the reviews, and nothing says one review can have two topics | H |
| 29 | 2 | Counts with two examples | P2; p2 C8 | "Bugs: 12 of 19" cannot be checked: only two examples open | H |
| 30 | 2 | Pricing, Gong.io | P2; p2 C4 | "No plan, price, free plan, free trial or change was found" while Changes shows a Gong change | H |
| 31 | 2 | Price comparison | P2; p2 C5 | A monthly-billed price times 12 stands beside an annual-billed one, and neither map nor range says so | H |
| 32 | 2 | "Pricing page, an earlier copy. Read on 30 May 2025." | P2, P5; p2 C1 | The day of the archive's copy is called the day it was read | H, B |
| 33 | 2 | Printed appendix | P4; printed.pdf page 27-28 | Model names and token counts on paper; a last page with two such lines | B |
| 34 | 2 | Confirm screen | P1; p1 C20 | "Pick exactly 3" then "at most 3"; "The home page and the product page answer." is not plain English | H |
| 35 | 2 | Opened file | P1; invented-thin C10 | "cannot have battlecards written", followed by battlecards | H |
| 36 | 1 | Doubled words | P1; invented-thin C8 | "Gearhand: Gearhand:"; "Suggested pitch: Suggested pitch:" | H |
| 37 | 1 | Ladder and map with one point | P1 | A long empty line with one dot says nothing | H |
| 38 | 4 | Offer table, "Only Gong.io's pages list it" | P3; p3 C8-9 | The same thing under two names is two rows ("CRM integration" and "CRM data entry"; "Call recording" and "Meeting recording"), and each is then called one company's alone. A competitor would call it untrue | H |
| 39 | 3 | Battlecards, "Features others do not list" | P3, P4; p3 C1 | "CRM integration" stands there for Gong and for Fireflies at once | H |
| 40 | 3 | Page one of the print | P4; print page 1 | Does not say that the pages read may not be for the United States (Gong, Fireflies, Avoma), nor how much was read and what failed; the market is named in a cut-off line; table cells are cut | H |
| 41 | 3 | "Worth copying: Copy Fireflies' self-serve path" | P4; print page 2 | The same report says nothing was found about how Fireflies' customers buy (a saved lesson; the page can show the doubt) | H |
| 42 | 3 | Day seen | P3; p3 C1-4 | Prices, free plan, promise and audience carry no day; battlecards say none at all | H |
| 43 | 3 | "What is changing" | P3; p3 C15 | "showing the free-tier terms are still shifting" is opinion without a "Reading" mark or a date (a saved sentence of the sample) | H |
| 44 | 3 | Offer table, scrolled | P3; p3 C9 | The column names scroll away, leaving unnamed dashes and "Listed" | H |
| 45 | 2 | Battlecards on a computer | P3; p3 C1 | Only the first line of a card looks pressable; price and change look unsourced | H |
| 46 | 2 | Printed pages | P4 | Screen words on paper ("See the lesson", "Show the roles", "and 77 more"), half-empty battlecard pages, a footer with no "of" | H |
| 47 | 2 | Price range card | P4 | Drops "per seat" | H |
| 48 | 2 | "Challenger" | P3; p3 C15 | Never explained | H |
| 49 | 2 | No way to say "this is wrong" | P3 | No address on the report pages to ask for a correction | H |
| 50 | 2 | No way to jump to one company | P3 | On a phone each feature repeats all five | H |
| 51 | 3 | India, "Price range" | P5; p5 P13 | "lowest and highest published entry price" leaves out Busy GST's "₹22,000, period not stated" and does not say that it did | H |
| 52 | 3 | An almost empty competitor (ClearTax GST, Chorus, Sage) | P5, P6; p5 P11 | Every field a dash though sources were read, with no word of why or what to look up. It looks broken | H, reviewer |
| 53 | 3 | Saved lessons that would fit any market | P5; p5 P18 | "Focus on ease of use as a primary selling point" with no careful word (a saved sentence of the sample; the sample is not remade) | H |
| 54 | 2 | "197 reviews" | P5, P6; p5 P9 | The table shows reviews for two companies; the reader cannot find the rest | H |
| 55 | 2 | "17 could not be read" | P5, P6; p6 C8 | A large warning with no reason beside it | H |
| 56 | 2 | Home, "Every claim has a source" | P6; p6 P4 | The section that should show a proof shows none: two stray cards | H |
| 57 | 2 | Home, the report preview | P6; p6 C3 | It is out of date ("New brief", no "Price map" tab) | H |
| 58 | 2 | "brief", "report", "full report", "The brief" | P1, P5, P6 | The names are not told apart | H |
| 59 | 1 | Access code box | P5; p5 P5 | "With the access code you get ... Needs an access code." says it twice | H |

After the walks: 59 findings: 5 of severity 4 (1 to 4 and 38), 24 of severity 3, 27 of severity 2 and 3 of severity 1. Not all can be repaired: saved sentences of the three samples are evidence and are not remade (41, 43, 53 and part of 16).

## Part 3: trying to break it

Pictures in `private/walk/break-before/`, computer and phone. Found by the builder with a script.

| No. | Sev. | Where | Case | What and why | By |
|---|---|---|---|---|---|
| 60 | 3 | Confirm competitors | storage full mid-way | The message is the one word "full", the browser's own error text. No sentence, no next step | B |
| 61 | 3 | Start page and a saved report | a damaged or old saved record | One bad record hides the whole list of saved reports, and opening it stays at "Opening your report" for ever | B |
| 62 | 3 | Confirm competitors | a very long word in the idea | The page scrolls sideways by 1,500 to 2,000 px; on a phone the Confirm button could not be pressed | B |
| 63 | 2 | A report in two tabs | two tabs | Both tabs run it: every step is asked twice, which spends the day's allowance twice | B |
| 64 | 2 | "Find competitors" | connection lost at that press | The browser's own "no internet" page. The report is kept, but nothing says so | B |
| 65 | 2 | "Open a saved report" | a file with script addresses | It is accepted; the framework blocks the addresses, leaving dead links | B |
| 66 | 2 | A half-finished old record | old saved state | "Something went wrong", with a way on but not what happened | B |
| 67 | 2 | Price map | a very long company name | Scrolls sideways by 1,100 px | B |
| 68 | 1 | "Open a saved report" | wrong, empty or damaged file | "it could not be read as JSON": no next step, and a programmer's word | B |

What held: nothing entered; 50,000 characters (kept, with a clear message); a 30 MB file; 2,000 claims (opened in 3 s); an empty, damaged or foreign file; double clicks (one request each); reload, back and forward in the middle; an answer that is slow (20 s), empty, broken or refused (each with a sentence and a button); the connection lost during a step; storage off (said in words); storage full at the start (said in words, idea kept). No script from a file or from the idea ran.

## Part 4: compared with what is normal

See `docs/COMPARED.md`.

| No. | Sev. | Where | Person | What and why | By |
|---|---|---|---|---|---|
| 69 | 2 | Every page | P3, all | No address on a report to say something is wrong | B |
| 70 | 2 | The whole site | all | No page saying what is kept and what is sent; only a card on the start page | B |
