# RR-28 report: only `main` deploys on Vercel

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

**Status: DONE.** `vercel.json` now turns deployments off for every branch and on for `main`. One test guards it. Branch `rr-28-deploy-main-only`, built on `main` at the merge of RR-27, not merged. No network except `git pull`; no package installed; `.env*` never read. No AI call, no live run.

## Decide before merging

1. **The file only takes effect once it is on `main`.** Until this branch is merged, Vercel still reads the old settings, so pushes to this branch and to any other branch can still make preview deployments. The reviewer's merge is the first deploy that obeys the file.
2. **A branch that exists only to be deployed by hand is no longer deployed.** If the owner ever wants a preview of one branch, the file needs one more line for it (for example `"rr-30-*": true`), or the owner can deploy from the dashboard or the Vercel command line.
3. **I could not check on Vercel that the file is read as the round describes.** The round gives the matching rule (minimatch, `**` for every branch, `true` wins). I did not look it up, because the round allows no network. The first push after the merge will show it: no preview should appear for a branch.

## The file, and anything that used preview links

- **The file:** `vercel.json` at the repo root, with exactly the content the round gives. None existed before, so nothing was kept or merged. No build, rewrite or header settings.
- **Search:** `git grep` (tracked files only, so no `.env*` file is touched) for `vercel.app`, `VERCEL_URL`, `VERCEL_ENV`, "preview deploy", "preview link", "preview url" and the word "preview", across code, CI, docs, tests, e2e and the round files.
- **Result: nothing depended on preview deployments.**
  - `VERCEL_URL` and `VERCEL_ENV`: no hit anywhere.
  - Every `*.vercel.app` hit is the production address (`rival-radar-olive.vercel.app`) in the README, the handoff, the decisions log, RR-14 and RR-26 round files and two README tests. Left alone, as the round says.
  - `.github/workflows/ci.yml` runs on `push` and `pull_request` and uses no Vercel step or link. It needs no change.
  - No script, test or doc tells anyone to open a pull request's preview. **No wording was changed.**
- **Two places mention previews and are still true, so I did not edit them:**
  - `docs/DEPLOY.md` line 59 advises setting variables for "Production only", and says a preview without them cannot make a report. With previews off that advice is harmless.
  - `docs/DEPLOY.md` section 8 item 4 asks whether a fork's pull request gets a preview. With only `main` deploying, the answer no longer matters. I left the list's numbering as it is, because the file says "so that the numbers do not move".
  - `docs/rounds/RR-14.md` says the owner set `GROQ_API_KEY` and `ACCESS_CODE` for "Production and Preview". That is a record of what was done on 7 December, not an instruction. Left alone.
- There is no `smoke:live` script in this repo, so there was nothing to check there.

## The test and its break check

- **Test:** `tests/vercelConfig.test.ts` (new, in the existing vitest runner). It reads and parses `vercel.json` and checks that `git.deploymentEnabled["**"]` is `false`, `git.deploymentEnabled.main` is `true`, and that those are the only two keys. The third check is mine, not the round's: an extra rule such as `"*": true` would silently turn previews back on, so the test fails on it.
- **Break check:** I set `"main": false`. The test failed on the `main` line (`expected false to be true`). I set it back, and the test passed.

## Checks

- `npm run verify`: tsc OK, lint OK 0 errors 0 warnings, test OK **83 files, 1636 passed**, 0 skipped, build OK, bundle OK 170 files, verify OK. About 46 seconds.
- `npm run e2e`: not run. `vercel.json` is read by Vercel only, so it cannot change what the browser tests see.
- GitHub: left to the reviewer.

## Commands you skipped

None.

## Live runs

None. No tokens used on any model.

## Screenshots

None.

## New wording

None. No sentence a visitor sees changed.

## Questions

None beyond "Decide before merging".

## Closing

**Out of scope:** the Vercel dashboard (deployment limits, project settings, "Ignored Build Step"), the owner's other projects, and CI. GitHub's checks still run on every branch.

**A failure that would surprise a junior engineer:** a green test does not mean the setting works. The test checks the file and not Vercel. If Vercel read the file differently from the round's description, previews would keep coming and the test would stay green. The first push after the merge is the real check.

**Did we solve the right problem?** The problem is the daily deployment limit, shared across the owner's projects. This stops this project from spending it on branches. It does nothing about the owner's other projects, and it does not bring back deployments already lost on 9 December. If the limit is still hit after this lands, the cause is somewhere else.
