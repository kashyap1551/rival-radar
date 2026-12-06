import { addUsage, Ledger, tokensOf, type Usage } from "../ai/ledger";
import type { KeptClaim, MarketResult, ShownLesson } from "./results";

// day0/DAY0-REPORT.md, written from the results of the markets. Every sentence here is DRAFT. It never says which model wrote
// which set of lessons.

const clean = (text: string) => text.replace(/\s+/g, " ").replace(/\|/g, "\\|").replace(/</g, "&lt;").trim();
const link = (url: string) => `[source](<${url}>)`;
const day = (iso: string) => iso.slice(0, 10);
const table = (head: string[], rows: string[][]) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");

export const passBarTable = (result: MarketResult) =>
  table(
    ["#", "Pass bar", "Result", "Detail"],
    result.passBars.map((b) => [String(b.n), clean(b.bar), b.result, clean(b.detail)]),
  );

export const lessonList = (lessons: ShownLesson[]) =>
  lessons.length === 0
    ? "No lessons were written."
    : lessons.map((l) => `${l.n}. (${l.kind}) ${clean(l.text)} [ ] specific  [ ] generic\n   Rests on: ${l.claimIds.join(", ")}`).join("\n");

function history(result: MarketResult): string {
  const claimOf = new Map(result.claims.map((c) => [c.id, c]));
  if (result.history.length === 0) return "No competitor was read.";
  return result.history
    .map((row) => {
      const head = `**${clean(row.competitor)}**: ${row.status}${row.versions.length > 0 ? ` (copies compared: ${row.versions.join(", ")})` : ""}`;
      const changes = row.changeIds.map((id) => {
        const c = claimOf.get(id) as KeptClaim;
        return `- ${id} (${c.field}) ${clean(c.text)}\n  - before, ${day(c.before!.capturedAt)}: "${clean(c.before!.quote)}" ${link(c.before!.sourceUrl)}\n  - after, ${day(c.capturedAt)}: "${clean(c.quote)}" ${link(c.sourceUrl)}`;
      });
      return [head, ...changes].join("\n");
    })
    .join("\n\n");
}

function voice(result: MarketResult): string {
  const rows = result.voice.flatMap((v) =>
    v.counts.map((c) => [
      clean(v.competitor),
      c.source === "appstore" ? `App Store (${clean(v.app?.name ?? "")}, matched by ${v.app?.matchedBy})` : "Hacker News",
      String(c.read),
      String(c.tagged),
      `${c.sentiments.positive} / ${c.sentiments.mixed} / ${c.sentiments.negative}`,
      c.topics.map((t) => `${t.topic} ${t.count}${t.lowStar === null ? "" : ` (${t.lowStar} at 1-2 stars)`}`).join("; "),
    ]),
  );
  if (rows.length === 0) return "No reviews or comments were found.";
  return table(["Competitor", "Source", "Read", "Counted", "Positive / mixed / negative", "Topics"], rows);
}

function cited(result: MarketResult): string {
  const ids = new Set(Object.values(result.lessonSets ?? {}).flatMap((set) => set.flatMap((l) => l.claimIds)));
  const rows = result.claims.filter((c) => ids.has(c.id)).map((c) => [c.id, clean(c.competitor), clean(c.text), `"${clean(c.quote)}"`, link(c.sourceUrl)]);
  return rows.length === 0 ? "None." : table(["Id", "Competitor", "Claim", "Quote", "Source"], rows);
}

export function tokenTable(results: MarketResult[]): string {
  const models = new Map<string, Usage[]>();
  results.forEach((result, i) => {
    for (const [model, usage] of Object.entries(result.tokens)) {
      const row = models.get(model) ?? results.map(() => ({ calls: 0, promptTokens: 0, completionTokens: 0 }));
      row[i] = usage;
      models.set(model, row);
    }
  });
  const cell = (u: Usage) => `${tokensOf(u).toLocaleString("en-US")} (${u.promptTokens.toLocaleString("en-US")} + ${u.completionTokens.toLocaleString("en-US")}, ${u.calls} calls)`;
  const rows = [...models].sort(([a], [b]) => a.localeCompare(b)).map(([model, row]) => [model, ...row.map(cell), cell(row.reduce(addUsage))]);
  const totals = results.map((r) => new Ledger(r.tokens).total());
  if (totals.length > 0) rows.push(["all models", ...totals.map(cell), cell(totals.reduce(addUsage))]);
  rows.push(["minutes of running", ...results.map((r) => r.minutes.toFixed(1)), results.reduce((sum, r) => sum + r.minutes, 0).toFixed(1)]);
  return table(["Tokens: total (prompt + answer, calls)", ...results.map((r) => r.market), "both"], rows);
}

function market(result: MarketResult): string {
  const competitors = table(
    ["#", "Name", "Domain", "Domain answered", "Read", "Why it competes"],
    result.competitors.map((c, i) => [String(i + 1), clean(c.name), clean(c.domain), c.answered ? "yes" : `no: ${clean(c.note)}`, c.read ? "yes" : "no", clean(c.reason)]),
  );
  const status = result.complete ? "Complete." : `INCOMPLETE. ${result.problems.map((p) => `${clean(p.what)}: ${clean(p.reason)}`).join("; ")}`;
  const limits = result.limits.length === 0 ? "- Nothing to report." : result.limits.map((l) => `- ${clean(l.what)}: ${clean(l.reason)}`).join("\n");
  const dropped = result.dropped.length === 0 ? "- None." : result.dropped.map((d) => `- ${clean(d.competitor)}: "${clean(d.text)}" (${d.reason.replace(/_/g, " ")})`).join("\n");
  const aside = result.setAside.length === 0 ? "- None." : result.setAside.map((d) => `- ${clean(d.competitor)}: "${clean(d.text)}" (${d.reason})`).join("\n");
  return [
    `## ${result.name}`,
    `Idea: ${result.idea}`,
    `Read on ${day(result.asOf)}. ${status}`,
    `### Pass bars`,
    passBarTable(result),
    `### Competitors`,
    competitors,
    `**Are at least 4 of the top 5 you would name here?** [ ] yes  [ ] no`,
    `### Lessons, Set A`,
    lessonList(result.lessonSets?.A ?? []),
    `### Lessons, Set B`,
    lessonList(result.lessonSets?.B ?? []),
    `### The claims the lessons rest on`,
    cited(result),
    `### History of the pricing pages`,
    history(result),
    `### Customer voice, counted by code`,
    voice(result),
    `### Sources and limits`,
    `${result.claims.length} claims kept.`,
    `Claims dropped by the verifier:`,
    dropped,
    `Changes set aside by code before the verifier:`,
    aside,
    `What could not be read or counted:`,
    limits,
  ].join("\n\n");
}

export function renderDay0Report(results: MarketResult[]): string {
  return [
    "# Day 0 test",
    "Written by `npm run day0`. Competitor names, pages, reviews and comments are real and public; quotes are short pieces of them. Each claim shown was looked up by code in the saved text of its source. The code checks that the quote is there, not that the sentence reads it correctly, and it does not check the numbers inside lessons. This report is generated from public pages and may be wrong.",
    "## For the owner",
    "1. Under each market, mark every lesson of both sets as specific or generic. The bar: at least 7 of 10 specific in the set we keep.\n2. Answer the question under each competitor list.\n3. Which model wrote which set is not written here, so that you rate them blind.",
    ...results.map(market),
    "## Tokens and time",
    tokenTable(results),
    "",
  ].join("\n\n");
}
