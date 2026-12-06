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
