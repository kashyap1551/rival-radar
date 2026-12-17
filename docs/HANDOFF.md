# Handoff

Read CLAUDE.md first. Older steps and known limits: [HANDOFF-ARCHIVE.md](HANDOFF-ARCHIVE.md).

## Where things are (16 December 2026)

- `main` is at `32cae2c` (pull request #42). It holds RR-00 to RR-59 and is live at https://rival-radar-olive.vercel.app.
- RR-61 is on `rr-61-sharp`, from `main`, pushed, for the reviewer to merge. No other round is open.

## Done on 15 and 16 December

- RR-45 to RR-53: prices kept only when the page names the product; accessibility sweep; a walk of the samples.
- RR-54 to RR-56: a fresh tag test set; a price that may cover several products is marked; the blind comparison kit.
- RR-57 to RR-60: every number traced; quality sweep; words and case study approved by the reviewer; a case study line and a demo script (`private/`).
- RR-61: the price map reads the competitor's quote; repeated lessons refused; a country page with no text is not taken in place of one with text (Otter); What changed ranked; a footer on every page; the US re-run prepared, not run ([report](rounds/RR-61-report.md)).

## Waiting

- **Owner:** tag test with two people: `npx tsx scripts/agreeTagLabels.ts private/tag-labels-2-AB.json private/tag-labels-2-CD.json`. Blind kit: paste a chat assistant's answer into `private/blind-kit/chat-answer.txt`, run `npx tsx scripts/blindKit.ts`, and when founders reply `npx tsx scripts/blindKitTally.ts`. Read rows 381 to 387 and the case study (approved by the reviewer, not you).
- **Reviewer (an AI):** merge `rr-61-sharp`. Rows 388 and 389 are approved (RR-61c).
- **Builder:** nothing.
- **Paid runs, only on the owner's go word:** `RR_RERUN_GO=yes npm run eval -- rerun61` (US sample again, $0.60 cap, publishes nothing; try `--dry` first), `RR_CLAUDE_GO=yes npm run eval -- claude1`, `RR_SMOKE_GO=yes npm run eval -- smoke40`.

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

RR-62. Start: `git switch main && git pull --ff-only`.
