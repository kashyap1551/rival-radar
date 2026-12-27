# Scorecard

Measured on 27 December 2026 on the production build (port 3300), on one computer, with no network call and no AI. "Before" is `rr-66-hero` (669607f), untouched. Who measured: the builder (an AI), with scripts and by looking at pictures. No person tested the site.

| Bar | Target | Before | After |
|---|---|---|---|
| Problems that are big or stop a person (3 and 4), after the second walk | 0 | Counted in part 2: see `docs/rounds/RR-68-issues.md` | |
| Accessibility scan (axe), every page and state reached | 0 findings | 1 in 182 scans: low contrast on a link while its proof is open (computer, light). The browser tests' own 190 scans: 0 | |
| By hand: keyboard order, focus visible and not hidden | yes | Yes on the 12 pages walked with Tab | |
| By hand: text at 200% | yes | No: on a phone the home and start pages scroll sideways by 87 px, plans by 45 px, and the words of one link on the home page are cut | |
| By hand: buttons at least 24 px, main ones 44 px on a phone | yes | 24 px: yes. 44 px: no, the main buttons are 40 px high and Menu is 42 px | |
| By hand: less motion when asked | yes | Yes: nothing moves | |
| Widths 320, 390, 768, 1280, 1920 | nothing sticks out or overlaps, no large hole | At 320 px "5 competitors" runs 7 px over its box on all three samples. At 1920 px the lower half of the brief is centred while the upper half is left | |
| Speed: home | 2.5 s, 0.1, 200 ms | 0.88 s, 0.000, 32 ms | |
| Speed: sample list | same | 0.81 s, 0.000, 32 ms | |
| Speed: the US sample report | same | **2.94 s, 0.215**, 112 ms: fails the first two | |
| Speed: start and plans | same | 0.82 s and 0.80 s, 0.000, 40 ms | |
| Console errors or warnings on any walk | 0 | 0, apart from the browser's own line for the wrong address that one walk typed on purpose | |
| States with a clear sentence and a next step | all | Measured in part 3 | |
| Security headers (content policy, no framing, no sniffing, referrer) | all yes, each tested | None of the four is sent | |
| Limits on size and number of requests | yes, tested | Size: yes, but only when the sender says the length. Number: on most steps; proposing competitors has only the day's total | |
| No key in the browser's files | yes, tested | Yes (bundle scan, 180 files) | |
| Strangers' text never shown as HTML | yes, tested | Yes by reading the code (the one raw HTML is the site's own theme script); no test of its own | |
| Title and description on every page, shared-link picture, icon, useful 404 | all yes | All yes | |
| The privacy words and what really leaves the device | the same | **Not the same.** The browser sends nothing anywhere but to the site. The server's side: the card names Groq and Anthropic, and does not say that words from the idea also go to Apple's App Store search, or to a search company (Tavily) where its key is set | |
| Statements on the site and in the README without a source | 0 | 0 found (the README's price counts checked against the three samples) | |

Speed is the middle of 5 tries on a phone-sized screen with the processor slowed 4 times on slow 4G. The limits (2.5 s, 0.1, 200 ms) are Google's for "good"; this is one computer, not real visitors.

The complete checks before any change: type check, lint (0 errors, 0 warnings), 1,888 unit tests, build and bundle scan passed; 443 browser tests passed and 49 were skipped on purpose.
