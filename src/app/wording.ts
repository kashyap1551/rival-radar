// Every sentence a user sees on a page. All of it is DRAFT until the owner approves it (listed in the round reports).
// Plain English, sentence case, no emoji.

export const UI = {
  title: "Rival Radar",
  subheading:
    "Describe your startup idea. Get a market report built on evidence: who your competitors are, how they price, what they promise, how they sell, and what their customers love and hate. Every line shows the quote it comes from.",
  startLink: "Start a report",
} as const;

export const START = {
  title: "Start a report",
  intro: "Describe your idea and pick the countries you want to sell in. We propose competitors, and you confirm them before anything else is read.",
  ideaLabel: "Your idea",
  ideaHelp: "Between 20 and 600 characters.",
  ideaCount: (n: number) => `${n} of 600 characters`,
  countriesLegend: "Countries",
  countriesHelp: "Pick at least one.",
  codeLabel: "Access code (optional)",
  codeHelp: "With the owner's access code you get a full report on 5 to 8 competitors. Without it you get a free brief on 3 competitors.",
  submit: "Find competitors",
  starting: "Starting",
  continueTitle: "Your reports",
  continueIntro: "Reports in progress are kept in this browser. Open one to carry on where it stopped.",
  openReport: (idea: string) => `Open the report: ${idea}`,
  noStorage: "This browser cannot keep reports. Progress is lost when you close this tab.",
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
  tokens: (used: number, cap: number) => `Tokens used: ${used.toLocaleString("en-US")} of ${cap.toLocaleString("en-US")}`,
  sources: (n: number) => `Sources read: ${n}`,
  stepTokens: (n: number) => `Tokens used: ${n.toLocaleString("en-US")}`,
  showSources: "Show the sources",
  nothingMoreBuilt: "The steps that are built are done. The rest is not built yet.",
  needsYou: "Your answer is needed: confirm the competitors below.",
  stopped: "A step stopped. You can try it again in the list below.",
  retry: "Try again",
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
  homeAndProductAnswer: "The home page and the product page answer.",
  homeAnswers: "The home page answers.",
  alsoInAppStore: (ratings: number) => `Also in the App Store: ${ratings.toLocaleString("en-US")} ratings.`,
  unusable: (why: string) => `Cannot be used. ${why}`,
  productPage: "Product page",
  remove: (name: string) => `Remove ${name}`,
  removeButton: "Remove",
  chosen: (n: number, problem: string | null) => (problem ? `${n} chosen. ${problem}` : `${n} chosen.`),
  atMost: (n: number) => `You can pick at most ${n}. Untick one to pick another.`,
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
  intro: "Each fact shows the words it rests on. Code copied those words from the page and found them there again. A reading is a fact whose words only partly state it: read it with care.",
  reading: "Reading",
  quoteFrom: (page: string, date: string) => `From the ${page}, read on ${date}:`,
  archiveCopy: "A copy from the web archive.",
  noFacts: "No facts were found for this competitor.",
  droppedTitle: (n: number) => `Set aside (${n})`,
  droppedIntro: "These claims were not kept, and why.",
  quoteWas: "Its quote was:",
  notesTitle: "Notes",
} as const;

// DRAFT (RR-03, part D): the history of prices and promises.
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

// DRAFT (RR-04, part D5): what customers say, counted from reviews and comments.
export const VOICE_VIEW = {
  title: "What customers say",
  intro: "Reviews come from the App Store and comments from Hacker News. An AI only tags each text by topic and tone. Code counts the tags, and code found each example quote again in the text it was taken from.",
  noTexts: "No reviews or comments were found for this competitor.",
  appUsed: (country: string, app: string, seller: string) => `${country} App Store: ${app}, sold by ${seller || "an unnamed seller"}.`,
  matched: { domain: "Its seller's web address is the competitor's own.", name: "Its seller's name is the company's name." },
  noApp: (country: string) => `${country} App Store: no app that is clearly theirs was found, so no reviews were read there.`,
  sourceTitle: { appstore: "App Store reviews", hn: "Hacker News comments" },
  readLine: (read: number, tagged: number, notAbout: number, untagged: number) =>
    `${read} read. ${tagged} about the product. ${notAbout} about something else. ${untagged} could not be tagged.`,
  toneLine: (positive: number, mixed: number, negative: number) => `Tone: ${positive} positive, ${mixed} mixed, ${negative} negative.`,
  noTopics: "No text could be counted by topic.",
  // DRAFT (RR-05, answer 3): only the newest texts of a competitor are tagged.
  newestOnly: (tagged: number, read: number, source: "appstore" | "hn") => `The newest ${tagged} of ${read} ${source === "appstore" ? "reviews" : "comments"} were tagged.`,
  stars: (lowStar: number, count: number) => `${lowStar} of ${count} at 1 or 2 stars (${Math.round((lowStar / count) * 100)}%)`,
  topicLine: (topic: string, count: number, tagged: number) => `${topic[0].toUpperCase()}${topic.slice(1)}: ${count} of ${tagged}`,
  notesTitle: "Notes",
} as const;
