# Day 0 test

> In this file, "the reviewer" is an AI model: Claude (Anthropic), working as Chinmay's reviewer in a separate chat. Its ratings are an AI's, not a person's.

Written by `npm run day0`. Competitor names, pages, reviews and comments are real and public; quotes are short pieces of them. Each claim shown was looked up by code in the saved text of its source. The code checks that the quote is there, not that the sentence reads it correctly, and it does not check the numbers inside lessons. This report is generated from public pages and may be wrong.

## For the owner

1. Under each market, mark every lesson of both sets as specific or generic. The bar: at least 7 of 10 specific in the set we keep.
2. Answer the question under each competitor list.
3. Which model wrote which set is not written here, so that you rate them blind.

**Ratings, 2026-12-06 (recorded in RR-05):** US Set A was rated by the owner, 10 of 10 specific; US Set B 6 of 10, India Set A 9 of 10 and India Set B 9 of 10 were rated by the reviewer, blind, before `day0/raw/` was opened. Set A is `qwen/qwen3.8-27b` and Set B is `openai/gpt-oss-120b`. Bar 7 is met by Set A in both markets, so Qwen stays the lessons model; the fallback, gpt-oss-120b, misses the bar in the US.

## US: AI note-takers for sales calls

Idea: An AI note-taker that joins sales calls and writes CRM-ready notes for small sales teams.

Read on 2026-12-06. Complete.

### Pass bars

| # | Pass bar | Result | Detail |
|---|---|---|---|
| 1 | At least 5 competitors whose domains answered | PASS | 7 of 8 proposed domains answered |
| 2 | At most 10% of claims dropped by the verifier; every kept claim's quote found | FAIL | 10 of 50 AI claims dropped (20.0%); 62 of 62 kept quotes found |
| 3 | History: dated changes with both quotes for at least 2 competitors, or a clear note that the pages did not change | PASS | 3 with dated changes, 2 with a note of no change |
| 4 | Customer voice: topic counts for at least 3 competitors | PASS | 5 competitors with counts, 5 of them with App Store reviews |
| 5 | At most 150,000 tokens and 25 minutes | PASS | 111,878 tokens, 9.2 minutes |
| 6 | Both sets have 10 lessons, each with at least 2 found citations, all passing the generic-phrase check | PASS | Set A: 10 of 10 lessons pass; Set B: 10 of 10 lessons pass |
| 7 | OWNER: rate both lesson sets and the competitor list | OWNER | See the lists below. At least 7 of 10 specific in the set we keep. |

### Competitors

| # | Name | Domain | Domain answered | Read | Why it competes |
|---|---|---|---|---|---|
| 1 | Fireflies.ai | fireflies.ai | yes | yes | AI transcribes calls and generates structured CRM notes |
| 2 | Otter.ai | otter.ai | yes | yes | Provides real‑time transcription and summary features for sales calls |
| 3 | Gong | gong.io | yes | yes | Analyzes sales conversations and creates actionable insights and notes |
| 4 | Chorus.ai | chorus.ai | yes | yes | Captures call recordings and produces CRM‑ready summaries |
| 5 | Avoma | avoma.com | yes | yes | AI meeting assistant that records, transcribes, and drafts follow‑up notes |
| 6 | ExecVision | execvision.io | yes | no | Transcribes calls and extracts key moments for sales enablement |
| 7 | Tactiq.io | tactiq.io | yes | no | Live captioning and note generation for video calls with CRM integration |
| 8 | Rewatch | rewatch.com | no: the site could not be reached | no | Records sales calls and provides AI‑generated summaries for CRM entry |

**Are at least 4 of the top 5 you would name here?** [ ] yes  [ ] no

### Lessons, Set A

1. (gap) Gong has no free plan, no free trial, and requires users to fill out a form for a customized proposal, making it inaccessible to small sales teams who want to self-serve. Positioning as the self-serve CRM note-taker for teams under 20 reps fills a clear gap Gong leaves open. [ ] specific  [ ] generic
   Rests on: us-c037, us-c038, us-c039
2. (gap) Chorus.ai has 11 of 15 ease-of-use App Store reviews rated 1–2 stars and 7 of 8 bug reviews rated 1–2 stars, meaning small teams using it are frustrated with both usability and reliability. A product that is simple to set up and produces clean CRM-ready output without manual cleanup would directly address these complaints. [ ] specific  [ ] generic
   Rests on: us-c044, us-c045
3. (gap) Fireflies.ai has 20 of 27 bug-related App Store reviews rated 1–2 stars, indicating a reliability problem that erodes trust. For a CRM note-taker, accuracy and consistency of output are the core value; marketing reliability as a first-class feature differentiates from Fireflies. [ ] specific  [ ] generic
   Rests on: us-c013, us-c002
4. (gap) Avoma recently lowered its Organization plan minimum from 20 to 10 paid seats, signaling that the market is shifting toward smaller team sizes. A product designed from the start for 3–15 person sales teams avoids the awkwardness of enterprise vendors retrofitting for small accounts. [ ] specific  [ ] generic
   Rests on: us-c059, us-c047
5. (copy) Avoma offers a 14-day free trial that does not require a credit card and also allows self-service sign-up alongside a sales contact option. Replicating this low-friction onboarding path is a proven pattern in this category for converting small teams. [ ] specific  [ ] generic
   Rests on: us-c053, us-c054
6. (copy) Otter.ai has 69 of 99 App Store reviews mentioning ease of use, with only 3 of those giving 1–2 stars, showing that a simple, fast-to-learn interface is a major driver of positive sentiment. Designing the CRM note-taker for a 5-minute setup with zero configuration would match this bar. [ ] specific  [ ] generic
   Rests on: us-c029, us-c019
7. (avoid) Do not adopt Gong's 'talk to sales' motion, which forces users to fill out a form for a customized proposal. Small sales teams expect instant access; requiring a sales call will lose them to Fireflies or Otter before a conversation happens. [ ] specific  [ ] generic
   Rests on: us-c039, us-c035
8. (avoid) Do not replicate Chorus.ai's support experience, where all 5 support-related App Store reviews gave 1–2 stars. For a small-team product, slow or unhelpful support is a churn accelerator because there is no internal IT team to work around it. [ ] specific  [ ] generic
   Rests on: us-c046, us-c044
9. (pitch) Suggested pitch: 'The AI note-taker that joins your sales calls and writes CRM-ready notes in seconds—no setup, no sales call, built for teams of 3 to 15.' This differentiates from Gong (enterprise, talk-to-sales) and Fireflies (general-purpose, bug-prone) by naming the output (CRM-ready) and the buyer (small teams). [ ] specific  [ ] generic
   Rests on: us-c039, us-c013, us-c001
10. (price) Suggested price: $19 per seat per month billed annually. This sits at Fireflies Business ($19) and Otter Business ($19.99) while being below Avoma Team ($29), and the CRM-ready output justifies matching the $19 tier rather than undercutting it. A free tier with limited minutes (like Fireflies' 400-minute free plan) can drive trial-to-paid conversion. [ ] specific  [ ] generic
   Rests on: us-c005, us-c025, us-c050, us-c003

### Lessons, Set B

1. (gap) Competitors have cut free tier storage to 400 minutes per team, which may deter small sales teams; offer a higher-volume free tier (e.g., 600 minutes) to stand out. [ ] specific  [ ] generic
   Rests on: us-c010, us-c007
2. (gap) Gong lacks a free trial, creating a barrier for new users; introduce a 14-day free trial without a credit card to capture early adopters. [ ] specific  [ ] generic
   Rests on: us-c037, us-c038
3. (copy) Provide a free plan that includes AI credits and features like email assistance, mirroring Fireflies' free tier with 20 AI credits. [ ] specific  [ ] generic
   Rests on: us-c011, us-c003
4. (copy) Enable self-serve sign-up with an optional demo request, as both Fireflies and Otter allow users to sign up and pay themselves or request a demo. [ ] specific  [ ] generic
   Rests on: us-c009, us-c020
5. (copy) Adopt a mid-tier pricing around $24-$29 per seat, similar to Avoma's recent price drop, to appeal to cost-conscious small teams. [ ] specific  [ ] generic
   Rests on: us-c056, us-c025
6. (avoid) Many users criticize ease-of-use issues in Gong and Chorus (over 80% of negative reviews mention it); prioritize a frictionless UI to avoid similar backlash. [ ] specific  [ ] generic
   Rests on: us-c040, us-c044
7. (avoid) Bug reports dominate negative feedback for Fireflies and Chorus; ensure rigorous QA to prevent bug-related complaints. [ ] specific  [ ] generic
   Rests on: us-c013, us-c045
8. (avoid) Speed complaints appear in Fireflies and Otter reviews; optimize transcription latency to prevent performance-related churn. [ ] specific  [ ] generic
   Rests on: us-c014, us-c030
9. (pitch) Suggested pitch: "AI-powered note-taking that joins every sales call and delivers ready-to-use CRM notes for small teams." [ ] specific  [ ] generic
   Rests on: us-c001, us-c002
10. (price) Suggested price: $19 per user per month (annual billing), aligning with Fireflies' Business plan and offering competitive value. [ ] specific  [ ] generic
   Rests on: us-c004, us-c005

### The claims the lessons rest on

| Id | Competitor | Claim | Quote | Source |
|---|---|---|---|---|
| us-c001 | Fireflies.ai | The product is for individuals, small teams, fast growing businesses, and large scale enterprises. | "For individuals starting out" | [source](<https://fireflies.ai/pricing>) |
| us-c002 | Fireflies.ai | Fireflies uses generative AI to bring ChatGPT to meetings by generating transcripts and smart summaries. | "Fireflies uses generative AI to bring ChatGPT to meetings. Generate transcripts and smart summaries for Zoom, Google Meet, Microsoft Teams, Webex and several other platforms." | [source](<https://fireflies.ai/>) |
| us-c003 | Fireflies.ai | The Free plan costs $0. | "$0 $0 Free forever" | [source](<https://fireflies.ai/pricing>) |
| us-c004 | Fireflies.ai | The Pro plan costs $10 per seat per month when billed annually. | "$18 $10 per seat / month, billed annually" | [source](<https://fireflies.ai/pricing>) |
| us-c005 | Fireflies.ai | The Business plan costs $19 per seat per month when billed annually. | "$29 $19 per seat / month, billed annually" | [source](<https://fireflies.ai/pricing>) |
| us-c007 | Fireflies.ai | There is a free plan available. | "Free forever" | [source](<https://fireflies.ai/pricing>) |
| us-c009 | Fireflies.ai | Users can sign up and pay themselves or request a demo. | "Get Started Request Demo" | [source](<https://fireflies.ai/>) |
| us-c010 | Fireflies.ai | The free tier storage limit was reduced from 800 minutes per seat to 400 minutes per team and now includes 20 AI credits. | "400 mins of storage/team 20 AI credits" | [source](<https://fireflies.ai/pricing>) |
| us-c011 | Fireflies.ai | The free plan now adds 20 AI credits and lists new features such as Email Assistant and Voice Agents. | "Limited AI summaries 400 mins of storage/team 20 AI credits" | [source](<https://fireflies.ai/pricing>) |
| us-c013 | Fireflies.ai | 27 of 91 tagged App Store reviews of Fireflies.ai mention bugs; 20 of those gave 1 or 2 stars. | "Doesn’t play nice with iPad Pro or Vision Pro . Keyboard is blank" | [source](<https://apps.apple.com/us/app/id6463164203?see-all=reviews#review-14749725961>) |
| us-c014 | Fireflies.ai | 26 of 91 tagged App Store reviews of Fireflies.ai mention speed; 4 of those gave 1 or 2 stars. | "this app was presented to me as a competitor to Wisper Flow but it is nothing like Wispr Flow. I don’t need an app to record meetings. I wanted an accurate app." | [source](<https://apps.apple.com/us/app/id6463164203?see-all=reviews#review-14674768028>) |
| us-c019 | Otter.ai | The product supports real-time transcription, live chat, automated summaries, insights, and action items. | "Otter AI Meeting Agent supports real-time transcription, live chat, automated summaries, insights, and action items." | [source](<https://otter.ai/>) |
| us-c020 | Otter.ai | There is a free trial available. | "7-day free trial included" | [source](<https://otter.ai/>) |
| us-c025 | Otter.ai | The Business plan monthly price dropped from $30 to $19.99 per user. | "$19.99" | [source](<https://web.archive.org/web/20251207002120/https://otter.ai/pricing>) |
| us-c029 | Otter.ai | 69 of 99 tagged App Store reviews of Otter.ai mention ease of use; 3 of those gave 1 or 2 stars. | "I’ve wasted hours of my life trying to get this to work and I’ve had more ease and success transcribing 30 minute conversations by hand than" | [source](<https://apps.apple.com/us/app/id1276437113?see-all=reviews#review-14744321193>) |
| us-c030 | Otter.ai | 53 of 99 tagged App Store reviews of Otter.ai mention speed; 2 of those gave 1 or 2 stars. | "Taking too long to write transcript text." | [source](<https://apps.apple.com/us/app/id1276437113?see-all=reviews#review-14734147365>) |
| us-c035 | Gong | The product is built for the entire go-to-market team, including executives, RevOps, and frontline reps. | "Built for the whole go-to-market team" | [source](<https://www.gong.io/>) |
| us-c037 | Gong | There is no free plan mentioned on the pricing page. | "Gong’s pricing model depends on a few factors specific to your team." | [source](<https://www.gong.io/pricing>) |
| us-c038 | Gong | There is no free trial mentioned on the provided pages. | "We’d love to prepare a customized proposal for you! Simply fill out the form to get started." | [source](<https://www.gong.io/pricing>) |
| us-c039 | Gong | The sales motion is talk to sales, as users must fill out a form to get a customized proposal. | "We’d love to prepare a customized proposal for you! Simply fill out the form to get started." | [source](<https://www.gong.io/pricing>) |
| us-c040 | Gong | 53 of 57 tagged App Store reviews of Gong mention ease of use; 10 of those gave 1 or 2 stars. | "Desktop is great the app not so much! How do you manage to screw up simple searching??? Keep it simple or mirror the desktop!" | [source](<https://apps.apple.com/us/app/id1289289459?see-all=reviews#review-14615692621>) |
| us-c044 | Chorus.ai | 15 of 19 tagged App Store reviews of Chorus.ai mention ease of use; 11 of those gave 1 or 2 stars. | "My company creda require an up to date and secure browser for login. Since the iframe goes to a WebView from iOS 13 I'm blocked from completing authentication..." | [source](<https://apps.apple.com/us/app/id1591442342?see-all=reviews#review-12973518996>) |
| us-c045 | Chorus.ai | 8 of 19 tagged App Store reviews of Chorus.ai mention bugs; 7 of those gave 1 or 2 stars. | "When using the app to simply play videos it gets stuck 99% of the time. It freezes or crashes completely. It makes you wonder if they test this or based on the other comments even care at all." | [source](<https://apps.apple.com/us/app/id1591442342?see-all=reviews#review-13173244495>) |
| us-c046 | Chorus.ai | 5 of 19 tagged App Store reviews of Chorus.ai mention support; 5 of those gave 1 or 2 stars. | "My company creda require an up to date and secure browser for login. Since the iframe goes to a WebView from iOS 13 I'm blocked from completing authentication..." | [source](<https://apps.apple.com/us/app/id1591442342?see-all=reviews#review-12973518996>) |
| us-c047 | Avoma | The product is designed for sales leaders and sales enablement teams. | "For Sales Leaders For Sales Enablement" | [source](<https://www.avoma.com/>) |
| us-c050 | Avoma | The Team plan costs $29 per recorder seat per month when billed annually. | "$29 Per "recorder" seat per month. Billed annually. Viewers are free." | [source](<https://www.avoma.com/pricing>) |
| us-c053 | Avoma | There is a 14-day free trial that does not require a credit card. | "Try all features of Avoma for free for 14 days. Credit card is not required." | [source](<https://www.avoma.com/>) |
| us-c054 | Avoma | The product offers both self-service sign-up and the option to talk to sales. | "Per your preference - Self-service or Sales-assisted" | [source](<https://www.avoma.com/>) |
| us-c056 | Avoma | The mid‑tier plan price dropped from $49 per user per month to $24‑$29 per recorder seat per month. | "$24 $29 Per "recorder" seat per month." | [source](<https://web.archive.org/web/20250530060707/https://www.avoma.com/pricing>) |
| us-c059 | Avoma | The Organization plan lowered its minimum paid seat requirement from 20 to 10. | "Minimum 10 Paid Seats" | [source](<https://web.archive.org/web/20251128103244/https://www.avoma.com/pricing>) |

### History of the pricing pages

**Fireflies.ai**: changed (copies compared: 2024-12-08, 2025-05-11, 2026-01-01, 2026-06-03, 2026-12-06)
- us-c010 (free_tier) The free tier storage limit was reduced from 800 minutes per seat to 400 minutes per team and now includes 20 AI credits.
  - before, 2026-06-03: "800 mins of storage/seat" [source](<https://web.archive.org/web/20260603220111/https://fireflies.ai/pricing>)
  - after, 2026-12-06: "400 mins of storage/team 20 AI credits" [source](<https://fireflies.ai/pricing>)
- us-c011 (plans) The free plan now adds 20 AI credits and lists new features such as Email Assistant and Voice Agents.
  - before, 2026-06-03: "Limited AI summaries 800 mins of storage/seat" [source](<https://web.archive.org/web/20260603220111/https://fireflies.ai/pricing>)
  - after, 2026-12-06: "Limited AI summaries 400 mins of storage/team 20 AI credits" [source](<https://fireflies.ai/pricing>)

**Otter.ai**: changed (copies compared: 2024-12-09, 2025-06-12, 2025-12-07, 2026-06-03, 2026-12-06)
- us-c022 (plans) The plan name changed from OtterPilot to Otter for the concurrent meetings feature.
  - before, 2024-12-09: "OtterPilot: Number of Concurrent Meetings" [source](<https://web.archive.org/web/20241209232721/https://otter.ai/pricing>)
  - after, 2025-06-12: "Otter: Number of Concurrent Meetings" [source](<https://web.archive.org/web/20250612083223/https://otter.ai/pricing>)
- us-c023 (plans) HIPAA compliance is now listed as an upcoming feature.
  - before, 2024-12-09: "2-factor authentication" [source](<https://web.archive.org/web/20241209232721/https://otter.ai/pricing>)
  - after, 2025-06-12: "HIPAA compliance (coming soon)" [source](<https://web.archive.org/web/20250612083223/https://otter.ai/pricing>)
- us-c024 (headline) The headline changed from "Plans & Pricing" to "Choose the plan that's right for you".
  - before, 2025-06-12: "Plans & Pricing" [source](<https://web.archive.org/web/20250612083223/https://otter.ai/pricing>)
  - after, 2025-12-07: "Choose the plan that's right for you" [source](<https://web.archive.org/web/20251207002120/https://otter.ai/pricing>)
- us-c025 (price) The Business plan monthly price dropped from $30 to $19.99 per user.
  - before, 2025-06-12: "$30" [source](<https://web.archive.org/web/20250612083223/https://otter.ai/pricing>)
  - after, 2025-12-07: "$19.99" [source](<https://web.archive.org/web/20251207002120/https://otter.ai/pricing>)
- us-c026 (price) The discount changed from 20% off for 3 months to 20% off for 3 months+.
  - before, 2026-06-03: "20% off for 3 months" [source](<https://web.archive.org/web/20260603220339/https://otter.ai/pricing>)
  - after, 2026-12-06: "20% off for 3 months+" [source](<https://otter.ai/pricing>)
- us-c027 (plans) The workspace member limits were clarified, changing from "5 billed users, 25 billed users, Unlimited" to "Up to 5 members, Up to 25 members, Unlimited members".
  - before, 2026-06-03: "5 billed users 25 billed users Unlimited" [source](<https://web.archive.org/web/20260603220339/https://otter.ai/pricing>)
  - after, 2026-12-06: "Up to 5 members Up to 25 members Unlimited members" [source](<https://otter.ai/pricing>)
- us-c028 (plans) AI transcription language support expanded from a few languages to 17 languages.
  - before, 2026-06-03: "AI transcription in English, Spanish, French, German, Japanese, and Chinese" [source](<https://web.archive.org/web/20260603220339/https://otter.ai/pricing>)
  - after, 2026-12-06: "AI transcription in 17 languages English (US & UK), French, Spanish, Japanese, Mandarin Chinese (Simplified), German, Italian, Cantonese, Korean, Portuguese (Brazil), Russian, Indonesian, Malay," [source](<https://otter.ai/pricing>)

**Gong**: no meaningful change found (copies compared: 2024-12-08, 2025-06-16, 2025-12-20, 2026-06-03, 2026-12-06)

**Chorus.ai**: pages did not change (copies compared: 2026-03-12, 2026-12-06)

**Avoma**: changed (copies compared: 2024-12-12, 2025-05-30, 2025-11-28, 2026-06-12, 2026-12-06)
- us-c055 (headline) The headline changed from mentioning advanced functionalities to advanced value.
  - before, 2024-12-12: "Fair, flexible, and affordable pricing without compromising advanced functionalities" [source](<https://web.archive.org/web/20241212074320/https://www.avoma.com/pricing>)
  - after, 2025-05-30: "Fair, flexible, and affordable pricing without compromising advanced value" [source](<https://web.archive.org/web/20250530060707/https://www.avoma.com/pricing>)
- us-c056 (plans) The mid‑tier plan price dropped from $49 per user per month to $24‑$29 per recorder seat per month.
  - before, 2024-12-12: "Avoma's Starter plan costs $19/user/mo, the Plus plan costs $49/user/mo, and the Business plan costs $79/user/mo." [source](<https://web.archive.org/web/20241212074320/https://www.avoma.com/pricing>)
  - after, 2025-05-30: "$24 $29 Per "recorder" seat per month." [source](<https://web.archive.org/web/20250530060707/https://www.avoma.com/pricing>)
- us-c057 (plans) The Unlimited AI Meeting Assistant plan increased its paid seat limit from 20 to 25.
  - before, 2025-05-30: "Up to 20 Paid Seats" [source](<https://web.archive.org/web/20250530060707/https://www.avoma.com/pricing>)
  - after, 2025-11-28: "Up to 25 Paid Seats" [source](<https://web.archive.org/web/20251128103244/https://www.avoma.com/pricing>)
- us-c058 (plans) The Startup plan increased its paid seat limit from 75 to 100.
  - before, 2025-05-30: "Up to 75 Paid Seats" [source](<https://web.archive.org/web/20250530060707/https://www.avoma.com/pricing>)
  - after, 2025-11-28: "Up to 100 Paid Seats" [source](<https://web.archive.org/web/20251128103244/https://www.avoma.com/pricing>)
- us-c059 (plans) The Organization plan lowered its minimum paid seat requirement from 20 to 10.
  - before, 2025-05-30: "Minimum 20 Paid Seats" [source](<https://web.archive.org/web/20250530060707/https://www.avoma.com/pricing>)
  - after, 2025-11-28: "Minimum 10 Paid Seats" [source](<https://web.archive.org/web/20251128103244/https://www.avoma.com/pricing>)

### Customer voice, counted by code

| Competitor | Source | Read | Counted | Positive / mixed / negative | Topics |
|---|---|---|---|---|---|
| Fireflies.ai | App Store (Fireflies: AI Note Taker, matched by domain) | 92 | 91 | 44 / 9 / 38 | ease of use 34 (4 at 1-2 stars); bugs 27 (20 at 1-2 stars); speed 26 (4 at 1-2 stars); support 19 (5 at 1-2 stars); privacy 10 (4 at 1-2 stars); other 10 (1 at 1-2 stars); missing features 8 (4 at 1-2 stars); price 7 (6 at 1-2 stars); integrations 1 (0 at 1-2 stars) |
| Fireflies.ai | Hacker News | 11 | 10 | 3 / 3 / 4 | ease of use 4; speed 4; price 2; missing features 2; privacy 2; other 2; support 1; integrations 1 |
| Otter.ai | App Store (Otter Transcribe Voice Notes, matched by domain) | 100 | 99 | 72 / 6 / 21 | ease of use 69 (3 at 1-2 stars); speed 53 (2 at 1-2 stars); other 21 (4 at 1-2 stars); price 18 (12 at 1-2 stars); support 10 (9 at 1-2 stars); missing features 7 (2 at 1-2 stars); bugs 4 (3 at 1-2 stars); integrations 2 (0 at 1-2 stars); privacy 1 (1 at 1-2 stars) |
| Otter.ai | Hacker News | 21 | 20 | 7 / 3 / 10 | privacy 8; support 6; ease of use 5; speed 5; price 3; other 3; missing features 1; bugs 1; integrations 1 |
| Gong | App Store (Gong.io, matched by domain) | 57 | 57 | 36 / 4 / 17 | ease of use 53 (10 at 1-2 stars); speed 38 (1 at 1-2 stars); missing features 10 (4 at 1-2 stars); bugs 6 (4 at 1-2 stars); support 5 (5 at 1-2 stars); privacy 1 (1 at 1-2 stars); other 1 (1 at 1-2 stars) |
| Gong | Hacker News | 30 | 5 | 2 / 0 / 3 | integrations 3; other 3; support 1; speed 1; privacy 1 |
| Chorus.ai | App Store (Chorus by ZoomInfo, matched by domain) | 19 | 19 | 3 / 1 / 15 | ease of use 15 (11 at 1-2 stars); bugs 8 (7 at 1-2 stars); support 5 (5 at 1-2 stars); missing features 4 (4 at 1-2 stars); speed 2 (2 at 1-2 stars); price 1 (1 at 1-2 stars) |
| Chorus.ai | Hacker News | 1 | 0 | 0 / 0 / 0 |  |
| Avoma | App Store (Avoma, matched by domain) | 5 | 5 | 2 / 0 / 3 | ease of use 3 (1 at 1-2 stars); bugs 2 (2 at 1-2 stars); speed 2 (1 at 1-2 stars); missing features 1 (1 at 1-2 stars); support 1 (1 at 1-2 stars); other 1 (0 at 1-2 stars) |

### Sources and limits

62 claims kept.

Claims dropped by the verifier:

- Fireflies.ai: "The Business plan now shows a price of $19, whereas before it had no price listed." (old quote not found)
- Otter.ai: "The Basic plan is free." (quote not found)
- Otter.ai: "The Pro plan costs $16.99 per user per month." (quote not found)
- Otter.ai: "The Business plan costs $30 per user per month." (quote not found)
- Otter.ai: "The Enterprise plan has custom pricing." (quote not found)
- Otter.ai: "There is a free plan available." (quote not found)
- Otter.ai: "The Basic plan now includes Basic AI Meeting Templates with transcription and summaries in multiple languages." (quote too short)
- Otter.ai: "An Advanced plan now includes Advanced AI Meeting Templates with shared custom vocabulary and speaker tagging." (quote too short)
- Otter.ai: "The offer note changed from "*Offer valid only with an India-issued credit card." to "+ Offer valid for first-time subscribers only."" (quote not found)
- Avoma: "The top‑tier Business plan price fell from $79 per user per month to $39 per recorder seat per month." (quote not found)

Changes set aside by code before the verifier:

- Otter.ai: "A minimum 100‑user license requirement was added to the pricing details." (both quotes stand in both copies)
- Otter.ai: "Pro plan price reduced from $16.99 per user per month to $8.33 per user per month." (both quotes stand in both copies)
- Otter.ai: "Business plan price reduced from $30 per user per month to $19.99 per user per month." (both quotes stand in both copies)
- Avoma: "The free tier changed from a sign‑up‑for‑free offer to a 14‑day free trial with no credit card required." (both quotes stand in both copies)

What could not be read or counted:

- Chorus.ai: the home page holds little text without JavaScript

## India: GST billing and invoicing apps

Idea: A GST billing and invoicing app for small shops and traders in India.

Read on 2026-12-06. Complete.

### Pass bars

| # | Pass bar | Result | Detail |
|---|---|---|---|
| 1 | At least 5 competitors whose domains answered | PASS | 7 of 8 proposed domains answered |
| 2 | At most 10% of claims dropped by the verifier; every kept claim's quote found | FAIL | 7 of 50 AI claims dropped (14.0%); 53 of 53 kept quotes found |
| 3 | History: dated changes with both quotes for at least 2 competitors, or a clear note that the pages did not change | PASS | 2 with dated changes, 0 with a note of no change |
| 4 | Customer voice: topic counts for at least 2 competitors | PASS | 4 competitors with counts, 4 of them with App Store reviews |
| 5 | At most 150,000 tokens and 25 minutes | PASS | 85,816 tokens, 9.0 minutes |
| 6 | Both sets have 10 lessons, each with at least 2 found citations, all passing the generic-phrase check | PASS | Set A: 10 of 10 lessons pass; Set B: 10 of 10 lessons pass |
| 7 | OWNER: rate both lesson sets and the competitor list | OWNER | See the lists below. At least 7 of 10 specific in the set we keep. |

### Competitors

| # | Name | Domain | Domain answered | Read | Why it competes |
|---|---|---|---|---|---|
| 1 | ClearTax GST | cleartax.in | yes | yes | Provides GST-compliant invoicing for Indian small businesses |
| 2 | Zoho Invoice | zoho.com | yes | yes | Offers cloud invoicing with GST support for Indian traders |
| 3 | Marg ERP | margerp.com | no: no answer within 10 seconds | no | ERP with GST billing tailored for retail shops |
| 4 | Tally.ERP 9 | tallysolutions.com | yes | yes | Widely used accounting software with GST invoicing features |
| 5 | ProfitBooks | profitbooks.com | yes | yes | Online accounting and GST invoicing for small Indian enterprises |
| 6 | Busy Accounting Software | busy.in | yes | yes | Cloud accounting with GST-compliant billing for merchants |
| 7 | Khatabook | khatabook.com | yes | no | Mobile app for invoicing and GST compliance for micro merchants |
| 8 | Instamojo Invoicing | instamojo.com | yes | no | Simple GST invoicing integrated with payment collection |

**Are at least 4 of the top 5 you would name here?** [ ] yes  [ ] no

### Lessons, Set A

1. (gap) Busy Accounting has 37 of 97 reviews citing missing features and 28 of 97 citing poor support, with 17 and 13 of those giving 1–2 stars respectively. A GST billing app that nails core invoicing and return filing without feature bloat would directly address the top complaints in this segment. [ ] specific  [ ] generic
   Rests on: in-c051, in-c052
2. (gap) Tally.ERP 9 has no free plan and removed its free one-year startup license from its pricing page. Offering a genuinely free tier for small shops doing under a certain invoice volume would be a clear differentiator against Tally in the low end. [ ] specific  [ ] generic
   Rests on: in-c022, in-c027
3. (gap) ClearTax GST's Basic plan at ₹2,499 and Premium at ₹3,799 are priced around ITR filing, not day-to-day shop billing. There is an open slot for a product focused purely on daily GST invoicing and return filing at a lower price point aimed at small traders. [ ] specific  [ ] generic
   Rests on: in-c002, in-c003
4. (gap) Busy Accounting's Mobile Accounting plan with complete GST costs ₹8,000 per 360 days while its non-GST version is ₹5,000, a ₹3,000 premium for GST features. The willingness to pay for GST compliance is proven, but the high absolute price leaves room for a cheaper mobile-first GST billing option for the smallest shops. [ ] specific  [ ] generic
   Rests on: in-c042, in-c041
5. (copy) Zoho Invoice lets users sign up for free and 55 of 100 App Store reviews praise ease of use with only 1 giving 1–2 stars. A free entry point paired with a simple, guided GST invoicing flow is a proven pattern in this market. [ ] specific  [ ] generic
   Rests on: in-c010, in-c011
6. (copy) Both Tally.ERP 9 and Busy Accounting offer self-serve purchase alongside a 'talk to sales' option for a demo. Small shops in India often prefer guided onboarding, so providing both a self-serve path and a human-assisted path is a smart acquisition strategy. [ ] specific  [ ] generic
   Rests on: in-c024, in-c045
7. (avoid) Busy Accounting has 23 of 97 reviews mentioning bugs (18 gave 1–2 stars) and 28 of 97 mentioning poor support (13 gave 1–2 stars). Shipping a buggy product with weak support will quickly lose small-shop users who have low tolerance for friction and no IT staff to troubleshoot. [ ] specific  [ ] generic
   Rests on: in-c053, in-c052
8. (avoid) Tally.ERP 9 raised its 1-month plan from ₹285 to ₹750 and its 12-month plan from an effective ₹300/month to ₹9,000/year within a single year. Aggressive price hikes on existing users create churn and negative word-of-mouth in a market where small shops switch tools easily. [ ] specific  [ ] generic
   Rests on: in-c029, in-c031
9. (pitch) Suggested pitch: 'Free GST billing for your shop — create invoices, file returns, and track sales in minutes, no accountant needed.' [ ] specific  [ ] generic
   Rests on: in-c010, in-c036
10. (price) Suggested price: a free tier for up to 10 invoices per month, then ₹499/month (₹4,999/year) for unlimited GST invoicing. This sits below ClearTax's ₹2,499 entry, below Busy's ₹8,000/360-day GST plan, and below Tally's ₹750/month, targeting the small-shop segment that finds current options too expensive. [ ] specific  [ ] generic
   Rests on: in-c002, in-c042, in-c016

### Lessons, Set B

1. (gap) Many small shops lack a truly free, forever-available tier; TallyERP 9 has no free plan and only a limited trial, while Busy offers a free plan but charges for basic GST features. [ ] specific  [ ] generic
   Rests on: in-c022, in-c023, in-c043
2. (gap) Current competitors charge high entry prices for GST-enabled plans (Busy Basic ₹11,000, ClearTax Basic ₹2,499), leaving a price-sensitive segment underserved. [ ] specific  [ ] generic
   Rests on: in-c039, in-c002
3. (gap) Provide a dedicated GST-only plan at a lower price point, unlike Busy's non-GST plan at ₹5,000 which separates GST users from the main offering. [ ] specific  [ ] generic
   Rests on: in-c049, in-c040
4. (copy) Adopt a simple monthly pricing model like TallyPrime Silver Single User at ₹750 per month to attract price-conscious users. [ ] specific  [ ] generic
   Rests on: in-c016, in-c018
5. (copy) Offer a 15-day free trial similar to Busy Accounting's trial to lower friction for first-time adopters. [ ] specific  [ ] generic
   Rests on: in-c044, in-c023
6. (copy) Include self-serve sign-up like ClearTax and Busy to streamline onboarding. [ ] specific  [ ] generic
   Rests on: in-c005, in-c045
7. (avoid) Steer clear of steep multi-user pricing such as TallyPrime Gold Multi User at ₹27,000 per year which may deter small traders. [ ] specific  [ ] generic
   Rests on: in-c021, in-c019
8. (avoid) Do not replicate the confusing discount reductions seen in Tally's Affordable Plan (discount cut from 10% to 5%), which can erode trust. [ ] specific  [ ] generic
   Rests on: in-c033, in-c032
9. (pitch) A suggestion: "Simple GST billing for India's small shops – affordable, fast, and free to start." [ ] specific  [ ] generic
   Rests on: in-c001, in-c010
10. (price) Suggested price: ₹799 per month (a modest premium over Tally's ₹750 plan, positioned below Busy's ₹1,100 monthly equivalent). [ ] specific  [ ] generic
   Rests on: in-c016, in-c039

### The claims the lessons rest on

| Id | Competitor | Claim | Quote | Source |
|---|---|---|---|---|
| in-c001 | ClearTax GST | ClearTax is fast, safe and easy for ITR E-Filing. | "ClearTax is fast, safe and easy for ITR E-Filing." | [source](<https://cleartax.in/>) |
| in-c002 | ClearTax GST | The Basic plan costs ₹2,499. | "Basic ₹5,000 ₹2,499" | [source](<https://cleartax.in/>) |
| in-c003 | ClearTax GST | The Premium plan costs ₹3,799. | "Premium ₹7,598 ₹3,799" | [source](<https://cleartax.in/>) |
| in-c005 | ClearTax GST | Users can sign up and pay for services online. | "Login to File Income Tax Returns (ITR) for FY 2025-26 (AY 2026-27) online." | [source](<https://cleartax.in/>) |
| in-c010 | Zoho Invoice | Users can sign up for free on the platform. | "Kostenlos Anmelden" | [source](<https://www.zoho.com/de/?sredirect=true>) |
| in-c011 | Zoho Invoice | 55 of 100 tagged App Store reviews of Zoho Invoice mention ease of use; 1 of those gave 1 or 2 stars. | "Not useful at all as I do not have the same experience as Quickbooks and the functionality and use is very complex and not suitable to single use owner. Regret taking this product." | [source](<https://apps.apple.com/in/app/id710446064?see-all=reviews#review-10565717178>) |
| in-c016 | Tally.ERP 9 | The TallyPrime Silver Single User plan costs 750 INR per month. | "1 Month ₹ 750" | [source](<https://tallysolutions.com/buy-tally/>) |
| in-c018 | Tally.ERP 9 | The TallyPrime Silver Single User plan costs 9,000 INR for twelve months. | "12 Month ₹ 9,000" | [source](<https://tallysolutions.com/buy-tally/>) |
| in-c019 | Tally.ERP 9 | The TallyPrime Gold Multi User plan costs 2,250 INR per month. | "1 Month ₹ 2,250" | [source](<https://tallysolutions.com/buy-tally/>) |
| in-c021 | Tally.ERP 9 | The TallyPrime Gold Multi User plan costs 27,000 INR for twelve months. | "12 Month ₹ 27,000" | [source](<https://tallysolutions.com/buy-tally/>) |
| in-c022 | Tally.ERP 9 | There is no free plan available. | "No. All plans come with a complete range of features." | [source](<https://tallysolutions.com/buy-tally/>) |
| in-c023 | Tally.ERP 9 | A free trial is available for the software. | "Take a Free Trial" | [source](<https://tallysolutions.com/>) |
| in-c024 | Tally.ERP 9 | The product offers both self-service purchase options and the option to talk to sales. | "Take a Free Trial Buy Now" | [source](<https://tallysolutions.com/>) |
| in-c027 | Tally.ERP 9 | The free one‑year Tally license for startups was removed from the pricing page. | "Start small or go big with flexible plans starting at ₹750" | [source](<https://web.archive.org/web/20250610191134/https://tallysolutions.com/buy-tally/>) |
| in-c029 | Tally.ERP 9 | The 1‑month plan price increased from ₹285 to ₹750. | "1 Month ₹ 750" | [source](<https://web.archive.org/web/20251207094135/https://tallysolutions.com/buy-tally/>) |
| in-c031 | Tally.ERP 9 | The 12‑month plan price increased from ₹300 (₹285 discounted) to ₹9,000 (₹8,100 discounted). | "12 Month ₹ 9,000 ₹ 8,100" | [source](<https://web.archive.org/web/20251207094135/https://tallysolutions.com/buy-tally/>) |
| in-c032 | Tally.ERP 9 | The one‑time purchase price increased from ₹285 to ₹22,500. | "₹ 22,500" | [source](<https://web.archive.org/web/20251207094135/https://tallysolutions.com/buy-tally/>) |
| in-c033 | Tally.ERP 9 | The discount on the Affordable Plan changed from a flat 10% off to a flat 5% off. | "Affordable Plan - Flat 5% off" | [source](<https://tallysolutions.com/buy-tally/>) |
| in-c036 | Busy Accounting Software | The software is designed for MSMEs and small to medium-sized businesses in India. | "BUSY is India's trusted accounting & GST billing software for MSMEs." | [source](<https://busy.in/>) |
| in-c039 | Busy Accounting Software | The Basic plan costs 11,000 Indian Rupees and is for non-GST businesses. | "Billing, Accounting for Non-GST Business ₹11,000" | [source](<https://busy.in/pricing/>) |
| in-c040 | Busy Accounting Software | The Smart plan costs 16,500 Indian Rupees and includes complete GST features. | "Billing, Accounting & Complete GST ₹16,500" | [source](<https://busy.in/pricing/>) |
| in-c041 | Busy Accounting Software | The Mobile Accounting plan for non-GST businesses costs 5,000 Indian Rupees per 360 days. | "Billing, Accounting for Non-GST Business ₹5,000/360 days" | [source](<https://busy.in/pricing/>) |
| in-c042 | Busy Accounting Software | The Mobile Accounting plan with complete GST costs 8,000 Indian Rupees per 360 days. | "Billing, Accounting & Complete GST ₹8,000/360 days" | [source](<https://busy.in/pricing/>) |
| in-c043 | Busy Accounting Software | There is a free plan available. | "100% Free Billing & Accounting Free" | [source](<https://busy.in/pricing/>) |
| in-c044 | Busy Accounting Software | A free trial is available for 15 days. | "Try BUSY free for 15 days." | [source](<https://busy.in/>) |
| in-c045 | Busy Accounting Software | The product offers both self-serve sign-up and the option to talk to sales for a demo. | "Start Free Trial arrow_forward" | [source](<https://busy.in/>) |
| in-c049 | Busy Accounting Software | A new non‑GST business plan was added at ₹5,000 per 360 days. | "Billing, Accounting for Non-GST Business ₹5,000/360 days" | [source](<https://busy.in/pricing/>) |
| in-c051 | Busy Accounting Software | 37 of 97 tagged App Store reviews of Busy Accounting Software mention missing features; 17 of those gave 1 or 2 stars. | "There is no way to enter journal voucher." | [source](<https://apps.apple.com/in/app/id1662346018?see-all=reviews#review-14815588653>) |
| in-c052 | Busy Accounting Software | 28 of 97 tagged App Store reviews of Busy Accounting Software mention support; 13 of those gave 1 or 2 stars. | "There are lots of bugs and unresolved problem.. if you send your problem to the assigned rm they will call you after 24hr and many issues are still unsolved… total waste of money" | [source](<https://apps.apple.com/in/app/id1662346018?see-all=reviews#review-14861109191>) |
| in-c053 | Busy Accounting Software | 23 of 97 tagged App Store reviews of Busy Accounting Software mention bugs; 18 of those gave 1 or 2 stars. | "There are lots of bugs and unresolved problem.. if you send your problem to the assigned rm they will call you after 24hr and many issues are still unsolved… total waste of money" | [source](<https://apps.apple.com/in/app/id1662346018?see-all=reviews#review-14861109191>) |

### History of the pricing pages

**ClearTax GST**: no pricing page found

**Zoho Invoice**: no pricing page found

**Tally.ERP 9**: changed (copies compared: 2024-12-10, 2025-06-10, 2025-12-07, 2026-06-23, 2026-12-06)
- in-c025 (price) The yearly price for the single‑user edition changed from INR 9,000 / year (+18% GST) to a monthly price of ₹285 (+18% GST) with an effective price of ₹1,000 / month.
  - before, 2024-12-10: "INR 9,000/year (Per Year) +18% GST (INR 1620)" [source](<https://web.archive.org/web/20241210014946/https://tallysolutions.com/buy-tally/>)
  - after, 2025-06-10: "1 Month ₹ 285 +18% GST Effective Price ₹1000/Month" [source](<https://web.archive.org/web/20250610191134/https://tallysolutions.com/buy-tally/>)
- in-c026 (plans) A multi‑user plan was introduced, adding a "Multi User" option alongside the existing "Single User" plan.
  - before, 2024-12-10: "Single user edition" [source](<https://web.archive.org/web/20241210014946/https://tallysolutions.com/buy-tally/>)
  - after, 2025-06-10: "Single User Multi User" [source](<https://web.archive.org/web/20250610191134/https://tallysolutions.com/buy-tally/>)
- in-c027 (free_tier) The free one‑year Tally license for startups was removed from the pricing page.
  - before, 2024-12-10: "Get a free one-year Tally license for your startup" [source](<https://web.archive.org/web/20241210014946/https://tallysolutions.com/buy-tally/>)
  - after, 2025-06-10: "Start small or go big with flexible plans starting at ₹750" [source](<https://web.archive.org/web/20250610191134/https://tallysolutions.com/buy-tally/>)
- in-c028 (price) The 12‑month price changed from INR 27,000 / year (+18% GST) to a monthly price of ₹300 (+18% GST) with an effective price of ₹800 / month.
  - before, 2024-12-10: "INR 27,000/year (Per Year) +18% GST (INR 1620)" [source](<https://web.archive.org/web/20241210014946/https://tallysolutions.com/buy-tally/>)
  - after, 2025-06-10: "12 Month ₹ 300 ₹ 285 +18% GST Effective Price ₹800/Month" [source](<https://web.archive.org/web/20250610191134/https://tallysolutions.com/buy-tally/>)
- in-c029 (price) The 1‑month plan price increased from ₹285 to ₹750.
  - before, 2025-06-10: "1 Month ₹ 285" [source](<https://web.archive.org/web/20250610191134/https://tallysolutions.com/buy-tally/>)
  - after, 2025-12-07: "1 Month ₹ 750" [source](<https://web.archive.org/web/20251207094135/https://tallysolutions.com/buy-tally/>)
- in-c030 (price) The 3‑month plan price increased from ₹300 (₹285 discounted) to ₹2,250 (₹2,138 discounted).
  - before, 2025-06-10: "3 Month ₹ 300 ₹ 285" [source](<https://web.archive.org/web/20250610191134/https://tallysolutions.com/buy-tally/>)
  - after, 2025-12-07: "3 Month ₹ 2,250 ₹ 2,138" [source](<https://web.archive.org/web/20251207094135/https://tallysolutions.com/buy-tally/>)
- in-c031 (price) The 12‑month plan price increased from ₹300 (₹285 discounted) to ₹9,000 (₹8,100 discounted).
  - before, 2025-06-10: "12 Month ₹ 300 ₹ 285" [source](<https://web.archive.org/web/20250610191134/https://tallysolutions.com/buy-tally/>)
  - after, 2025-12-07: "12 Month ₹ 9,000 ₹ 8,100" [source](<https://web.archive.org/web/20251207094135/https://tallysolutions.com/buy-tally/>)
- in-c032 (price) The one‑time purchase price increased from ₹285 to ₹22,500.
  - before, 2025-06-10: "₹ 285" [source](<https://web.archive.org/web/20250610191134/https://tallysolutions.com/buy-tally/>)
  - after, 2025-12-07: "₹ 22,500" [source](<https://web.archive.org/web/20251207094135/https://tallysolutions.com/buy-tally/>)
- in-c033 (plans) The discount on the Affordable Plan changed from a flat 10% off to a flat 5% off.
  - before, 2026-06-23: "Popular plan - Flat 10% off" [source](<https://web.archive.org/web/20260623053311/https://tallysolutions.com/buy-tally/>)
  - after, 2026-12-06: "Affordable Plan - Flat 5% off" [source](<https://tallysolutions.com/buy-tally/>)

**ProfitBooks**: no pricing page found

**Busy Accounting Software**: changed (copies compared: 2024-12-03, 2025-05-14, 2025-12-18, 2026-06-08, 2026-12-06)
- in-c046 (headline) The headline changed from "BUSY Desktop Plans & Pricing" to "BUSY Plans & Pricing".
  - before, 2024-12-03: "BUSY Desktop Plans & Pricing" [source](<https://web.archive.org/web/20241203083441/https://busy.in/pricing/>)
  - after, 2025-05-14: "BUSY Plans & Pricing" [source](<https://web.archive.org/web/20250514174106/https://busy.in/pricing/>)
- in-c047 (price) The price of the Basic plan increased from ₹9,999 to ₹11,000.
  - before, 2025-12-18: "₹9,999" [source](<https://web.archive.org/web/20251218013127/https://busy.in/pricing/>)
  - after, 2026-06-08: "₹11,000" [source](<https://web.archive.org/web/20260608101101/https://busy.in/pricing/>)
- in-c048 (free_tier) The free offering changed from a permanently free version to a 15‑day free trial.
  - before, 2026-06-08: "100% free accounting software with essential features for small shops." [source](<https://web.archive.org/web/20260608101101/https://busy.in/pricing/>)
  - after, 2026-12-06: "Try BUSY free for 15 days." [source](<https://busy.in/pricing/>)
- in-c049 (plans) A new non‑GST business plan was added at ₹5,000 per 360 days.
  - before, 2026-06-08: "The cost of BUSY Blue Edition for a single user is ₹5,000 in New Delhi." [source](<https://web.archive.org/web/20260608101101/https://busy.in/pricing/>)
  - after, 2026-12-06: "Billing, Accounting for Non-GST Business ₹5,000/360 days" [source](<https://busy.in/pricing/>)
- in-c050 (plans) An additional plan priced at ₹12,000 per 360 days was added.
  - before, 2026-06-08: "Enterprise" [source](<https://web.archive.org/web/20260608101101/https://busy.in/pricing/>)
  - after, 2026-12-06: "₹12,000/360 days" [source](<https://busy.in/pricing/>)

### Customer voice, counted by code

| Competitor | Source | Read | Counted | Positive / mixed / negative | Topics |
|---|---|---|---|---|---|
| ClearTax GST | App Store (ClearPro, matched by domain) | 11 | 11 | 5 / 0 / 6 | bugs 6 (5 at 1-2 stars); ease of use 5 (0 at 1-2 stars) |
| ClearTax GST | Hacker News | 3 | 0 | 0 / 0 / 0 |  |
| Zoho Invoice | App Store (Accounting App - Zoho Books, matched by domain) | 100 | 100 | 74 / 5 / 21 | ease of use 55 (1 at 1-2 stars); missing features 15 (5 at 1-2 stars); speed 15 (1 at 1-2 stars); other 15 (0 at 1-2 stars); bugs 14 (9 at 1-2 stars); support 11 (6 at 1-2 stars); price 8 (2 at 1-2 stars); integrations 2 (0 at 1-2 stars); privacy 1 (0 at 1-2 stars) |
| Zoho Invoice | Hacker News | 20 | 3 | 2 / 0 / 1 | price 1; ease of use 1; missing features 1; integrations 1; other 1 |
| Tally.ERP 9 | App Store (TallyIra, matched by domain) | 5 | 5 | 4 / 0 / 1 | ease of use 2 (0 at 1-2 stars); speed 2 (0 at 1-2 stars); bugs 1 (0 at 1-2 stars) |
| Tally.ERP 9 | Hacker News | 2 | 2 | 0 / 2 / 0 | other 2 |
| Busy Accounting Software | App Store (Busy: GST Billing & Accounting, matched by domain) | 97 | 97 | 29 / 19 / 49 | missing features 37 (17 at 1-2 stars); support 28 (13 at 1-2 stars); bugs 23 (18 at 1-2 stars); ease of use 17 (0 at 1-2 stars); other 15 (4 at 1-2 stars); speed 11 (6 at 1-2 stars); price 2 (2 at 1-2 stars); integrations 1 (0 at 1-2 stars); privacy 1 (1 at 1-2 stars) |

### Sources and limits

53 claims kept.

Claims dropped by the verifier:

- ClearTax GST: "The Year-Round Peace of mind plan costs ₹14,999." (quote not found)
- Busy Accounting Software: "The Power plan costs 22,000 Indian Rupees and is tailored for large enterprises." (quote not found)
- Busy Accounting Software: "The BASIC plan description was updated, replacing "Effortlessly manages large data volumes" with "Easily manage multiple branches/ offices online and offline" in the STANDARD plan." (old quote not found)
- Busy Accounting Software: "A free tier was added, offering Express as 100% free accounting software for small businesses." (quote too short)
- Busy Accounting Software: "Two new paid plans, Blue and Saffron, were introduced with basic and GST‑specific features respectively." (quote too short)
- Busy Accounting Software: "The Saffron plan was added, providing GST specific features along with accounting, invoicing and inventory." (quote too short)
- Busy Accounting Software: "A new complete GST plan was introduced at ₹8,000 per 360 days." (quote not found)

Changes set aside by code before the verifier:

- Tally.ERP 9: "The headline changed from a generic visitor count to a description of flexible plans starting at ₹750." (both quotes stand in both copies)
- Tally.ERP 9: "The Budget friendly plan price was reduced from 2025 per month to 675 per month." (both quotes stand in both copies)

What could not be read or counted:

- ClearTax GST: no pricing page found
- Zoho Invoice: no pricing page found
- ProfitBooks: home page read from the web archive: its robots.txt asks us not to read it
- ProfitBooks: no pricing page found
- ProfitBooks: App Store reviews: the app has no reviews in the IN store

## Tokens and time

| Tokens: total (prompt + answer, calls) | us | in | both |
|---|---|---|---|
| openai/gpt-oss-120b | 48,085 (37,831 + 10,254, 37 calls) | 35,138 (26,566 + 8,572, 21 calls) | 83,223 (64,397 + 18,826, 58 calls) |
| openai/gpt-oss-20b | 27,284 (18,370 + 8,914, 19 calls) | 17,468 (10,806 + 6,662, 14 calls) | 44,752 (29,176 + 15,576, 33 calls) |
| qwen/qwen3.8-27b | 36,509 (25,906 + 10,603, 12 calls) | 33,210 (22,041 + 11,169, 12 calls) | 69,719 (47,947 + 21,772, 24 calls) |
| all models | 111,878 (82,107 + 29,771, 68 calls) | 85,816 (59,413 + 26,403, 47 calls) | 197,694 (141,520 + 56,174, 115 calls) |
| minutes of running | 9.2 | 9.0 | 18.2 |

