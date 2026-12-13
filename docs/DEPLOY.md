# Deploying Rival Radar on Vercel's Hobby plan: the owner's checklist

Written 2026-12-07 (RR-08, part D) and checked against the code on 2026-12-07 (RR-10, part D3): the route time limits, the access-code rule (at least 24 characters), the three setting names, the Node settings and the missing `vercel.json` are as the code has them now. Nothing was deployed by the builder. **Brought up to date on 2026-12-07 (RR-11, part C)** for what the code now does on a public site: the access code is checked first on all 11 step routes (12 since RR-15), ten wrong codes lock an address for 15 minutes, a server cap of full reports a day (`REPORTS_DAILY_CAP`), pages for a missing address and for an error, and a check that no key or setting name is in anything a visitor can download. **Brought up to date again on 2026-12-07 (RR-12)** for a second daily number, `BRIEFS_DAILY_CAP` (free briefs), for a "Try again later" button that waits when Groq's wait is known, and for the question of the visitor's address, which the reviewer has answered (section 8, item 10). Vercel's documentation was read on **2026-12-07**; each quote below names its page, and the sources are listed at the end with the "last updated" date each page shows. A step that could not be confirmed in the documentation is marked **NOT CONFIRMED**, and all of them are listed in section 8.

No key and no access code is written in this file, and none should ever be pasted into a chat, a commit or a screenshot.

## Your steps, one at a time (do them with the reviewer)

Do one row, then stop and tell the reviewer what you saw (or just "done"). Do not go on to the next row before the reviewer says so. The sections below hold the detail and Vercel's own words for each row.

| Step | What you do | You are done when | Tell the reviewer |
|---|---|---|---|
| 1 | Make the access code: in Terminal, `openssl rand -base64 32`. Put it in your password manager. (Section 0.2) | The code is saved in your password manager | "Code made" (never the code itself) |
| 2 | Open `kashyap1551/rival-radar` on GitHub and check that it sits under your own account, not an organization. (Section 0.3) | You can see your own name in the address | "Repository is mine" |
| 3 | Sign in at vercel.com with GitHub. Choose "New Project" and import `rival-radar`. Leave everything it detects alone, and **do not press Deploy yet**. (Section 1, items 1 to 4) | The configure page is open and says Next.js | The framework name it shows |
| 4 | On that page add `GROQ_API_KEY`, `ACCESS_CODE` and, only if you want it, `TAVILY_API_KEY`, each for **Production only**, each hidden after saving. Type each value yourself. The Groq key is in `.env.local` on your computer. (Section 2) | All the names are in the list and none shows its value | The names you added, and what the dashboard calls the "hide the value" option (Secret or Sensitive) |
| 5 | Press Deploy. When it finishes, open the build log and find the Node.js version it prints. (Sections 1 and 5) | The build is green and you have the address | The address, and the Node version (22 or 24 is fine; if it is not, stop) |
| 6 | Check 1 and check 2 of section 6: the home page, then the three samples. | Each one opens | What you saw, in light and dark and on your phone |
| 7 | Check 3 of section 6: a free brief, with no code. | It ends in a report, or says "Today's free capacity is used up." or "Today's free briefs are used up." | The total time and any step that said "Stopped for now" or offered "Try again later" |
| 8 | Check 4 of section 6: a full report, with the code. Pick one country. With 6 competitors it takes about 25 minutes on Vercel (measured 2026-12-07). | It ends in a report, or stops with a message that names the step and the model's allowance, keeps what was done and offers "Try again later" (or says "Today's free reports are used up." when the day's number is reached) | The total time, the time of "Read their history" and "Find the facts", any 504 or "Try again later" |
| 9 | Check 5 of section 6: find the function logs in the dashboard, if any step failed. | You know where the logs are, or that they are not where the page says | The step and the message |

Two things to expect, so that they do not look like faults. First, a full report depends on **two** models' daily allowances, not one: if `qwen/qwen3.8-27b` is used up, the report stops at the facts, the offer or the lessons with a message that says how long to wait, and "Try again" carries on from there (RR-08 to RR-10 met this in five live runs). Second, nothing in this file has been timed on Vercel; your numbers in steps 7 and 8 are the first.

## 0. Before you start

1. **The Groq key.** It is in `.env.local` on your computer. You will paste it into Vercel yourself (section 2). Do not open the file in an editor that is shared or screen-recorded.
2. **An access code of at least 24 characters.** A long random one. In Terminal, `openssl rand -base64 32` prints one of 44 characters. Keep it in your password manager. A code shorter than 24 characters **stops the server when it starts** (`src/instrumentation.ts`), so the deploy would fail to serve anything.
3. **The repository must belong to your own GitHub account**, not to an organization. Vercel's pages say: "You cannot deploy to a Hobby team from a private repository in a GitHub organization, GitLab group, or Bitbucket workspace." (https://vercel.com/docs/git) and "Vercel does not support connecting a project on your Hobby team to Git repositories owned by Git organizations." (https://vercel.com/docs/limits). The repository is `kashyap1551/rival-radar`, under a personal account.

## 1. Create the project from the GitHub repository

The import page (https://vercel.com/docs/getting-started-with-vercel/import) only says "select a repo, and click Deploy". The steps below come from https://vercel.com/docs/git.

1. Sign in at vercel.com with your GitHub account (the Hobby team).
2. "clicking the "New Project" button on the top right of your dashboard", then pick the `rival-radar` repository and import it.
3. "you'll be taken to a page where you can configure your project before it's deployed." The page lets you: "Customize the project's name", "Select a Framework Preset", "Select the root directory of your project", "Configure Build Output Settings" and "Set Environment Variables".
4. Leave the framework preset as it is detected, which should read **Next.js**. "In several use cases, Vercel automatically detects your project's framework and sets the best settings for you." (https://vercel.com/docs/builds/configure-a-build). Leave the root directory alone. Leave the build command alone: "Vercel checks for the build command in scripts and uses this to build the project" (the `build` script of `package.json` is `next build`).
5. Open **Environment Variables** on that same page and add the variables of section 2 **before** the first deploy.
6. "When your settings are correct, you can select the Deploy button to initiate a deployment." (https://vercel.com/docs/git)

The build needs no key: the same `npm run verify` build runs in GitHub Actions with no secret.

## 2. Environment variables

The names are the ones the code reads (`src/lib/config.ts`). **Type each value yourself in Vercel's form.**

| Name | Needed | What it does |
|---|---|---|
| `GROQ_API_KEY` | Yes | Every AI call. The key that signs the pages and texts the server reads (a derived key; no other secret) is made from it, so **changing it later makes reports that are half done in someone's browser refuse their saved pages**: start those again. |
| `ACCESS_CODE` | Yes, to make full reports | At least 24 characters. Without it nobody can make a full report; the free brief and the samples still work. |
| `TAVILY_API_KEY` | No | Extra competitor candidates in the proposals. Left out, that search is skipped. |
| `REPORTS_DAILY_CAP` | No | The most **full** reports this server starts in a day (UTC). A whole number; left out, empty or anything else it is **4**; `0` stops full reports altogether. Not a secret: its value may be seen in the dashboard. It is read from the environment when the server starts and is not one of the three names the code requires (RR-11, part C4). **The count is kept in the server's memory**, so it starts again from 0 when the server restarts, and where several servers run at once (Vercel) each counts for itself: the cap is a guard, not an exact number. The free brief is not counted here: it has its own number, `BRIEFS_DAILY_CAP`. |
| `BRIEFS_DAILY_CAP` | No | The most **free briefs** this server starts in a day (UTC), counted apart from the full reports, so that free briefs cannot use up the day's allowance that full reports need. A whole number; left out, empty or anything else it is **10**; `0` stops free briefs altogether. Over the number the page says "Today's free briefs are used up. Try again tomorrow, or open a sample report." Not a secret: its value may be seen in the dashboard. Read from the environment when the server starts and **kept in the server's memory** like `REPORTS_DAILY_CAP`: it starts again from 0 when the server restarts, and where several servers run at once each counts for itself, so it is a guard, not an exact number (RR-12, part B). |
| `RECHECKS_DAILY_CAP` | No | The most **re-checks** ("Re-check now" on a report, RR-20) this server admits in a day (UTC), counted apart from reports and briefs. A re-check reads pages and asks no AI. A whole number; left out, empty or anything else it is **20**; `0` stops re-checks altogether. Over the number the page says "Today's re-checks are used up. Try again tomorrow, or open a sample report." Not a secret. Read from the environment when the server starts and **kept in the server's memory** like the other two. A full report's re-check needs the access code. Both rules guard the button, not the pages route, which stays open to anyone with its own limit for each visitor. |
| `OPENROUTER_API_KEY` | No, until `THINKING_PROVIDER` is `openrouter` | **A secret.** The paid AI for the thinking steps of a full report (RR-15). Make a key **for Rival Radar only**, on OpenRouter, **with a credit limit**. Free briefs never use it. If `THINKING_PROVIDER` is `openrouter` and this is missing, those steps stop with "The AI for this step is not set up."; they do not go back to Groq by themselves. |
| `THINKING_PROVIDER` | No | Not a secret. Where the thinking steps of a full report run: the proposals, the lessons with the market's players and summary, and the brief's one-line verdict. Left out, empty or anything but `openrouter` it is `groq`. **Set it to `openrouter` only after the test of [docs/evals/THINKING-1.md](evals/THINKING-1.md) has passed**, then deploy again. To go back, remove it (or set `groq`) and deploy again. |
| `ANTHROPIC_API_KEY` | **Yes**, unless `AI_PROVIDER` is `groq` | **A secret.** The paid AI of Anthropic (Claude). In a full report it finds the facts on pages, checks quotes, writes the lessons, and writes the battlecards and openings (RR-40; the table is `src/lib/ai/models.ts`). Free briefs never use it. **If it is missing, full reports stop at the facts step** with "The AI for this step is not set up.", and no battlecards are offered; nothing goes back to Groq by itself. `GROQ_API_KEY` is still needed. Set a monthly spend limit for it in Anthropic's console: the site's own daily numbers are guards, not a limit on money. |
| `AI_PROVIDER` | No | Not a secret. **The switch that takes Claude out** (RR-40). Left out, empty or `anthropic`, each step runs where `src/lib/ai/models.ts` says. `groq`, or any other word, puts every step on Groq, the thinking steps of `THINKING_PROVIDER` too, and no battlecards are offered. Change it, then deploy again. |
| `BATTLECARDS_DAILY_CAP` | No | The most sets of **battlecards** (RR-39) this server writes in a day (UTC). A whole number; left out, empty or anything else it is **4**; `0` stops them. Not a secret. Kept in the server's memory like the other caps. Battlecards need the access code, and are offered only when Claude is switched on and has its key (RR-40). |

- **Which environments.** Choose **Production only** for each of them. "Production: When selected, the Environment Variable will be applied to your next Production Deployment." and "Preview: The Environment Variable is applied to your next Preview Deployment." (https://vercel.com/docs/environment-variables). A preview deployment without them shows the home page and the samples but cannot make a report, which is the safer default for a public repository. Whether a pull request from a fork of the public repository is built as a preview at all is **NOT CONFIRMED**.
- **Hide the value after saving.** Pick the option that hides the value once it is saved (the secrets: the keys and the access code; `REPORTS_DAILY_CAP`, `BRIEFS_DAILY_CAP`, `RECHECKS_DAILY_CAP`, `BATTLECARDS_DAILY_CAP`, `THINKING_PROVIDER` and `AI_PROVIDER` are not secrets). The pages call it "Secret" ("Secret values are write-only after saving.", https://vercel.com/docs/environment-variables) and "sensitive" ("can't be read back from the dashboard or the API", https://vercel.com/docs/environment-variables/managing-environment-variables). Which label your dashboard shows is **NOT CONFIRMED**. The same page says "The value is encrypted at rest so it is safe to add sensitive data like authentication tokens or private keys."
- **A variable that is added or changed later needs a new deployment.** "Any change you make to environment variables are not applied to previous deployments, they only apply to new deployments." (https://vercel.com/docs/environment-variables) and "To ensure that the new Environment Variable is applied to your deployment, you must redeploy your project." (https://vercel.com/docs/environment-variables/managing-environment-variables).
- Adding one to an existing project: "From your dashboard, select your project.", then "Select Environment Variables in the sidebar.", enter the name and value, choose the environment, "Click **Save**." (the same page).
- Limits that matter here: "The maximum number of Environment Variables per environment per Project is 1000." and 64 KB in all (https://vercel.com/docs/limits). A handful of short variables is far inside both.

## 3. Function time limits against Hobby's limit

Vercel, on the Hobby plan: "Hobby | 300s (5 minutes) | 300s (5 minutes) | -" for the default and the maximum duration, "with fluid compute (enabled by default)" (https://vercel.com/docs/functions/configuring-functions/duration and https://vercel.com/docs/functions/limitations). The App Router way to set it: "the Next.js app router uses a named maxDuration export" (same page). What happens past it: "If a Vercel Function doesn't complete within the duration, a 504 error code" is returned (https://vercel.com/docs/functions/limitations), and "If a function runs for longer than its set maximum duration, Vercel will terminate it."

The routes set these limits themselves (`export const maxDuration`, in `src/app/api/run/<name>/route.ts`). **Nothing has to be set on Vercel.** Every one is at or under Hobby's 300 seconds:

| Route | `maxDuration` (seconds) | What one request does |
|---|---|---|
| `check` | 60 | Checks one competitor's address and pages |
| `propose` | 120 | Asks for competitor proposals |
| `confirm` | 60 | Cleans and checks the competitors the user ticked (addresses and product pages) |
| `pages` | 60 | Reads one competitor's pages |
| `tags` | 60 | Tags one group of reviews or comments |
| `reviews` | 120 | Reads reviews and comments for one competitor |
| `selling` | 120 | Reads the careers page and counts open roles for one competitor |
| `lessons` | 300 | Writes the lessons |
| `verdict` | 60 | Writes the brief's one-line verdict (RR-15) |
| `offer` | 180 | Finds the features one competitor lists |
| `facts` | 300 | Finds the facts of one competitor |
| `history` | 300 | Reads the web archive and asks about one pair of copies |
| `battlecards` | 120 | Writes the suggestions of one battlecard, or looks for complaints nobody answers (RR-39) |

- `facts` and `history` are at the **largest** value Hobby allows. Inside them the code keeps its own deadlines under 300 seconds (RR-03, `docs/DECISIONS.md`) and passes a longer wait to the browser, which waits and asks again; a step that still fails shows "Try again".
- **Fluid Compute is "enabled by default"**, per the pages above. Whether it is on for your project, and where to see it in the dashboard, is **NOT CONFIRMED**. The pages give no Hobby figure for a function without it.
- **Nothing has been timed on Vercel.** The reports and the samples were made on the builder's computer, in one process. The times in section 6 are the first measurement on the real host.
- Request and response bodies: "Vercel Functions accept request bodies up to 4.5 MB by default" and "The response body size limit is 4.5 MB, except for streamed responses." (https://vercel.com/docs/functions/limitations). The largest request a route accepts is 370,000 bytes (the facts, history and offer routes, which receive a competitor's saved pages; the lessons route accepts 300,000, the tags route 120,000, the others 100,000), far under it.
- Memory: "Hobby | 2 GB / 1 vCPU" (https://vercel.com/docs/functions/limitations).

## 4. The region

"The default Function region is" Washington, D.C., USA (`iad1`) "for all new projects." The Hobby plan: "Hobby | Single region" (https://vercel.com/docs/functions/configuring-functions/region). The repository has no `vercel.json`, so the default applies, and **it is the setting to leave alone**. Reasons to leave it: Groq, the web archive, Apple's review feed and Hacker News search are all reached from the server, and nothing measured says another region would be quicker. Whether `iad1` is the best choice for those hosts is **NOT CONFIRMED**.

To change it, only if the reviewer asks: dashboard, **Settings**, then **Functions**, then the **Function Regions** accordion; or `"regions": ["sfo1"]` in `vercel.json`. "Deploying to more regions than your plan allows causes the deployment to fail before the build step."

**Expect a difference from the samples.** The sample reports were made from the builder's computer, and a company's website may answer by the visitor's address. From a server in the United States, the India and UK sites may show their US page. The pages step looks for the page of the report's country (RR-03), and a note says when it could not find one.

## 5. The Node version

`package.json` says `"engines": { "node": "24.x" }` (RR-14), the same version GitHub Actions runs. Vercel: "You can define the major Node.js version in the `engines#node` section of the `package.json` to override the one you have selected in the Project Settings." and "Only major versions are available." (https://vercel.com/docs/functions/runtimes/node-js/node-js-versions, last updated 2026-02-27, read 2026-12-08). Before this, `>=22.9` made Vercel pick Node.js 26, which the tests have not run on.

**What to do:** after the next deploy, check that the build log shows Node 24.

## 6. After the first deploy: check the site

Open the production address Vercel shows. For each check, write down what happened and how long it took, and send the reviewer the list.

| # | Check | You should see | Write down |
|---|---|---|---|
| 1 | **The home page** | "Start a free brief", "Read a sample report" and a field for the access code of a full report. No error page. | Whether it loads in light and dark and on your phone |
| 2 | **A sample** | Open each of the three samples from the home page. Each opens as a finished report, read-only. (In the browser's Network tab, no request to an address that starts with `/api/run/` should appear.) | Which opened, and one quote that opens to its words and address |
| 3 | **The free brief** | Without any code: "Start a free brief", the US idea from the sample is fine. It asks for 3 competitors and runs to the report. On the builder's computer it took about 4 minutes (3 min 59 s in the last run, 5 min 26 s in the first) and about 27,000 tokens. If the page says "Today's free capacity is used up. Read a sample report, or come back tomorrow." the allowance of `openai/gpt-oss-120b` is gone for the day, and if it says "Today's free briefs are used up. Try again tomorrow, or open a sample report." the server's own number of free briefs (`BRIEFS_DAILY_CAP`, 10 unless you set it) is reached: that is the site working, not a fault | Total time, the time of each step, any step that ended in "Try again" or "Stopped for now" |
| 4 | **A full report with the code** | On the home page or the start page type the access code (it is kept in the open page's memory only; a reload asks again). One country, 5 competitors. On the builder's computer a full report took 10 to 13 minutes and 78,000 to 109,000 tokens; the first one on Vercel (6 competitors, 2026-12-07) took about 25 minutes, of which the history about 15, and 105,695 tokens. A wrong code shows "That access code is not right." and asks again; **ten wrong codes from one address lock it for 15 minutes** ("Too many wrong codes. Try again in 15 minutes."), for every route. Do not test this on your own address unless you are willing to wait 15 minutes, or until the server restarts. | Total time; the time of "Read their history" and "Find the facts" in particular (the two routes at 300 seconds); any 504 or "Try again" |
| 5 | **Where a failure shows** | The dashboard's logs for the deployment. Which page of the dashboard shows the function logs is **NOT CONFIRMED** (its page was not read). | The step and the message the page showed |

Free Groq allowances per model are about 200,000 tokens a day. **About 4 full reports a day on the free plan is a known limit of the deployed site** (set by the reviewer, 2026-12-07; RR-09, part A): the three saved sample reports used 78,383 to 108,911 tokens each, and `openai/gpt-oss-120b` is shared by the history, the proposals, the open roles, the tags (since RR-08) and the whole free brief, so the public free brief and a full report draw on the same allowance. A report that meets a used-up allowance stops with a message that says so. A model's allowance is never swapped for another model's; wait for the next day.

## 7. After the checks pass

- **Hobby's usage.** "The Hobby plan is free and includes a generous set of features on a per month basis" with, among others, Function Invocations "First 1,000,000" and Fast Data Transfer "First 100 GB" (https://vercel.com/docs/plans/hobby). "Vercel can pause a Hobby team that exceeds its included usage limits." and "a paused Hobby team doesn't resume on its own when that period ends." (https://vercel.com/docs/limits/fair-use-guidelines). A full report makes one request for each competitor in most of its steps, which is some tens of invocations (counted from the steps, not measured on Vercel), and the Groq allowance limits full reports to about four a day, so that number is not close.
- **Commercial use.** The pages read do not say whether the Hobby plan may carry a commercial product. Version 1 takes no payment and says so on the plans page, so nothing needs deciding now; before the Plans page can charge anyone, read Vercel's terms yourself. **NOT CONFIRMED.**
- **The limits per visitor** (60, 30 and 30 requests in 10 minutes for the pages, facts and history routes, and others), **the lock after ten wrong codes**, **the day's number of full reports** (`REPORTS_DAILY_CAP`) and **the day's number of free briefs** (`BRIEFS_DAILY_CAP`) are all counted in each server's memory, so on Vercel, where several servers may run and a server may restart, **they are not exact**: an address may get ten wrong codes on each server, and a day's number may be passed. This is a known limit, accepted by the reviewer on 2026-12-07 (RR-12, answer 4). **The access code is the guard**: it is 24 characters or more, so a guess is not what the lock is for; the lock and the numbers keep a stranger from spending the free allowance and the server's time, and an exact count would need a store outside the server (a database or a key-value store), which is another service to set up.
- **When the free allowance stops a report** the page says which step stopped ("stopped for now"), keeps everything done so far, and offers "Try again later" for that step. **When Groq named how long to wait (RR-12), that button is greyed and says "Try again in {n} minutes" until the wait is over**; when no wait is named (the day's numbers, a lock, a limit for a visitor) it works at once. It never shows a blank page or an error message of the code: a missing address gets a page that leads back to the samples, and so does an error.
- **Before every deploy** `npm run verify` builds the site and looks in everything a visitor can download (the scripts, the pages built ahead of time and `public/`) for the name of any setting and for the shape of a Groq or Tavily key. It does not look for the value of a key, only for names and shapes.
- **Tell the reviewer** the address and the table of section 6. The weekly re-check of the sample reports waits for this (`docs/DECISIONS.md`, RR-08).

## 8. What could not be confirmed

Item 10 was answered afterwards (RR-12) and stays in the list so that the numbers do not move.

1. Whether Fluid Compute is on for your project, and where its switch is (the pages say it is on by default).
2. Answered: Vercel picked Node.js 26 for `>=22.9` on the first deploy; section 5 says how it is pinned now.
3. What the dashboard calls the option that hides a variable's value (Secret or Sensitive).
4. Whether a pull request from a fork of the public repository gets a preview deployment.
5. Whether the Hobby plan may carry a commercial product (not in the pages read).
6. Whether `iad1` is the best region for Groq and the other hosts.
7. Where the function logs are in the dashboard.
8. How long each step takes on Vercel: nothing has been measured there.
9. The import page gives only "select a repo, and click Deploy"; section 1 follows https://vercel.com/docs/git instead.
10. **CONFIRMED (RR-12, answered by the reviewer).** The address the code sees (the first one in the `x-forwarded-for` header, then `x-real-ip`) is the visitor's own on Vercel. Vercel's documentation says it overwrites `X-Forwarded-For` and does not forward external IPs, "to prevent IP spoofing" (https://vercel.com/docs/headers/request-headers, read on 2026-12-07 by the reviewer, not by the builder); `x-real-ip` is identical. So a visitor cannot choose the address that the lock and the limits count. What stays true: each server counts for itself (section 7). It can still be seen at the first deploy: send a request with a made-up `x-forwarded-for` and see that the count is not for the made-up address.

## Sources, read 2026-12-07

| Page | Last updated, as the page shows it |
|---|---|
| https://vercel.com/docs/functions/limitations | 2026-08-24 |
| https://vercel.com/docs/functions/configuring-functions/duration | 2026-08-24 |
| https://vercel.com/docs/functions/configuring-functions/region | 2026-08-11 |
| https://vercel.com/docs/functions/runtimes/node-js/node-js-versions | 2026-02-27 |
| https://vercel.com/docs/environment-variables | 2026-09-17 |
| https://vercel.com/docs/environment-variables/managing-environment-variables | 2026-09-11 |
| https://vercel.com/docs/git | 2026-09-18 |
| https://vercel.com/docs/limits | 2026-09-16 |
| https://vercel.com/docs/limits/fair-use-guidelines | 2026-11-12 |
| https://vercel.com/docs/plans/hobby | 2026-11-12 |
| https://vercel.com/docs/builds/configure-a-build | 2026-08-28 |
| https://vercel.com/docs/getting-started-with-vercel/import | 2026-11-14 |
| https://vercel.com/docs/headers/request-headers | not recorded (read by the reviewer on 2026-12-07; only the answer to item 10 of section 8 rests on it) |
