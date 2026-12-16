# Handoff

Read CLAUDE.md first. Older steps and known limits: [HANDOFF-ARCHIVE.md](HANDOFF-ARCHIVE.md).

## Where things are (16 December 2026)

- `main` is at `f7e0de9` (pull request #41). It holds RR-00 to RR-59 and is live at https://rival-radar-olive.vercel.app.
- This note is on `handoff-1216`, from `main`, for the reviewer to merge. No round is open.
- `rr-21-weekly` (weekly re-check) stays unmerged: the owner cut it on 9 December.

## Done on 15 and 16 December

- RR-45 to RR-50: a price is kept only when its page or plan names the product; accessibility sweep; counts read right.
- RR-51, RR-53: a walk of the samples against 10 usability rules; the worst entries fixed.
- RR-54: a fresh 40-text tag test set and blind label sheet.
- RR-55: a price that may cover several products is marked.
- RR-56: blind comparison kit.
- RR-57: every number in README, PRD and case study traced.
- RR-58: quality sweep: all tests three times, 323 of 325 source links open.
- RR-59: words and case study approved by the reviewer.
- RR-60 (nothing committed): a case study line made true and a demo script, both in `private/`.

## Waiting

- **Owner:** tag test with two people: `npx tsx scripts/agreeTagLabels.ts private/tag-labels-2-AB.json private/tag-labels-2-CD.json`. Blind kit: paste a chat assistant's answer into `private/blind-kit/chat-answer.txt`, run `npx tsx scripts/blindKit.ts`, and when founders reply `npx tsx scripts/blindKitTally.ts`. Read rows 381 to 387 and the case study (approved by the reviewer, not you).
- **Reviewer (an AI):** merge this branch.
- **Builder:** nothing.
- **Paid runs, only on the owner's go word:** `RR_CLAUDE_GO=yes npm run eval -- claude1` or `RR_SMOKE_GO=yes npm run eval -- smoke40`; `--dry` sends nothing.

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

RR-61. Start: `git switch main && git pull --ff-only`.
