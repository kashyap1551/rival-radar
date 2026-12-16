# RR-56 report: a blind comparison kit

Overnight queue of 16 December 2026, round 3 of 5. Branch `overnight-1216`. Written after the work.

## What is ready, and what is not

Ready: the question, the report side, the three sheets' builder, the key, and the tally. **Not ready: the chat side.** No chat answer to this idea was ever saved (searched `docs/`, `.cache/`, `private/`: the only model outputs are run steps, not an answer to a founder's question). A new one needs a model call, which this night may not make, and writing one myself and calling it a chat assistant's would make the test the project against itself. So the kit stops at that point and says so. The owner puts the question to a chat assistant, pastes the reply into `private/blind-kit/chat-answer.txt`, and runs one command (steps in `docs/MORNING.md`).

## What was made

| Thing | Where | Notes |
|---|---|---|
| The question | `private/blind-kit/question.txt` | 62 words. The US sample's idea, then four plain questions: competitors, prices, what customers like and complain about, what to learn. |
| The report side | `private/blind-kit/report-text.txt` | Sections 1, 3, 6 and 7 of the saved US sample (market on one page, pricing ladder, customer voice, lessons), from `public/samples/us-meeting-notes.json` only. 4,886 words. |
| Builder | `scripts/blindKit.ts`, `src/lib/blindkit/kit.ts`, `sheet.ts` | Makes `sheet-1.html` to `sheet-3.html` and `key.json` once the chat answer is in. |
| Tally | `scripts/blindKitTally.ts` | Reads three answer files and the key. |
| Tests | `tests/blindKit.test.ts` | 18 tests, invented texts and answers. |

Each sheet shows the question, then "Answer A" and "Answer B" side by side (stacked on a phone) in one type, made by one renderer, so that headings and bullets look alike. Links are shown as words and an address in brackets; nothing can be clicked. Then: which would you trust more, which found more that you did not know, which would save you more time (A, B or about the same, with an optional sentence of why), and, last, a guess at which one a tool that reads competitors' websites made. The guess measures whether the kit is blind. Answers download as a file that names the sheet, not the side. Which side the report is on is in the key only, and differs between sheets (2 of one, 1 of the other, by a seed).

## Pass bars

| # | Bar | Result |
|---|---|---|
| 1 | A and B balanced across sheets, repeatable from the seed, recorded only in the key | Met (test for 30 seeds; same seed, same order). |
| 2 | No tool, product or model name in a sheet; a leak is named and the build stops | Met, with one reading: the tool's own name is refused everywhere; assistant names ("ChatGPT", "As an AI") are refused in the chat answer, the question and the page, but not in the report text, because the saved report quotes real reviews that mention ChatGPT. A quoted review does not say which side is which. The page without its two texts is checked for all of them. |
| 3 | One renderer; nothing clickable; nothing loaded from outside | Met (test of the HTML; opened in a browser: 0 external requests, desktop and phone, light and dark). |
| 4 | Report side built from the saved file only | Met. `git diff` shows nothing under `public/`. |
| 5 | The questions, labelled, keyboard-answerable; answer file names the sheet | Met (4 fieldsets, 12 radio buttons, labels, 44 px targets). A made-up chat answer was put through the whole path in a browser: three answers and a guess saved, the file read back, no sideways scroll on a 390 px phone (one was found and fixed: a text box wider than the phone). That stand-in was in the scratchpad and is not in the kit. |
| 6 | Tally by question, guesses; refuses fewer than three, an unknown sheet, a sheet twice | Met (tests). |
| 7 | No chat answer: stops, writes no sheet | Met (test, and the real script: "No sheets made"). |
| 8 | `private/` not committed | Met: the files are ignored; `git ls-files private` is empty. |
| 9 | No AI, no key, no network; verify green | Met. verify: tsc OK, lint 0 warnings, 106 files, 1,792 tests, build, bundle. |

## Weaknesses of the kit, said plainly

- **It is not fully blind.** The report text has lines such as "(counted by code)" in 10 places and a quote under every claim. A chat answer does not. A founder who guesses right from that is not a failure of the kit: the fourth question records it, and the tally prints how many guessed right.
- **Length.** The report side is 4,886 words, a reading of 20 minutes or more; a chat answer is usually a few hundred. Founders will find the longer one found more simply because it is longer. The tally cannot separate that from quality. If that is not wanted, `scripts/blindKit.ts` takes the sections from one list (`SECTIONS`) and can be cut to the market and the lessons; that is a decision for the owner, and is in `docs/DECISIONS.md`.
- **Three founders say little.** Three is a first look, not a measure. The tally says so.
- **One idea, one chat assistant, one asking.** A different assistant, or the same one asked twice, gives a different answer.
- The report side uses the US sample as it is today on the site (DRAFT words and all).
