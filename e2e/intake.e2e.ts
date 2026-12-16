import { readFile } from "node:fs/promises";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { BRIEFS_USED_UP, REPORTS_USED_UP } from "../src/lib/intake/dailyCap";
import { AI_SERVICE_UNAVAILABLE, FREE_CAPACITY_USED_UP, TOKEN_LIMIT_REACHED, type Confirmed, type Proposal } from "../src/lib/intake/types";
import { CONFIRM, FACTS_VIEW, HISTORY_VIEW, OPEN_SAVED, REPORT_VIEW, RUN, START, VOICE_VIEW } from "../src/app/wording";
import { FILE_PROBLEM, parseReportFile } from "../src/lib/report/file";
import { accessible, closeProof, proof, showSection, watch } from "./helpers";

// RR-01: the start page, the report page with its progress view, and the confirm step, in a real browser. RR-02: the steps that read
// the pages and find the facts. RR-03: the step that reads their history. RR-04: the steps that read and tag reviews and comments. RR-05: the lessons, the report page and the exports. The server's step routes are answered by the test (page.route),
// so nothing here reaches a website or an AI. Screenshots go to screenshots/rr-01/ to rr-05/ (not kept in git).

const IDEA = "A UPI app for flatmates to split rent, bills and groceries.";

const ok = (n: number, name: string): Proposal => ({
  company: `${name} Labs`,
  product: name,
  domain: `${name.toLowerCase()}.example.com`,
  productPage: `https://${name.toLowerCase()}.example.com/product`,
  reason: `${name} also helps flatmates share costs.`,
  origin: "ai",
  check: {
    ok: true,
    sources: [
      { url: `https://${name.toLowerCase()}.example.com/`, what: "home page" },
      { url: `https://${name.toLowerCase()}.example.com/product`, what: "product page" },
    ],
  },
  ticked: n <= 6,
});

const PROPOSALS: Proposal[] = [
  ...["Splitly", "Billmate", "Roomfund", "Chorepay"].map((name, i) => ok(i + 1, name)),
  // The AI's product page was not found: the home page stands in, and the App Store found it too (RR-02).
  {
    ...ok(5, "Flatwise"),
    appStore: { name: "Flatwise", ratingCount: 2500, url: "https://apps.apple.com/us/app/id5" },
    check: { ok: true as const, sources: [{ url: "https://flatwise.example.com/", what: "home page" }], note: "Product page not found; the home page is used.", fallback: "home" as const },
    productPage: "https://flatwise.example.com/",
  },
  // Found only in the App Store (RR-02).
  { ...ok(6, "Housepot"), origin: "app_store" as const, reason: "Found in the App Store (12,345 ratings).", appStore: { name: "Housepot", ratingCount: 12345, url: "https://apps.apple.com/us/app/id6" } },
  { ...ok(7, "Rentcircle"), check: { ok: false, reason: "its robots.txt asks us not to read it", where: "product page" }, ticked: false },
  { ...ok(8, "Localbank"), check: { ok: false, reason: "not an ordinary public web address", where: "home page" }, ticked: false },
];

type Calls = { propose: number; check: number; confirm: number; pages: number; history: number; facts: number; reviews: number; tags: number; offer: number; selling: number; lessons: number; verdict: number; lessonsBody: { names: string[]; items: { id: string }[]; usedTokens: number }[]; factsBody: { usedTokens: number; competitor: string }[]; confirmBody: { confirmed: Confirmed[] } | null; code: string | null };

const AT = "2026-12-06T10:00:00.000Z";

/** The pages the invented server says it read for a competitor. */
const pagesOf = (domain: string) => [
  { kind: "home", url: `https://${domain}/`, capturedAt: AT, fromArchive: false, lang: "en", text: "Built for flatmates\nSplit every bill" },
  { kind: "pricing", url: `https://${domain}/pricing`, capturedAt: AT, fromArchive: true, lang: "en", text: "Plus\n$5 per month" },
];

/** What the invented server says it found: a fact, a reading, a "not found", and two claims set aside. */
const outcomeOf = (product: string, domain: string) => ({
  competitor: product,
  domain,
  claims: [
    { field: "audience", text: "It is for flatmates.", quote: "Built for flatmates", sourceUrl: `https://${domain}/`, capturedAt: AT, page: "home", fromArchive: false, lines: [1, 1], kind: "fact" },
    { field: "plan", plan: "Plus", text: "The Plus plan costs $5 per month.", quote: "Plus $5 per month", sourceUrl: `https://${domain}/pricing`, capturedAt: AT, page: "pricing", fromArchive: true, lines: [3, 4], kind: "reading" },
  ],
  notFound: [{ what: "a free plan", text: "Not found on the pages read: a free plan (home page and pricing page (archive copy), read on 6 December 2026)." }],
  dropped: [
    { text: "The Pro plan costs $9.", reason: "plan_not_in_quote", quote: "$9" },
    { text: "It is the best app.", reason: "not_supported", quote: "Split every bill" },
  ],
  counts: { aiClaims: 5, refusedByCode: 1, movedToNotFound: 0, support: { yes: 1, partly: 1, no: 1, unanswered: 0 }, kept: 2 },
  notes: [],
});

/**
 * What the invented server says the features are: every competitor lists "split bills" (on its home page); Splitly alone lists "flatmate setup" (a reading) and Billmate alone
 * lists "monthly plans" (on its pricing page). The quotes stand in the pages that `pagesOf` gives.
 */
const offerOf = (product: string, domain: string) => {
  const claim = (name: string, text: string, quote: string, where: "home" | "pricing", kind: "fact" | "reading" = "fact") => ({
    name,
    text,
    quote,
    sourceUrl: where === "home" ? `https://${domain}/` : `https://${domain}/pricing`,
    capturedAt: AT,
    page: where,
    fromArchive: where === "pricing",
    lines: [1, 1],
    kind,
  });
  const claims = [
    claim("split bills", "It splits every bill between flatmates.", "Split every bill", "home"),
    ...(product === "Splitly" ? [claim("flatmate setup", "It is set up for flatmates.", "Built for flatmates", "home", "reading")] : []),
    ...(product === "Billmate" ? [claim("monthly plans", "It has a plan that is paid by the month.", "$5 per month", "pricing")] : []),
  ];
  return { competitor: product, domain, claims, dropped: [], counts: { aiClaims: claims.length, refusedByCode: 0, movedToNotFound: 0, support: { yes: claims.filter((c) => c.kind === "fact").length, partly: claims.filter((c) => c.kind === "reading").length, no: 0, unanswered: 0 }, kept: claims.length }, notes: [] };
};

/** What the invented server says about how they sell: Splitly has a careers page with two roles, Billmate one with one role, and the others have none. */
const sellingOf = (product: string, domain: string) => {
  const base = { competitor: product, domain, dropped: [], counts: { aiRoles: 0, refusedByCode: 0, kept: 0 } };
  const careers = (text: string, roles: { title: string; team: string }[]) => ({
    ...base,
    page: { url: `https://${domain}/careers`, capturedAt: AT, text },
    roles: roles.map((r) => ({ ...r, quote: r.title })),
    counts: { aiRoles: roles.length, refusedByCode: 0, kept: roles.length },
    notes: [],
  });
  if (product === "Splitly") return careers("Careers\nEngineering\nBackend Engineer\nSales\nAccount Executive", [{ title: "Backend Engineer", team: "Engineering" }, { title: "Account Executive", team: "Sales" }]);
  if (product === "Billmate") return careers("Careers\nSupport\nSupport Agent", [{ title: "Support Agent", team: "Support" }]);
  return { ...base, page: null, roles: [], notes: ["No careers page was found. The links of the home page, /careers, /jobs and /about/careers were tried."] };
};

const COPIES = (domain: string) => [
  { page: "pricing", capturedAt: "2026-03-10T10:00:00Z", url: `https://web.archive.org/web/20260310100000/https://${domain}/pricing`, fromArchive: true },
  { page: "pricing", capturedAt: "2026-06-10T10:00:00Z", url: `https://web.archive.org/web/20260610100000/https://${domain}/pricing`, fromArchive: true },
  { page: "pricing", capturedAt: "2026-09-10T10:00:00Z", url: `https://web.archive.org/web/20260910100000/https://${domain}/pricing`, fromArchive: true },
  { page: "pricing", capturedAt: AT, url: `https://${domain}/pricing`, fromArchive: false },
];

/** What the invented server says it read of a competitor's history: two changes, one price held back and one change set aside (Splitly); no history (Roomfund); or no change. */
const historyOf = (product: string, domain: string) => {
  const base = { competitor: product, domain, changes: [], held: [], dropped: [], copies: COPIES(domain), counts: { aiChanges: 0, refusedByCode: 0, held: 0, kept: 0, pairs: 3, pairsChanged: 0, pairsAsked: 0 }, notes: [] };
  if (product === "Splitly") {
    const side = (date: string, quote: string, fromArchive = true) => ({ quote, sourceUrl: fromArchive ? `https://web.archive.org/web/${date.replace(/-/g, "")}100000/https://${domain}/pricing` : `https://${domain}/pricing`, capturedAt: `${date}T10:00:00Z`, fromArchive, lines: [2, 3] });
    const price = { kind: "price", plan: "Plus", page: "pricing", text: "The Plus plan went from $5 to $6 per month.", before: side("2026-06-10", "Plus $5 per month"), after: side("2026-09-10", "Plus $6 per month") };
    const trial = { kind: "trial", page: "pricing", text: "The free trial grew from 14 to 30 days.", before: side("2026-06-10", "Free trial for 14 days"), after: side("2026-12-06", "Free trial for 30 days", false) };
    return {
      ...base,
      result: "changes",
      summary: "Found 2 changes between 10 March 2026 and 6 December 2026. 1 price change was held back: the new price was not seen in two copies in a row.",
      changes: [price, trial],
      held: [{ ...price, text: "The Plus plan went from $6 to $7 per month.", before: side("2026-09-10", "Plus $6 per month"), after: side("2026-12-06", "Plus $7 per month", false), why: "The new price is seen in the last copy only, so it is not counted as a change yet." }],
      dropped: [{ text: "The Pro plan went from $9 to $90.", reason: "number_not_in_quote", before: "Pro $9", after: "Pro $9" }],
      counts: { aiChanges: 4, refusedByCode: 1, held: 1, kept: 2, pairs: 3, pairsChanged: 3, pairsAsked: 3 },
    };
  }
  if (product === "Roomfund") {
    const notes = ["pricing page: its robots.txt asks us not to read it.", "home page: the web archive has no copy of it in the last two years."];
    return { ...base, result: "unreadable", summary: `No history could be read. ${notes.join(" ")}`, copies: [], notes };
  }
  return { ...base, result: "unchanged", summary: "The pages did not change between 10 March 2026 and 6 December 2026." };
};

const REVIEWS_URL = (id: number, review?: string) => `https://apps.apple.com/us/app/id${id}?see-all=reviews${review ? `#review-${review}` : ""}`;

type Text = { id: string; url: string; text: string; body: string; rating: number | null; date: string; source: "appstore" | "hn"; country: "US" | null; signature: string };
const reviewText = (appId: number, n: number, rating: number, body: string): Text => ({ id: `review-${appId}${n}`, url: REVIEWS_URL(appId, `${appId}${n}`), text: `Title ${n}\n${body}`, body, rating, date: `2026-11-${10 + n}T10:00:00-07:00`, source: "appstore", country: "US", signature: "invented" });
const commentText = (domain: string, n: number, body: string): Text => ({ id: `hn-${domain}-${n}`, url: `https://news.ycombinator.com/item?id=${domain.length}${n}`, text: body, body, rating: null, date: "2026-10-01T00:00:00Z", source: "hn", country: null, signature: "invented" });

/**
 * What the invented server says it read: Splitly has an app, reviews and comments; Roomfund has no app but one comment; Billmate has nothing;
 * Chorepay and Paypool have an app with two reviews each, and one of Paypool's cannot be tagged (it has no word the invented AI knows).
 */
const voiceReadOf = (product: string, domain: string, countries: string[]) => {
  const app = (id: number, name: string) => ({ country: "US", id, name, seller: `${product} Labs`, matchedBy: "domain", reviewsUrl: REVIEWS_URL(id), read: 0 });
  const noApp = (list: string[]) => list.map((country) => ({ country, reason: "no app that is clearly theirs was found" }));
  const other = countries.filter((c) => c !== "US");
  const base = { competitor: product, domain, apps: [] as object[], noApp: noApp(countries), texts: [] as Text[], notes: [] as string[] };
  if (product === "Splitly") {
    const texts = [
      reviewText(11, 1, 1, "The price doubled this year and I am leaving for good."),
      reviewText(11, 2, 2, "Too expensive now, the price is not fair for flatmates."),
      reviewText(11, 3, 5, "It is easy to use and my flatmates got it in a minute."),
      reviewText(11, 4, 1, "The app will crash every time I open the bills screen."),
      commentText(domain, 1, "Splitly is the one we use, it is easy to use for a house."),
      commentText(domain, 2, "Splitly raised the price again, which is a shame."),
    ];
    return { ...base, apps: [{ ...app(11, "Splitly: Split Bills"), read: 4 }], noApp: noApp(other), texts };
  }
  if (product === "Roomfund") return { ...base, texts: [commentText(domain, 1, "Roomfund is easy to use but it has no way to export a list.")] };
  if (product === "Billmate") return base;
  const id = product === "Chorepay" ? 12 : 13;
  const texts = [reviewText(id, 1, 1, "The price went up and the support never answered me."), reviewText(id, 2, 4, product === "Paypool" ? "Nothing to say about the banana." : "It is easy to use and I like how it looks.")];
  return { ...base, apps: [{ ...app(id, `${product}: Shared Money`), read: 2 }], noApp: noApp(other), texts };
};

/** The invented AI tags by a few words. A text with none of them is left without a tag. */
const tagOf = (text: Text) => {
  const price = /price|expensive/.test(text.body);
  const bug = /crash/.test(text.body);
  const easy = /easy to use/.test(text.body);
  if (!price && !bug && !easy) return null;
  return { textId: text.id, topics: [price ? "price" : bug ? "bugs" : "ease of use"], sentiment: price || bug ? "negative" : "positive", about: true };
};

type PostedItem = { id: string; competitor: string | null; text: string };

/**
 * What the invented server says the lessons are: three lessons built from the ids it is sent (so they always cite what the page really lists), one the checks turned down,
 * a role for each competitor that has a claim, and one line about what is changing. No number is written in them: the invented AI has no digits to check.
 */
const lessonsOf = (names: string[], items: PostedItem[]) => {
  const claims = items.filter((i) => i.id.startsWith("c"));
  const counts = items.filter((i) => i.id.startsWith("n"));
  const roles = ["leader", "challenger", "newcomer"] as const;
  const players = names.map((name, i) => {
    const own = claims.filter((c) => c.competitor === name).slice(0, 2).map((c) => c.id);
    return { competitor: name, role: own.length ? roles[i % roles.length] : null, claimIds: own };
  });
  const lessons = [
    { id: "L1", kind: "gap", text: "Most of them show no free plan on the pages read, so a free start for one household is open.", claimIds: [claims[0].id, claims[1].id] },
    { id: "L2", kind: "avoid", text: "A price that moves up draws complaints about price, so keep the first price steady.", claimIds: [claims[2].id, counts[0].id] },
    { id: "L3", kind: "pitch", text: "Say who it is for in the first line, as the leaders do.", claimIds: [claims[0].id, counts[1]?.id ?? claims[3].id] },
  ];
  return {
    lessons,
    rejected: [{ text: "Everyone wants a better app.", reasons: ['it holds the generic phrase "better app" without naming a competitor or a number'] }],
    written: 4,
    rewritten: false,
    rewriteNote: null,
    players,
    summary: [{ text: "Prices are moving and customers talk about price.", claimIds: [claims[2].id, counts[0].id] }],
    summaryDropped: 0,
    shownIds: items.map((i) => i.id),
  };
};

/** Answers the step routes. `propose` and `facts` may be replaced to test a refused step. */
const VERDICT_LINE = "Most competitors publish no price, so a clear one could stand out.";

async function fakeSteps(page: Page, calls: Calls, propose?: () => object, facts?: (n: number) => { status: number; body: object } | null) {
  await page.route("**/api/run/propose", async (route) => {
    calls.propose++;
    calls.code = route.request().headers()["x-rival-radar-access-code"] ?? null;
    const body = propose?.() ?? { ok: true, mode: "full", proposals: PROPOSALS, sources: PROPOSALS.flatMap((p) => (p.check.ok ? p.check.sources : [])), notes: [], tokens: 2480, usage: {} };
    await route.fulfill({ status: (body as { ok: boolean }).ok ? 200 : 429, json: body });
  });
  await page.route("**/api/run/check", async (route) => {
    calls.check++;
    const added: Proposal = { ...ok(9, "Paypool"), origin: "added", reason: "Added by you.", ticked: true };
    await route.fulfill({ json: { ok: true, mode: "full", proposal: added } });
  });
  await page.route("**/api/run/pages", async (route) => {
    calls.pages++;
    const { domain } = route.request().postDataJSON() as { domain: string };
    await route.fulfill({ json: { ok: true, mode: "full", domain, pages: pagesOf(domain), notes: [], sources: pagesOf(domain).map((p) => ({ url: p.url, what: p.kind === "home" ? "home page" : "pricing page (web archive copy)" })) } });
  });
  await page.route("**/api/run/history", async (route) => {
    calls.history++;
    const body = route.request().postDataJSON() as { competitor: string; domain: string };
    const outcome = historyOf(body.competitor, body.domain);
    // The first request of the history route answers with a plan; here nothing is left to ask, so the plan holds the outcome (RR-05, answer 7).
    const plan = { competitor: outcome.competitor, domain: outcome.domain, asOf: AT, copies: outcome.copies, notes: outcome.notes, counts: outcome.counts, between: "", range: "", asks: [], final: outcome };
    await route.fulfill({ json: { ok: true, mode: "full", plan, sources: outcome.copies.filter((c) => c.fromArchive).map((c) => ({ url: c.url, what: "pricing page (web archive copy)" })), tokens: outcome.result === "changes" ? 1000 : 0 } });
  });
  await page.route("**/api/run/facts", async (route) => {
    calls.facts++;
    const body = route.request().postDataJSON() as { competitor: string; domain: string; usedTokens: number };
    calls.factsBody.push({ usedTokens: body.usedTokens, competitor: body.competitor });
    const special = facts?.(calls.facts);
    if (special) return route.fulfill({ status: special.status, json: special.body });
    await route.fulfill({ json: { ok: true, mode: "full", outcome: outcomeOf(body.competitor, body.domain), tokens: 3100, usage: {} } });
  });
  await page.route("**/api/run/reviews", async (route) => {
    calls.reviews++;
    const body = route.request().postDataJSON() as { product: string; domain: string; countries: string[] };
    const voice = voiceReadOf(body.product, body.domain, body.countries);
    await route.fulfill({ json: { ok: true, mode: "full", voice, sources: voice.apps.map((a) => ({ url: (a as { reviewsUrl: string }).reviewsUrl, what: `${(a as { name: string }).name}: App Store reviews (US)` })), tokens: 0 } });
  });
  await page.route("**/api/run/tags", async (route) => {
    calls.tags++;
    const body = route.request().postDataJSON() as { texts: Text[] };
    await route.fulfill({ json: { ok: true, mode: "full", tags: body.texts.flatMap((t) => tagOf(t) ?? []), failed: null, tokens: 600, usage: {} } });
  });
  await page.route("**/api/run/offer", async (route) => {
    calls.offer++;
    const body = route.request().postDataJSON() as { competitor: string; domain: string };
    await route.fulfill({ json: { ok: true, mode: "full", outcome: offerOf(body.competitor, body.domain), tokens: 1500, usage: {} } });
  });
  await page.route("**/api/run/selling", async (route) => {
    calls.selling++;
    const body = route.request().postDataJSON() as { competitor: string; domain: string };
    const outcome = sellingOf(body.competitor, body.domain);
    await route.fulfill({ json: { ok: true, mode: "full", outcome, sources: outcome.page ? [{ url: outcome.page.url, what: "careers page" }] : [], tokens: outcome.page ? 800 : 0, usage: {} } });
  });
  await page.route("**/api/run/lessons", async (route) => {
    calls.lessons++;
    const body = route.request().postDataJSON() as { names: string[]; items: PostedItem[]; usedTokens: number };
    calls.lessonsBody.push({ names: body.names, items: body.items, usedTokens: body.usedTokens });
    await route.fulfill({ json: { ok: true, mode: "full", result: lessonsOf(body.names, body.items), tokens: 4000, usage: { "qwen/qwen3.8-27b": { calls: 1, promptTokens: 3200, completionTokens: 800 } } } });
  });
  // The brief's one-line verdict (RR-15): a sentence that holds nothing the lines could lack.
  await page.route("**/api/run/verdict", async (route) => {
    calls.verdict++;
    await route.fulfill({ json: { ok: true, mode: "full", result: { verdict: VERDICT_LINE, refused: [] }, tokens: 900, usage: { "qwen/qwen3.8-27b": { calls: 1, promptTokens: 850, completionTokens: 50 } } } });
  });
  await page.route("**/api/run/confirm", async (route) => {
    calls.confirm++;
    calls.confirmBody = route.request().postDataJSON() as Calls["confirmBody"];
    await route.fulfill({ json: { ok: true, mode: "full", confirmed: calls.confirmBody!.confirmed, range: { min: 5, max: 8 } } });
  });
}

const newCalls = (): Calls => ({ propose: 0, check: 0, confirm: 0, pages: 0, history: 0, facts: 0, reviews: 0, tags: 0, offer: 0, selling: 0, lessons: 0, verdict: 0, lessonsBody: [], factsBody: [], confirmBody: null, code: null });

async function startReport(page: Page) {
  await page.goto("/start", { waitUntil: "networkidle" });
  await page.getByLabel(START.ideaLabel).fill(IDEA);
  await page.getByLabel("United States").check();
  await page.getByLabel("India").check();
  await page.getByLabel(START.codeLabel).fill("invented-code-for-the-fixture-00");
  await page.getByRole("button", { name: START.submit }).click();
  await expect(page).toHaveURL(/\/run\/[\w-]+$/);
}

/** Starts a report, takes the same five competitors as the long test, and waits until the report is made. */
async function makeReport(page: Page, calls: Calls) {
  await startReport(page);
  await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
  await page.getByRole("checkbox", { name: /Housepot/ }).uncheck();
  await page.getByRole("checkbox", { name: /Flatwise/ }).uncheck();
  await page.getByLabel(CONFIRM.domainLabel).fill("paypool.example.com");
  await page.getByRole("button", { name: CONFIRM.addButton }).click();
  await expect(page.getByRole("checkbox", { name: /Paypool/ })).toBeChecked();
  await page.getByRole("button", { name: CONFIRM.submit }).click();
  await expect(page.getByText(RUN.ready, { exact: true })).toBeVisible({ timeout: 30_000 });
  expect(calls.lessons).toBe(1);
}

/** The text of every link that shows an address must be that address, so that a printed page can be followed. */
async function linksShowTheirAddress(page: Page) {
  // Every link that goes on paper shows its address. The list of changes at the top (RR-16) is on the screen only and names the page instead; each address it links to is written out below.
  const found = await page.locator("article a[href^='http']").evaluateAll((links) => {
    const paper = links.filter((a) => !a.closest(".no-print"));
    // The text that goes on paper (RR-53): a voice link says what it opens on the screen and writes its address on paper, so the words marked `print:hidden` are left out.
    const drawn = (a: Element) => {
      const copy = a.cloneNode(true) as Element;
      copy.querySelectorAll(".print\\:hidden").forEach((e) => e.remove());
      return (copy.textContent ?? "").trim();
    };
    const written = new Set(paper.filter((a) => drawn(a) === a.getAttribute("href")).map((a) => a.getAttribute("href")));
    return {
      bad: paper.filter((a) => !written.has(a.getAttribute("href")) || drawn(a) !== a.getAttribute("href")).map((a) => `${drawn(a)} -> ${a.getAttribute("href")}`),
      unwritten: links.filter((a) => a.closest(".no-print") && !written.has(a.getAttribute("href"))).map((a) => a.getAttribute("href")),
    };
  });
  expect(found.bad, "links whose text is not their address").toEqual([]);
  expect(found.unwritten, "addresses that are linked but written out nowhere").toEqual([]);
}

const stepRow = (page: Page, label: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3, name: new RegExp(label) }) });

for (const theme of ["light", "dark"] as const) {
  test.describe(theme, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
    });

    test("the start page asks for an idea and countries, explains what is missing, and opens the report", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      await fakeSteps(page, newCalls());
      await page.goto("/start", { waitUntil: "networkidle" });
      await expect(page).toHaveTitle(/Start a report/);
      await expect(page.getByRole("heading", { level: 1, name: START.title })).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-01/start-${info.project.name}-${theme}.png`, fullPage: true });

      // Nothing filled in: both problems are said, and the idea gets the focus.
      await page.getByRole("button", { name: START.submit }).click();
      await expect(page.getByText("Write at least 20 characters about your idea.")).toBeVisible();
      await expect(page.getByText("Pick at least one country.")).toBeVisible();
      await expect(page.getByLabel(START.ideaLabel)).toBeFocused();
      await expect(page.getByLabel(START.ideaLabel)).toHaveAttribute("aria-invalid", "true");
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-01/start-problems-${info.project.name}-${theme}.png`, fullPage: true });

      await page.getByLabel(START.ideaLabel).fill(IDEA);
      await expect(page.getByText(START.ideaCount(IDEA.length))).toBeVisible();
      await page.getByRole("button", { name: START.submit }).click();
      await expect(page.getByText("Write at least 20 characters about your idea.")).toHaveCount(0);
      await expect(page.getByText("Pick at least one country.")).toBeVisible();
      await expect(page.getByLabel("United States")).toBeFocused();

      // Too long.
      await page.getByLabel(START.ideaLabel).fill("x".repeat(601));
      await page.getByLabel("India").check();
      await page.getByRole("button", { name: START.submit }).click();
      await expect(page.getByText("Keep your idea to 600 characters or fewer.")).toBeVisible();
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });

    test("the report page shows the progress, the confirm step and what the user changes, and resumes after a reload and after the tab is closed", async ({ page, context, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      await fakeSteps(page, calls);

      await startReport(page);
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      expect(calls.propose).toBe(1);
      expect(calls.code, "the access code travels in its header").toBe("invented-code-for-the-fixture-00");

      // The progress view.
      await expect(page.getByRole("heading", { level: 1, name: RUN.title })).toBeVisible();
      await expect(page.getByText(IDEA, { exact: true })).toBeVisible();
      await expect(page.getByText("Full report · United States, India")).toBeVisible();
      await expect(stepRow(page, "Propose competitors").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(page, "Propose competitors").getByText(RUN.sources(11))).toBeVisible();
      await expect(stepRow(page, "Propose competitors").getByText(RUN.stepTokens(2480))).toBeVisible();
      await expect(stepRow(page, "Confirm competitors").getByText(RUN.status.needs_you)).toBeVisible();
      await expect(stepRow(page, "Read their pages").getByText(RUN.status.waiting)).toBeVisible();
      await expect(page.getByText(RUN.tokens(2480, 150000))).toBeVisible();
      await expect(page.getByText(/About \d+ minutes? left/).first()).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-01/confirm-${info.project.name}-${theme}.png`, fullPage: true });

      // The competitors: six tick-able, two that failed a check, each with its reason.
      await expect(page.getByRole("checkbox")).toHaveCount(8);
      // Where a competitor came from (RR-02).
      await expect(page.getByText("Found in the App Store (12,345 ratings).")).toBeVisible();
      await expect(page.getByText(CONFIRM.alsoInAppStore(2500))).toBeVisible();
      await expect(page.getByText(`${CONFIRM.homeAnswers} Product page not found; the home page is used.`)).toBeVisible();
      await expect(page.getByText(CONFIRM.unusable("Product page: its robots.txt asks us not to read it"))).toBeVisible();
      await expect(page.getByText(CONFIRM.unusable("Home page: not an ordinary public web address"))).toBeVisible();
      await expect(page.getByRole("checkbox", { name: /Rentcircle/ })).toBeDisabled();
      await expect(page.getByText(CONFIRM.chosen(6, null))).toBeVisible();

      // Picking too few is said, and stops the button.
      await page.getByRole("checkbox", { name: /Housepot/ }).uncheck();
      await page.getByRole("checkbox", { name: /Flatwise/ }).uncheck();
      await expect(page.getByText(CONFIRM.chosen(4, "Pick 5 to 8 competitors. You have picked 4."))).toBeVisible();
      await expect(page.getByRole("button", { name: CONFIRM.submit })).toBeDisabled();
      await page.getByRole("button", { name: CONFIRM.remove("Rentcircle") }).click();
      await expect(page.getByRole("checkbox")).toHaveCount(7);

      // Adding one by domain.
      await page.getByLabel(CONFIRM.domainLabel).fill("paypool.example.com");
      await page.getByRole("button", { name: CONFIRM.addButton }).click();
      await expect(page.getByRole("checkbox", { name: /Paypool/ })).toBeChecked();
      expect(calls.check).toBe(1);
      await expect(page.getByText(CONFIRM.chosen(5, null))).toBeVisible();
      await expect(page.getByRole("button", { name: CONFIRM.submit })).toBeEnabled();

      // A reload: the access code is held in the page's memory only (RR-06), so the page asks for it again and sends nothing until it is typed.
      await page.reload({ waitUntil: "networkidle" });
      await expect(page.getByText(RUN.codeNeeded)).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toHaveCount(0);
      expect(await page.evaluate(() => JSON.stringify([...Object.entries(localStorage), ...Object.entries(sessionStorage)]))).not.toContain("invented-code-for-the-fixture-00");
      await page.getByLabel(RUN.codeLabel).fill("invented-code-for-the-fixture-00");
      await page.getByRole("button", { name: RUN.carryOn }).click();
      // The step is not asked again, and the user's changes are still there.
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(page.getByRole("checkbox")).toHaveCount(8);
      await expect(page.getByRole("checkbox", { name: /Housepot/ })).not.toBeChecked();
      await expect(page.getByRole("checkbox", { name: /Paypool/ })).toBeChecked();
      await expect(page.getByText(CONFIRM.chosen(5, null))).toBeVisible();
      expect(calls.propose, "no second proposal after a reload").toBe(1);

      // The tab is closed and the report is opened again from its address.
      const address = page.url();
      await page.close();
      const reopened = await openAgain(context, address, calls, theme);
      // The code was kept in the closed tab only (RR-02): the report asks for it, and sends nothing until it is answered.
      await expect(reopened.getByText(RUN.codeNeeded)).toBeVisible();
      await expect(reopened.getByRole("heading", { level: 2, name: CONFIRM.title })).toHaveCount(0);
      await accessible(reopened);
      await reopened.screenshot({ path: `screenshots/rr-02/run-code-${info.project.name}-${theme}.png`, fullPage: true });
      await reopened.getByLabel(RUN.codeLabel).fill("invented-code-for-the-fixture-00");
      await reopened.getByRole("button", { name: RUN.carryOn }).click();
      await expect(reopened.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(reopened.getByText(RUN.codeNeeded)).toHaveCount(0);
      await expect(reopened.getByRole("checkbox", { name: /Paypool/ })).toBeChecked();
      expect(calls.propose, "no second proposal after the tab was closed").toBe(1);

      // It is also listed on the start page.
      await reopened.goto("/start", { waitUntil: "networkidle" });
      await expect(reopened.getByRole("heading", { level: 2, name: START.continueTitle })).toBeVisible();
      await expect(reopened.getByRole("link", { name: IDEA })).toBeVisible();
      await expect(reopened.getByText(RUN.status.needs_you)).toBeVisible();
      await accessible(reopened);
      await reopened.getByRole("link", { name: IDEA }).click();
      // The page was loaded again, so the code (held in memory only) is gone: the report asks for it again.
      await expect(reopened.getByText(RUN.codeNeeded)).toBeVisible();
      await reopened.getByLabel(RUN.codeLabel).fill("invented-code-for-the-fixture-00");
      await reopened.getByRole("button", { name: RUN.carryOn }).click();
      await expect(reopened.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();

      // Confirming: the server is sent the chosen competitors, the pages are read and the facts found, and the steps that are not built say so.
      await reopened.getByRole("button", { name: CONFIRM.submit }).click();
      // The steps run one after another and the last one puts the report together: the page says so, and the steps fold away behind a title (RR-05).
      await expect(reopened.getByText(RUN.ready, { exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(reopened.getByRole("heading", { level: 2, name: CONFIRM.confirmedTitle })).toBeVisible();
      expect(calls.confirm).toBe(1);
      await expect(reopened.getByRole("region", { name: RUN.progress })).toHaveCount(0);
      await reopened.getByText(RUN.progressNote, { exact: true }).click();
      await reopened.getByText(RUN.evidenceNote, { exact: true }).click();
      expect(calls.confirmBody!.confirmed.map((c) => c.product).sort()).toEqual(["Billmate", "Chorepay", "Paypool", "Roomfund", "Splitly"]);
      await expect(stepRow(reopened, "Confirm competitors").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(reopened, "Read their pages").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(reopened, "Read their pages").getByText("Read 10 pages of 5 competitors.")).toBeVisible();
      await expect(stepRow(reopened, "Read their pages").getByText(RUN.sources(10))).toBeVisible();
      await expect(stepRow(reopened, "Read their history").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(reopened, "Read their history").getByText("Read the history of 5 competitors. 2 changes found for 1 competitor. 3 competitors with no change. 1 competitor with no history that could be read. 1 price change held back until a second copy shows the new price.")).toBeVisible();
      await expect(stepRow(reopened, "Read their history").getByText(RUN.stepTokens(1000))).toBeVisible();
      await expect(stepRow(reopened, "Find the facts").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(reopened, "Find the facts").getByText(/^Found 10 facts for 5 competitors, 5 of them shown as readings\./)).toBeVisible();
      await expect(stepRow(reopened, "Read reviews and comments").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(reopened, "Read reviews and comments").getByText("Read 8 reviews and 3 comments for 5 competitors. 3 competitors with an app that is clearly theirs.")).toBeVisible();
      await expect(stepRow(reopened, "Tag reviews and comments").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(reopened, "Tag reviews and comments").getByText("Tagged 10 of 11 texts for 4 competitors with counts. 1 text could not be tagged.")).toBeVisible();
      await expect(stepRow(reopened, "Tag reviews and comments").getByText(RUN.stepTokens(3000))).toBeVisible();
      await expect(stepRow(reopened, "Find their offer").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(reopened, "Find their offer").getByText("Found 7 features for 5 competitors.")).toBeVisible();
      await expect(stepRow(reopened, "Find their offer").getByText(RUN.stepTokens(7500))).toBeVisible();
      await expect(stepRow(reopened, "Find how they sell").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(reopened, "Find how they sell").getByText("Read the careers page of 2 competitors of 5 and counted 3 open roles.")).toBeVisible();
      await expect(stepRow(reopened, "Find how they sell").getByText(RUN.sources(2))).toBeVisible();
      await expect(stepRow(reopened, "Check the evidence").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(reopened, "Check the evidence").getByText(/^Checked 19 claims against the saved pages and copies, and counted \d+ numbers\./)).toBeVisible();
      await expect(stepRow(reopened, "Write the lessons").getByText(RUN.status.done)).toBeVisible();
      await expect(stepRow(reopened, "Write the lessons").getByText("3 lessons kept. 1 lesson dropped by the checks. Fewer than 5 passed the checks, so only those are shown.")).toBeVisible();
      await expect(stepRow(reopened, "Write the lessons").getByText(RUN.stepTokens(4000))).toBeVisible();
      await expect(stepRow(reopened, "Put the report together").getByText(RUN.status.done)).toBeVisible();
      await expect(reopened.getByText(RUN.nothingMoreBuilt)).toHaveCount(0);
      expect(calls.pages).toBe(5);
      expect(calls.history).toBe(5);
      expect(calls.facts).toBe(5);
      expect(calls.reviews).toBe(5);
      // Splitly 2 groups (reviews, comments), Roomfund 1, Billmate none, Chorepay 1, Paypool 1.
      expect(calls.tags).toBe(5);
      expect(calls.offer).toBe(5);
      expect(calls.selling).toBe(5);
      // One request for the lessons, with every claim and counted number the page lists, and the tokens used so far.
      expect(calls.lessons).toBe(1);
      expect(calls.lessonsBody[0].names).toEqual(["Splitly", "Billmate", "Roomfund", "Chorepay", "Paypool"]);
      expect(calls.lessonsBody[0].items.filter((i) => i.id.startsWith("c"))).toHaveLength(19);
      expect(calls.lessonsBody[0].usedTokens).toBe(2480 + 1000 + 5 * 3100 + 3000 + 5 * 1500 + 2 * 800);
      // Each request counts what the report had used before it: 2,480 for the proposals, then 3,100 more for each competitor.
      expect(calls.factsBody.map((b) => b.usedTokens)).toEqual([3480, 6580, 9680, 12780, 15880]);
      await expect(reopened.getByText(RUN.tokens(2480 + 1000 + 5 * 3100 + 3000 + 5 * 1500 + 2 * 800 + 4000 + 900, 150000))).toBeVisible();
      // One request for the one-line verdict, after the lessons, and the brief shows the sentence (RR-15).
      expect(calls.verdict).toBe(1);
      await expect(reopened.getByRole("heading", { level: 1 }).getByText(VERDICT_LINE)).toBeVisible();
      await expect(reopened.getByRole("checkbox")).toHaveCount(0);

      // What changed over time: a dated list with both quotes, a price held back, a change set aside, "no change", and a reason when none could be read.
      const history = reopened.getByRole("region", { name: HISTORY_VIEW.title });
      await expect(history.getByRole("heading", { level: 3 })).toHaveCount(5);
      const splitly = history.getByRole("listitem").filter({ has: reopened.getByRole("heading", { level: 3, name: "Splitly" }) }).first();
      await expect(splitly.getByText(HISTORY_VIEW.results.changes, { exact: true })).toBeVisible();
      await expect(splitly.getByText("The Plus plan went from $5 to $6 per month.")).toBeVisible();
      await expect(splitly.getByText(HISTORY_VIEW.between("10 June 2026", "10 September 2026"))).toBeVisible();
      await expect(splitly.getByText(HISTORY_VIEW.before("10 June 2026"))).toHaveCount(2);
      await expect(splitly.getByText("Plus $5 per month", { exact: true })).toBeVisible();
      await expect(splitly.getByText("Plus $6 per month", { exact: true }).first()).toBeVisible();
      await expect(splitly.getByText(HISTORY_VIEW.after("6 December 2026 (the page as it is today)"))).toBeVisible();
      await expect(splitly.getByText(HISTORY_VIEW.heldTitle(1))).toBeVisible();
      await splitly.getByText(HISTORY_VIEW.heldTitle(1)).click();
      await expect(splitly.getByText(/The Plus plan went from \$6 to \$7 per month\. \(The new price is seen in the last copy only/)).toBeVisible();
      await splitly.getByText(HISTORY_VIEW.droppedTitle(1)).click();
      await expect(splitly.getByText(/The Pro plan went from \$9 to \$90\. \(a number in it is not in its quote\)\./)).toBeVisible();
      await expect(splitly.getByText(HISTORY_VIEW.copiesTitle(4))).toBeVisible();
      const roomfund = history.getByRole("listitem").filter({ has: reopened.getByRole("heading", { level: 3, name: "Roomfund" }) }).first();
      await expect(roomfund.getByText(HISTORY_VIEW.results.unreadable, { exact: true })).toBeVisible();
      await expect(roomfund.getByText(/its robots\.txt asks us not to read it/)).toBeVisible();
      const billmate = history.getByRole("listitem").filter({ has: reopened.getByRole("heading", { level: 3, name: "Billmate" }) }).first();
      await expect(billmate.getByText(HISTORY_VIEW.results.unchanged, { exact: true })).toBeVisible();
      await expect(billmate.getByText("The pages did not change between 10 March 2026 and 6 December 2026.")).toBeVisible();
      await accessible(reopened);
      await reopened.screenshot({ path: `screenshots/rr-03/history-${info.project.name}-${theme}.png`, fullPage: true });

      // What the pages say: each fact with its words, a reading marked, what was not found, and what was set aside with the reason.
      const facts = reopened.getByRole("region", { name: FACTS_VIEW.title });
      await expect(facts.getByRole("heading", { level: 3 })).toHaveCount(5);
      const first = facts.getByRole("listitem").filter({ has: reopened.getByRole("heading", { level: 3, name: "Splitly" }) }).first();
      await expect(first.getByText("It is for flatmates.")).toBeVisible();
      await expect(first.getByText("Built for flatmates", { exact: true })).toBeVisible();
      await expect(first.getByText(FACTS_VIEW.reading)).toBeVisible();
      await expect(first.getByText(/Plus \$5 per month/)).toBeVisible();
      await expect(first.getByText(FACTS_VIEW.quoteFrom("pricing page", "6 December 2026"))).toBeVisible();
      await expect(first.getByText(FACTS_VIEW.archiveCopy)).toBeVisible();
      await expect(first.getByText("Not found on the pages read: a free plan", { exact: false })).toBeVisible();
      await expect(first.getByText(FACTS_VIEW.droppedTitle(2))).toBeVisible();
      await first.getByText(FACTS_VIEW.droppedTitle(2)).click();
      await expect(first.getByText(/The Pro plan costs \$9\. \(the plan's name is not in the quote\)\./)).toBeVisible();
      await expect(first.getByText(/It is the best app\. \(the quote does not state it\)\./)).toBeVisible();
      await accessible(reopened);
      await reopened.screenshot({ path: `screenshots/rr-02/facts-${info.project.name}-${theme}.png`, fullPage: true });


      // What customers say: the app used (or why none), counts by topic with the share at 1 or 2 stars, and two linked examples for each topic.
      const voice = reopened.getByRole("region", { name: VOICE_VIEW.title });
      await expect(voice.getByRole("heading", { level: 3 })).toHaveCount(5);
      const splitlyVoice = voice.getByRole("listitem").filter({ has: reopened.getByRole("heading", { level: 3, name: "Splitly" }) }).first();
      await expect(splitlyVoice.getByText(VOICE_VIEW.appUsed("US", "Splitly: Split Bills", "Splitly Labs"))).toBeVisible();
      await expect(splitlyVoice.getByText(VOICE_VIEW.matched.domain)).toBeVisible();
      await expect(splitlyVoice.getByText(VOICE_VIEW.noApp("IN"))).toBeVisible();
      await expect(splitlyVoice.getByText(VOICE_VIEW.sourceTitle.appstore)).toBeVisible();
      await expect(splitlyVoice.getByText(VOICE_VIEW.readLine(4, 4, 0, 0))).toBeVisible();
      await expect(splitlyVoice.getByText(VOICE_VIEW.toneLine(1, 0, 3))).toBeVisible();
      await expect(splitlyVoice.getByText(VOICE_VIEW.topicLine("price", 2, 4))).toBeVisible();
      await expect(splitlyVoice.getByText(VOICE_VIEW.stars(2, 2), { exact: false })).toBeVisible();
      await expect(splitlyVoice.getByText("The price doubled this year and I am leaving for good.", { exact: true })).toBeVisible();
      // A link says what it opens (RR-53); its address is its title.
      await expect(splitlyVoice.locator(`a[href="${REVIEWS_URL(11, "111")}"]`)).toHaveAttribute("title", REVIEWS_URL(11, "111"));
      await expect(splitlyVoice.getByText(VOICE_VIEW.sourceTitle.hn)).toBeVisible();
      const roomfundVoice = voice.getByRole("listitem").filter({ has: reopened.getByRole("heading", { level: 3, name: "Roomfund" }) }).first();
      await expect(roomfundVoice.getByText(VOICE_VIEW.noApp("US"))).toBeVisible();
      await expect(roomfundVoice.getByText(VOICE_VIEW.noApp("IN"))).toBeVisible();
      const billmateVoice = voice.getByRole("listitem").filter({ has: reopened.getByRole("heading", { level: 3, name: "Billmate" }) }).first();
      await expect(billmateVoice.getByText(VOICE_VIEW.noTexts)).toBeVisible();
      const paypoolVoice = voice.getByRole("listitem").filter({ has: reopened.getByRole("heading", { level: 3, name: "Paypool" }) }).first();
      await expect(paypoolVoice.getByText(VOICE_VIEW.readLine(2, 1, 0, 1))).toBeVisible();
      await accessible(reopened);
      await reopened.screenshot({ path: `screenshots/rr-04/voice-${info.project.name}-${theme}.png`, fullPage: true });

      // A reload does not read or ask for anything again.
      await reopened.reload({ waitUntil: "networkidle" });
      await expect(reopened.getByText(RUN.ready, { exact: true })).toBeVisible();
      await reopened.getByText(RUN.evidenceNote, { exact: true }).click();
      await expect(facts.getByRole("heading", { level: 3 })).toHaveCount(5);
      await expect(history.getByRole("heading", { level: 3 })).toHaveCount(5);
      await expect(voice.getByRole("heading", { level: 3 })).toHaveCount(5);
      expect(calls.pages).toBe(5);
      expect(calls.history).toBe(5);
      expect(calls.facts).toBe(5);
      expect(calls.reviews).toBe(5);
      expect(calls.tags).toBe(5);
      expect(calls.lessons, "the lessons are not asked for again").toBe(1);
      expect(seen.outside, "requests to other hosts").toEqual([]);
    });

    test("finding the facts waits when the free AI allowance runs out for a minute, then goes on", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      // The first request to find facts is told to wait 50 milliseconds (a real answer would say about 45 seconds).
      await fakeSteps(page, calls, undefined, (n) => (n === 1 ? { status: 429, body: { ok: false, kind: "capacity", message: "Groq's limit is used up for now.", tokens: 200, retryAfterMs: 50 } } : null));
      await startReport(page);
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await page.getByRole("checkbox", { name: /Housepot/ }).check();
      await page.getByRole("button", { name: CONFIRM.submit }).click();
      // The steps fold away behind a title once the report is made.
      await expect(page.getByText(RUN.ready, { exact: true })).toBeVisible({ timeout: 30_000 });
      await page.getByText(RUN.progressNote, { exact: true }).click();
      await expect(stepRow(page, "Find the facts").getByText(RUN.status.done)).toBeVisible();
      // 6 competitors: one request was asked again, and the tokens of the one that was told to wait are counted.
      expect(calls.facts).toBe(7);
      await expect(stepRow(page, "Find the facts").getByText(RUN.stepTokens(200 + 6 * 3100))).toBeVisible();
      // A 429 answer is a console message in the browser.
      expect(seen.problems.filter((p) => !p.includes("429"))).toEqual([]);
      void info;
    });

    test("a full report opened in a new tab asks for the code, and with the field left empty it continues as a free brief of exactly 3", async ({ page, context, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      await fakeSteps(page, calls);
      await startReport(page);
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(page.getByLabel(RUN.codeLabel)).toHaveCount(0);

      const address = page.url();
      await page.close();
      const reopened = await openAgain(context, address, calls, theme);
      await expect(reopened.getByText(RUN.codeNeeded)).toBeVisible();
      await expect(reopened.getByText("Full report · United States, India")).toBeVisible();
      await reopened.getByRole("button", { name: RUN.carryOn }).click();

      await expect(reopened.getByText("Free brief · United States, India")).toBeVisible();
      await expect(reopened.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(reopened.getByText(CONFIRM.helpBrief)).toBeVisible();
      await expect(reopened.getByText(CONFIRM.chosen(3, null))).toBeVisible();
      await expect(reopened.getByRole("checkbox", { checked: true })).toHaveCount(3);
      await expect(reopened.getByRole("button", { name: CONFIRM.submit })).toBeEnabled();
      await expect(reopened.getByText(RUN.codeNeeded)).toHaveCount(0);
      expect(calls.propose, "the proposals were not asked for again").toBe(1);
      await accessible(reopened);

      // The change is kept: another reload does not ask again, because the report is now a brief.
      await reopened.reload({ waitUntil: "networkidle" });
      await expect(reopened.getByText("Free brief · United States, India")).toBeVisible();
      await expect(reopened.getByText(RUN.codeNeeded)).toHaveCount(0);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      void info;
    });

    test("a step that is refused says so, offers to try again, and goes on when it works", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      let tries = 0;
      const stopped = { ok: false, kind: "capacity", message: "Groq's limit for openai/gpt-oss-120b is used up for now (it asks to wait about 2 hours). Stopped at \"competitor proposals\". Try again later.", tokens: 120 };
      await fakeSteps(page, calls, () => (++tries === 1 ? stopped : { ok: true, mode: "full", proposals: PROPOSALS, sources: [], notes: ["The AI named 8 competitors."], tokens: 2000, usage: {} }));

      await startReport(page);
      const row = stepRow(page, "Propose competitors");
      await expect(row.getByText(RUN.status.refused)).toBeVisible();
      await expect(row.getByText(/Try again later\./)).toBeVisible();
      await expect(row.getByText(RUN.stepTokens(120))).toBeVisible();
      await expect(stepRow(page, "Confirm competitors").getByText(RUN.status.waiting)).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toHaveCount(0);
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-01/run-refused-${info.project.name}-${theme}.png`, fullPage: true });

      // The step offers to be tried again.
      await expect(row.getByRole("button", { name: RUN.retry })).toBeVisible();

      // A reload shows the same, does not try by itself, and asks for the code (held in memory only) before it offers anything: the button under the code tries the step again.
      await page.reload({ waitUntil: "networkidle" });
      await expect(row.getByText(RUN.status.refused)).toBeVisible();
      await expect(page.getByText(RUN.codeNeeded)).toBeVisible();
      await expect(row.getByRole("button", { name: RUN.retry })).toHaveCount(0);
      expect(calls.propose).toBe(1);

      await page.getByLabel(RUN.codeLabel).fill("invented-code-for-the-fixture-00");
      await page.getByRole("button", { name: RUN.carryOn }).click();
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(row.getByText(RUN.status.done)).toBeVisible();
      await expect(row.getByText("The AI named 8 competitors.")).toBeVisible();
      await expect(row.getByText(RUN.stepTokens(2120))).toBeVisible();
      expect(calls.propose).toBe(2);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      // The refusal itself is a 429 answer, which the browser reports as a console message.
      expect(seen.problems.filter((p) => !p.includes("429"))).toEqual([]);
    });

    test("a free brief that meets the day's used-up capacity says so, points to the sample reports, and goes on when it is tried again", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      let tries = 0;
      const usedUp = { ok: false, kind: "capacity", message: FREE_CAPACITY_USED_UP, tokens: 0 };
      await fakeSteps(page, calls, () => (++tries === 1 ? usedUp : { ok: true, mode: "brief", proposals: PROPOSALS, sources: [], notes: [], tokens: 2000, usage: {} }));

      // No access code: a free brief.
      await page.goto("/start", { waitUntil: "networkidle" });
      await page.getByLabel(START.ideaLabel).fill(IDEA);
      await page.getByLabel("United States").check();
      await page.getByRole("button", { name: START.submit }).click();
      await expect(page).toHaveURL(/\/run\/[\w-]+$/);
      await expect(page.getByText("Free brief · United States")).toBeVisible();
      expect(calls.code, "a free brief sends no access code").toBeNull();

      const row = stepRow(page, "Propose competitors");
      await expect(row.getByText(RUN.status.refused)).toBeVisible();
      await expect(row.getByText(FREE_CAPACITY_USED_UP, { exact: true })).toBeVisible();
      await expect(row.getByRole("link", { name: RUN.readSample })).toHaveAttribute("href", "/samples");
      // A free brief is never asked for a code.
      await expect(page.getByText(RUN.codeNeeded)).toHaveCount(0);
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-06/run-capacity-${info.project.name}-${theme}.png`, fullPage: true });

      // Trying again works once there is capacity, and the link goes away with the message.
      await row.getByRole("button", { name: RUN.retry }).click();
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(page.getByText(FREE_CAPACITY_USED_UP)).toHaveCount(0);
      expect(calls.propose).toBe(2);

      // Another report would meet the same message: the link opens the list of samples.
      expect(seen.outside, "requests to other hosts").toEqual([]);
      // The refusal itself is a 429 answer, which the browser reports as a console message.
      expect(seen.problems.filter((p) => !p.includes("429"))).toEqual([]);
    });

    test("a step in the middle that the free allowance stops is named, what was done is kept, and Try again later carries on from it (RR-11, part C3)", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      const message = "Groq's limit for openai/gpt-oss-120b is used up for now (it asks to wait about 2 hours). Stopped at \"finding the facts\". Try again later.";
      // The third request to find facts is stopped, and no wait is offered: the step stops for now.
      await fakeSteps(page, calls, undefined, (n) => (n === 3 ? { status: 429, body: { ok: false, kind: "capacity", message, tokens: 150 } } : null));
      await startReport(page);
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await page.getByRole("button", { name: CONFIRM.submit }).click();

      const row = stepRow(page, "Find the facts");
      await expect(row.getByText(RUN.status.refused)).toBeVisible({ timeout: 30_000 });
      // The page says which step stopped and that what was done is kept; the step shows the server's words and offers Try again later.
      await expect(page.getByText(RUN.stoppedAt("Find the facts", true))).toBeVisible();
      await expect(row.getByText(message, { exact: true })).toBeVisible();
      await expect(row.getByText(RUN.stepTokens(150 + 2 * 3100))).toBeVisible();
      await expect(row.getByRole("button", { name: RUN.retryLater, exact: true })).toBeVisible();
      await expect(stepRow(page, "Propose competitors").getByText(RUN.status.done)).toBeVisible();
      await expect(page.getByText(RUN.ready, { exact: true })).toHaveCount(0);
      // Never a blank page or a stack.
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("body")).not.toContainText(/node_modules|\.tsx?:\d|TypeError|undefined/);
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-11/stopped-at-facts-${info.project.name}-${theme}.png`, fullPage: true });

      // Try again later carries on from the competitor that was stopped: the two that were done are not asked again.
      await row.getByRole("button", { name: RUN.retryLater, exact: true }).click();
      await expect(page.getByText(RUN.ready, { exact: true })).toBeVisible({ timeout: 30_000 });
      expect(calls.facts, "6 competitors, and the one that was stopped asked again").toBe(7);
      expect(new Set(calls.factsBody.map((b) => b.competitor)).size).toBe(6);
      expect(calls.lessons).toBe(1);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems.filter((p) => !p.includes("429"))).toEqual([]);
    });

    test("a report that reaches its token limit says so, keeps what was done and offers no other try (RR-14, part E7)", async ({ page, baseURL }) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      await fakeSteps(page, calls, undefined, (n) => (n === 3 ? { status: 429, body: { ok: false, kind: "cap", message: TOKEN_LIMIT_REACHED, tokens: 0 } } : null));
      await startReport(page);
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await page.getByRole("button", { name: CONFIRM.submit }).click();

      const row = stepRow(page, "Find the facts");
      await expect(row.getByText(TOKEN_LIMIT_REACHED, { exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText(RUN.stoppedAtLimit("Find the facts"))).toBeVisible();
      await expect(row.getByRole("button")).toHaveCount(0);
      await expect(page.getByText(RUN.retryLater)).toHaveCount(0);
      await accessible(page);
      expect(seen.problems.filter((p) => !p.includes("429"))).toEqual([]);
    });

    test("when the day's number of full reports is used up, the page says so in the server's words, points to the samples, and goes on when it is tried again (RR-11, part C4)", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      let tries = 0;
      const usedUp = { ok: false, kind: "daily_cap", message: REPORTS_USED_UP, tokens: 0 };
      await fakeSteps(page, calls, () => (++tries === 1 ? usedUp : { ok: true, mode: "full", proposals: PROPOSALS, sources: [], notes: [], tokens: 2000, usage: {} }));
      await startReport(page);

      const row = stepRow(page, "Propose competitors");
      await expect(row.getByText(RUN.status.refused)).toBeVisible();
      await expect(row.getByText(REPORTS_USED_UP, { exact: true })).toBeVisible();
      await expect(row.getByRole("link", { name: RUN.readSample })).toHaveAttribute("href", "/samples");
      await expect(page.getByText(RUN.stoppedAt("Propose competitors", true))).toBeVisible();
      await expect(row.getByRole("button", { name: RUN.retryLater, exact: true })).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-11/daily-cap-${info.project.name}-${theme}.png`, fullPage: true });

      await row.getByRole("button", { name: RUN.retryLater, exact: true }).click();
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(page.getByText(REPORTS_USED_UP)).toHaveCount(0);
      expect(calls.propose).toBe(2);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems.filter((p) => !p.includes("429"))).toEqual([]);
    });

    test("a step that the free allowance stopped, with a wait the server named, keeps its button greyed and says when, then works once the wait is over (RR-12, part C)", async ({ page, baseURL }, info) => {
      // The page's clock is a fake one that runs on its own, so that the wait can be jumped over.
      await page.clock.install();
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      let tries = 0;
      const message = "Groq's limit for openai/gpt-oss-120b is used up for now (it asks to wait about 3 minutes). Stopped at \"competitor proposals\". Try again later.";
      const waiting = { ok: false, kind: "capacity", message, tokens: 200, retryAfterMs: 150_000 };
      await fakeSteps(page, calls, () => (++tries === 1 ? waiting : { ok: true, mode: "full", proposals: PROPOSALS, sources: [], notes: [], tokens: 2000, usage: {} }));
      await startReport(page);

      const row = stepRow(page, "Propose competitors");
      await expect(row.getByText(RUN.status.refused)).toBeVisible();
      await expect(row.getByText(message, { exact: true })).toBeVisible();
      // The button is greyed and says when: 150 seconds, rounded up to 3 minutes. The words "Try again later" are not on it.
      const greyed = row.getByRole("button", { name: RUN.retryIn(150_000), exact: true });
      await expect(greyed).toBeVisible();
      await expect(greyed).toBeDisabled();
      await expect(row.getByRole("button", { name: RUN.retryLater, exact: true })).toHaveCount(0);
      await expect(page.getByText(RUN.stoppedAt("Propose competitors", true))).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-12/wait-greyed-${info.project.name}-${theme}.png`, fullPage: true });
      // Nothing was asked again by itself, and clicking the greyed button does nothing.
      await greyed.click({ force: true, trial: true }).catch(() => undefined);
      expect(calls.propose).toBe(1);

      // Two minutes on: the button counts down (under a minute left, said in seconds) and is still greyed.
      await page.clock.fastForward("02:00");
      const counting = row.getByRole("button", { name: /^Try again in \d+ seconds?$/ });
      await expect(counting).toBeDisabled();
      expect(calls.propose).toBe(1);

      // Past the wait the same button says "Try again later" and works, and the step goes on.
      await page.clock.fastForward("02:00");
      const ready = row.getByRole("button", { name: RUN.retryLater, exact: true });
      await expect(ready).toBeEnabled();
      await page.screenshot({ path: `screenshots/rr-12/wait-over-${info.project.name}-${theme}.png`, fullPage: true });
      await ready.click();
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      expect(calls.propose).toBe(2);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems.filter((p) => !p.includes("429"))).toEqual([]);
    });

    test("when the day's number of free briefs is used up, the page says so in the server's words, points to the samples, and goes on when it is tried again (RR-12, part B)", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      let tries = 0;
      const usedUp = { ok: false, kind: "daily_cap", message: BRIEFS_USED_UP, tokens: 0 };
      await fakeSteps(page, calls, () => (++tries === 1 ? usedUp : { ok: true, mode: "brief", proposals: PROPOSALS, sources: [], notes: [], tokens: 2000, usage: {} }));

      // No access code: a free brief.
      await page.goto("/start", { waitUntil: "networkidle" });
      await page.getByLabel(START.ideaLabel).fill(IDEA);
      await page.getByLabel("United States").check();
      await page.getByRole("button", { name: START.submit }).click();
      await expect(page).toHaveURL(/\/run\/[\w-]+$/);
      await expect(page.getByText("Free brief · United States")).toBeVisible();
      expect(calls.code, "a free brief sends no access code").toBeNull();

      const row = stepRow(page, "Propose competitors");
      await expect(row.getByText(RUN.status.refused)).toBeVisible();
      await expect(row.getByText(BRIEFS_USED_UP, { exact: true })).toBeVisible();
      await expect(row.getByRole("link", { name: RUN.readSample })).toHaveAttribute("href", "/samples");
      await expect(page.getByText(RUN.stoppedAt("Propose competitors", true))).toBeVisible();
      await expect(row.getByRole("button", { name: RUN.retryLater, exact: true })).toBeVisible();
      // A free brief is never asked for a code.
      await expect(page.getByText(RUN.codeNeeded)).toHaveCount(0);
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-12/briefs-cap-${info.project.name}-${theme}.png`, fullPage: true });

      await row.getByRole("button", { name: RUN.retryLater, exact: true }).click();
      await expect(page.getByRole("heading", { level: 2, name: CONFIRM.title })).toBeVisible();
      await expect(page.getByText(BRIEFS_USED_UP)).toHaveCount(0);
      expect(calls.propose).toBe(2);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems.filter((p) => !p.includes("429"))).toEqual([]);
    });

    test("when the AI service refuses the site, the page says only that it is not available and points to the samples (RR-23)", async ({ page, baseURL }) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      // The server's own status for a fault of this kind (src/lib/intake/serve.ts).
      await page.route("**/api/run/propose", (route) => route.fulfill({ status: 502, json: { ok: false, kind: "model_gone", message: AI_SERVICE_UNAVAILABLE, tokens: 0 } }));

      await page.goto("/start", { waitUntil: "networkidle" });
      await page.getByLabel(START.ideaLabel).fill(IDEA);
      await page.getByLabel("United States").check();
      await page.getByRole("button", { name: START.submit }).click();
      await expect(page).toHaveURL(/\/run\/[\w-]+$/);

      const row = stepRow(page, "Propose competitors");
      await expect(row.getByText(AI_SERVICE_UNAVAILABLE, { exact: true })).toBeVisible();
      await expect(row.getByRole("link", { name: RUN.readSample })).toHaveAttribute("href", "/samples");
      await expect(row.getByRole("button", { name: RUN.retry, exact: true })).toBeVisible();
      await accessible(page);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems.filter((p) => !/429|502/.test(p))).toEqual([]);
    });

    test("the finished report has the eight sections, and every claim opens to the words and the page it rests on", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      await fakeSteps(page, calls);
      await makeReport(page, calls);

      const article = page.getByRole("article", { name: "Report" });
      const section = (id: string) => page.locator(`#section-${id}`);
      const card = (id: string, name: string) => section(id).getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3, name }) }).first();
      await expect(page.getByText(RUN.ready, { exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: REPORT_VIEW.exportTitle })).toBeVisible();
      // The steps are behind a title now, not in the way.
      await expect(page.getByRole("region", { name: RUN.progress })).toHaveCount(0);
      await expect(page.getByText(RUN.progressNote, { exact: true })).toBeVisible();
      await expect(page.getByText(RUN.evidenceNote, { exact: true })).toBeVisible();

      // The contents list has a link to each of the eight sections, and each is a view of its own (RR-24). Before them stand the brief, the battlecards and, when there are changes, the changes (RR-33).
      const contents = page.getByRole("navigation", { name: REPORT_VIEW.contents });
      await expect(contents.getByRole("link", { name: /^\d\. / })).toHaveCount(8);
      for (const [i, [view, title]] of Object.entries(REPORT_VIEW.sections).entries()) {
        await showSection(page, view);
        await expect(article.getByRole("heading", { level: 2, name: `${i + 1}. ${title}` })).toBeInViewport();
      }
      await showSection(page, "voice");
      await expect(page).toHaveURL(/\?view=voice$/);
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-05/report-top-${info.project.name}-${theme}.png`, fullPage: false });

      // 1. Market: a role for each player that has evidence, and what rests behind it.
      await showSection(page, "market");
      const splitlyPlayer = card("market", "Splitly").or(section("market").getByRole("listitem").filter({ hasText: "Splitly" }).first());
      // The AI called Splitly the leader on an audience line and one plan price: one kind of thing, so the label says what it rests on (RR-17, part D).
      await expect(splitlyPlayer.getByText(REPORT_VIEW.judgedOnly(REPORT_VIEW.signals.prices), { exact: true })).toBeVisible();
      await expect(splitlyPlayer.getByText("Leader", { exact: true })).toHaveCount(0);
      // The AI called one a newcomer: nothing read says how old a product is, so the word is not shown (RR-17b, part C).
      await expect(section("market").getByText("Newcomer", { exact: true })).toHaveCount(0);
      await splitlyPlayer.getByText(REPORT_VIEW.citesTitle, { exact: true }).click();
      await expect(splitlyPlayer.getByText("It is for flatmates.")).toBeVisible();
      await expect(section("market").getByText("Prices are moving and customers talk about price.")).toBeVisible();

      // 2. Positioning: the claim, and its words and its page beside it.
      await showSection(page, "positioning");
      const position = card("positioning", "Splitly");
      await expect(position.getByText("It is for flatmates.")).toBeVisible();
      await expect(position.getByText(REPORT_VIEW.notFound, { exact: true })).toBeVisible();
      await expect(position.getByText(REPORT_VIEW.noChanges, { exact: true })).toBeVisible();
      await expect(position.locator("blockquote")).toHaveCount(1);
      await expect(position.locator("blockquote")).toBeHidden();
      await position.getByText(REPORT_VIEW.showQuote).click();
      await expect(proof(page).locator("blockquote")).toHaveText("Built for flatmates");
      await expect(proof(page).getByRole("link", { name: "https://splitly.example.com/" })).toHaveAttribute("href", "https://splitly.example.com/");
      await expect(proof(page).getByText(REPORT_VIEW.readOn("6 December 2026"))).toBeVisible();
      await closeProof(page);

      // 3. Pricing: a plan marked as a reading, what was not found (never "has none"), and the changes with both quotes.
      await showSection(page, "pricing");
      const price = card("pricing", "Splitly");
      await expect(price.getByText("The Plus plan costs $5 per month.")).toBeVisible();
      await expect(price.getByText(REPORT_VIEW.reading, { exact: true })).toBeVisible();
      await expect(price.getByRole("heading", { level: 4, name: `${REPORT_VIEW.freeTier}: ${REPORT_VIEW.notFound}` })).toBeVisible();
      await expect(price.getByText(/^Not found on the pages read: a free plan/)).toBeVisible();
      await expect(price.getByText(/^Not found on the pages read: a free trial/)).toBeVisible();
      await expect(price.getByText(/has no free/i)).toHaveCount(0);
      await expect(price.getByText(/The Plus plan went from \$5 to \$6 per month\. Seen on 10 June 2026, then on 10 September 2026\./)).toBeVisible();
      await price.getByText(REPORT_VIEW.showQuote).nth(1).click();
      const opened = proof(page);
      await expect(opened.getByText(REPORT_VIEW.quoteBefore, { exact: true })).toBeVisible();
      await expect(opened.getByText(REPORT_VIEW.quoteAfter, { exact: true })).toBeVisible();
      await expect(opened.getByText("Plus $5 per month", { exact: true })).toBeVisible();
      await expect(opened.getByText("Plus $6 per month", { exact: true })).toBeVisible();
      await expect(opened.getByRole("link", { name: /^https:\/\/web\.archive\.org\/web\/20260610100000\// })).toBeVisible();
      await expect(opened.getByText(REPORT_VIEW.archiveCopy)).toHaveCount(2);
      await closeProof(page);
      await expect(section("pricing").getByText(REPORT_VIEW.ownCurrency)).toBeVisible();

      // 4. Offer: a grid with a row for each feature and a column for each competitor; a dash is "not listed on the pages read", and a feature that only one lists is marked.
      await showSection(page, "offer");
      const grid = section("offer").getByRole("table", { name: REPORT_VIEW.offerGridLabel });
      await expect(section("offer").getByText(REPORT_VIEW.offerNote, { exact: true })).toBeVisible();
      await expect(grid.getByRole("columnheader")).toHaveText([REPORT_VIEW.offerFeature, "Splitly", "Billmate", "Roomfund", "Chorepay", "Paypool"]);
      await expect(grid.getByRole("row")).toHaveCount(4);
      const row = (name: string) => grid.getByRole("row").filter({ has: page.getByRole("rowheader", { name: new RegExp(`^${name}`, "i") }) });
      await expect(row("split bills").getByText(REPORT_VIEW.offerListed, { exact: true })).toHaveCount(5);
      await expect(row("split bills").getByText(REPORT_VIEW.offerOnlyOne("Splitly"))).toHaveCount(0);
      await expect(row("flatmate setup").getByText(REPORT_VIEW.offerOnlyOne("Splitly"))).toBeVisible();
      await expect(row("monthly plans").getByText(REPORT_VIEW.offerOnlyOne("Billmate"))).toBeVisible();
      await expect(row("flatmate setup").getByText(REPORT_VIEW.reading, { exact: true })).toBeVisible();
      await expect(row("flatmate setup").getByText(REPORT_VIEW.offerNotListed)).toHaveCount(4);
      await expect(section("offer").getByText(REPORT_VIEW.offerOnlyOneHelp)).toBeVisible();
      // A cell opens to the sentence, the words it rests on and the page.
      const cell = row("monthly plans").locator("a.claim-cell");
      await expect(cell).toHaveCount(1);
      await cell.click();
      await expect(proof(page).locator("blockquote")).toHaveText("$5 per month");
      await expect(proof(page).getByText("Lists monthly plans: It has a plan that is paid by the month.")).toBeVisible();
      await expect(proof(page).getByRole("link", { name: "https://billmate.example.com/pricing" })).toHaveAttribute("href", "https://billmate.example.com/pricing");
      await closeProof(page);

      // 5. How they sell: the roles counted by code, each with the line it was listed on; no careers page says why, and nothing is made up.
      await showSection(page, "selling");
      const selling = card("selling", "Splitly");
      // Nothing found about how it sells, a trial or a demo is one line (RR-53), not three headings that each say it.
      await expect(selling.getByText(REPORT_VIEW.nothingSold, { exact: true })).toBeVisible();
      await expect(selling.getByRole("heading", { level: 4, name: new RegExp(`^${REPORT_VIEW.motionTitle}`) })).toHaveCount(0);
      await expect(selling.getByText("Splitly lists 2 open roles on its careers page (read on 6 December 2026): Engineering 1, Sales 1.")).toBeVisible();
      await expect(selling.getByText(REPORT_VIEW.counted, { exact: true })).toBeVisible();
      await selling.getByText(REPORT_VIEW.showRoles).click();
      await expect(selling.locator("blockquote")).toHaveText(["Backend Engineer", "Account Executive"]);
      await expect(selling.getByRole("link", { name: "https://splitly.example.com/careers" })).toBeVisible();
      await expect(card("selling", "Roomfund").getByText("No careers page was found. The links of the home page, /careers, /jobs and /about/careers were tried.")).toBeVisible();
      await expect(card("selling", "Roomfund").getByText(REPORT_VIEW.noRoles)).toHaveCount(0);
      await expect(section("selling").getByText(REPORT_VIEW.notYet, { exact: true })).toHaveCount(0);
      await section("selling").screenshot({ path: `screenshots/rr-06/selling-${info.project.name}-${theme}.png` });
      await showSection(page, "offer");
      await section("offer").screenshot({ path: `screenshots/rr-06/offer-${info.project.name}-${theme}.png` });

      // 6. Customer voice: the counts of RR-04, by code.
      await showSection(page, "voice");
      const voice = card("voice", "Splitly");
      await expect(voice.getByText(VOICE_VIEW.appUsed("US", "Splitly: Split Bills", "Splitly Labs"))).toBeVisible();
      await expect(voice.getByText(VOICE_VIEW.topicLine("price", 2, 4))).toBeVisible();
      await expect(voice.getByText(VOICE_VIEW.toneLine(1, 0, 3))).toBeVisible();
      await expect(card("voice", "Billmate").getByText(VOICE_VIEW.noTexts)).toBeVisible();

      // 7. Lessons: three passed the checks, so three are shown and the page says why there are not five.
      await showSection(page, "lessons");
      const lessons = page.locator("#section-lessons > ol > li");
      await expect(lessons).toHaveCount(3);
      await expect(section("lessons").getByText(REPORT_VIEW.fewLessons(3))).toBeVisible();
      await expect(lessons.nth(0).getByText(REPORT_VIEW.lessonKind.gap)).toBeVisible();
      await expect(lessons.nth(0).getByText(REPORT_VIEW.restsOnReading, { exact: true })).toBeVisible();
      await expect(lessons.nth(1).getByText(REPORT_VIEW.restsOnReading, { exact: true })).toHaveCount(0);
      await lessons.nth(0).getByText(REPORT_VIEW.basedOn, { exact: true }).click();
      await expect(lessons.nth(0).getByText("It is for flatmates.")).toBeVisible();
      await expect(lessons.nth(0).getByText("The Plus plan costs $5 per month.")).toBeVisible();
      await expect(lessons.nth(0).getByText(REPORT_VIEW.reading, { exact: true })).toBeVisible();
      await lessons.nth(1).getByText(REPORT_VIEW.basedOn, { exact: true }).click();
      await expect(lessons.nth(1).getByText(REPORT_VIEW.counted, { exact: true })).toBeVisible();
      await expect(lessons.nth(1).getByText(/Seen on 10 June 2026, then on 10 September 2026\./)).toBeVisible();

      // 8. Sources and limits: what was read, what could not be, what the checks set aside, and the tokens of each model.
      await showSection(page, "sources");
      const sources = section("sources");
      await expect(sources.getByText(/^Splitly: home page, 6 December 2026: https:\/\/splitly\.example\.com\/$/)).toBeVisible();
      await expect(sources.getByText(/^Splitly: pricing page, 6 December 2026 \(web archive copy\): https:\/\/splitly\.example\.com\/pricing$/)).toBeVisible();
      await expect(sources.getByText(/^History of Roomfund:/)).toBeVisible();
      // 5 competitors, one claim refused by the code and one by the support check each, and one change refused by the code.
      await expect(sources.getByText(REPORT_VIEW.claimsDropped(11), { exact: true })).toBeVisible();
      await expect(sources.getByText(REPORT_VIEW.lessonsDropped(1), { exact: true })).toBeVisible();
      await sources.getByText(REPORT_VIEW.lessonsDroppedWhy).click();
      await expect(sources.getByText(/Everyone wants a better app\. \(it holds the generic phrase/)).toBeVisible();
      await expect(sources.getByText(REPORT_VIEW.tokensLine("qwen/qwen3.8-27b", 2, 3200 + 850, 800 + 50), { exact: true })).toBeVisible();

      await linksShowTheirAddress(page);
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-05/report-${info.project.name}-${theme}.png`, fullPage: true });

      // Opening every quote at once (what the print does): still accessible, and still no sideways scroll.
      await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-05/report-opened-${info.project.name}-${theme}.png`, fullPage: true });

      // A reload shows the same report and asks for nothing.
      await page.reload({ waitUntil: "networkidle" });
      await expect(page.getByText(RUN.ready, { exact: true })).toBeVisible();
      await expect(page.locator("#section-lessons > ol > li")).toHaveCount(3);
      expect(calls.lessons).toBe(1);
      expect(calls.facts).toBe(5);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });

    test("the report downloads as JSON and as Markdown, and the JSON file opens again on the start page; a broken file is refused", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      await fakeSteps(page, calls);
      await makeReport(page, calls);

      // JSON: the whole report with a version number.
      const [json] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: REPORT_VIEW.downloadJson }).click()]);
      expect(json.suggestedFilename()).toMatch(/^rival-radar-report-\d{4}-\d{2}-\d{2}\.json$/);
      const jsonPath = info.outputPath("saved-report.json");
      await json.saveAs(jsonPath);
      const jsonText = await readFile(jsonPath, "utf8");
      const file = JSON.parse(jsonText) as { app: string; version: number; exportedAt: string; report: { idea: string; claims: unknown[]; lessons: { text: string }[] } };
      expect(file.app).toBe("rival-radar");
      expect(file.version).toBe(2);
      expect(Number.isNaN(Date.parse(file.exportedAt))).toBe(false);
      expect(file.report.idea).toBe(IDEA);
      expect(file.report.claims).toHaveLength(19);
      expect(file.report.lessons).toHaveLength(3);
      expect(parseReportFile(jsonText).ok).toBe(true);

      // Markdown: headings, lists, links and quotes only.
      const [markdown] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: REPORT_VIEW.downloadMarkdown }).click()]);
      expect(markdown.suggestedFilename()).toMatch(/^rival-radar-report-\d{4}-\d{2}-\d{2}\.md$/);
      const markdownPath = info.outputPath("saved-report.md");
      await markdown.saveAs(markdownPath);
      const text = await readFile(markdownPath, "utf8");
      expect(text.startsWith(`# Rival Radar: ${IDEA}`)).toBe(true);
      for (const [i, title] of Object.values(REPORT_VIEW.sections).entries()) expect(text).toContain(`## ${i + 1}. ${title}`);
      expect(text).toContain("> Built for flatmates");
      expect(text).toContain("(https://splitly.example.com/");
      expect(text).toContain("1. **Gap to take.** Most of them show no free plan");
      expect(text).toContain("> Split every bill");
      expect(text).toContain("Splitly lists 2 open roles on its careers page");
      expect(text).not.toContain(REPORT_VIEW.notYet);
      expect(text).not.toMatch(/<[a-z]/i);

      // The JSON file opens again on the start page as a finished report: nothing is read or asked for again.
      const before = { ...calls };
      await page.goto("/start", { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { level: 2, name: OPEN_SAVED.title })).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-05/open-saved-${info.project.name}-${theme}.png`, fullPage: true });

      const choose = (name: string, content: string) => page.getByLabel(OPEN_SAVED.label).setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(content) });
      const refused = async (message: string | RegExp, content: string) => {
        await choose("broken.json", content);
        await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
        await expect(page).toHaveURL(/\/start$/);
      };
      await refused(FILE_PROBLEM.notJson, "this is not json");
      await refused(FILE_PROBLEM.notOurs, JSON.stringify({ hello: "world" }));
      await refused(FILE_PROBLEM.version(3), JSON.stringify({ ...file, version: 3 }));
      const broken = { ...file, report: { ...file.report, lessons: [{ ...file.report.lessons[0], kind: "nonsense" }] } };
      await refused(/damaged or has been changed by hand.*lessons\.0\.kind/, JSON.stringify(broken));
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-05/open-saved-refused-${info.project.name}-${theme}.png`, fullPage: true });

      await choose("saved-report.json", jsonText);
      await expect(page).toHaveURL(/\/run\/[\w-]+$/);
      await expect(page.getByText(RUN.ready, { exact: true })).toBeVisible();
      await expect(page.getByText(RUN.openedFromFile)).toBeVisible();
      await expect(page.getByText(RUN.tokens(0, 150000))).toHaveCount(0);
      await expect(page.locator("#brief").getByText(IDEA, { exact: true })).toBeVisible();
      await expect(page.locator("#section-lessons > ol > li")).toHaveCount(3);
      await showSection(page, "sources");
      await expect(page.getByText(REPORT_VIEW.tokensLine("qwen/qwen3.8-27b", 2, 3200 + 850, 800 + 50), { exact: true })).toBeVisible();
      await showSection(page, "positioning");
      await page.locator("#section-positioning").getByText(REPORT_VIEW.showQuote).first().click();
      await expect(proof(page).locator("blockquote")).toHaveText("Built for flatmates");
      await closeProof(page);
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-05/report-from-file-${info.project.name}-${theme}.png`, fullPage: true });
      // It does not call any step route, and it is listed on the start page beside the first report.
      expect(calls).toEqual(before);
      await page.reload({ waitUntil: "networkidle" });
      await expect(page.getByText(RUN.openedFromFile)).toBeVisible();
      expect(calls).toEqual(before);
      await page.goto("/start", { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { level: 2, name: START.continueTitle })).toBeVisible();
      await expect(page.getByRole("link", { name: IDEA })).toHaveCount(2);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });

    test("printing shows every quote and every address, and leaves the buttons and the contents out", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      const calls = newCalls();
      await fakeSteps(page, calls);
      await makeReport(page, calls);

      const quotes = page.locator("article blockquote");
      await expect(quotes.first()).toBeHidden();
      // The browser fires these two events around a print, and the page opens every closed part for it and closes them again afterwards.
      await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
      await expect(page.locator("article details:not([open])")).toHaveCount(0);
      await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
      await expect(page.locator("article details[open]")).toHaveCount(0);

      await page.emulateMedia({ media: "print" });
      await expect(page.getByRole("heading", { level: 2, name: REPORT_VIEW.exportTitle })).toBeHidden();
      await expect(page.getByRole("navigation", { name: REPORT_VIEW.contents })).toBeHidden();
      await expect(page.getByRole("button", { name: REPORT_VIEW.print })).toBeHidden();
      // The print is the brief, then the appendix with all eight sections (RR-24, part D), unnumbered. A claim's words stand under it on paper, and only there.
      await expect(page.getByRole("heading", { level: 2, name: REPORT_VIEW.sections.market, exact: true })).toBeVisible();
      await expect(page.locator("#section-positioning blockquote").first()).toBeVisible();
      await expect(page.getByRole("heading", { level: 2, name: REPORT_VIEW.sections.positioning, exact: true })).toBeVisible();
      await linksShowTheirAddress(page);
      // The print is light whatever the screen is.
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(255, 255, 255)");
      await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
      await page.screenshot({ path: `screenshots/rr-05/report-print-${info.project.name}-${theme}.png`, fullPage: true });
      const pdf = await page.pdf({ path: `screenshots/rr-05/report-print-${info.project.name}-${theme}.pdf`, format: "A4" });
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
      expect(pdf.length).toBeGreaterThan(5_000);
      expect(seen.outside, "requests to other hosts").toEqual([]);
      expect(seen.problems, "console errors and page errors").toEqual([]);
    });

    test("a report that is not on this device says so", async ({ page, baseURL }, info) => {
      const seen = watch(page, baseURL!);
      await seen.start();
      await page.goto("/run/00000000-0000-4000-8000-000000000000", { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { level: 1, name: RUN.missingTitle })).toBeVisible();
      await accessible(page);
      await page.screenshot({ path: `screenshots/rr-01/run-missing-${info.project.name}-${theme}.png`, fullPage: true });
      await page.getByRole("link", { name: RUN.startNew }).click();
      await expect(page).toHaveURL(/\/start$/);
      expect(seen.problems).toEqual([]);
    });
  });
}

/** A new tab in the same browser: its IndexedDB is the one the closed tab used. */
async function openAgain(context: BrowserContext, address: string, calls: Calls, theme: "light" | "dark"): Promise<Page> {
  const page = await context.newPage();
  await page.emulateMedia({ colorScheme: theme });
  await fakeSteps(page, calls);
  await page.goto(address, { waitUntil: "networkidle" });
  return page;
}
