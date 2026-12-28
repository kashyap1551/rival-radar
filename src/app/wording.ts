import { agree, noun } from "../lib/text/count";
import type { SourceKind } from "../lib/report/sourceKinds";

// Every sentence a user sees on a page. A sentence is DRAFT until it is approved, and is listed in docs/WORDS-TO-APPROVE.md until then; the comment above a block says who approved it and when.
// Plain English, sentence case, no emoji.

export const UI = {
  title: "Rival Radar",
  subheading:
    "Describe your startup idea. Get a market report built on evidence: who your competitors are, how they price, what they promise, how they sell, and what their customers love and hate. Every line shows the quote it comes from.",
  startLink: "Start a report",
} as const;

// Approved by the reviewer, 2026-12-07 (RR-06, approved in RR-07, with two edits to the plans page): the home page, the plans page and the sample reports.
export const HOME = {
  headline: "Know who you are up against before you build.",
  lead: "Describe your idea, and Rival Radar reads your competitors' websites, how their prices have moved and what their customers say, then shows the words behind every claim.",
  freeBrief: "Start a free brief",
  sample: "Read a sample report",
  fullTitle: "Have an access code?",
  // RR-63, approved by the reviewer (an AI), at the owner's request, 17 Dec 2026: the sentence about where the access code is now stands apart (ACCESS_CODE_WHERE), after this one.
  fullHelp: "With the access code you get a full report on 5 to 8 competitors, with reviews, comments, their offer and who they are hiring.",
  // RR-66 (UX-1), approved by the reviewer (an AI), at the owner's request, 17 Dec 2026: the one note under the home page's three buttons, the header's name for the way to the code box, and the one line of
  // other links under the note. The note's last sentence is the sentence of ACCESS_CODE_WHERE, with "A full report" in front of its first words, as the owner wrote it.
  heroNote: "A free brief (three competitors) and the sample reports need no code. A full report needs an access code. Ask for one at contact@chinmaykashyap.com.",
  enterCode: "Enter access code",
  github: "GitHub",
  githubHref: "https://github.com/kashyap1551/rival-radar",
  codeLabel: "Access code",
  fullSubmit: "Start a full report",
  codeMissing: "Enter your access code, or start a free brief.",
  plans: "See the plans",
  // Approved by the owner, 2026-12-09 (RR-16, approved in RR-23): the name of the header's links, read out by a screen reader, and what the picture of a sample brief shows.
  nav: "Site",
  pictureAlt: "A sample report: its one-line answer, a row of numbers and a list of what changed.",
} as const;

// Approved by the owner, 2026-12-09 (RR-19, part C, approved in RR-23): the words that the "Operator" look adds to the home page. The headline, the lead, the buttons and their help are the approved words above. Every name,
// number and change beside these words comes from a saved sample (src/lib/home/facts.ts).
export const HOME_LOOK = {
  eyebrow: "Competitor intelligence",
  reads: "Reads",
  readKinds: {
    home: "Home pages",
    product: "Product pages",
    pricing: "Pricing pages",
    earlier_copy: "Web archive copies",
    careers: "Open roles",
    appstore: "App Store reviews",
    hn: "Hacker News comments",
  } satisfies Record<SourceKind, string>,
  briefStatus: "Sample report",
  // RR-31: the label on the picture of a sample report, which is a link to it.
  openSample: "Open this sample report",
  // RR-31: the same count as the "sources" card of a report, in the card's own words (`ANSWER_VIEW.madeOf`): pages and copies.
  pagesRead: (n: number) => `${n} ${n === 1 ? "page or copy" : "pages and copies"} read`,
  catches: "What it catches",
  priceLabel: "Price changes",
  priceTitle: (name: string) => `${name} changed a price`,
  before: "Before",
  after: "After",
  source: "Source",
  offerLabel: "Offers left out",
  offerNote: "Left out, and said so",
  honestLabel: "Honest labels",
  honestTitle: "Labels say what they rest on",
  readyEyebrow: "Ready when you are",
  readyTitle: "See who you are up against",
} as const;

// RR-61, approved by the reviewer (an AI), at the owner's request, 16 Dec 2026: the footer of every page. It replaces the home page's "Rival Radar is a portfolio project by Chinmay Ramesh Kashyap".
// RR-63, approved by the reviewer (an AI), at the owner's request, 17 Dec 2026: the one sentence that says where the access code is. Every field and every mention of the code shows it exactly (AccessCodeWhere.tsx).
// RR-66 (UX-1), approved by the reviewer (an AI), at the owner's request, 17 Dec 2026: it no longer names a CV. It reads as it is written here, in every product.
export const ACCESS_CODE_WHERE = "Needs an access code. Ask for one at contact@chinmaykashyap.com.";

export const FOOTER = {
  // RR-63, approved by the reviewer (an AI), at the owner's request, 17 Dec 2026: the line under the footer's, on every page, and once under the two buttons of the home page.
  building: "Still being built: this is an early version, and more features are on the way.",
  by: "Built by Chinmay Kashyap",
  link: "Read the case study",
  href: "https://chinmaykashyap.com/work/rival-radar/case-study",
  // DRAFT (RR-71): a way to say that something is wrong, on every page, and the way to what is kept and sent.
  wrong: "Something here is wrong? Write to contact@chinmaykashyap.com.",
  privacy: "What is kept and sent",
} as const;

// DRAFT (RR-71): the page that says what stays in the browser and what leaves the device. Each line is read from the code (docs/rounds/RR-71.md says where).
export const PRIVACY = {
  title: "What is kept and what is sent",
  keptTitle: "Kept in your browser",
  kept: [
    "Your reports, and the notes you add to battlecards. There is no account, and the site has no database.",
    "Your choice of light or dark.",
    "Not your access code: it stays in the open page only, and closing or reloading the page forgets it.",
  ],
  sentTitle: "Sent when you make a report",
  sent: [
    "Your idea and the companies you confirm go to this site’s server, which passes what each step needs to the services below.",
    "The server reads the public pages of those companies, the web archive’s copies of them, their job boards, the Apple App Store and Hacker News.",
    "To find competitors, short search words the AI writes from your idea go to the Apple App Store, and the start of your idea may go to Tavily, a search service.",
  ],
  serverTitle: "On the server",
  server: [
    "It keeps no copy of your idea or your report.",
    "For a short time, in memory, it holds the address a request comes from, to limit how often one visitor can ask, and some public pages it has read.",
    "Its own log says which AI model ran and how long it took, not what you wrote. The company that hosts the site keeps its own records of requests.",
  ],
  none: "The site sets no cookies and has no tracking.",
  openFile: "A report you open from a file, and every sample report, is read in your browser and sends nothing to an AI.",
} as const;

// The frame of every page but the home page (RR-16, part B.2). The three places are named in the round file; "Main" and "Menu", read out by a screen reader, were approved by the owner, 2026-12-09 (RR-23).
// RR-18: "Light", "Dark" and "System" are named in the round file; "Theme", read out by a screen reader, was approved by the owner, 2026-12-09 (RR-23). The two sentences of the card beside a report were approved by the owner,
// 2026-12-08 (RR-18, approved in RR-19).
export const FRAME = {
  // RR-53, approved by the reviewer (an AI), at the owner's request, 16 Dec 2026 (row 382): "report" is the word for what is made, as the page's title says ("Start a report"). "Brief" is kept for the free one ("Start a free brief") and for the first part of a report.
  newReport: "New report",
  samples: "Sample reports",
  plans: "Plans",
  nav: "Main",
  menu: "Menu",
  theme: "Theme",
  themes: { light: "Light", dark: "Dark", system: "System" },
  sourceTitle: "Every claim has a source",
  sourceNote: "Open a claim to see the words it rests on, the page and the day it was read.",
} as const;

// Approved by the owner, 2026-12-09 (RR-11, part C5, approved in RR-23): the 404 page and the general error page. Plain words, no cause shown: a visitor never sees an error message or a stack trace.
export const ERROR_PAGES = {
  notFoundTitle: "This page was not found",
  notFoundBody: "The address may have a typing mistake, or the page may have moved. The sample reports are still here.",
  errorTitle: "Something went wrong",
  errorBody: "This page could not be shown. You can try again, or open a sample report, which needs no AI and no work on the server.",
  retry: "Try again",
  samples: "Open a sample report",
  home: "Go to the home page",
} as const;

export const PLANS = {
  title: "Plans",
  // DRAFT (RR-71): the free brief works today, so it is not marked as planned.
  intro: "The free brief works today. The paid plans are planned: nothing can be bought yet, and no payment is taken.",
  planned: "Planned",
  today: "Works today",
  plans: [
    { id: "free", name: "Free brief", price: "Free", points: ["3 competitors", "Their websites today, and how those changed over the last year", "No reviews or comments", "Open to anyone, while the day's free capacity lasts"] },
    { id: "full", name: "Full report", price: "$29 once", points: ["5 to 8 competitors", "Everything in the free brief", "App Store reviews and Hacker News comments, counted by code", "Their offer, how they sell and who they are hiring", "Lessons for you, each with the evidence it rests on"] },
    { id: "radar", name: "Radar", price: "$49 a month", points: ["Everything in the full report", "A weekly re-check of the same competitors", "What changed this week, with the words before and after"] },
  ],
  note: "Planned prices may change before anything is sold.",
  start: "Start a free brief",
  samples: "Read a sample report",
} as const;

export const SAMPLES_VIEW = {
  title: "Sample reports",
  intro: "Three finished reports on real markets. They are read-only: opening one uses no AI and starts no work on the server.",
  read: "Read this sample report",
  countries: (names: string) => `Countries: ${names}`,
  loading: "Opening the sample",
  notPublished: "This sample is not published yet.",
  broken: "This sample could not be opened.",
  banner: (date: string) => `This is a sample report, made on ${date}. It is not updated.`,
  // DRAFT (RR-71): said when the pages were not all read on the day the report was made.
  readBetween: (from: string, to: string) => `Its pages were read from ${from} to ${to}.`,
  // DRAFT (RR-73): a page read after the day the report was made.
  readLater: (to: string) => `Some pages were added to it later and read up to ${to}.`,
  all: "All sample reports",
  start: "Start your own free brief",
} as const;

export const START = {
  title: "Start a report",
  intro: "Describe your idea and pick the countries you want to sell in. We propose competitors, and you confirm them before anything else is read.",
  ideaLabel: "Your idea",
  // RR-53, approved by the reviewer (an AI), at the owner's request, 16 Dec 2026 (row 381): an example, so that a first-time visitor sees what a good idea looks like (RR-51 walk, entry 7).
  ideaHelp: "Between 20 and 600 characters. For example: an app that turns sales calls into meeting notes and follow-up emails.",
  ideaCount: (n: number) => `${n} of 600 characters`,
  countriesLegend: "Countries",
  countriesHelp: "Pick at least one.",
  codeLabel: "Access code (optional)",
  // RR-63, approved by the reviewer (an AI), at the owner's request, 17 Dec 2026: the sentence about where the access code is now stands apart (ACCESS_CODE_WHERE), after this one.
  codeHelp: "With the access code you get a full report on 5 to 8 competitors. Without it you get a free brief on 3 competitors.",
  submit: "Find competitors",
  starting: "Starting",
  continueTitle: "Your reports",
  // DRAFT (RR-73): finished reports are kept too.
  continueIntro: "Your reports, finished or not, are kept in this browser. Open one to read it or carry on.",
  openReport: (idea: string) => `Open the report: ${idea}`,
  noStorage: "This browser cannot keep reports. Progress is lost when you close this tab.",
  // DRAFT (RR-71)
  unreadableSaved: (n: number) => `${n === 1 ? "One saved report is damaged and is" : `${n} saved reports are damaged and are`} left out.`,
  // DRAFT (RR-25, part D): the start page when the report could not be saved in this browser.
  saveFailed: "We could not save your report in this browser, so nothing was started. Try again. If it keeps happening, free some space or try another browser.",
} as const;

export const RUN = {
  title: "Your report",
  loading: "Opening your report",
  missingTitle: "This report is not on this device",
  missing: "Reports are kept in the browser they were started in. Start a new one.",
  startNew: "Start a new report",
  ideaLabel: "Your idea",
  full: "Full report",
  brief: "Free brief",
  progress: "Progress",
  // DRAFT (RR-71): a count of the AI's work, which a founder could read as a charge.
  tokens: (used: number, cap: number) => `AI tokens used: ${used.toLocaleString("en-US")} of ${cap.toLocaleString("en-US")}. You are not charged.`,
  sources: (n: number) => `Sources read: ${n}`,
  stepTokens: (n: number) => `Tokens used: ${n.toLocaleString("en-US")}`,
  showSources: "Show the sources",
  nothingMoreBuilt: "The steps that are built are done. The rest is not built yet.",
  // Approved by the reviewer, 2026-12-06 (RR-05, approved in RR-06)
  ready: "Your report is ready.",
  openedFromFile: "This report was opened from a saved file. Nothing in it was read or asked again.",
  progressNote: "How the report was made",
  evidenceNote: "What each step found, in detail",
  needsYou: "Your answer is needed: confirm the competitors below.",
  stopped: "A step stopped. You can try it again in the list below.",
  // Approved by the owner, 2026-12-09 (RR-11, part C3, approved in RR-23): which step stopped, and that what was done is kept. "For now" is a wait (the free allowance, a limit, a cap, a lock); otherwise the step failed.
  stoppedAt: (label: string, forNow: boolean) =>
    forNow
      ? `The step "${label}" stopped for now. Everything done so far is kept. Try again later: the button in the list below carries on from this step.`
      : `The step "${label}" failed. Everything done so far is kept. You can try it again from the list below.`,
  // Approved by the owner, 2026-12-09 (RR-14, part E7, approved in RR-23): the line above the steps when the report's own token limit stopped one. Nothing can be tried again.
  stoppedAtLimit: (label: string) => `The step "${label}" stopped. Everything done so far is kept.`,
  retry: "Try again",
  retryLater: "Try again later",
  // Approved by the owner, 2026-12-09 (RR-12, part C, approved in RR-23): the button of a step that the free allowance stopped, while the wait that the server named is not over. It is greyed and says when. Rounded up, so that it never says too soon.
  retryIn: (ms: number) => {
    const seconds = Math.max(1, Math.ceil(ms / 1000));
    if (seconds < 60) return `Try again in ${seconds} ${seconds === 1 ? "second" : "seconds"}`;
    if (seconds <= 90 * 60) {
      const minutes = Math.ceil(seconds / 60);
      return `Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
    }
    const hours = Math.ceil(seconds / 3600);
    return `Try again in ${hours} ${hours === 1 ? "hour" : "hours"}`;
  },
  readSample: "Read a sample report",
  codeNeeded: "Enter the access code to carry on, or leave it empty to continue as a free brief.",
  codeLabel: "Access code",
  carryOn: "Carry on",
  noStorage: "This browser cannot keep reports. Keep this tab open: progress is lost when it closes.",
  current: (label: string) => `Now: ${label}`,
  status: {
    waiting: "Waiting",
    running: "Running",
    done: "Done",
    needs_you: "Needs your answer",
    failed: "Failed",
    refused: "Stopped for now",
    not_built: "Not built yet",
    skipped: "Skipped",
  },
} as const;

export const CONFIRM = {
  title: "Confirm your competitors",
  helpFull: "Tick the competitors to include. Pick 5 to 8.",
  helpBrief: "Tick the competitors to include. Pick exactly 3.",
  // DRAFT (RR-71)
  homeAndProductAnswer: "Its home page and product page can be opened.",
  homeAnswers: "The home page answers.",
  alsoInAppStore: (ratings: number) => `Also in the App Store: ${ratings.toLocaleString("en-US")} ratings.`,
  unusable: (why: string) => `Cannot be used. ${why}`,
  productPage: "Product page",
  remove: (name: string) => `Remove ${name}`,
  removeButton: "Remove",
  chosen: (n: number, problem: string | null) => (problem ? `${n} chosen. ${problem}` : `${n} chosen.`),
  // DRAFT (RR-71)
  atMost: (n: number) => `${n} are picked. Untick one to pick another.`,
  addTitle: "Add a competitor by domain",
  domainLabel: "Domain",
  domainHelp: "For example example.com. We check it the same way.",
  productLabel: "Product name (optional)",
  addButton: "Add and check",
  adding: "Checking",
  alreadyListed: (name: string) => `${name} is already in the list.`,
  noDomain: "Type a domain first.",
  submit: "Confirm competitors",
  confirming: "Confirming",
  confirmedTitle: "Your competitors",
  empty: "No competitors were proposed. Add one by domain below.",
} as const;

export const FACTS_VIEW = {
  title: "What the pages say",
  intro: "Each fact shows the words it rests on. Code copied those words from the page and found them there again. A fact marked partly stated has words that only partly say it: read it with care.",
  // DRAFT (RR-71): "Reading" looked like something still loading.
  reading: "Partly stated",
  quoteFrom: (page: string, date: string) => `From the ${page}, read on ${date}:`,
  archiveCopy: "A copy from the web archive.",
  noFacts: "No facts were found for this competitor.",
  droppedTitle: (n: number) => `Set aside (${n})`,
  droppedIntro: "These claims were not kept, and why.",
  quoteWas: "Its quote was:",
  notesTitle: "Notes",
} as const;

// Approved by the owner, 2026-12-09 (RR-03, part D, approved in RR-23): the history of prices and promises.
export const HISTORY_VIEW = {
  title: "What changed over time",
  intro: "Each change shows the words from both copies of the page. Code copied those words from the saved copies and found them there again. A price change is counted only when the old price and the new price each stand in two copies in a row.",
  between: (from: string, to: string) => `Between ${from} and ${to}`,
  before: (date: string) => `Before, in the copy of ${date}:`,
  after: (date: string) => `After, in the copy of ${date}:`,
  today: "the page as it is today",
  archiveCopy: "A copy from the web archive.",
  noChanges: "No changes to show for this competitor.",
  heldTitle: (n: number) => `Held back (${n})`,
  heldIntro: "These price changes are not counted yet, and why.",
  droppedTitle: (n: number) => `Set aside (${n})`,
  droppedIntro: "The AI gave these changes, and the checks did not keep them.",
  quoteWas: "Its quotes were:",
  copiesTitle: (n: number) => `Copies compared (${n})`,
  notesTitle: "Notes",
  results: { changes: "Changes found", unchanged: "No change", unconfirmed: "Not confirmed", unreadable: "No history" },
} as const;

// Approved by the owner, 2026-12-09 (RR-04, part D5, approved in RR-23): what customers say, counted from reviews and comments.
export const VOICE_VIEW = {
  title: "What customers say",
  intro: "Reviews come from the App Store and comments from Hacker News. An AI only tags each text by topic and tone. Code counts the tags, and code found each example quote again in the text it was taken from.",
  noTexts: "No reviews or comments were found for this competitor.",
  // RR-53: a seller's name that ends in a full stop ("Gong.io Ltd.") does not get a second one.
  appUsed: (country: string, app: string, seller: string) => `${country} App Store: ${app}, sold by ${(seller || "an unnamed seller").replace(/\.$/, "")}.`,
  matched: { domain: "Its seller's web address is the competitor's own.", name: "Its seller's name is the company's name." },
  noApp: (country: string) => `${country} App Store: no app that is clearly theirs was found, so no reviews were read there.`,
  sourceTitle: { appstore: "App Store reviews", hn: "Hacker News comments" },
  // RR-53, approved by the reviewer (an AI), at the owner's request, 16 Dec 2026 (row 384): the words of a link that leads to the original, in place of its address, which is long and says nothing. The address is the link's title, and on paper the address is printed.
  openText: { appstore: "Open the review", hn: "Open the comment" },
  openApp: "Open the app's reviews",
  readLine: (read: number, tagged: number, notAbout: number, untagged: number) =>
    `${read} read. ${tagged} about the product. ${notAbout} about something else. ${untagged} could not be tagged.`,
  toneLine: (positive: number, mixed: number, negative: number) => `Tone: ${positive} positive, ${mixed} mixed, ${negative} negative.`,
  // DRAFT (RR-73): on a card, where no heading says what was counted.
  toneOnCard: (positive: number, mixed: number, negative: number) => `App Store reviews, tagged by AI: ${positive} positive, ${mixed} mixed, ${negative} negative.`,
  noTopics: "No text could be counted by topic.",
  // RR-14, part E1. The first is the round file's sentence; the second was approved by the owner, 2026-12-09 (RR-23).
  tooFewTalk: "Too little talk on Hacker News to count.",
  // Approved by the reviewer (an AI, not the owner), 2026-12-15 (RR-51, row 380): the sentence now tells all of the rules code applies, not only the first three.
  setAside: (count: number) => `Code set aside ${count} of those without asking the AI. A text is set aside when neither it nor the title of its thread speaks of the product. So is one that speaks of another product of the same company. A text speaks of the product when it gives its web address or links to its site. So does one that names it beside a word for what it does, or names it in full if the name has two words or more.`,
  // Approved by the reviewer, 2026-12-06 (RR-05, answer 3): only the newest texts of a competitor are tagged.
  newestOnly: (tagged: number, read: number, source: "appstore" | "hn") => `The newest ${tagged} of ${read} ${noun(read, source === "appstore" ? "review" : "comment")} ${agree(tagged, "was", "were")} tagged.`,
  stars: (lowStar: number, count: number) => `${lowStar} of ${count} at 1 or 2 stars (${Math.round((lowStar / count) * 100)}%)`,
  // DRAFT (RR-71): how to read the counts: whose tags they are, and why they add to more than the reviews.
  howToRead: "Topics are tagged by AI, so an example may fit its topic poorly. One review can have two topics, so the counts add to more than the reviews. A count takes every star rating unless it says 1 and 2 stars. A few examples are shown, not every review counted.",
  topicLine: (topic: string, count: number, tagged: number) => `${topic[0].toUpperCase()}${topic.slice(1)}: ${count} of ${tagged}`,
  notesTitle: "Notes",
} as const;

// Approved by the reviewer, 2026-12-06 (RR-05, parts C to E): the report page, the lessons and the exports.
export const REPORT_VIEW = {
  contents: "Contents",
  sections: {
    market: "Market on one page",
    positioning: "Positioning",
    pricing: "Pricing ladder",
    offer: "Offer",
    selling: "How they sell",
    voice: "Customer voice",
    lessons: "Lessons for you",
    sources: "Sources and limits",
  },
  notYet: "Not in this report yet.",
  notInBrief: "Reviews and comments are part of the full report only.",
  // 1. Market
  playersTitle: "The players",
  noRole: "Not enough evidence",
  // Approved by the owner, 2026-12-08 (RR-17 and RR-17b, approved in RR-18): a role's label says what it rests on; one kind of thing alone is no role, and a newcomer's is never
  // shown (src/lib/report/players.ts). "Challenger, judged on {what}" and the line above the players (`playersIntro`) were approved the same day.
  leaderOn: (what: string) => `Leader, judged on ${what}`,
  challengerOn: (what: string) => `Challenger, judged on ${what}`,
  judgedOnly: (what: string) => `Judged on ${what} only`,
  signals: { appstore: "App Store reviews", hn: "Hacker News comments", roles: "open roles", prices: "published prices", features: "listed features" },
  playersIntro: "A role is the AI's reading of the evidence. Where it rests on too little, the label says what it was judged on instead.",
  // DRAFT (RR-71): the two role words are explained.
  roleWords: "Leader and challenger: the AI is asked to judge by how broad the plans are, the price and how much customers say.",
  changingTitle: "What is changing",
  noChanging: "Nothing could be said about what is changing from the evidence read.",
  citesTitle: "It rests on",
  // claims
  // DRAFT (RR-71): the mark and the one sentence that explains it.
  reading: "Partly stated",
  readingHelp: "Partly stated: the words on the page only partly say it. Read the quote before you rely on it.",
  // DRAFT (RR-73): a lesson that speaks of a company's price where none was found.
  priceUnproven: (name: string) => `No price was found for ${name}. Check that before you act on what this says about its price.`,
  lackUnproven: (name: string) => `That ${name} lacks this is not shown: it was only not found on the pages read.`,
  // DRAFT (RR-73)
  summaryByAi: "Written by AI from what was read. Open \"It rests on\" to check each line.",
  showQuote: "Show the words it rests on",
  // DRAFT (RR-49)
  quoteLanguage: (language: string) => `The quote is in ${language}.`,
  quoteBefore: "Before:",
  quoteAfter: "After:",
  readOn: (date: string) => `Read on ${date}.`,
  // DRAFT (RR-71): the day of a copy in the web archive is the day the archive took it, not the day it was read.
  copyOf: (date: string) => `The web archive's copy of ${date}.`,
  // RR-71, DRAFT: before the address of a copy, where the words that follow it already name the web archive.
  copyDated: (date: string) => `Copy of ${date}.`,
  archiveCopy: "A copy from the web archive.",
  // Approved by the owner, 2026-12-09 (RR-14b, part E, approved in RR-23): the printed appendix shows 5 items of a longer list.
  printMore: (n: number) => `and ${n} more in the report on screen`,
  counted: "Counted by code",
  // Approved by the owner, 2026-12-09 (RR-07, part B2, approved in RR-23): a recent review or comment that code picked as an example of a counted topic; it is not a count.
  picked: "Picked by code",
  // 2. Positioning
  audience: "Audience",
  promise: "Promise",
  notFound: "Not found on the pages read.",
  changesTitle: "Changes over time",
  noChanges: "No change was found.",
  // DRAFT (RR-71): no change can be found where no earlier copy was read.
  noEarlierCopy: "No earlier copy of its pages was read, so changes are not known.",
  // 3. Pricing
  plansTitle: "Plans and prices, as published",
  noPlans: "No plan with a price was found on the pages read.",
  // Approved by the reviewer (an AI, not the owner), 2026-12-15 (RR-51, row 379): one line for a competitor with no plan, no free plan, no free trial and no change.
  // DRAFT (RR-71): "or price change", since a change of its headline can stand in "What changed".
  nothingPriced: "No plan, price, free plan, free trial or price change was found on the pages read.",
  // RR-53, approved by the reviewer (an AI), at the owner's request, 16 Dec 2026 (rows 385 and 386): the same one line for a competitor with nothing under "Positioning" and under "How they sell".
  nothingPositioned: "No audience, promise or change was found on the pages read.",
  nothingSold: "Nothing was found on the pages read about how customers buy, a free trial or a demo.",
  // RR-55, approved by the reviewer (an AI), at the owner's request, 16 Dec 2026 (row 387): said under "Plans and prices" when the product is named only by its company, the company sells several products, and the page does not say which one the price is for.
  severalProducts: "May cover several products: the page does not say which of the company's products these prices are for.",
  ownCurrency: "Prices are shown in the currency the page uses. Nothing is converted.",
  freeTier: "Free plan",
  trial: "Free trial",
  shown: "Shown on the pages read.",
  movesTitle: "Price and plan changes, with dates",
  // Approved by the reviewer, 2026-12-07 (RR-06, approved in RR-07): an older copy showed a free plan or a trial that the pages read today do not.
  olderCopy: (date: string) => `An older copy showed one (${date}).`,
  // 4 and 5 (approved by the reviewer, 2026-12-07; RR-06, part C, approved in RR-07)
  briefOnly: "Part of the full report only.",
  // DRAFT (RR-73), the last two sentences: a page can name a feature in other words that the list did not pick up.
  offerNote: "The features that each competitor's own product and pricing pages list. A dash means that no listing of it was picked up on the pages read. It does not mean that the product lacks it.",
  offerNone: "No feature could be kept from the pages read.",
  offerFeature: "Feature",
  offerListed: "Listed",
  offerNotListed: "Not listed on the pages read",
  // DRAFT (RR-71): the mark is about the name; another site may call the same thing something else.
  offerOnlyOne: (name: string) => `Under this name, only on ${name}'s pages`,
  offerOnlyOneHelp: "Marked only when at least 2 competitors had features to compare. The same feature may be named differently on another site.",
  offerGridLabel: "Features that each competitor's pages list",
  sellingNote: "How each competitor sells: how a customer buys, and whether its pages show a free trial or a demo. Also its open roles, from its careers page or the job board linked there. The roles are counted by code.",
  sellingNone: "How they sell could not be read for any competitor.",
  motionTitle: "How customers buy",
  motion: { "self-serve": "Self-serve", "talk to sales": "Talk to sales", both: "Both self-serve and talk to sales", unknown: "Not found on the pages read." },
  demoCall: "Demo",
  rolesTitle: "Open roles by team",
  noCareers: "No careers page was read.",
  noRoles: "No open role was found on its careers page.",
  showRoles: "Show the roles and the words they rest on",
  careersPage: "Careers page",
  // 7. Lessons
  lessonKind: { gap: "Gap to take", copy: "Worth copying", avoid: "Avoid", pitch: "Suggested pitch", price: "Suggested price" },
  lessonsIntro: "Each lesson cites at least 2 claims or counted numbers, and every number in it is written in one of them. Open one to see what it rests on.",
  basedOn: "Based on",
  // Approved by the reviewer, 2026-12-07 (RR-06, approved in RR-07): the second check of each lesson, and the one price that may be a lesson's own.
  // DRAFT (RR-71): one mark and one sentence for a lesson, where there were up to three.
  lessonReading: "Check the quotes",
  lessonReadingHelp: "What this rests on only partly says it, or a second check could not be made. Read the quotes before you act on it.",
  ourSuggestion: "Our suggestion",
  ourSuggestionHelp: "The price is our suggestion, between two prices that the lesson cites.",
  noLessons: "No lessons were written: there was not enough evidence.",
  fewLessons: (n: number) => `Only ${n} ${n === 1 ? "lesson" : "lessons"} passed the checks, so only ${n === 1 ? "it is" : "those are"} shown. Nothing was added to fill the list.`,
  unknownId: (id: string) => `${id} (not in this report)`,
  // 8. Sources and limits
  usedTitle: "Pages, copies and reviews read",
  archive: "web archive copy",
  couldNotReadTitle: "What could not be read",
  nothingMissed: "Everything that was asked for could be read.",
  droppedTitle: "What the checks set aside",
  claimsDropped: (n: number) => `${n} ${n === 1 ? "claim was" : "claims were"} set aside by the checks.`,
  lessonsDropped: (n: number) => `${n} ${n === 1 ? "lesson was" : "lessons were"} dropped by the checks.`,
  lessonsDroppedWhy: "These lessons were not kept, and why.",
  tokensTitle: "Tokens used by each model",
  noTokens: "No count of tokens by model is kept for this report.",
  tokensLine: (model: string, calls: number, prompt: number, completion: number) => `${model}: ${calls} ${calls === 1 ? "call" : "calls"}, ${(prompt + completion).toLocaleString("en-US")} tokens (${prompt.toLocaleString("en-US")} in, ${completion.toLocaleString("en-US")} out)`,
  // Exports
  exportTitle: "Save or share this report",
  downloadJson: "Download as JSON",
  // RR-71, DRAFT: under a lesson that says how a company sells, when no fact about that was found.
  sellingUnproven: (name: string) => `No fact on how ${name}’s customers buy was found. Check that before you act on this.`,
  downloadMarkdown: "Download as Markdown",
  print: "Print or save as PDF",
  exportHelp: "The JSON file holds the whole report and can be opened again on the start page. The Markdown file can be pasted into Notion or Google Docs. To make a PDF, print and choose Save as PDF. A report opened from a file cannot be checked again for changes.",
  madeOn: (date: string) => `Report made on ${date}.`,
} as const;

// The top of a report on the screen (RR-16, part B.3; RR-18, part C). "Changes" and "Sources" are named in the round file. The headline,
// "What changed", "Battlecards", "The brief", "Read on {date}." and "Print or save as PDF" are the report's own words.
// Approved by the owner, 2026-12-08 (RR-18, approved in RR-19): the words of `unit`, `reviewsRead`, `notRead`, `summaryTitle`, `summaryNote`, `describes` and `lowStar`. Every other
// sentence here was approved by the owner, 2026-12-09 (RR-23).
export const ANSWER_VIEW = {
  jump: "Parts of this report",
  changes: "Changes",
  sources: "Sources",
  numbers: "The report in numbers",
  // A card's figure is the count and this word. Under it: whose prices or which competitors (their names), "Pages, copies and reviews read" (the report's own words), or `reviewsRead`.
  unit: {
    price_changes: (n: number) => (n === 1 ? "price change" : "price changes"),
    competitors: (n: number) => (n === 1 ? "competitor" : "competitors"),
    sources: (n: number) => (n === 1 ? "source" : "sources"),
    reviews: (n: number) => (n === 1 ? "review" : "reviews"),
  },
  reviewsRead: "App Store reviews read",
  // DRAFT (RR-86): under the same number, where only the newest of each company are counted.
  reviewsCounted: (n: number) => `; the newest of each company, ${n.toLocaleString("en-US")} in all, are counted`,
  // RR-31: what the "sources" figure is made of. A list is the App Store reviews of one country, or the Hacker News comments: one source, many reviews. The two numbers always add up to the figure (tests/screen.test.ts).
  madeOf: (pages: number, lists: number, other: number) =>
    [
      pages > 0 ? `${pages.toLocaleString("en-US")} ${pages === 1 ? "page or copy" : "pages and copies"}` : null,
      lists > 0 ? `${lists.toLocaleString("en-US")} ${lists === 1 ? "list" : "lists"} of reviews or comments` : null,
      other > 0 ? `${other.toLocaleString("en-US")} other` : null,
    ]
      .filter(Boolean)
      .join(", "),
  notRead: (n: string) => `${n} could not be read`,
  // The battlecard summary. Its other column titles are the report's own words ("Competitor", "App Store reviews", "Sources"), as are "Entry price", the tone line and the note on a dash.
  // DRAFT (RR-71): changes of wording are folded away at the end, and the list says how far back the copies go.
  allParts: "All parts of this report",
  goTo: "Go to",
  wordingOnly: (n: number) => `Changes of wording only (${n})`,
  onlyWording: "No change of price, plan, free offer or audience was found.",
  changesReach: (from: string, to: string) => `Earlier copies from ${from} to ${to} were read. Not every copy is compared, so a change may be missed.`,
  summaryTitle: "Battlecard summary",
  summaryNote: "Their words are quoted from their pages. Reviews are tagged by AI and counted by code.",
  describes: "How they describe themselves",
  lowStar: "Most named in 1 and 2 star reviews",
  lowStarCell: (topics: string, count: number, each: boolean) => `${topics}: ${count}${each ? " each" : ""}`,
  tagged: (n: number) => `Of ${n} tagged ${n === 1 ? "review" : "reviews"}`,
  noReviews: "No App Store reviews were counted",
  pricesTitle: "Prices that changed",
  to: "to",
} as const;

// The brief and the battlecards (RR-14, parts B to D). Approved in the round file: the titles of the two pages and their blocks, the sentences of the four cards, the line of the
// price ladder's gap, "Price on request", "Possible opening", the line under the market map, and the example second line. Every other sentence here was approved by the owner, 2026-12-09 (RR-23).
export const PROOF_VIEW = {
  // DRAFT (RR-24, part C): the evidence panel that opens beside a claim, and the way from one section of a report to the next.
  close: "Close",
  back: "Back to the report",
  openSource: "Open the source",
  keys: "Up and Down move to the previous or next claim.",
  previous: "Previous",
  next: "Next",
} as const;

// Approved by the reviewer for the owner, at the owner's request, 2026-12-13 (RR-41): the market map of a full report. Its other words are the ones the brief and the report already use.
export const MAP_VIEW = {
  // RR-53, approved by the reviewer (an AI), at the owner's request, 16 Dec 2026 (row 383): was "Market map", which read as the same thing as "Market on one page". The view draws each price against who it is for.
  title: "Price map",
  positionTitle: "Price and who it is for",
  groupNote: "Grouped by the company size each one names in who it is for. Code reads those words; it does not measure anything.",
  middle: "Both sizes, or no size named",
  unknownAudience: "Who it is for was not found",
  groupEmpty: "No competitor here.",
  offScale: "Not on the scale",
  noScale: "No price for a month or a year was found, so there is no scale.",
  priceUnknown: "Price not found",
  otherCurrency: (price: string) => `${price}, in another currency`,
  gridTitle: "Feature grid",
  gridNote: "A filled mark opens the quote. Any other mark opens the list of pages read. Features are looked for on the product and pricing pages, and on the home page where no product page was read.",
  found: "Found on the pages read",
  notFound: "Not found on the pages read",
  noList: "No feature could be kept from its pages",
  notRead: "No page was read",
  absent: "Not found does not mean that the product lacks the feature. The same feature may be named differently on another site, and then has a row of its own.",
  pagesTitle: "The pages read for each competitor",
} as const;

export const BRIEF_VIEW = {
  brief: "The brief",
  // The one-line verdict (RR-15, part C). Approved by the owner, 2026-12-09 (RR-23).
  verdictTitle: "In one line",
  verdictNote: "Written by AI from the lines below and checked against them.",
  battlecards: "Battlecards",
  evidence: "The evidence",
  // The four cards
  buyTitle: "How they buy",
  buySentence: (n: number) => `${n === 1 ? "sells" : "sell"} through a sales call or a demo`,
  buySource: "Counted from what their pages say:",
  buyUnknown: (n: number, m: number) => `For ${n} of ${m}, the pages do not say how you buy.`,
  // DRAFT (RR-73): "through a sales call" must not read as "only through a sales call".
  buyAlsoSelf: (n: number, m: number) => `At ${n} of those ${m}, you can also sign up yourself.`,
  priceTitle: "Price range",
  // DRAFT (RR-71): the price card says what was compared, names every company it counts, and says what each price is.
  priceCaption: (companies: number, large: boolean) => `cheapest price found at each of ${companies} companies, lowest to highest, a year${large ? "; the highest is an Enterprise plan" : ""}`,
  // DRAFT (RR-86): the large figure on the price card says where it is a price on offer.
  onOffer: (price: string) => `; ${price} is a price on offer, not the usual one`,
  // DRAFT (RR-89): the big figure says itself that it is an offer, for a reader who reads nothing else.
  offerFigure: (price: string) => `${price} on offer`,
  // DRAFT (RR-73): one number is not a range.
  priceTitleOne: "Price found",
  sumsBeside: (names: string, n: number) => `${names} also ${n === 1 ? "shows" : "show"} sums that name no plan, so ${n === 1 ? "it is" : "they are"} not in this figure.`,
  priceOne: (companies: number) => (companies === 1 ? "a year, at the one company whose price was found" : "a year, at every company whose price was found"),
  planName: (plan: string) => (/\bplan\b/i.test(plan) ? plan : `${plan} plan`),
  perSeat: "per seat",
  monthlyTimes12: "monthly price times 12",
  // DRAFT (RR-73): how the price is charged, from the plan's own words.
  billedYearly: "billed yearly",
  billedMonthly: "billed monthly",
  plusVat: "plus VAT",
  enterpriseOnly: (name: string) => `For ${name}, only an Enterprise plan's price was found.`,
  priceUnstated: (list: string) => `Left out, because the page names no month or year: ${list}.`,
  priceConflict: (name: string, plan: string, prices: string) => `${name}'s pages give two prices for ${/\bplan\b/i.test(plan) ? plan : `the ${plan} plan`}: ${prices}. Check the page before you use either.`,
  and: " and ",
  trialAndPlan: "free trial and free plan",
  trialOnly: "free trial",
  planOnly: "free plan",
  priceSource: (priced: number, m: number) => `${priced} of ${m} had a price found, for a month or a year:`,
  priceMixed: "Not compared",
  priceMixedCaption: (currencies: string) => `the prices found are in ${currencies}, and nothing is converted`,
  freeTitle: "Free way in",
  // DRAFT (RR-89): the figure counts the companies with either, so that it is not smaller than the list of names under it.
  freeSentence: (either: number, trial: number, plan: number) =>
    trial > 0 && plan > 0 ? `${either === 1 ? "has" : "have"} a free way in: ${trial} a free trial, ${plan} a free plan` : trial > 0 ? `${either === 1 ? "offers" : "offer"} a free trial` : `${either === 1 ? "offers" : "offer"} a free plan`,
  freeSource: "Shown on the pages read:",
  changeTitle: "What changed",
  changeSource: (from: string, to: string) => `Seen on ${from}, then on ${to}:`,
  theWords: "the words",
  of: (n: number, m: number) => `${n} of ${m}`,
  // The headline and the grey line under it
  headlineSales: (n: number, m: number, both = 0) => `${n} of ${m} ${noun(m, "competitor")} ${agree(n, "sells", "sell")} through a sales call or a demo${both > 0 ? `; ${both} of them also ${agree(both, "lets", "let")} you sign up yourself` : ""}.`,
  headlineTrial: (n: number, m: number) => `${n} of ${m} ${noun(m, "competitor")} ${agree(n, "offers", "offer")} a free trial.`,
  headlineFreePlan: (n: number, m: number) => `${n} of ${m} ${noun(m, "competitor")} ${agree(n, "offers", "offer")} a free plan.`,
  headlinePrices: (low: string, high: string) => `The entry prices found run from ${low} to ${high} a year.`,
  headlineOnePrice: (name: string, price: string) => `The one entry price found is ${name}’s, ${price} a year.`,
  headlineChange: (name: string, what: string, from: string, to: string) => `${name} changed its ${what} between ${from} and ${to}.`,
  changedWhat: { price: "price", plans: "plans", free_tier: "free plan", trial: "free trial", headline: "main promise", audience: "audience" },
  headlineNone: "Too little was found to count a market fact.",
  secondSelfServe: "A self-serve tool at a low price is open.",
  secondNoPrice: "No price was found on the pages read, so a clear one would stand out.",
  secondNoFreePlan: "None of the pages read shows a free plan, so one would stand out.",
  secondGap: (low: string, high: string) => `No entry price was found between ${low} and ${high} a year.`,
  // The field at a glance
  fieldTitle: "The field at a glance",
  fieldNote: "A dash means not found on the pages read.",
  columns: { competitor: "Competitor", audience: "Who it says it is for", entry: "Cheapest price found", freePlan: "Free plan", freeTrial: "Free trial", buy: "How you buy" },
  yes: "Yes",
  notFound: "Not found on the pages read",
  aYear: (price: string, perSeat: boolean) => `${price} a year${perSeat ? " per seat" : ""}`,
  noPeriod: (price: string) => `${price}, period not stated`,
  ways: { "self-serve": "Self-serve", both: "Both", sales: "Sales", demo: "Demo first" },
  // DRAFT (RR-71)
  readingMark: "Partly stated",
  readingNote: "Partly stated: the words on the page only partly say it.",
  lessonLink: "See the lesson",
  // The price ladder
  ladderTitle: "The price ladder",
  // DRAFT (RR-71)
  ladderNote: "The cheapest price found at each company, for a year, on a scale that keeps small and large prices apart. A monthly price is multiplied by 12. Nothing is converted.",
  ladderGap: (low: string, high: string) => `No entry price was found between ${low} and ${high} a year`,
  // DRAFT (RR-71): a price that was not found is not said to be "on request"; a company about which nothing was found is named apart.
  ladderOnRequest: "No price found on the pages read",
  ladderNothing: "No fact was found on the pages of",
  ladderNoPeriod: "Period not stated on the page",
  ladderMixed: (currencies: string) => `Published prices are in ${currencies}, so they are not put on one scale.`,
  ladderNone: "No price for a month or a year was found on the pages read.",
  ladderLabel: "Published entry prices for a year",
  // The market map
  mapTitle: "The market map",
  mapNote: "Placed from two facts the report found: who each says it is for, and how you buy. A rough placing, not a measurement.",
  mapHollow: "A hollow dot: one of the two facts was not found, so it sits in the middle on that side.",
  mapUnplaced: (names: string) => `Not placed, because neither fact was found: ${names}.`,
  mapOpening: "No company placed here",
  mapLarge: "For large organisations",
  mapSmall: "For small ones",
  mapSelfServe: "Self-serve",
  mapBoth: "Both",
  mapSales: "Sales or demo first",
  mapEmpty: "Neither fact was found for any competitor, so there is no map.",
  // Battlecards
  // DRAFT (RR-71): the price and the features rows of a card.
  card: { audience: "Who it is for", promise: "What it says it does", entry: "Cheapest price found", free: "Free way in", buy: "How you buy", change: "Change to know", features: "Features only some of these list" },
  freePlanWords: "Free plan",
  freeTrialWords: "Free trial",
  changeDates: (from: string, to: string) => `Seen on ${from}, then on ${to}.`,
  nothingFound: "Nothing for this card was found on the pages read.",
  // DRAFT (RR-71)
  pagesRead: (from: string, to: string) => (from === to ? `Pages read on ${to}.` : `Pages read from ${from} to ${to}.`),
  pageFooter: (idea: string) => `Rival Radar · ${idea} · page`,
} as const;

export const OPEN_SAVED = {
  title: "Open a saved report",
  help: "Choose a JSON file that you saved from a report.",
  label: "Saved report (JSON file)",
  opening: "Opening the file",
  unreadable: "The file could not be read. Choose a JSON file that you saved from a report.",
} as const;

// Approved by the owner, 2026-12-09 (RR-20, approved in RR-23): "Re-check now" on a report the visitor made, and what it found. "Re-check now" is the name in docs/PRD.md; "No change since {date}" and "Changed" are named in the
// round file. The sentences that say why a page was not compared are saved with the report, in src/lib/recheck/words.ts.
export const RECHECK_VIEW = {
  button: "Re-check now",
  help: "Reads the same pages again and shows which lines changed since the report. No AI is used.",
  working: (done: number, total: number) => `Reading the pages again: ${done} of ${total} ${noun(total, "competitor")} done.`,
  codeLabel: "Access code",
  fromFile: "A report opened from a file cannot be checked again: the file does not hold the pages as they were read.",
  last: (date: string) => `Last checked on ${date}.`,
  see: "See what the re-check found",
  title: "Re-check of their pages",
  checkedOn: (date: string) => `Checked on ${date}. The changed lines are shown as they are written. What they mean is not said.`,
  page: { home: "Home page", product: "Product page", pricing: "Pricing page" },
  noChange: (date: string) => `No change since ${date}`,
  changed: "Changed",
  before: (date: string) => `Before, read on ${date}`,
  after: (date: string) => `Now, read on ${date}`,
  notThen: "Not on the page then",
  notNow: "Not on the page now",
  others: (n: number) => `${n} other changed ${n === 1 ? "line holds" : "lines hold"} no amount, plan word or trial word.`,
  noPages: "No page of theirs was read for this report, so there is nothing to compare.",
  cut: "This page is long, so only its first part was compared.",
} as const;

// RR-39: the battlecards a visitor can have written from a full report, the complaints nobody answers, and the "This is wrong" button. approved by the reviewer for the owner, at the
// owner's request, 2026-12-13 (RR-40; `write` and `again` in RR-41).
export const PLAYCARD_VIEW = {
  write: "Write battlecards",
  again: "Write them again",
  help: "Writes one card for each competitor from the evidence in this report, and looks for complaints that none of them answers. This sends your idea and that evidence to Anthropic’s AI.",
  working: (done: number, total: number) => `Writing battlecards: ${done} of ${total} ${noun(total, "competitor")} done.`,
  looking: "Looking for complaints nobody answers.",
  codeLabel: "Access code",
  // DRAFT (RR-71): the battlecards of code are shown below; it is the AI's lines that cannot be written.
  fromFile: "The lines an AI adds to battlecards cannot be written for a report opened from a file: the file does not hold the pages as they were read.",
  written: (date: string) => `Battlecards written on ${date}.`,
  see: "See the battlecards",
  title: (name: string) => `Battlecard: ${name}`,
  note: "Code checks every quote and counts every complaint. The suggestions are written by AI, so judge them yourself.",
  says: "What they say",
  charges: "What they charge",
  noPrice: "No price was found on the pages read.",
  complains: "What unhappy reviewers complain about",
  complaint: (count: number, of: number, topic: string) => `${count} of ${of} tagged App Store reviews gave 1 or 2 stars and mention ${topic}.`,
  noComplaints: "No complaint was counted for them.",
  win: "Where your idea can win",
  noWin: "No suggestion passed the checks.",
  objections: "Likely objections, and answers you could give",
  youCouldSay: "You could say:",
  basedOn: "Based on",
  source: (date: string) => `Source, read on ${date}`,
  openTitle: "Complaints nobody answers",
  openCount: (count: number, topic: string) => `${count} ${noun(count, "review")} with 1 or 2 stars ${agree(count, "mentions", "mention")} ${topic}.`,
  openBy: (name: string, count: number) => `${name}: ${count}`,
  tooFew: "No topic has 3 or more reviews with 1 or 2 stars, so there is no gap to name.",
  allAnswered: "No gap is named: no topic with 3 or more complaints was left unanswered by every competitor.",
  dropped: (n: number) => `${n} ${n === 1 ? "line or suggestion" : "lines or suggestions"} failed a check and ${n === 1 ? "was" : "were"} left out.`,
  wrong: "This is wrong",
  wrongLabel: "What is wrong?",
  wrongSave: "Save note",
  wrongSaved: "Your note, saved in this browser only:",
  wrongFailed: "The note could not be saved in this browser.",
} as const;

// Approved by the reviewer for the owner, at the owner's request, 2026-12-13 (RR-40, part 3): which AI company reads what, under the form where a report is started. The two quotes are Anthropic's own words, read on 2026-12-13 at the two addresses
// below: they are copied exactly, curly apostrophe and all, and are changed only when those pages change.
export const AI_SENT = {
  title: "Where your words go",
  brief: "A free brief uses Groq’s AI.",
  full: "In a full report, Anthropic’s Claude finds facts on competitors’ public pages, checks that each quote states its claim, writes the lessons and, when you ask, writes the battlecards and names complaints nobody answers. These steps send Anthropic your idea, text from those pages, and public reviews and comments.",
  rest: "Groq runs the other AI steps, tagging reviews among them. If Claude is switched off, Groq runs every step.",
  docsSays: "Anthropic’s documentation says of data sent to its API:",
  docsQuote: "“Conversation content (your prompts and Claude’s outputs) is not retained by default”",
  docsLink: "Anthropic’s page on API data retention",
  docsUrl: "https://platform.claude.com/docs/en/manage-claude/api-and-data-retention",
  helpSays: "Its help centre says:",
  helpQuote: "“For Anthropic API users, we automatically delete inputs and outputs on our backend within 30 days of receipt or generation”",
  helpRest: "Both name exceptions: content flagged as breaking Anthropic’s rules, for example, may be kept for up to 2 years.",
  helpLink: "Anthropic’s help page on how long it keeps data",
  helpUrl: "https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data",
} as const;

// DRAFT (RR-71): the first screen of a report says what matters for the idea and what the report could not find out. Every line is chosen and counted by code.
export const UNKNOWN_VIEW = {
  mattersTitle: "What matters for your idea",
  proof: "See the proof",
  // DRAFT (RR-73): under a lesson that rests on counts and on no single quote.
  counts: "See the counts",
  title: "What this report could not find out",
  and: " and ",
  nothing: (name: string, pages: number, domain: string) =>
    pages === 0 ? `None of ${name}'s pages could be read. Look at ${domain} yourself.` : `No fact was found on ${name}'s pages, though ${pages.toLocaleString("en-US")} of its pages and copies ${pages === 1 ? "was" : "were"} read. Look at ${domain} yourself.`,
  noPrice: (names: string, n: number) => `No price was found for ${names}. Look at ${n === 1 ? "its" : "their"} own pricing ${n === 1 ? "page" : "pages"}.`,
  country: (names: string, n: number, country: string) => `No page for ${country} was found for ${names}, so ${n === 1 ? "its" : "their"} prices may be for another country.`,
  noHistory: (names: string) => `No earlier copy was read for ${names}, so changes there are not known.`,
  noReviews: (names: string, n: number) => `No App Store reviews were counted for ${n > 2 ? `${n} companies. They are ${names}` : names}. The search found no app that is clearly theirs, and it can miss one.`,
  // DRAFT (RR-86): after "No fact was found on its pages", where reviews or comments still speak of the company.
  butSaid: "What is said of it here comes from people’s reviews and comments.",
  noLessons: "Too little was found to write lessons.",
  all: "All that could not be read, and why",
  // DRAFT (RR-86): on the screen, how far the list of companies goes, and what a lesson rests on.
  onlyThese: (n: number) => `Only ${n === 1 ? "one company was" : `${n} companies were`} looked at. Others may sell the same thing.`,
  restsReviews: (n: number) => `${n} quoted App Store ${n === 1 ? "review" : "reviews"}`,
  restsCounts: (n: number) => `${n} ${n === 1 ? "count" : "counts"} of this report`,
  restsQuotes: (n: number) => `${n} ${n === 1 ? "quote" : "quotes"} from company pages or comments`,
  rests: (parts: string) => `Rests on ${parts}.`,
  again: "Start again with other companies",
  thin: (name: string, pages: number, domain: string) => `${name}: ${pages.toLocaleString("en-US")} of its pages and copies ${pages === 1 ? "was" : "were"} read, and no price, free plan or free trial was found. Look it up at ${domain}.`,
  noneRead: (name: string, domain: string) => `${name}: none of its pages could be read. Look it up at ${domain}.`,
} as const;

/** Why a saved lesson is set aside where lessons are shown (RR-75). DRAFT. */
export const SET_ASIDE = {
  praise: "a review it rests on praises this, so it does not show a gap",
  onlySome: "the free plan it rests on is only for holders of certain accounts",
  notShown: (name: string) => `it says ${name} lacks something that was only not found on the pages read`,
  noPrice: (name: string) => `no price was found for ${name}, so it cannot be said that anyone is priced out`,
} as const;

/** What to do next, in order, on the first screen (RR-75). DRAFT. */
export const NEXT_VIEW = {
  title: "What to do next",
  price: (names: string, found: string) => `Look up what ${names} charge before you set a price. No entry price by the month or year was found for them. Found: ${found}.`,
  noPrice: (names: string) => `Look up what ${names} charge before you set a price. No paid price was found.`,
  from: (name: string, price: string) => `${name} from ${price}`,
  aMonth: (price: string) => `${price} a month`,
  plusTax: " plus VAT",
  complaint: (name: string, n: number, topic: string) => `Read the ${n} poor reviews of ${name} about ${topic}, and ask whether your idea does better.`,
  peopleAlone: "Ask people who would pay. This report cannot say whether to go ahead: it holds nothing about how many would pay, or what it would cost you.",
  billedYearly: " billed yearly",
  billedMonthly: " billed monthly",
  said: (name: string, words: string) => `One App Store reviewer of ${name} writes that it “${words}”. That is one person’s word, not a list price.`,
  readSaid: "Read that review",
  complaintTwo: (name: string, n: number, topic: string) => `The report counted ${n} poor reviews of ${name} about ${topic} and shows two at most. Read its newest reviews on the App Store, and ask whether your idea does better.`,
  complaintListed: (name: string, n: number, topic: string) => `The report counted ${n} poor reviews of ${name} about ${topic}. Look up some of those it lists, and ask whether your idea does better.`,
  foundOnly: (found: string) => `Found: ${found}.`,
  people: "Then ask people who would pay. This report cannot say whether to go ahead: it holds nothing about how many would pay, or what it would cost you.",
  reviews: "See the reviews",
  why: "Why:",
  named: "Named, not listed",
  yourReports: "Your reports",
} as const;

/** What a figure alone leaves out, from the pages' own words (RR-75). DRAFT. */
export const CARE_VIEW = {
  offer: (usual: string) => `an offer: the page gives ${usual} as the usual price`,
  viewers: "Yes, to view only",
  viewersNote: (name: string) => `At ${name}, the free plan is for people who only view.`,
  billedUnlike: (year: string, month: string) => `Billed by the year: ${year}; by the month: ${month}.`,
  enterprise: "Enterprise",
  offerShort: "an offer",
  listsIt: (name: string, features: string) => `${name}’s pages list what it calls a gap: ${features}`,
  see: (feature: string) => `See “${feature}”`,
  words: "The words before and after",
  everything: (name: string, n: number) => `Everything read about ${name} (${n})`,
  examplesOnly: "The report keeps two examples of each count, not every review, so a count cannot be checked in full here.",
  everyOne: "Under each count are the words of every text it counts.",
  looseBoth: "No example kept here names this. Read the count with care.",
  // DRAFT (RR-84): a price a company's page prints that could not be tied to a plan is said to be a price, in the same words on every screen.
  sumsTitle: "Prices printed with no plan named",
  prints: (name: string, price: string) => `${name} prints ${price}`,
  planNotNamed: (price: string) => `${price}, plan not named`,
  fromTo: (low: string, high: string) => `${low} to ${high}`,
  printedMonth: (price: string) => `${price} a month`,
  printedYear: (price: string) => `${price} a year`,
  printedNoPeriod: (price: string) => `${price} with no month or year`,
  printedPerSeat: "per seat",
  printedVat: ", plus VAT",
  printedOffer: " (the usual price, not the lower one on offer)",
  printsUnstated: (name: string, price: string, large: boolean) => `${name} prints ${price} with no month or year${large ? " (an Enterprise plan)" : ""}`,
  tiedOne: (companies: number) => (companies === 1 ? "a year, at the one company whose price is tied to a plan" : "a year, at every company whose price is tied to a plan"),
  tiedSource: (priced: number, m: number) => `${priced} of ${m} had a price tied to a plan, for a month or a year:`,
  tiedRange: (low: string, high: string) => `The entry prices tied to a plan run from ${low} to ${high} a year.`,
  tiedHeadline: (name: string, price: string) => `The one entry price tied to a plan is ${name}’s, ${price} a year.`,
  tiedPriced: (n: number, of: number) => `Our own count is different: a price for a month or a year was tied to a plan for ${n} of ${of}.`,
  sumsRead: "read",
  sumsOpen: "Open the page",
  sumsCell: "Sums read, no plan named",
  aboutElse: "about something else.",
  readingRefused: "Robots.txt is a site’s own file that says which pages programs may read. An answer of 403 means the site refused to show the page.",
  seePrices: "See the prices",
  pageOf: "of",
  // DRAFT (RR-78): after the approved note under an AI's top line, so that "checked" is not read as more than it is.
  lineLimit: "Code checked its names and numbers, not what it means.",
  // Under an AI's one line, when what it says about most, all or none is not what code counted (RR-79).
  countPriced: (n: number, of: number) => `Our own count is different: a price for a month or a year was found for ${n} of ${of}.`,
  countFreePlan: (n: number, of: number) => `Our own count is different: a free plan was found for ${n} of ${of}.`,
  countTrial: (n: number, of: number) => `Our own count is different: a free trial was found for ${n} of ${of}.`,
  countSales: (n: number, of: number) => `Our own count is different: ${n} of ${of} were found to sell through a sales call.`,
  // A cheaper plan that is left out because its own words say it is for other customers (RR-79).
  planLeftOut: (name: string, price: string, quote: string) => `For ${name}, a ${price} plan is left out: its own words say it is for other customers (“${quote}”).`,
  restEnterprise: "Of its other plans, only an Enterprise plan's price was found.",
  otherPlanCell: (price: string) => `a ${price} plan is for other customers`,
  sumsIntro: (names: string, n: number) => `${names} ${n === 1 ? "also shows" : "also show"} sums on ${n === 1 ? "its own page" : "their own pages"} that name no plan:`,
  noMatched: (names: string, n: number) => `No plan’s price was matched for ${names}. The sums read on ${n === 1 ? "its page" : "their pages"} are under Pricing.`,
  listedOne: "Under each count is a list of every text it counts.",
  notKept: "The sample keeps the words of the examples only. Each counted review has a number: find it in Apple’s public list of reviews, where the newest come first.",
  appleList: (country: string) => `Apple’s public list of reviews (${country})`,
  reviewNumber: (id: string) => `Review ${id}`,
  commentNumber: (id: string) => `Comment ${id}`,
  looseTopic: "The AI filed it under this topic. Its words do not plainly name it.",
  allCounted: (n: number) => `All ${n} counted`,
  stars: (n: number) => `${n} of 5 stars`,
  tooLittle: "Too little was found to say what you should charge.",
} as const;


/** "Before you build" (RR-81): the page that sets out what speaks for and against the idea, and three small tests. DRAFT. */
export const BEFORE_VIEW = {
  title: "Before you build",
  intro: "Rival Radar does not say whether to build it. That is your call. Here is what speaks each way, what nobody knows yet, and a small test for each. The number of points on a side is not a score: one strong reason can outweigh several weak ones.",
  lead: "Should you build it? See what speaks for and against",
  back: "Back to the brief",
  forTitle: "Speaks for it",
  againstTitle: "Speaks against it",
  fewer: (n: number) =>
    n === 0
      ? "Nothing in this report could be quoted for this side. That may only mean the pages read do not say."
      : `Only ${n === 1 ? "one point" : `${n} points`} could be made with a quote. A short side proves nothing: the pages read may simply not say more.`,
  nothing: "This report holds nothing to quote, so there is nothing to weigh yet.",
  more: (n: number, from: string) => `${n} more ${n === 1 ? "quote" : "quotes"}, from ${from}`,
  proof: "See the proof",
  open: "Open the page",
  whole: "The whole quote",
  readOn: (date: string) => `read on ${date}`,

  yours: "Parts of your idea are already on rivals’ pages.",
  feature: (feature: string, names: string) => `“${feature}” by ${names}.`,
  inWordsOnly: (names: string, n: number) => ` ${names} ${n === 1 ? "says it in its" : "say it in their"} own words, not in a feature list.`,
  yoursWhy: "Yours may need them too, but having them will not set you apart. More companies may offer them than are named: only the pages read are counted.",
  largePlan: "an Enterprise plan",
  noPlanNamed: "plan not named",
  noPeriodNamed: "no month or year named",
  largeOnly: " (an Enterprise plan)",
  pay: (name: string) => `People say why they pay for ${name}.`,
  payWhy: "Somebody already pays for this, and says what for.",
  complaint: (name: string, n: number, of: number, topic: string) => `${n} of the ${of} App Store reviews of ${name} counted here give one or two stars and are about ${topic}.`,
  complaintWhy: "It helps you only if yours does the same job with less of this trouble. App Store reviews come from people on Apple devices only.",
  leave: (name: string) => `People say why they leave ${name}.`,
  leaveWhy: "A reason to leave one product is a place for another.",
  paid: (names: string, n: number) => `${names} ${n === 1 ? "asks" : "ask"} money for this.`,
  paidWhy: "The pages show that a price is asked, not how many people pay it.",
  large: (names: string, n: number) => `${names} ${n === 1 ? "says it is" : "say they are"} for large organisations.`,
  largeWhy: "Your idea is for small ones, which a product made for large ones may not serve well.",
  sales: (names: string, n: number) => `${names} ${n === 1 ? "sells" : "sell"} through a sales team.`,
  salesWhy: "Buyers who will not book a call could come to you, if they can sign up by themselves.",
  gap: (low: string, high: string) => `No entry price was found between ${low} and ${high} a year.`,
  gapWhy: "There may be room for a price in between. It may also be that buyers will not pay that much.",

  free: (names: string, n: number) => `${names} ${n === 1 ? "has" : "have"} a free plan.`,
  freeWhy: "A buyer can start there for nothing, so a paid product has to be clearly better than free.",
  freeSome: (names: string, n: number) => `${names} ${n === 1 ? "has" : "have"} a free plan, but only for some buyers.`,
  freeSomeWhy: "Those buyers can start there for nothing. The words below say who they are.",
  cheap: (name: string, price: string) => `A low price is already on offer: ${name} from ${price}.`,
  aYear: (price: string, perSeat: boolean) => `${price} a year${perSeat ? " per seat" : ""}`,
  billedYearly: ", billed yearly",
  timesTwelve: ", which is 12 times the monthly price",
  plusVat: ", plus VAT",
  offer: " (a price on offer, not the usual one)",
  at: (name: string, price: string) => `${name} at ${price}`,
  cheapWhy: "Asking more than that needs a reason a buyer can see.",
  cut: (name: string, from: string, to: string) => `${name} lowered a price from ${from} to ${to}.`,
  cutWhy: "Prices in this market can move down, and yours may have to follow.",
  content: (name: string, positive: number, tagged: number) => `${positive} of the ${tagged} App Store reviews of ${name} counted here are positive.`,
  contentWhy: "People who like what they have are hard to move.",
  same: (names: string, n: number) => (n === 1 ? `${names} already says it is for small buyers, as your idea does.` : `${n} companies already say they are for small buyers, as your idea does. They are ${names}.`),
  sameWhy: "You would not be the only one speaking to them.",
  crowded: (names: string, n: number, of: number) => `${n < of ? `${n} of the ${of} companies looked at` : `${n} companies`} already sell something like this: ${names}.`,
  crowdedWhy: "A buyer has somewhere to go today. You would have to say why you.",

  // DRAFT (RR-85): the parts of the reader's own idea that no page mentions, as far as a search for words can tell.
  unseenTitle: "What nobody shows yet",
  unseenNoneTitle: "Your idea’s words, searched for",
  unseen: (list: string) => `No word of ${list} was found in anything read.`,
  unseenNot: "Not finding it doesn’t prove that nobody has it.",
  unseenAll: "Every part of your idea that could be searched for was found in words somewhere.",
  unseenAllWhy: "A word on a page does not show that a company does that part, so this does not say there is no gap.",
  unseenVague: "Your idea is told in words too general to search for. Say what it does, and for whom.",
  unseenSearched: (pages: number, companies: number, of: number) => `Searched: the text of ${pages} company ${pages === 1 ? "page" : "pages"} as ${pages === 1 ? "it is" : "they are"} now, from ${companies} of ${of} companies. Also the careers pages, reviews and quotes saved with them. Of the earlier copies, only quoted words were searched.${companies < of ? " The other companies’ pages saved almost no text." : ""}`,

  unknownTitle: "Nobody knows yet",
  unknownNote: "This report could not find these out, and they matter for your decision. The numbers in the tests are rules of thumb, not evidence. It also does not know what yours would cost to build, or whether a rule or an approval applies to it. Find that out before you spend money.",
  testDo: "Do this",
  testFor: "Speaks for the idea",
  testAgainst: "Speaks against it",

  wantUnknown: "Whether the people you have in mind find today’s tools bad enough to change.",
  wantTest: {
    title: "Five conversations",
    do: "Talk to five people who would buy this. Ask how they do this today (paper, a spreadsheet or another product) and what last went wrong. Do not describe your idea yet.",
    forIt: "Three or more bring up a problem with it before you do, and have already spent money or real time on it.",
    against: "Most say what they do now is fine.",
  },
  priceUnknown: "What your buyers would pay you.",
  priceTest: (range: string[] | null, usual: string | null, found: { prices: number; of: number }, free: boolean, printed: string[] = []) => ({
    title: "A price shown to ten people",
    do: `Write one page that says what yours would do and one price a month that you could live on. Say plainly that it is not built yet, and show the same page to ten people.${range ? ` ${printed.length > 0 ? "A price tied to a plan, by the month or year," : "The cheapest price by the month or year"} was found for ${found.prices} of ${found.of} companies.${range.length === 1 ? ` It is ${range[0]}.` : ` The lowest is ${range[0]}. The highest is ${range[1]}.`}` : ""}${usual ? ` The highest that is not an Enterprise plan is ${usual}.` : ""}${printed.map((sentence) => ` ${sentence}.`).join("")}${free ? " Some here cost nothing to start, so ask why they would pay you." : ""} Ask each to pay the first month now, for example by bank transfer, and return it if you drop the idea.`,
    forIt: "Two or more pay.",
    against: "They say kind things, and nobody pays.",
  }),
  pricesUnknown: (names: string) => `What ${names} charge: no price for this product was found on the pages read.`,
  pricesTest: (names: string) => ({
    title: "Find out what they charge",
    do: `Open the pricing pages of ${names}, or ask for a price as a buyer would. Write down what one person would pay in a month.`,
    forIt: "You could charge about the same or less, for something better, and still earn enough.",
    against: "They charge less than you would need to earn a living.",
  }),
  sumsToo: (names: string, n: number) => `${names} also ${n === 1 ? "shows" : "show"} sums on ${n === 1 ? "its own page" : "their own pages"} that name no plan. So they are not compared with the prices that are tied to a plan.`,
  sumsLink: "See those sums",
  elsewhere: "This page holds only what code can count or match to a quote.",
  gapsOnBrief: "The AI’s ideas about gaps to take are on the brief.",
  complaintsUnknown: "What their users dislike: too few poor reviews were read to say.",
  complaintsTest: (names: string) => ({
    title: "Read their poor reviews",
    do: `Read the newest twenty poor reviews of ${names}, in an app store or on a review site, and write down what each one complains of.`,
    forIt: "One complaint comes back five times or more, and you can fix it.",
    against: "The complaints are scattered, or are about things you could not do better.",
  }),
  reachUnknown: "Whether you can reach enough of these buyers.",
  reachTest: {
    title: "A page with a sign-up",
    do: "Make one page that says what yours does and for whom. Give it a place to leave a phone number or an email address, whichever your buyers use. Put it where they already are, and give it two weeks.",
    forIt: "Of every 100 people who open it, five or more leave one.",
    against: "Fewer than one in 100 does. In between, it is not settled: change the page and try again.",
  },
} as const;

/** Three ways a report could begin (RR-88), to be shown to people before the page is changed. No page of the site shows these yet. DRAFT. */
export const OPENINGS_VIEW = {
  fromPages: (names: string) => `Counted from the pages of ${names}.`,
  span: (low: string, high: string) => `${low} to ${high}`,
  range: (range: string, perSeat: boolean, n: number, of: number) => `Prices found run from ${range} a year${perSeat ? " per user" : ""}, at ${n} of ${of} competitors.`,
  yearly: (price: string, offer: boolean, name: string) => `${price} a year${offer ? " on offer" : ""} at ${name}`,
  monthly: (range: string) => `${range} a month`,
  oneAndPrinted: (one: string, printed: string, n: number) => `Paid prices found: ${one}, and ${printed} at ${n} ${n === 1 ? "other that names" : "others that name"} no plan.`,
  onlyOne: (one: string, rest: number) => `One paid price was found: ${one}. None was found for the other ${rest}.`,
  printedOnly: (printed: string, n: number, of: number) => `Paid prices found are ${printed}, at ${n} of ${of} competitors, with no plan named.`,
  noPrice: (of: number) => `No paid price was found on the pages read of the ${of} competitors.`,
  mixed: (currencies: string, n: number, of: number) => `The paid prices found are in ${currencies}, at ${n} of ${of} competitors, so they are not compared.`,
  fromPricing: (names: string) => `The cheapest price found on the pages of ${names}.`,
  enterprise: (name: string, price: string) => `${price} is ${name}’s Enterprise plan, the only price found for it.`,
  usual: (name: string, price: string) => `${name}’s page gives ${price} as the usual price.`,
  vat: (name: string) => `${name}’s price is plus VAT.`,
  unstated: (name: string, price: string, large: boolean) => `${name} prints ${price} with no month or year${large ? " (an Enterprise plan)" : ""}.`,
  none: (names: string) => `No price was found for ${names}.`,
  complaint: (topics: string, n: number, companies: number, of: number, equal: number) => `In 1 and 2 star app reviews, the most frequent complaint is ${topics}: ${n} reviews${equal > 1 ? " each" : ""}, at ${companies} of ${of} competitors.`,
  fromReviews: (names: string) => `Counted from 1 and 2 star reviews among the newest App Store reviews read of ${names}. An AI sorted each review into topics, and code counted them.`,
  noApps: (names: string) => `No app store reviews were counted for ${names}.`,
  noneCounted: (read: number, of: number) => `No honest line can be made: no poor app review about any one thing was counted (app reviews were counted for ${read} of ${of} competitors).`,
  tooFew: (topics: string, n: number, companies: number, read: number, of: number) => `No honest line can be made: ${topics} is named most often in poor app reviews (${n}), but only at ${companies} of the ${of} competitors. App reviews were counted for ${read} of them.`,
} as const;
