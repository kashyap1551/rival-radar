import { describe, expect, it } from "vitest";
import { evidenceItems } from "@/lib/report/evidence";
import { assembleReport, evidenceOf } from "@/lib/report/assemble";
import { exportReportJson, FILE_PROBLEM, MAX_REPORT_FILE_BYTES, OPENED_FROM_FILE, parseReportFile, REPORT_FILE_APP, runFromReport } from "@/lib/report/file";
import { reportToMarkdown } from "@/lib/report/markdown";
import { REPORT_VERSION } from "@/lib/report/types";
import { LESSONS, NOW, readRun } from "./helpers/reportRun";

// RR-05, parts D and E: the report put together from what the steps kept, the saved file and the Markdown.

const finished = () => ({ ...readRun(), evidence: { ...readRun().evidence!, lessons: LESSONS } });

describe("the report as it is put together", () => {
  const report = assembleReport(finished());

  it("lists every kept claim with the id the lessons cite, and every counted number", () => {
    expect(report.claims.map((c) => c.id)).toEqual(["c001", "c002", "c003", "c004", "c005", "c006"]);
    expect(report.counted.map((n) => n.id)).toEqual(["n001", "n002", "n003", "n004", "n005"]);
    expect(report.claims[0]).toMatchObject({ competitor: "Acme", sourceUrl: "https://acme.example.com/pricing", quote: "Pro $19 per user per month", kind: "fact" });
    // The ids in the report are the ids in the evidence the AI was shown.
    expect(evidenceItems(evidenceOf(finished())).map((i) => i.id)).toEqual([...report.claims.map((c) => c.id), ...report.counted.map((n) => n.id)]);
  });

  it("gives every lesson, role and summary sentence ids that exist in the report", () => {
    const ids = new Set([...report.claims.map((c) => c.id), ...report.counted.map((n) => n.id)]);
    for (const lesson of report.lessons) for (const id of lesson.claimIds) expect(ids.has(id)).toBe(true);
    for (const player of report.market.players) for (const id of player.claimIds) expect(ids.has(id)).toBe(true);
  });

  it("shows the players as the AI named them, and 'not enough evidence' (no role) for a competitor it left out", () => {
    expect(report.market.players).toEqual([{ competitor: "Acme", role: "leader", claimIds: ["c001"] }, { competitor: "Bolt", role: null, claimIds: [] }]);
    expect(report.market.summary).toEqual([{ text: "Acme moved a price up.", claimIds: ["n001"] }]);
  });

  it("puts the audience in positioning, and the plans, the free plan, the trial and the price moves in the pricing ladder", () => {
    expect(report.positioning[0]).toMatchObject({ competitor: "Acme", audience: { text: "It is built for small shops." }, promise: null, changes: [] });
    const acme = report.pricing[0];
    expect(acme.plans).toEqual([{ name: "Pro", claimId: "c001" }]);
    expect(acme).toMatchObject({ freeTier: "yes", freeTierClaimId: "c002", trial: "yes", trialClaimId: "c003" });
    expect(acme.priceMoves).toHaveLength(1);
    expect(acme.priceMoves[0]).toMatchObject({ field: "price", before: { quote: "Pro $15 per user per month" } });
  });

  it("says 'not found on the pages read', with the pages and the date, and never says that a competitor has no free plan", () => {
    const bolt = report.pricing[1];
    expect(bolt).toMatchObject({ freeTier: "unknown", trial: "unknown", freeTierClaimId: null });
    expect(bolt.notFound).toEqual(["Not found on the pages read: a free plan (pricing page, read on 6 December 2026).", "Not found on the pages read: a free trial (pricing page, read on 6 December 2026)."]);
    expect(JSON.stringify(report.pricing)).not.toMatch(/"no"/);
  });

  it("keeps the customer voice counts and the apps used, and why there is none", () => {
    expect(report.voice[0]).toMatchObject({ competitor: "Acme", apps: [{ name: "Acme: Invoices" }], counts: [{ source: "appstore", tagged: 50, notTagged: 50 }] });
    expect(report.voice[1]).toMatchObject({ competitor: "Bolt", apps: [], counts: [], noApp: [{ country: "US", reason: "no app that is clearly theirs was found" }] });
  });

  it("lists every page, copy and app read with its date, what could not be read, what was set aside, and the tokens by model", () => {
    const { sources } = report;
    expect(sources.used.map((s) => s.url)).toEqual([
      "https://acme.example.com/pricing",
      "https://web.archive.org/web/20250601000000/https://acme.example.com/pricing",
      "https://apps.apple.com/us/app/id1?see-all=reviews",
      "https://bolt.example.com/pricing",
      "https://web.archive.org/web/20250601000000/https://bolt.example.com/pricing",
    ]);
    expect(sources.used[1]).toMatchObject({ readFromArchive: true, capturedAt: "2025-06-01T00:00:00Z" });
    expect(sources.couldNotRead).toEqual([
      { what: "Pages of Bolt", reason: "Bolt: its robots.txt asks us not to read the product page." },
      { what: "Bolt: App Store reviews in US", reason: "no app that is clearly theirs was found" },
    ]);
    expect(sources.claimsDropped).toBe(2);
    expect(sources.lessonsDropped).toEqual(LESSONS.rejected);
    expect(sources.tokens).toEqual({
      "openai/gpt-oss-120b": { calls: 3, promptTokens: 2_200, completionTokens: 800 },
      "qwen/qwen3.8-27b": { calls: 2, promptTokens: 2_000, completionTokens: 500 },
      "openai/gpt-oss-20b": { calls: 5, promptTokens: 1_100, completionTokens: 400 },
    });
  });

  it("says under what could not be read how many price changes were left out as a discount (RR-17, record 2)", () => {
    const run = finished();
    const [domain, history] = Object.entries(run.evidence.history!)[0];
    const refused = (reason: "promotion" | "old_price_still_shown" | "no_change_shown") => ({ text: "Pro went from $9 to $12.", reason });
    const notes = (...dropped: ReturnType<typeof refused>[]) =>
      assembleReport({ ...run, evidence: { ...run.evidence, history: { ...run.evidence.history, [domain]: { ...history, dropped } } } }).sources.couldNotRead.filter((c) => c.what.startsWith("Price changes"));
    expect(notes(refused("no_change_shown"))).toEqual([]);
    expect(notes(refused("promotion"))).toEqual([{ what: "Price changes of Acme", reason: "1 was left out: its words show a discount or an offer, so it cannot be told whether the usual price changed." }]);
    expect(notes(refused("promotion"), refused("old_price_still_shown"), refused("no_change_shown"))).toEqual([
      { what: "Price changes of Acme", reason: "2 were left out: their words show a discount or an offer, so it cannot be told whether the usual price changed." },
    ]);
  });

  it("says under what could not be read how many price changes were left out because the billing differs (RR-17b, part B1)", () => {
    const run = finished();
    const [domain, history] = Object.entries(run.evidence.history!)[0];
    const refused = (reason: "promotion" | "billing_differs") => ({ text: "Pro went from $9 to $12.", reason });
    const notes = (...dropped: ReturnType<typeof refused>[]) =>
      assembleReport({ ...run, evidence: { ...run.evidence, history: { ...run.evidence.history, [domain]: { ...history, dropped } } } }).sources.couldNotRead.filter((c) => c.what.startsWith("Price changes")).map((c) => c.reason);
    expect(notes(refused("billing_differs"))).toEqual(["1 was left out: its two copies do not name the same billing, so it cannot be told whether the price changed."]);
    expect(notes(refused("promotion"), refused("billing_differs"), refused("billing_differs"))).toEqual([
      "1 was left out: its words show a discount or an offer, so it cannot be told whether the usual price changed.",
      "2 were left out: the two copies of each do not name the same billing, so it cannot be told whether the price changed.",
    ]);
  });

  it("leaves the offer and how they sell for the parts that are not built, and has no lessons when none were written", () => {
    expect(report.offer).toEqual([]);
    expect(report.selling).toEqual([]);
    const bare = assembleReport(readRun());
    expect(bare.lessons).toEqual([]);
    expect(bare.market.players.every((p) => p.role === null)).toBe(true);
  });
});

describe("the saved file", () => {
  const report = assembleReport(finished());
  const saved = () => JSON.parse(exportReportJson(report, new Date(NOW)));

  it("holds the whole report with a version number, and reads back the same", () => {
    const file = exportReportJson(report, new Date(NOW));
    expect(JSON.parse(file)).toMatchObject({ app: REPORT_FILE_APP, version: REPORT_VERSION, exportedAt: "2026-12-06T12:00:00.000Z" });
    const opened = parseReportFile(file);
    expect(opened).toEqual({ ok: true, report: JSON.parse(JSON.stringify(report)) });
  });

  it("opens as a finished report that has nothing to resume", () => {
    const opened = parseReportFile(exportReportJson(report, new Date(NOW)));
    if (!opened.ok) throw new Error("not opened");
    const run = runFromReport(opened.report, "new-id", NOW);
    expect(run).toMatchObject({ id: "new-id", idea: report.idea, mode: "full", openedFromFile: true, report: opened.report });
    expect(Object.values(run.steps).every((s) => s.status === "done")).toBe(true);
    expect(run.steps.assemble.message).toBe(OPENED_FROM_FILE);
    expect(run.confirmed?.map((c) => c.domain)).toEqual(["acme.example.com", "bolt.example.com"]);
  });

  it("refuses a file that is not JSON, not ours, of another version, too big, or broken", () => {
    expect(parseReportFile("not json at all")).toEqual({ ok: false, message: FILE_PROBLEM.notJson });
    expect(parseReportFile("[]")).toEqual({ ok: false, message: FILE_PROBLEM.notOurs });
    expect(parseReportFile(JSON.stringify({ ...saved(), app: "other" }))).toEqual({ ok: false, message: FILE_PROBLEM.notOurs });
    expect(parseReportFile(JSON.stringify({ ...saved(), version: 0 }))).toEqual({ ok: false, message: FILE_PROBLEM.version(0) });
    expect(parseReportFile(JSON.stringify({ ...saved(), version: 3 }))).toEqual({ ok: false, message: FILE_PROBLEM.version(3) });
    const noVersion = saved();
    delete noVersion.version;
    expect(parseReportFile(JSON.stringify(noVersion))).toEqual({ ok: false, message: FILE_PROBLEM.version(undefined) });
    expect(parseReportFile(" ".repeat(MAX_REPORT_FILE_BYTES + 1))).toEqual({ ok: false, message: FILE_PROBLEM.tooBig });

    const broken = saved();
    delete broken.report.lessons;
    expect(parseReportFile(JSON.stringify(broken))).toMatchObject({ ok: false, message: expect.stringContaining("damaged") });
    const badAddress = saved();
    badAddress.report.claims[0].sourceUrl = "not an address";
    const refused = parseReportFile(JSON.stringify(badAddress));
    expect(refused).toMatchObject({ ok: false, message: expect.stringContaining("claims.0.sourceUrl") });
    const noQuote = saved();
    noQuote.report.claims[0].quote = "";
    expect(parseReportFile(JSON.stringify(noQuote)).ok).toBe(false);
    const badKind = saved();
    badKind.report.lessons[0].kind = "advice";
    expect(parseReportFile(JSON.stringify(badKind)).ok).toBe(false);
  });
});

describe("the Markdown", () => {
  it("has the eight sections in order, with claims as links and the words they rest on", () => {
    const text = reportToMarkdown(assembleReport(finished()));
    const headings = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    expect(headings).toEqual(["Contents", "1. Market on one page", "2. Positioning", "3. Pricing ladder", "4. Offer", "5. How they sell", "6. Customer voice", "7. Lessons for you", "8. Sources and limits"]);
    expect(text).toContain("[https://acme.example.com/pricing](https://acme.example.com/pricing)");
    expect(text).toContain("> Pro $19 per user per month");
    expect(text).toContain("**Partly stated.**");
    expect(text).toContain("Not in this report yet.");
  });

  it("is the same every time, and matches its snapshot", () => {
    const report = assembleReport(finished());
    expect(reportToMarkdown(report)).toBe(reportToMarkdown(report));
    expect(reportToMarkdown(report)).toMatchSnapshot();
  });
});

describe("an older copy that showed a free trial or a free plan (RR-06, answer to RR-05 question 4)", () => {
  const bolt = "bolt.example.com";
  const oldCopy = { sourceUrl: `https://web.archive.org/web/20250601000000/https://${bolt}/pricing`, capturedAt: "2025-06-01T00:00:00Z", fromArchive: true, lines: [1, 1] as [number, number] };
  const nowCopy = { quote: "Plans Bolt $9 per month", sourceUrl: `https://${bolt}/pricing`, capturedAt: "2026-12-06T10:00:00Z", fromArchive: false, lines: [1, 1] as [number, number] };
  const withChange = (kind: "trial" | "free_tier", before: string) => {
    const run = finished();
    const history = run.evidence!.history![bolt];
    return { ...run, evidence: { ...run.evidence!, history: { ...run.evidence!.history!, [bolt]: { ...history, result: "changes" as const, changes: [{ kind, text: "Bolt changed it.", page: "pricing" as const, before: { quote: before, ...oldCopy }, after: nowCopy }] } } } };
  };

  it("gives the date of the older copy under a trial that the pages read today do not show, and says nothing else changed", () => {
    const pricing = assembleReport(withChange("trial", "Start a free trial for 14 days")).pricing[1];
    expect(pricing).toMatchObject({ trial: "unknown", olderTrial: "2025-06-01T00:00:00Z", olderFreeTier: null });
    expect(reportToMarkdown(assembleReport(withChange("trial", "Start a free trial for 14 days")))).toContain("**Free trial:** Not found on the pages read. An older copy showed one (1 June 2025).");
  });

  it("does the same for a free plan, and only when the older words are about one", () => {
    expect(assembleReport(withChange("free_tier", "A free plan for one user")).pricing[1]).toMatchObject({ olderFreeTier: "2025-06-01T00:00:00Z", olderTrial: null });
    expect(assembleReport(withChange("trial", "Plans from $9")).pricing[1].olderTrial).toBeNull();
  });

  it("says nothing when the pages today show it, or when the history has no such change", () => {
    expect(assembleReport(finished()).pricing[0]).toMatchObject({ olderTrial: null, olderFreeTier: null });
    expect(assembleReport(finished()).pricing[1]).toMatchObject({ olderTrial: null, olderFreeTier: null });
  });
});
