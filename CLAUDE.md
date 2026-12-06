# Rival Radar — project rules for Claude Code

Rival Radar turns a startup idea into an evidence-backed market report: competitors, positioning, pricing, offers, how they sell, counted customer voice, and lessons for the founder. Every claim shows the quote it rests on. It is for founders anywhere; the US, India and the UK come first.

Read these before any work:
- docs/PRFAQ.md: what we are building and why
- docs/PRD.md: the requirements, the plan and the cut order
- docs/AUTOPILOT.md: how rounds run

**When the owner types "next", follow docs/AUTOPILOT.md.**

Rules that always apply:
- Never read, print or copy `.env*` files or keys. Code reads secrets from `process.env` at run time only.
- Commits use the email 257561071+kashyap1551@users.noreply.github.com and the message starts with the round id, for example "RR-02: ...".
- The repository is public. Commit no real personal data, no full copies of other sites' pages, and no raw run data.
- Never merge pull requests and never push to `main` after RR-00. The reviewer merges.
- Tests never call the network or the AI. Live calls only happen in `npm run day0`, `npm run sample` and `npm run eval`, and each prints the tokens it used.
- Every number in "Customer voice" is counted by code. Every shown claim has a quote that the verifier found in its saved source.
- Words a user will see are written in plain English, sentence case, with no emoji. New wording is marked DRAFT in the round report.
- A document written for the owner to approve (any text marked "DRAFT for the owner") lives in `private/`, which git ignores, until the owner approves it in chat. Only then may a round move it into `docs/` and commit it. Round files and reports stay in `docs/rounds/` as before, and never quote a document from `private/`.
