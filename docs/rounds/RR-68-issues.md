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

## Part 7: the second walk (same scale)

Eight walks on the production build of RR-72: the six again and two new people. Each was judged from pictures only by a fresh AI helper that did not know the code. **This is not a user test.** The new people: P7, a bookkeeper in the UK who wants to know what to charge; P8, someone who made a free report yesterday, comes back, keeps a copy and opens it. A helper's severity is kept as it gave it, also where the builder disagrees.

| No. | Sev. | Person | What and why | Outcome (RR-73) |
|---|---|---|---|---|
| 71 | 4 | P7, P6 | In the UK sample no paid price was found for QuickBooks, Xero or FreeAgent, and nothing for Sage: the question "what to charge" goes unanswered | **Open.** The saved reading holds no such price, and reading again is a paid run |
| 72 | 3 | P1, P2, P4 | "Nothing was found about Chorus" stands beside 19 counted reviews of Chorus | Repaired: "No fact was found on Chorus's pages" |
| 73 | 3 | P1, P2, P4 | A lesson says a company "prices out" small teams though no price of it was found | Repaired: the doubt is written under it, and the first screen takes another lesson of that kind |
| 74 | 3 | P1, P2, P4 | "Copy Fireflies' self-serve path" with "no fact was found" under it reads as a contradiction | Repaired on the first screen and page one the same way. The lesson stays, with its doubt, in the full list |
| 75 | 3 | P1, P2, P4 | Avoma's "cheapest price" is its Enterprise plan | Repaired: the card says only an Enterprise plan's price was found |
| 76 | 3 | P2 | The price range mixes a price billed by the month with prices billed by the year | Repaired: each price says how it is billed, where the plan's words say so |
| 77 | 3 | P2, P3, P4 | "Made on 6 December" but pages read on 17 December | Repaired: "Some pages were added to it later and read up to 17 December 2026." |
| 78 | 3 | P3 | On a computer the feature table seemed to end early: it scrolled inside itself (made by the RR-71 repair) | Repaired: no second scroll |
| 79 | 3 | P3 | A dash for "CRM integration" where the company's own promise names CRM updates | Partly: the note now says a dash means no listing was picked up. The saved list is as it was |
| 80 | 3 | P3 | The tone line does not say it is App Store reviews tagged by AI | Repaired |
| 81 | 3 | P3 | "Requires users to book a demo" and then "Demo: Not found" | Repaired |
| 82 | 3 | P3 | "What is changing" reads as fact; it is the AI's writing | Repaired: it says so, and where to check |
| 83 | 3 | P3 | A company's marketing promise is restated in plain report voice | Not changed: the row is named "Its promise", and it opens to the quote |
| 84 | 3 | P4 | "3 of 5 sell through a sales call" reads as only through a sales call | Repaired: the card says how many of them also let you sign up yourself |
| 85 | 3 | P5, P7 | "No page for India (United Kingdom) was found" for companies with rupee or pound prices | Repaired. Kept for dollar prices, since a dollar price names no country |
| 86 | 3 | P5, P7 | "Possible opening" points a small-shop founder at large organisations | Repaired: the box says "No company placed here", which is a fact and no advice |
| 87 | 3 | P5, P7 | Price is several screens down on a phone | Partly: the downloads now follow the price cards. "What changed" still comes before them |
| 88 | 3 | P5 | Nothing at all about ClearTax although 10 pages were read | Partly: the sentence is now true. Why each page gave nothing is in "All that could not be read" |
| 89 | 3 | P6 | The preview's button lies over the preview's words on a phone | Repaired: a band along the lower edge |
| 90 | 3 | P6 | "Read on 2 June 2025" for a copy from the web archive | Repaired |
| 91 | 3 | P6 | A "Gap to take" rests on reviews that praise the very thing | **Open:** a sentence the AI wrote and the sample saves (see `private/PROPOSALS-1227.md`) |
| 92 | 3 | P7 | "£97" leaves out "plus VAT" | Repaired |
| 93 | 3 | P7 | "Price range" shows one price | Repaired: "Price found" |
| 94 | 3 | P7, P1 | No lesson says what to charge (UK sample), and no price in the first lines | **Open:** the saved lessons hold none |
| 95 | 3 | P7 | A lesson copies a free plan that is tied to particular banks | **Open:** a saved sentence |
| 96 | 3 | P1 | No go or no-go, and no ordered next step | **Open:** the evidence cannot carry that verdict. For the owner to decide |
| 97 | 3 | P8 | The saved reports sit below the form and a long note, with nothing in the menu | Partly: they now come before the note. No menu entry |
| 98 | 3 | P8 | A report opened from its file cannot be re-checked, and nothing warned of it | Repaired: said where the file is saved |
| 99 | 3 | P1, P8 | On the person's own brief: "Most competitors publish no price" beside "3 of 3 publish a price"; a price change and a trial change that the current cells do not show | Not the site's fault here: these are the walk's hand-written answers, which skip the server's checks. The check of the one-line verdict would not catch a false "most"; written up in `private/PROPOSALS-1227.md` |

Smaller ones repaired on the way: a kind's name written twice ("Suggested pitch: Suggested pitch:"), a lesson resting on counts alone had no "See the proof", "All parts of this report" looked like a line of text, "Reports in progress are kept" beside a finished report.

Smaller ones left: the tab row cut at its right edge on a computer (it scrolls, with a fade); grey fixed-width notes under the cards (the approved look); "Avoid Avoid …" and "Worth copying Copy …" (the saved sentence begins with the verb); "Other: mentions other" and near-twin rows in the feature table (saved tags and names); "founder's idea" and "in the evidence" in India's saved lessons; the home picture is old until part 8 draws it again.

**Big or stopping problems still open after the second walk: 7** (71, 91, 94, 95, 96, and two kept at "partly" that a judge would likely still call big: 87 and 97). The bar is 0, so **it is not met**. Four of the seven come from what the saved samples hold, which this night could not change without a paid run.

## Part 7 again: the third walk (same scale, 27 December 2026)

The second walk left problems rated 3 and 4 open, and the plan sends those back to part 5. After those repairs (lessons the evidence cannot carry are set aside; an ordered "What to do next"; a menu entry for saved reports; why a company has nothing; a feature named but not listed) the eight people walked again, and four fresh AI helpers judged from pictures only. **This is not a user test.** The recruiter (P6) and the returning visitor (P8) met nothing rated 3 or 4. The others did:

| No. | Sev. | Person | What and why | Outcome (RR-75) |
|---|---|---|---|---|
| 100 | 3 | P1 | "Avoma from $39 a month" is its Enterprise plan | Repaired: an Enterprise plan's price is not given as an entry price |
| 101 | 3 | P3 | Exact names make a company look as if it lacks a thing it lists under a nearby name | Repaired in part: the cell points to the nearby entry ("See “Meeting recording”"). The rows are not merged |
| 102 | 3 | P3 | The card led with a change of wording while the free plan and trial had changed too | Repaired: the card shows a price, plan or free offer change first ("Change to know") |
| 103 | 3 | P3, P4 | "Pages read on 17 December" although most were read on 6 December | Repaired: the first and the last day are given |
| 104 | 3 | P3 | No one place for everything said about one company | Repaired: each battlecard lists every line kept about it, with its day and fact or reading |
| 105 | 3 | P5 | "Busy GST from ₹22,000" is an Enterprise price with no period | Repaired |
| 106 | 3 | P7 | £97 is an offer; the page gives £162 as usual | Repaired: said beside the price |
| 107 | 3 | P7 | "Publish a price" says the others publish none | Repaired: "had a price found" |
| 108 | 3 | P7 | One company's price is nothing to base a charge on | **Open** (this is number 71). Now said in plain words, with a link to each pricing page read |
| 109 | 3 | P2 | A free seat for viewers is counted as a free plan | Repaired beside the count, which is the sample's own and is not changed: "the free plan is for people who only view" |
| 110 | 3 | P2, P4 | A yearly-billed price stands beside a monthly-billed one with no word | Repaired: the price card says which is billed how |
| 111 | 3 | P2 | A count cannot be checked: two examples of each | **Open:** the saved report keeps two examples and no other review. Now said |
| 112 | 3 | P2 | Some example reviews do not fit their topic | **Open:** the topic is the AI's tag, saved in the sample |
| 113 | 3 | P2 | A change shows no words or day from before | Repaired |
| 114 | 3 | P2, P4 | A "gap to take" that one company's own list fills | Repaired: the lesson is set aside, with why |
| 115 | 3 | P4 | "Sells through a sales call" when two of three also let you sign up | Repaired in the headline |
| 116 | 3 | P4 | The same free plan, billing and Enterprise matters on page one of the print | Repaired by 109, 110 and the table's "Enterprise plan" |

The second walk's open ones now: 91 and 95 are repaired (the lessons are set aside), 94 and 96 have the ordered next steps and a plain "this cannot say", 97 has the menu entry, 87 has the price among the next steps, and 71 stands as number 108.

Smaller ones repaired on the way: "What to do next" with only "ask people" is no longer shown; the look-up links go to the pricing page that was read; a doubt under a lesson was wrapped inside itself in the full list (a fault made in RR-73, found by the builder).

**Big or stopping problems still open: 3** (108, 111, 112), and 101 in part. All come from what the saved samples hold, which cannot change without a paid run.

## Part 7 again: the fourth walk (same scale, 27 December 2026)

Two fresh AI helpers judged from pictures whether each open problem was still there, and looked for new ones rated 3 or 4. **This is not a user test.** Ratings of the third walk's open ones: 108 still 3; 111 and 112 now 2 (the note beside them is seen); 101 now 2.

| No. | Sev. | Person | What and why | Outcome (RR-75) |
|---|---|---|---|---|
| 117 | 3 | P7, P3 | A lesson says a product "lacks" something, and the proof only says whom it is for | Repaired: a sentence under it says it was only not found on the pages read |
| 118 | 3 | P2, P4, P1 | "Small teams are priced out of Gong", with no price of Gong found, led page one | Repaired: the lesson is set aside, with why |
| 119 | 3 | P3 | The home page's picture still showed an older "gap to take" | Repaired: the picture was taken again |
| 120 | 3 | P8 | A free brief had no next steps and no word on whether to go ahead | Repaired |

Rated 2 and also repaired: the Enterprise and offer marks on the price map and table, billing beside a monthly price, the viewers-only note in print. Rated 2 or 1 and left: the price is several screens down on a phone; feature rows match by name; the list under "Everything read about" looks like a heading; the late "read to" date is not explained on the cards. One helper saw a free brief's headline disagree with its own count; that brief was written from the test's invented answers, and the real AI check has not been run on it.

**Big or stopping problems still open after this walk: 1** (108: with one company's price there is nothing to base a charge on). 111 and 112 are not repaired either; they were rated 3 on the third walk and 2 on the fourth. All come from what the saved samples hold, which cannot change without a paid run. **The repairs made after this walk were not looked at again by a helper.**

## The three left open, looked at once more (RR-76, 27 December 2026)

RR-75 wrote 108, 111 and 112 off as beyond code. Code could still do something, and did (`RR-76.md`): a price a reviewer names, a warning on an example whose words do not name its topic, every counted review in reports made from now on, the UK "lacks" gap set aside, and a next step that no longer asks the reader to read reviews the report does not hold. A fresh AI helper rated them again from pictures. **This is not a user test.**

- 108: still 3. **Open:** the saved sample has one company's list price; more needs a paid run.
- 111: 3 on the samples. **Open there:** making their counts checkable means publishing the words of hundreds of reviews in a public repository, which `CLAUDE.md` forbids. Repaired for reports made from now on.
- 112: now 2.

No new problem rated 3 or 4. **Big or stopping problems still open: 2.**

## The last two big ones (RR-77, 27 December 2026)

RR-76 said 108 and 111 could not be repaired without a paid run or without publishing reviews. That was wrong in part (`RR-77.md`): the saved pages print more prices, and a count can be checked by listing each counted review's number, stars and day. A fresh AI helper with pictures only rated 108 at 2 and 111 at 2, and saw no new problem rated 3 or 4. **This is not a user test.** Still rated 2: the price table and ladder show one price for the UK; the sums are not one range; a review's words must be looked up in Apple's list; some examples do not fit their topic.

**Big or stopping problems still open: 0.**

## The small ones (RR-78, 27 December 2026)

Every problem rated 2 or 1 that was still there is repaired or has its reason written: see `RR-78.md`. Doing this turned up a fault of RR-77's own (the price ladder still said no price was found for two companies whose prices the report quotes), which is repaired.

99, looked at again in a second pass over the plan (RR-78): the check of the AI's one line reads names, numbers, stock phrases, length and that it is one sentence, not meaning, while the note under it said it was checked. The note now goes on: "Code checked its names and numbers, not what it means." (row 517, with a test). The line itself can still be wrong in a report a visitor makes; refusing it in code would change a browser test's expectation, so it waits for the owner. The builder rates what is left 2; nobody else has judged that, and it could fairly be rated 3.

Rows above that still read "Open" show how each stood when written. Where the ones rated 3 or 4 stand now: 71 became 108, rated 2 after RR-77; 91 and 95 are repaired (their lessons are set aside, RR-75); 94 and 96 are answered by the next steps and a plain "this cannot say" (RR-75), and no later walk raised them as big, but nobody re-rated them by number; 108, 111 and 112 were rated 2 after RR-77. There is still no verdict on whether to go ahead (96): that is the owner's choice.

## Every row left without a new number, rated (RR-79, 27 December 2026)

Eleven rows rated 3 had never been given a number after their repair. One fresh AI helper rated all of them from pictures of the final build, computer and phone, without seeing the code. **This is not a user test.**

| No. | Now | What the helper saw |
|---|---|---|
| 79 | 1 | The cell points to "CRM data entry", one row on |
| 83 | 1 | The promises are still in the company's own voice, under "Promise", one press from the quote |
| 87 | 1 | "See the prices" on the first phone screen, prices about the second |
| 88 | 1 | Told that no fact was found on ClearTax's pages, with where to look |
| 91 | 0 | No "gap to take" among the US lessons |
| 94 | 2 | Still no suggested price or lesson on charging; real sums are under "What to do next" |
| 95 | 0 | No UK lesson says to copy the free plan |
| 96 | 1 | No go or no-go, three ordered steps, and it says why it cannot say |
| 97 | 1 | "Your reports" is in the menu (the phone's menu was not pictured open) |
| 99 | **3** | A false line written by hand was the largest thing on the page, with "checked against them" under it |
| 109 | 1 | The count of free plans stands beside "for people who only view" |
| 121 | **3** | New: India's brief gave ₹22,000 as Busy GST's cheapest price and said only an Enterprise plan's price was found, while quoting a ₹11,000 plan |

99 and 121 went back to part 5 (`RR-79.md`). A second fresh helper then rated both from new pictures: **99: 2** (the count now stands under the line; a skimmer could still take the advice) and **121: 1**. Neither helper saw another problem rated 3 or 4.

**Big or stopping problems still open: 0.**
