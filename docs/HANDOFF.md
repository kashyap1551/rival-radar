# Handoff

Read CLAUDE.md first. Older steps and known limits: [HANDOFF-ARCHIVE.md](HANDOFF-ARCHIVE.md).

## Where things are (28 December 2026)

- `main` is at `dd5b253` (pull request #47). It holds RR-00 to RR-65 and is live at https://rival-radar-olive.vercel.app.
- RR-66 (UX-1) is on `rr-66-hero`, from `main`, pushed, no pull request ([round](rounds/RR-66.md)). The other four products are not in this repository.
- **RR-67 to RR-79 are on `overnight-1227`**, which starts from `rr-66-hero`: a night of testing as a user and repairing, pushed, no pull request, nothing on the live site. What was found and what is open: [RR-68-issues.md](rounds/RR-68-issues.md), [SCORECARD.md](SCORECARD.md).
- **RR-80 to RR-82 are on `week-1228`**, which starts from `overnight-1227`, pushed, no pull request, nothing on the live site. RR-80 makes room on the first printed page, for the test that failed only on GitHub ([round](rounds/RR-80.md)). RR-81 adds "Before you build" (`?view=before`; code only, `src/lib/brief/before.ts`), and RR-82 is the walk through it and its repairs ([RR-81](rounds/RR-81.md), [RR-82](rounds/RR-82.md)). The page is not printed and is not a tab.
- **RR-83 to RR-86 are on `week-1228` too** (the morning of 28 December; parts chosen by the reviewer, an AI). RR-83 makes room for larger letters on the first printed page and gives GitHub's browser job 60 minutes. RR-84 makes every screen agree on who asks money. RR-85 says which parts of the idea no page mentions. RR-86 is a walk as three invented founders and its repairs ([RR-83](rounds/RR-83.md), [RR-84](rounds/RR-84.md), [RR-85](rounds/RR-85.md), [RR-86](rounds/RR-86.md)). GitHub's result can be read without `gh`: the repository is public.
- **RR-87 to RR-90 are on `week-1228` too** (the evening of 28 December; parts chosen by the reviewer, an AI). RR-87 runs GitHub's browser tests in two jobs, one for each screen size. RR-88 builds three ways a report could begin, without changing the page (`src/lib/brief/openings.ts`). RR-89 keeps every sentence that code writes for a sample to 130 characters. RR-90 repairs two faults found while setting the live version beside this one ([RR-87](rounds/RR-87.md), [RR-88](rounds/RR-88.md), [RR-89](rounds/RR-89.md), [RR-90](rounds/RR-90.md)). The owner's yes or no page for the merge is in `private/`.

## Done on 15 to 17 December

- RR-45 to RR-60: prices kept only when the page names the product; accessibility sweep; tag test set; blind kit; every number traced.
- RR-61 to RR-65: price map reads the quote; US sample made again; footer line; README and handoff; fixes from a real run (archive reads, partner pages, "none offer" lessons, "$2 50" prices, proposals).

## Waiting

- **Owner:** tag test with two people: `npx tsx scripts/agreeTagLabels.ts private/tag-labels-2-AB.json private/tag-labels-2-CD.json`. Blind kit: paste a chat assistant's answer into `private/blind-kit/chat-answer.txt`, run `npx tsx scripts/blindKit.ts`, and when founders reply `npx tsx scripts/blindKitTally.ts`. Read rows 381 to 387 and the case study (approved by the reviewer, not you).
- **Reviewer (an AI):** read `overnight-1227` (it holds `rr-66-hero`), then `week-1228`. New wording is DRAFT: rows 394 to 578 of [WORDS-TO-APPROVE.md](WORDS-TO-APPROVE.md). The record of printed words was made again in RR-71, RR-73, RR-75, RR-76, RR-77, RR-78, RR-84 and RR-89; neither the owner nor the reviewer has approved that. RR-75 also changes what a saved report shows: see [RR-75](rounds/RR-75.md), [RR-76](rounds/RR-76.md), [RR-77](rounds/RR-77.md) and [RR-78](rounds/RR-78.md). RR-77 adds counted reviews' numbers and quoted sums to the three samples.
- **Builder:** nothing.
- **Owner, to try:** a live run of the restaurant-scheduling idea: are Sling and Homebase named, are all copies read, is any "none offer" lesson shown? (RR-65 made no AI call.)
- **Paid runs, only on the owner's go word:** `RR_CLAUDE_GO=yes npm run eval -- claude1`, `RR_SMOKE_GO=yes npm run eval -- smoke40`.

## Standing rules

- No paid AI call without the owner's go word; tests never call the network or the AI.
- Never read or print `.env*` files or keys.
- Commit with `257561071+kashyap1551@users.noreply.github.com`, a message starting with the round id, and no Co-Authored-By or attribution lines.
- Never merge a pull request, push to `main` or force-push.
- New words stay DRAFT until approved; the reviewer is an AI, say so.
- Documents for the owner live in `private/` (git-ignored); never quote them in `docs/`.
- Every number in "Customer voice" is counted by code; every claim has a verified quote.
- Send nothing a reader types to outside services.

## Next round

RR-91. Start from `main` once `week-1228` is merged; until then from `week-1228`.
