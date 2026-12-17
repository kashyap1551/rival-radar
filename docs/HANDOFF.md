# Handoff

Read CLAUDE.md first. Older steps and known limits: [HANDOFF-ARCHIVE.md](HANDOFF-ARCHIVE.md).

## Where things are (17 December 2026)

- `main` is at `542c309` (pull request #43). It holds RR-00 to RR-61b and is live at https://rival-radar-olive.vercel.app.
- RR-62 is on `rr-62-publish`, from `main` with RR-61c, pushed, for the reviewer to merge.
- RR-63 is on `rr-63-polish`, on top of `rr-62-publish`, and RR-64 on `rr-64-docs`, on top of RR-63. All pushed. Merge in order: RR-62, RR-63, RR-64.

## Done on 15 to 17 December

- RR-45 to RR-60: prices kept only when the page names the product; accessibility sweep; a fresh tag test set; the blind comparison kit; every number traced; words and case study approved by the reviewer.
- RR-61: price map reads the quote; repeated lessons refused; a footer on every page ([report](rounds/RR-61-report.md)).
- RR-62: the US sample made again (Otter priced) and published ([round](rounds/RR-62.md)).
- RR-63: a "still being built" footer line; one access-code sentence everywhere; a third way in on the home page; three dead ends closed ([round](rounds/RR-63.md)).
- RR-64: row 390 approved; README matches the live product; interview notes in `private/` ([round](rounds/RR-64.md)).

## Waiting

- **Owner:** tag test with two people: `npx tsx scripts/agreeTagLabels.ts private/tag-labels-2-AB.json private/tag-labels-2-CD.json`. Blind kit: paste a chat assistant's answer into `private/blind-kit/chat-answer.txt`, run `npx tsx scripts/blindKit.ts`, and when founders reply `npx tsx scripts/blindKitTally.ts`. Read rows 381 to 387 and the case study (approved by the reviewer, not you).
- **Reviewer (an AI):** merge `rr-62-publish`, `rr-63-polish`, then `rr-64-docs`; read row 391 (DRAFT).
- **Builder:** nothing.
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

RR-65. Start: `git switch main && git pull --ff-only`.
