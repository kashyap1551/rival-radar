# Handoff

Read CLAUDE.md first. Older steps and known limits: [HANDOFF-ARCHIVE.md](HANDOFF-ARCHIVE.md).

## Where things are (17 December 2026)

- `main` is at `542c309` (pull request #43). It holds RR-00 to RR-61b and is live at https://rival-radar-olive.vercel.app.
- RR-62 is on `rr-62-publish`, from `main` with RR-61c, pushed, for the reviewer to merge.
- RR-63 (`rr-63-polish`), RR-64 (`rr-64-docs`) and RR-65 (`rr-65-real-run-fixes`) each sit on the one before. All pushed. Merge in order: RR-62 to RR-65.

## Done on 15 to 17 December

- RR-45 to RR-60: prices kept only when the page names the product; accessibility sweep; tag test set; blind kit; every number traced.
- RR-61 to RR-64: price map reads the quote; US sample made again; footer line and access-code sentence everywhere; README and handoff ([rounds](rounds/)).
- RR-65: fixes from a real run: archive reads (Node's `fetch` got 429), partner pages, "none offer" lessons, "$2 50" prices, proposals ([round](rounds/RR-65.md)).

## Waiting

- **Owner:** tag test with two people: `npx tsx scripts/agreeTagLabels.ts private/tag-labels-2-AB.json private/tag-labels-2-CD.json`. Blind kit: paste a chat assistant's answer into `private/blind-kit/chat-answer.txt`, run `npx tsx scripts/blindKit.ts`, and when founders reply `npx tsx scripts/blindKitTally.ts`. Read rows 381 to 387 and the case study (approved by the reviewer, not you).
- **Reviewer (an AI):** merge `rr-62-publish`, `rr-63-polish`, `rr-64-docs`, then `rr-65-real-run-fixes`; read rows 391 to 393 (DRAFT).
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

RR-66. Start: `git switch main && git pull --ff-only`.
